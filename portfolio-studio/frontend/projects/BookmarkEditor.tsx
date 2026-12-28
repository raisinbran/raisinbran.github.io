import { Box, Button, Group, Stack, Text, TextInput, Title } from "@mantine/core";
import { useRef, useState } from "react";
import { siteImage } from "../app/portfolio";
import { LibraryPicker } from "../media/LibraryPicker";
import { bookmarkPicture, draggedPosition, editBookmark } from "./bookmark";
import type { Project } from "./media";

/** The bookmarks' shape on the Home page's first load, at 1440 px wide, drawn smaller. */
const CROP = {
  main: { width: 98, height: 280 },
  archive: { width: 39, height: 280 },
};

interface BookmarkEditorProps {
  project: Project;
  onEdit: (change: (project: Project) => Project) => void;
}

/** What the project's bookmark on the Home page shows in place of the project's own title and cover. */
export function BookmarkEditor({ project, onEdit }: BookmarkEditorProps) {
  const [picking, setPicking] = useState(false);
  const { bookmark } = project;
  const { image, position } = bookmarkPicture(project);
  const edit = (values: Parameters<typeof editBookmark>[1]) =>
    onEdit((current) => editBookmark(current, values));

  return (
    <Stack gap="xs" role="group" aria-label="Bookmark">
      <Title order={5}>Bookmark</Title>
      <Group align="flex-start" wrap="nowrap">
        {image && (
          <Crop
            key={image}
            image={image}
            position={position}
            size={CROP[project.place]}
            onChange={(next) => edit({ position: next })}
          />
        )}
        <Stack flex={1}>
          <TextInput
            label="Bookmark title"
            placeholder={project.title}
            value={bookmark?.title ?? ""}
            onChange={(event) => edit({ title: event.currentTarget.value })}
          />
          <TextInput
            label="Bookmark subtitle"
            description="A line under the title, such as the location"
            value={bookmark?.text ?? ""}
            onChange={(event) => edit({ text: event.currentTarget.value })}
          />
          <Group align="flex-end" wrap="nowrap" gap="xs">
            <TextInput
              flex={1}
              readOnly
              label="Bookmark picture"
              placeholder={project.cover ? "The cover" : "None"}
              value={bookmark?.image ?? ""}
            />
            <Button variant="default" onClick={() => setPicking(true)}>
              Choose from library
            </Button>
            {bookmark?.image && (
              <Button
                variant="default"
                onClick={() => edit({ image: undefined, position: undefined })}
              >
                Use cover
              </Button>
            )}
          </Group>
          <TextInput
            label="Bookmark crop"
            placeholder={position}
            value={bookmark?.position ?? ""}
            onChange={(event) => edit({ position: event.currentTarget.value })}
          />
        </Stack>
      </Group>
      <LibraryPicker
        opened={picking}
        single
        images
        taken={[]}
        onClose={() => setPicking(false)}
        // The cover's crop says nothing about another picture.
        onPick={([src]) => edit({ image: src, position: "50% 50%" })}
      />
    </Stack>
  );
}

interface CropProps {
  image: string;
  position: string;
  size: { width: number; height: number };
  onChange: (position: string) => void;
}

/** The part of the picture that the bookmark shows, which dragging moves. */
function Crop({ image, position, size, onChange }: CropProps) {
  const picture = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number; position: string } | null>(null);
  return (
    <Stack gap={4} w={98} style={{ flex: "none" }}>
      <Box
        style={{
          ...size,
          overflow: "hidden",
          background: "var(--mantine-color-default-hover)",
          // A picture with a white edge would run into the window.
          outline: "1px solid var(--mantine-color-default-border)",
        }}
      >
        <img
          ref={picture}
          src={siteImage(image)}
          alt=""
          draggable={false}
          data-testid="bookmark-crop"
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: position,
            cursor: "grab",
            touchAction: "none",
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = { x: event.clientX, y: event.clientY, position };
          }}
          onPointerMove={(event) => {
            const { naturalWidth, naturalHeight } = picture.current!;
            if (!start.current || !naturalWidth) return;
            const { x, y, position: from } = start.current;
            onChange(
              draggedPosition(from, { x: event.clientX - x, y: event.clientY - y }, size, {
                width: naturalWidth,
                height: naturalHeight,
              }),
            );
          }}
          onLostPointerCapture={() => (start.current = null)}
        />
      </Box>
      <Text size="xs" c="dimmed">
        Drag to move
      </Text>
    </Stack>
  );
}
