import { Button, Group, Stack, Text, TextInput, Title, Tooltip } from "@mantine/core";
import { useState } from "react";
import { CropBox } from "../app/CropBox";
import { LibraryPicker } from "../media/LibraryPicker";
import { bookmarkPicture, editBookmark, TITLE_LIMIT, SUBTITLE_LIMIT } from "./bookmark";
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
      <Group align="flex-start">
        {image && (
          <CropBox
            label="Bookmark crop"
            src={image}
            position={position}
            box={CROP[project.place]}
            onChange={(next) => edit({ position: next })}
          />
        )}
        <Stack w={340}>
          <TextInput
            label="Bookmark title"
            placeholder={project.title}
            value={bookmark?.title ?? ""}
            // The project's own title shows while this field is blank, so that is what counts.
            {...counter(bookmark?.title || project.title, TITLE_LIMIT[project.place])}
            onChange={(event) => edit({ title: event.currentTarget.value })}
          />
          <TextInput
            label="Bookmark subtitle"
            description="A line under the title, such as the location"
            value={bookmark?.text ?? ""}
            {...counter(bookmark?.text ?? "", SUBTITLE_LIMIT)}
            onChange={(event) => edit({ text: event.currentTarget.value })}
          />
          <TextInput
            readOnly
            label="Bookmark picture"
            placeholder={project.cover ? "The cover" : "None"}
            value={bookmark?.image ?? ""}
          />
          <Group gap="xs">
            <Button variant="default" onClick={() => setPicking(true)}>
              Choose from library
            </Button>
            <Button
              variant="default"
              disabled={!bookmark?.image}
              onClick={() => edit({ image: undefined, position: undefined })}
            >
              Use cover
            </Button>
          </Group>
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

/** A field's letter count. It never stops the typing: past the limit it only says what happens. */
function counter(text: string, limit: number) {
  const long = text.length > limit;
  return {
    rightSectionWidth: 60,
    rightSection: (
      <Tooltip label="Too long: small screens can cut off the end" disabled={!long}>
        <Text size="xs" c={long ? "red" : "dimmed"} fw={long ? 700 : undefined}>
          {text.length}/{limit}
        </Text>
      </Tooltip>
    ),
  };
}
