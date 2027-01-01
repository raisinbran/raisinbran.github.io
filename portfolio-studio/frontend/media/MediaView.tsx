import {
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Image,
  List,
  Modal,
  MultiSelect,
  NavLink,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useState } from "react";
import type { Catalogs, ClipHandle, PortfolioView } from "../../backend/api/api";
import {
  descriptionOf,
  hasKeptSound,
  isVideo,
  joinPhotography,
  PAGE_LABELS,
  photographyProblem,
  pagesInUse,
  leavePhotography,
  removeItem,
  setAlt,
  setPage,
  usesByFile,
  type LibraryItem,
  type Page,
} from "../../shared/library";
import { EditorColumns } from "../app/EditorColumns";
import { editCatalogs, isDirty, useEditor } from "../app/editor";
import { call, runShowingErrors, siteImage } from "../app/portfolio";
import { ClipWindow, FRAME } from "./ClipWindow";

const PAGES = Object.entries(PAGE_LABELS) as [Page, string][];
type Filter = "all" | Page | "unassigned";
const nameOf = (src: string) => src.slice(src.lastIndexOf("/") + 1);

function Thumbnail({ src, size }: { src: string; size: number }) {
  return isVideo(src) ? (
    <Box
      w={size}
      h={size}
      style={{
        display: "grid",
        placeItems: "center",
        background: "var(--mantine-color-default-hover)",
      }}
    >
      <Text size="xs">Video</Text>
    </Box>
  ) : (
    <Image src={siteImage(src)} w={size} h={size} fit="cover" alt="" />
  );
}

interface MediaViewProps {
  catalogs: Catalogs;
  /** Loads the catalogs that replacing a video has already saved. */
  onReplaced: (view: PortfolioView, warning?: string) => void;
}

/** Every file the site uses, with the pages it is assigned to and where each page uses it. */
export function MediaView({ catalogs, onReplaced }: MediaViewProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const query = search.trim().toLowerCase();
  const items = catalogs.library.items.filter(
    (item) =>
      (filter === "all" ||
        (filter === "unassigned" ? item.pages.length === 0 : item.pages.includes(filter))) &&
      (!query ||
        item.src.toLowerCase().includes(query) ||
        descriptionOf(catalogs, item).toLowerCase().includes(query)),
  );
  const at = catalogs.library.items.findIndex((item) => item.src === selected);
  const current = catalogs.library.items[at];

  return (
    <EditorColumns
      sidebarWidth={380}
      sidebar={
        <Stack gap="xs" pr="xs">
          <TextInput
            size="xs"
            placeholder="Search files"
            aria-label="Search file names and descriptions"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          <SegmentedControl
            size="xs"
            fullWidth
            aria-label="Show files on"
            value={filter}
            onChange={(value) => setFilter(value as Filter)}
            data={[
              { value: "all", label: "All" },
              { value: "photography", label: "Photo" },
              { value: "engineering", label: "Eng." },
              { value: "archive", label: "Design" },
              { value: "unassigned", label: "None" },
            ]}
          />
          <Text size="xs" c="dimmed">
            {items.length} of {catalogs.library.items.length} files
          </Text>
          {items.map((item) => (
            <NavLink
              key={item.src}
              active={item.src === selected}
              onClick={() => setSelected(item.src)}
              leftSection={<Thumbnail src={item.src} size={40} />}
              label={nameOf(item.src)}
              description={
                item.pages.length
                  ? item.pages.map((page) => PAGE_LABELS[page]).join(", ")
                  : "Not on any page"
              }
            />
          ))}
        </Stack>
      }
      details={
        current && (
          <Detail
            key={current.src}
            catalogs={catalogs}
            item={current}
            onReplaced={(view, warning) => {
              // A .webm that became an .mp4 has a new path; its place in the list tells which.
              if (!view.catalogs.library.items.some((item) => item.src === current.src))
                setSelected(view.catalogs.library.items[at]?.src ?? null);
              onReplaced(view, warning);
            }}
          />
        )
      }
    />
  );
}

