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
 * The Home page at 1440 px wide, drawn at two thirds. js/bookmarks.js fits each picture to one box, and
 * a bookmark shows the middle of it. An archive bookmark leads to another page, so it never opens.
 */
const CROP = {
  main: {
    box: { width: 125, height: 281 },
    frames: [
      { label: "Closed", width: 85, height: 281 },
      { label: "Open", width: 125, height: 175, zoom: 1.13 },
    ],
  },
  archive: { box: { width: 43, height: 267 } },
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
          <TextInput readOnly label="Bookmark picture" placeholder="None" value={image} />
          <Button variant="default" w="fit-content" onClick={() => setPicking(true)}>
            Choose from library
          </Button>
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Phone icon
            </Text>
            <SegmentedControl
              aria-label="Phone icon"
              styles={{ label: { paddingInline: 5 } }}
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
        opened={picking}
        single
        images
        taken={[]}
        onClose={() => setPicking(false)}
        onPick={([src]) => onEdit((current) => choosePicture(current, src))}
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
