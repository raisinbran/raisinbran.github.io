import { Button, Group, Stack, Text, TextInput, Title, Tooltip } from "@mantine/core";
import { useState } from "react";
import { CropBox } from "../app/CropBox";
import { LibraryPicker } from "../media/LibraryPicker";
import {
  bookmarkPicture,
  choosePicture,
  editBookmark,
  TITLE_LIMIT,
  SUBTITLE_LIMIT,
} from "./bookmark";
import type { Project } from "./media";

/**
 * The Home page at 1440 px wide, drawn at two thirds. js/bookmarks.js fits each picture to one box, and
 * a bookmark shows the middle of it. An archive bookmark leads to another page, so it never opens.
 */
const CROP = {
  main: {
    box: { width: 133, height: 280 },
    frames: [
      { label: "Closed", width: 98, height: 280 },
      { label: "Open", width: 133, height: 175, zoom: 1.13 },
    ],
  },
  archive: { box: { width: 37, height: 267 } },
};

interface BookmarkEditorProps {
  project: Project;
  onEdit: (change: (project: Project) => Project) => void;
}

/** What the project's bookmark on the Home page shows. Its title may differ from the project's own. */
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
            {...CROP[project.place]}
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
            label="Closed title"
            description="Shown large while the bookmark is closed on a computer. Blank uses the title."
            placeholder={bookmark?.title || project.title}
            value={bookmark?.shortTitle ?? ""}
            {...shortCounter(bookmark?.shortTitle ?? "")}
            onChange={(event) => edit({ shortTitle: event.currentTarget.value })}
          />
          <TextInput
            label="Bookmark subtitle"
            description="A line under the title, such as the location"
            value={bookmark?.text ?? ""}
            {...counter(bookmark?.text ?? "", SUBTITLE_LIMIT)}
            onChange={(event) => edit({ text: event.currentTarget.value })}
          />
          <TextInput readOnly label="Bookmark picture" placeholder="None" value={image} />
          <Button variant="default" w="fit-content" onClick={() => setPicking(true)}>
            Choose from library
          </Button>
        </Stack>
      </Group>
      <LibraryPicker
        title="Bookmark picture"
        opened={picking}
        single
        images
        onClose={() => setPicking(false)}
        onPick={([src]) => onEdit((current) => choosePicture(current, src))}
      />
    </Stack>
  );
}

/** Each word of a closed title fits large up to this many letters; a longer word shrinks it. */
export const SHORT_WORD_LIMIT = 7;

/** The longest word's letter count, red past the limit. A longer word only makes the title smaller. */
function shortCounter(text: string) {
  const longest = Math.max(0, ...text.split(/\s+/).map((word) => word.length));
  const long = longest > SHORT_WORD_LIMIT;
  return {
    rightSectionWidth: 60,
    rightSection: (
      <Tooltip
        label={`A word over ${SHORT_WORD_LIMIT} letters makes the title smaller`}
        disabled={!long}
      >
        <Text size="xs" c={long ? "red" : "dimmed"} fw={long ? 700 : undefined}>
          {longest}/{SHORT_WORD_LIMIT}
        </Text>
      </Tooltip>
    ),
  };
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
