import { Box, Group, Stack, Text } from "@mantine/core";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { drawnScale, movedPosition, offsetInFrame, type Frame, type Size } from "./crop";
import { siteImage } from "./portfolio";

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface CropBoxProps {
  /** Names the box for screen readers, such as "Card crop". */
  label: string;
  /** The site path of an image, or of a video when `video` is set. */
  src: string;
  video?: boolean;
  position: string;
  /** The shape the site fits the picture to, drawn smaller. */
  box: Size;
  /** The views of it that the site shows, when that is not the whole box. */
  frames?: Frame[];
  onChange: (position: string) => void;
}

/** The part of a picture that the site shows. Dragging it, or the arrow keys, moves the picture. */
export function CropBox({
  label,
  src,
  video,
  position,
  box,
  frames = [box],
  onChange,
}: CropBoxProps) {
  // Kept with its file, so that another picture is not drawn in the last one's shape.
  const [loaded, setLoaded] = useState<{ src: string; size: Size } | null>(null);
  const start = useRef<{ x: number; y: number; position: string } | null>(null);
  const file = loaded?.src === src ? loaded.size : null;
  function fitted(to: Size) {
    if (!file) return null;
    const scale = drawnScale(to, file);
    return { width: file.width * scale, height: file.height * scale };
  }

  function onKeyDown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 2;
    // A view that hides nothing in this direction can't move that way, so the first one that can does.
    for (const { box: to = box } of frames) {
      const drawn = fitted(to);
      if (!drawn) return;
      const next = movedPosition(position, { x: arrow[0] * step, y: arrow[1] * step }, to, drawn);
      if (next !== position) return onChange(next);
    }
  }

  function picture(frame: Frame) {
    const to = frame.box ?? box;
    const drawn = fitted(to);
    const media = {
      src: siteImage(src),
      draggable: false,
      style: {
        position: "absolute",
        maxWidth: "none",
        ...(drawn
          ? {
              width: drawn.width,
              height: drawn.height,
              ...offsetInFrame(position, to, drawn, frame),
            }
          : { visibility: "hidden" }),
      } as CSSProperties,
    };
    return video ? (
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
    );
  }

  return (
    <Stack gap={4} style={{ flex: "none" }}>
      <Group
        gap="sm"
        align="flex-start"
        w="fit-content"
        wrap="nowrap"
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuenow={Number.parseFloat(position)}
        aria-valuetext={position}
        onKeyDown={onKeyDown}
      >
        {frames.map((frame, index) => (
          <Stack key={index} gap={2}>
            <Box
              style={{
                width: frame.width,
                height: frame.height,
                position: "relative",
                overflow: "hidden",
                background: "var(--mantine-color-default-hover)",
                // A picture with a white edge would run into the window.
                border: "1px solid var(--mantine-color-default-border)",
                boxSizing: "content-box",
                cursor: "grab",
                touchAction: "none",
              }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                start.current = { x: event.clientX, y: event.clientY, position };
              }}
              onPointerMove={(event) => {
                const to = frame.box ?? box;
                const drawn = fitted(to);
                if (!start.current || !drawn) return;
                const { x, y, position: from } = start.current;
                const by = { x: event.clientX - x, y: event.clientY - y };
                onChange(movedPosition(from, by, to, drawn));
              }}
              onLostPointerCapture={() => (start.current = null)}
            >
              {picture(frame)}
            </Box>
            {frame.label && <Text size="sm">{frame.label}</Text>}
          </Stack>
        ))}
      </Group>
      <Text size="xs" c="dimmed">
        Drag to move
      </Text>
    </Stack>
  );
}