function Detail({ catalogs, item, onReplaced }: MediaViewProps & { item: LibraryItem }) {
  const uses = usesByFile(catalogs).get(item.src) ?? [];
  const inUse = pagesInUse(catalogs, item.src);
  const description = descriptionOf(catalogs, item);
  const [tagging, setTagging] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [joinError, setJoinError] = useState<string | null>(null);
  // Project images may go without; the Projects list marks them "No description".
  const needsDescription = inUse.some((page) => page !== "engineering" && page !== "archive");
  return (
    <Stack gap="sm" pl="xs" maw={640}>
      <Text fw={600}>{nameOf(item.src)}</Text>
      <Text size="xs" c="dimmed">
        {item.src}
      </Text>
      {isVideo(item.src) ? (
        <VideoFile key={item.src} catalogs={catalogs} src={item.src} onReplaced={onReplaced} />
      ) : (
        <Thumbnail src={item.src} size={240} />
      )}
      <Textarea
        label="Description"
        description="Alt text, the same on every page"
        autosize
        minRows={2}
        value={description}
        error={needsDescription && description.trim() === "" ? "Required" : undefined}
        onChange={(event) =>
          editCatalogs((current) => setAlt(current, item.src, event.currentTarget.value))
        }
      />
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Pages
        </Text>
        {PAGES.map(([page, label]) => {
          const used = inUse.includes(page);
          const where = uses
            .filter((use) => use.page === page)
            .map((use) => `${use.where} (${use.kind})`)
            .join(", ");
          // Unticking Photography removes the photo from the gallery; other pages must drop it first.
          const reason =
            page === "photography"
              ? used
                ? null
                : photographyProblem(catalogs, item.src)
              : used
                ? `Used on ${label}: ${where}. Remove it there to untick`
                : null;
          return (
            <Tooltip
              key={page}
              label={reason}
              disabled={!reason}
              position="right"
              openDelay={0}
              closeDelay={0}
              transitionProps={{ duration: 0 }}
            >
              <Box w="fit-content">
                <Checkbox
                  label={label}
                  checked={item.pages.includes(page)}
                  disabled={!!reason}
                  onChange={(event) =>
                    page === "photography"
                      ? event.currentTarget.checked
                        ? setTagging(true)
                        : editCatalogs((current) => leavePhotography(current, item.src))
                      : editCatalogs((current) =>
                          setPage(current, item.src, page, event.currentTarget.checked),
                        )
                  }
                />
              </Box>
            </Tooltip>
          );
        })}
      </Stack>
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          Used in
        </Text>
        {uses.length ? (
          <List size="sm">
            {uses.map((use, index) => (
              <List.Item key={index}>
                <Badge size="xs" variant="light" mr={6}>
                  {PAGE_LABELS[use.page]}
                </Badge>
                {use.where} ({use.kind})
              </List.Item>
            ))}
          </List>
        ) : (
          <Text size="sm" c="dimmed">
            Not used yet
          </Text>
        )}
      </Stack>
      <Group>
        <Tooltip
          label="Used on a page, so it cannot be removed"
          disabled={uses.length === 0}
          openDelay={0}
          closeDelay={0}
          transitionProps={{ duration: 0 }}
        >
          <Box>
            <Button
              variant="default"
              color="red"
              disabled={uses.length > 0}
              onClick={() => editCatalogs((current) => removeItem(current, item.src))}
            >
              Remove from library
            </Button>
          </Box>
        </Tooltip>
      </Group>
      <Modal opened={tagging} onClose={() => setTagging(false)} title="Add to Photography" centered>
        <Stack>
          <MultiSelect
            label="Tags"
            description="At least one; the gallery filters by tag"
            data={catalogs.photography.photoTags}
            value={tags}
            onChange={setTags}
          />
          {joinError && <Text c="red">{joinError}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setTagging(false)}>
              Cancel
            </Button>
            <Button
              disabled={tags.length === 0}
              onClick={async () => {
                const measured = await window.portfolio["photos.measure"](item.src);
                if (!measured.ok) return setJoinError(measured.error.message);
                setJoinError(null);
                editCatalogs((current) => joinPhotography(current, item.src, measured.value, tags));
                setTagging(false);
                setTags([]);
              }}
            >
              Add
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

/** Plays a video of the site, and makes it smaller where it is. */
function VideoFile({ catalogs, src, onReplaced }: MediaViewProps & { src: string }) {
  const dirty = useEditor(isDirty);
  const [clip, setClip] = useState<ClipHandle | null>(null);
  // Chromium keeps a video it has loaded by its address, and a replaced one has the old address.
  const [loadedAt, setLoadedAt] = useState(Date.now);
  const [error, setError] = useState<string | null>(null);

  function optimize() {
    setError(null);
    void runShowingErrors(
      async () => setClip(await call(window.portfolio["clips.optimize"](src))),
      setError,
    );
  }

  return (
    <Stack gap="xs" align="flex-start">
      {/* Gone while the window is open, so nothing holds the file that is about to be replaced. */}
      {clip ? (
        <Thumbnail src={src} size={240} />
      ) : (
        <video
          src={`${siteImage(src)}?at=${loadedAt}`}
          controls
          muted
          preload="auto"
          style={{ ...FRAME, maxWidth: 360 }}
        />
      )}
      <Tooltip label="Waiting: save or discard your edits first." disabled={!dirty}>
        <Box>
          <Button variant="default" disabled={dirty} onClick={optimize}>
            Optimize
          </Button>
        </Box>
      </Tooltip>
      {error && <Text c="red">{error}</Text>}
      {clip && (
        <ClipWindow
          clips={[clip]}
          onSite
          hasKeptSound={hasKeptSound(catalogs, src)}
          onUse={async ({ id }, version, keepSound) => {
            const { view } = useEditor.getState();
            // Undo still works behind the window, and loading the saved catalogs would drop it.
            if (!view || isDirty(useEditor.getState()))
              throw new Error("Save or discard your edits first.");
            const replace = window.portfolio["clips.replace"];
            const change = await call(replace(view.revision, id, version, keepSound));
            setLoadedAt(Date.now());
            onReplaced(change.view, change.warning);
          }}
          onClose={() => setClip(null)}
        />
      )}
    </Stack>
  );
}
