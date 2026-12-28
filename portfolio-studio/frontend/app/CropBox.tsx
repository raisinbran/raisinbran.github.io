import { Box, Stack, Text } from "@mantine/core";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { drawnScale, movedPosition, pictureOffset, type Size } from "./crop";
import { siteImage } from "./portfolio";

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface CropBoxProps {
  /** Names the box for screen readers, such as "Cover crop". */
  label: string;
  /** The site path of an image, or of a video when `video` is set. */
  src: string;
  video?: boolean;
  position: string;
  /** The shape the site shows, drawn smaller. */
  box: Size;
  /** The CSS size of the picture on the site; it covers the box by default. */
  cssSize?: string;
  onChange: (position: string) => void;
}

/** The part of a picture that the site shows. Dragging it, or the arrow keys, moves the picture. */
export function CropBox({ label, src, video, position, box, cssSize, onChange }: CropBoxProps) {
  // Kept with its file, so that another picture is not drawn in the last one's shape.
  const [loaded, setLoaded] = useState<{ src: string; size: Size } | null>(null);
  const start = useRef<{ x: number; y: number; position: string } | null>(null);
  const file = loaded?.src === src ? loaded.size : null;
  const scale = file ? drawnScale(box, file, cssSize) : 0;
  const drawn = file && { width: file.width * scale, height: file.height * scale };

  function onKeyDown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (!arrow || !drawn) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 2;
    onChange(movedPosition(position, { x: arrow[0] * step, y: arrow[1] * step }, box, drawn));
  }

  const media = {
    src: siteImage(src),
    draggable: false,
    style: {
      position: "absolute",
      maxWidth: "none",
      ...(drawn ? { ...drawn, ...pictureOffset(position, box, drawn) } : { visibility: "hidden" }),
    } as CSSProperties,
  };
  return (
    <Stack gap={4} style={{ flex: "none" }}>
      <Box
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuenow={Number.parseFloat(position)}
        aria-valuetext={position}
        style={{
          ...box,
          position: "relative",
          overflow: "hidden",
          background: "var(--mantine-color-default-hover)",
          // A picture with a white edge would run into the window.
          border: "1px solid var(--mantine-color-default-border)",
          boxSizing: "content-box",
          cursor: "grab",
          touchAction: "none",
        }}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = { x: event.clientX, y: event.clientY, position };
        }}
        onPointerMove={(event) => {
          if (!start.current || !drawn) return;
          const { x, y, position: from } = start.current;
          onChange(movedPosition(from, { x: event.clientX - x, y: event.clientY - y }, box, drawn));
        }}
        onLostPointerCapture={() => (start.current = null)}
      >
        {video ? (
          <video
            {...media}
            muted
            preload="metadata"
            onLoadedMetadata={({ currentTarget: { videoWidth: width, videoHeight: height } }) =>
              setLoaded({ src, size: { width, height } })
            }
          />
        ) : (
          <img
            {...media}
            alt=""
            onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) =>
              setLoaded({ src, size: { width, height } })
            }
          />
        )}
      </Box>
      <Text size="xs" c="dimmed">
        Drag to move
      </Text>
    </Stack>
  );
}
