import {
  Button,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from "@mantine/core";
import { useState } from "react";
import { BOOKMARK_ICONS, defaultIcon, type BookmarkIcon } from "../../shared/bookmark-icons";
import { CropBox } from "../app/CropBox";
import { LibraryPicker } from "../media/LibraryPicker";
import {
  bookmarkPicture,
  choosePicture,
  editBookmark,
  ICON_LABELS,
  TITLE_LIMIT,
  SUBTITLE_LIMIT,
} from "./bookmark";
import type { Project } from "./media";

/**
 * The Home page at 1440 by 900 px, drawn at two fifths. js/bookmarks.js fits each picture to its bookmark
 * at its widest, which a closed one shows the middle of. With a project open the row is far shorter.
 */
const CROP = {
  main: {
    box: { width: 124, height: 284 },
    frames: [
      { label: "Closed", width: 41, height: 284 },
      { label: "Hovered", width: 124, height: 284 },
      { label: "Open", width: 111, height: 84, box: { width: 124, height: 84 } },
    ],
  },
  archive: {
    box: { width: 82, height: 284 },
    frames: [
      { label: "Closed", width: 27, height: 284 },
      { label: "Hovered", width: 82, height: 284 },
      { label: "Open", width: 74, height: 84, box: { width: 82, height: 84 } },
    ],
  },
};

const ICONS = Object.entries(ICON_LABELS).map(([value, name]) => ({
  value,
  label: (
    <svg
      role="img"
      aria-label={name}
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block" }}
      // The site's own drawings, from a constant in this app.
      dangerouslySetInnerHTML={{
        __html: `<title>${name}</title>${BOOKMARK_ICONS[value as BookmarkIcon]}`,
      }}
    />
  ),
}));

interface BookmarkEditorProps {
  project: Project;
  onEdit: (change: (project: Project) => Project) => void;
}

/** What the project's bookmark on the Home page shows. Its title may differ from the project's own. */
export function BookmarkEditor({ project, onEdit }: BookmarkEditorProps) {
  const [picking, setPicking] = useState(false);
  const { bookmark } = project;
  const usual = defaultIcon(project.place);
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
        <Stack w={330}>
          <TextInput
            label="Bookmark title"
            placeholder={project.title}
            value={bookmark?.title ?? ""}
            // The project's own title shows while this field is blank, so that is what counts.
            {...counter(bookmark?.title || project.title, TITLE_LIMIT)}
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
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Icon
            </Text>
            <SegmentedControl
              aria-label="Icon"
              styles={{ label: { paddingInline: 4 } }}
              data={ICONS}
              value={bookmark?.icon ?? usual}
              // The usual icon is stored as none, so that it changes with the project's place.
              onChange={(icon) =>
                edit({ icon: icon === usual ? undefined : (icon as BookmarkIcon) })
              }
            />
          </Stack>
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
