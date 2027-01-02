// Over 400 lines: every way to move something needs the same list, selection and open project.
import { Button, Group, Stack, Text, TextInput, Title } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import type { Catalogs, ClipHandle, PortfolioView } from "../../backend/api/api";
import { CLIP_LIMITS, megabytes } from "../../shared/clips";
import {
  describeSource,
  joinPhotography,
  leavePhotography,
  photographyProblem,
  photoSrc,
  PLACE_PAGE,
  repairLibrary,
} from "../../shared/library";
import { editCatalogs, editInOneStep, onHistoryStep } from "../app/editor";
import { newId } from "../app/ItemList";
import { ToolButton } from "../app/ToolButton";
import { addToLibrary } from "../media/gallery";
import { LibraryPicker } from "../media/LibraryPicker";
import { TagsWindow } from "../media/TagsWindow";
import { movePhotos } from "../photography/arrangement";
import { ArrangementMenu } from "../photography/ArrangementMenu";
import { ClipWindow } from "./ClipWindow";
import {
  addFiles,
  contentsOf,
  editProject,
  follow,
  fromLibrary,
  insertItems,
  landing,
  moveContents,
  moveFromPhotography,
  moveToPhotography,
  removeContents,
  toPhotographyProblem,
  withContents,
  type Added,
  type Measured,
} from "./contents";
import { ContentsGrid, photoTile, tileOf } from "./ContentsGrid";
import { DetailsDrawer, NEW_TEXT } from "./DetailsDrawer";
import { useDrag, type Dragged, type Spot } from "./drag";
import { DragLabel } from "./DragLabel";
import {
  dropProject,
  filesOf,
  grouped,
  mediaKeys,
  moveProject,
  newProject,
  shiftProject,
  type Item,
  type Place,
  type Project,
} from "./media";
import { MoveTo } from "./MoveTo";
import { NewProject } from "./NewProject";
import { PHOTOGRAPHY, Shelf } from "./Shelf";

interface ProjectsViewProps {
  catalogs: Catalogs;
  /** The open project's id, or `PHOTOGRAPHY`. */
  open: string;
  onOpen: (id: string) => void;
  onEditImage: (photoKey: string) => void;
  onOpenPhotoEditor: () => void;
  onPhotoSaved: (view: PortfolioView, warning?: string) => void;
}

/** Photos on their way to Photography, which needs tags first: from a project, or from the Library. */
type Joining = { sources: string[]; from?: { id: string; indexes: number[] }; at: number };

/** Every project's bookmark, and below them what the open one holds. */
export function ProjectsView(props: ProjectsViewProps) {
  const { catalogs, onOpen, onEditImage, onOpenPhotoEditor, onPhotoSaved } = props;
  const list = grouped(catalogs.projects.projects);
  const { photos } = catalogs.photography;
  // A removed project, or one that undo took back, leaves the first one open.
  const project = list.find((each) => each.id === props.open);
  const gallery = !project && (props.open === PHOTOGRAPHY || list.length === 0);
  const current = project ?? (gallery ? undefined : list[0]);
  const open = current?.id ?? PHOTOGRAPHY;

  const [selection, setSelection] = useState<{ in: string; indexes: number[] }>();
  const [search, setSearch] = useState("");
  const [drawer, setDrawer] = useState<"details" | "edit" | null>(null);
  const [adding, setAdding] = useState(false);
  const [naming, setNaming] = useState<Place | null>(null);
  const [joining, setJoining] = useState<Joining | null>(null);
  /** Imported videos that wait for a choice between their versions. */
  const [clips, setClips] = useState<ClipHandle[]>([]);
  const videoBytes = useVideoBytes(current);

  const items = current ? contentsOf(current) : [];
  const count = current ? items.length : photos.length;
  // Undo can shorten the list under the selection.
  const selected = selection?.in === open ? selection.indexes.filter((index) => index < count) : [];
  const select = (indexes: number[], id = open) => setSelection({ in: id, indexes });
  // Undo and redo change which items are at the selected places, so the selection follows its items.
  useEffect(
    () =>
      onHistoryStep((before, after) => {
        setSelection(
          (now) =>
            now && {
              ...now,
              indexes: now.indexes.flatMap(
                (index) => follow(listOf(before, now.in), listOf(after, now.in), index) ?? [],
              ),
            },
        );
        // The photos that wait for tags are held by their places too.
        setJoining(null);
        const has = ({ projects }: Catalogs) => projects.projects.some((each) => each.id === open);
        if (has(before) && !has(after)) setDrawer(null);
      }),
    [open],
  );
  // Without its item the editor is closed, and must not open again at the next selection.
  if (drawer === "edit" && !selected.length) setDrawer(null);
  const ordered = selected.toSorted((a, b) => a - b);

  const query = gallery ? search.trim().toLowerCase() : "";
  const keys = mediaKeys(items);
  const tiles = current
    ? items.map((item, index) => tileOf(item, keys[index], index))
    : photos.map(photoTile).filter((_, index) => {
        const { alt, file, tags } = photos[index];
        return `${alt} ${file} ${tags.join(" ")}`.toLowerCase().includes(query);
      });

  function show(id: string) {
    setSearch("");
    onOpen(id);
  }

  const itemsOf = (id: string): Item[] => {
    const from = list.find((each) => each.id === id);
    return from ? contentsOf(from) : [];
  };
  const picked = (id: string, indexes: number[]) =>
    itemsOf(id).filter((_, at) => indexes.includes(at));

  /** Moves items of `from` to `to`, before its item at `at`, or to its end. */
  function moveItems(from: string, indexes: number[], to: string, at?: number) {
    const end = to === PHOTOGRAPHY ? photos.length : itemsOf(to).length;
    const spot = at ?? end;
    if (to === PHOTOGRAPHY && from !== PHOTOGRAPHY) {
      const sources = filesOf(picked(from, indexes)).filter((src) => src !== undefined);
      return setJoining({ sources, from: { id: from, indexes }, at: spot });
    }
    const files = photos.filter((_, index) => indexes.includes(index)).map((photo) => photo.file);
    editInOneStep((now) => {
      if (from !== PHOTOGRAPHY) return moveContents(now, from, indexes, to, spot);
      if (to !== PHOTOGRAPHY) return moveFromPhotography(now, files, to, spot);
      return editPhotos(now, (all) => movePhotos(all, indexes, spot));
    });
    if (to !== open) return select([]);
    if (from === PHOTOGRAPHY && to === PHOTOGRAPHY) {
      // Locked photos stay, so the moved ones are found by name.
      const next = movePhotos(photos, indexes, spot);
      return select(next.flatMap(({ file }, index) => (files.includes(file) ? [index] : [])));
    }
    const first = from === to ? landing(indexes, spot) : spot;
    select(indexes.map((_, step) => first + step));
  }

  function join(measured: Measured, tags: string[]) {
    const { sources, from, at } = joining!;
    editInOneStep((now) => {
      const joined = from
        ? moveToPhotography(now, from.id, from.indexes, measured, tags)
        : sources.reduce((next, src) => joinPhotography(next, src, measured[src], tags), now);
      // New photos join at the end; from there they go to where they were dropped.
      const before = now.photography.photos.length;
      const added = sources.map((_, step) => before + step);
      return editPhotos(joined, (all) => movePhotos(all, added, at));
    });
    select([]);
  }

  /** Why a drop is refused; items only. */
  const refusal = (what: Dragged, to: string) =>
    what.kind === "items" && what.from !== PHOTOGRAPHY && to === PHOTOGRAPHY
      ? toPhotographyProblem(catalogs, picked(what.from, what.indexes))
      : null;

  /** The spot when a drop there does something, and null otherwise. */
  function accepted(what: Dragged, spot: Spot | null): Spot | null {
    if (!spot) return null;
    if (what.kind === "project") {
      if (spot.on === "contents") return null;
      return spot.on === "bookmark" && [what.id, PHOTOGRAPHY].includes(spot.id) ? null : spot;
    }
    if (spot.on === "group") return null;
    const to = spot.on === "bookmark" ? spot.id : open;
    if (spot.on === "bookmark" && to === what.from) return null;
    // A place among search results is not a place in the whole gallery.
    if (spot.on === "contents" && query) return null;
    return refusal(what, to) ? null : spot;
  }

  const { drag, start } = useDrag({
    onHold: (id) => id !== open && show(id),
    onCancel: (what) => {
      if (what.kind === "items" && what.from !== open) show(what.from);
    },
    onDrop: (what, dropped) => {
      const spot = accepted(what, dropped);
      if (what.kind === "items") {
        if (spot?.on === "bookmark") moveItems(what.from, what.indexes, spot.id);
        else if (spot?.on === "contents") moveItems(what.from, what.indexes, open, spot.at);
        else if (what.from !== open) show(what.from);
        return;
      }
      const from = list.findIndex((each) => each.id === what.id);
      if (spot?.on === "bookmark") {
        const target = list.findIndex((each) => each.id === spot.id);
        const at = target + (spot.after ? 1 : 0);
        editInOneStep((now) => dropProject(now, from, at, list[target].place));
      } else if (spot?.on === "group")
        // Only an empty group is a spot of its own, so the project is alone there.
        editInOneStep((now) =>
          dropProject(now, from, spot.place === "main" ? 0 : list.length, spot.place),
        );
    },
  });
  const spot = drag && accepted(drag.what, drag.spot);
  const target = drag?.spot?.on === "bookmark" ? drag.spot.id : drag?.spot ? open : null;

  function pressItem(event: Parameters<typeof start>[0], index: number) {
    start(event, () => {
      // Dragging a tile outside the selection drags that tile alone.
      const dragged = selected.includes(index) ? ordered : [index];
      if (!selected.includes(index)) select([index]);
      return {
        kind: "items",
        from: open,
        indexes: gallery ? dragged.filter((at) => !photos[at].locked) : dragged,
      };
    });
  }

  const editOpen = (change: (project: Project) => Project) =>
    editCatalogs((now) => editProject(now, open, change));

  /** New items go after the selected ones, or to the end. */
  const insertAt = ordered.length ? ordered.at(-1)! + 1 : count;

  function add(files: Added[]) {
    const sources = files.map(({ src }) => src);
    if (gallery) return setJoining({ sources, at: insertAt });
    editInOneStep((now) => {
      const next = editProject(now, open, (each) =>
        addFiles(each, files, (src) => describeSource(now, src), insertAt),
      );
      // A file from another page joins this project's page too.
      return { ...next, library: repairLibrary(next.library, next) };
    });
    select(sources.map((_, step) => insertAt + step));
  }

  /** Imported videos whose sound was kept, because the Library's path does not tell. */
  const keptSound = useRef(new Set<string>());
  const withSound = (src: string): Added =>
    keptSound.current.has(src) ? { src, sound: true } : fromLibrary(catalogs, src);

  async function importFiles() {
    const result = await window.portfolio["media.import"](PLACE_PAGE[current!.place], open);
    if (!result.ok) throw new Error(result.error.message);
    if (!result.value) return [];
    const { media, clips: waiting } = result.value;
    media.filter(({ sound }) => sound).forEach(({ src }) => keptSound.current.add(src));
    if (media.length)
      editCatalogs((now) =>
        addToLibrary(
          now,
          media.map(({ src }) => src),
        ),
      );
    if (!waiting.length) return media.map(({ src }) => src);
    // Videos wait for a choice in their own window, so the gallery closes and the rest join now.
    if (media.length) add(media);
    setClips(waiting);
  }

  function addText() {
    editOpen((each) => insertItems(each, [{ kind: "text", html: NEW_TEXT }], count));
    select([count]);
    setDrawer("edit");
  }

  function remove() {
    if (!selected.length) return;
    editInOneStep((now) =>
      gallery
        ? ordered.reduce((next, index) => leavePhotography(next, photoSrc(photos[index])), now)
        : removeContents(now, open, selected),
    );
    select([]);
  }

  function shift(direction: -1 | 1) {
    if (query || !ordered.length) return;
    const at = direction < 0 ? ordered[0] - 1 : ordered.at(-1)! + 2;
    if (at >= 0 && at <= count) moveItems(open, ordered, open, at);
  }

  function shiftBookmark(id: string, direction: -1 | 1) {
    const from = list.findIndex((each) => each.id === id);
    const next = shiftProject(list, from, direction);
    if (next) editInOneStep((now) => moveProject(now, from, next.to, next.place));
  }

  const nothing = selected.length ? null : "Nothing is selected";
  const locked = gallery && selected.some((index) => photos[index].locked);

  return (
    <Stack gap="xs" style={{ height: "calc(100dvh - 90px)", minHeight: 300 }}>
      <Shelf
        projects={list}
        photo={photos.find((photo) => photo.visible) && photoSrc(photos.find((p) => p.visible)!)}
        open={open}
        spot={spot}
        ordering={drag?.what.kind === "project"}
        onOpen={show}
        onAdd={setNaming}
        onShift={shiftBookmark}
        onPress={(event, id) => start(event, () => ({ kind: "project", id }))}
      />
      <Group gap="xs" justify="flex-end" role="toolbar" aria-label="Contents">
        <Title order={4} lineClamp={1} maw="100%">
          {current ? current.title : "Photography"}
        </Title>
        <Text size="sm" c="dimmed" flex={1} miw={80}>
          {selected.length > 0 && `${selected.length} selected`}
        </Text>
        {gallery ? (
          <>
            <TextInput
              w={170}
              placeholder="Search photos"
              aria-label="Search descriptions, tags and file names"
              value={search}
              onChange={(event) => {
                select([]);
                setSearch(event.currentTarget.value);
              }}
            />
            <ArrangementMenu disabled={!!query || photos.length < 2} />
          </>
        ) : (
          <Button variant="default" onClick={() => setDrawer("details")}>
            Details
          </Button>
        )}
        <ToolButton
          problem={selected.length > 1 ? "Select one item to edit" : nothing}
          onClick={() => setDrawer("edit")}
        >
          Edit…
        </ToolButton>
        <ToolButton problem={nothing} onClick={remove}>
          Remove
        </ToolButton>
        <MoveTo
          projects={list}
          open={open}
          problem={locked ? "A locked photo is selected" : nothing}
          photographyProblem={
            gallery ? null : toPhotographyProblem(catalogs, picked(open, selected))
          }
          onMove={(to) => moveItems(open, ordered, to)}
        />
        <ToolButton problem={gallery ? "Photography shows photos only" : null} onClick={addText}>
          Add text
        </ToolButton>
        <Button onClick={() => setAdding(true)}>Add…</Button>
      </Group>
      {videoBytes > CLIP_LIMITS.projectBytes && (
        <Text size="sm" c="orange">
          Videos: {megabytes(videoBytes)} together, over{" "}
          {megabytes(CLIP_LIMITS.projectBytes).replace(".0", "")}
        </Text>
      )}
      <ContentsGrid
        label={current ? current.title : "Photography"}
        tiles={tiles}
        count={count}
        selected={selected}
        dragging={drag?.what.kind === "items" && drag.what.from === open}
        spot={spot?.on === "contents" ? spot.at : null}
        onSelect={select}
        onPress={pressItem}
        onEdit={() => setDrawer("edit")}
        onRemove={remove}
        onShift={shift}
      />
      {drag && (
        <DragLabel
          drag={drag}
          catalogs={catalogs}
          problem={target ? refusal(drag.what, target) : null}
        />
      )}
      <DetailsDrawer
        shown={drawer}
        project={current}
        item={items[ordered[0]]}
        photo={gallery ? photos[ordered[0]] : undefined}
        photoTags={catalogs.photography.photoTags}
        onClose={() => {
          setDrawer(null);
          // An emptied text would leave a gap on the page that the owner cannot see.
          if (current && drawer === "edit" && isBlank(items[ordered[0]])) remove();
        }}
        onPlace={(place) => {
          const from = list.indexOf(current!);
          const mains = list.filter((each) => each.place === "main").length;
          // The project moves to the edge of the other group nearest its old one.
          editInOneStep((now) => dropProject(now, from, mains, place));
        }}
        onEditProject={editOpen}
        onEditItem={(change) =>
          editOpen((each) =>
            withContents(
              each,
              contentsOf(each).map((item, at) => (at === ordered[0] ? change(item) : item)),
            ),
          )
        }
        onRemoveProject={() => {
          setDrawer(null);
          const at = list.indexOf(current!);
          show((list[at + 1] ?? list[at - 1])?.id ?? PHOTOGRAPHY);
          editInOneStep((now) => ({
            ...now,
            projects: {
              ...now.projects,
              projects: now.projects.projects.filter((each) => each.id !== open),
            },
          }));
        }}
        onEditImage={onEditImage}
        onPhotoSaved={(view, deleted, warning) => {
          if (deleted) {
            setDrawer(null);
            select([]);
          }
          onPhotoSaved(view, warning);
        }}
      />
      <LibraryPicker
        title={`Add to ${current ? current.title : "Photography"}`}
        images={gallery}
        opened={adding}
        problem={(src) => {
          if (gallery) return photographyProblem(catalogs, src);
          return items.some((item) => item.kind !== "text" && item.src === src)
            ? "Already in this project"
            : null;
        }}
        importing={
          gallery
            ? { label: "Open Photo Editor", run: onOpenPhotoEditor }
            : { label: "Import from computer…", run: importFiles }
        }
        onClose={() => setAdding(false)}
        onPick={(sources) => add(sources.map(withSound))}
      />
      {clips.length > 0 && (
        <ClipWindow
          clips={clips}
          onUse={(media) => {
            editCatalogs((now) => addToLibrary(now, [media.src]));
            if (media.sound) keptSound.current.add(media.src);
            add([media]);
          }}
          onClose={() => setClips([])}
        />
      )}
      <TagsWindow sources={joining?.sources ?? []} onClose={() => setJoining(null)} onAdd={join} />
      <NewProject
        place={naming}
        onClose={() => setNaming(null)}
        onAdd={(title, place) => {
          const id = newId(
            title,
            list.map((each) => each.id),
          );
          editInOneStep((now) => ({
            ...now,
            projects: {
              ...now.projects,
              projects: grouped([...now.projects.projects, newProject(id, title, place)]),
            },
          }));
          show(id);
        }}
      />
    </Stack>
  );
}

type Photos = Catalogs["photography"]["photos"];

/** What the project `id` holds, or Photography. */
function listOf(catalogs: Catalogs, id: string): (Item | Photos[number])[] {
  if (id === PHOTOGRAPHY) return catalogs.photography.photos;
  const project = catalogs.projects.projects.find((each) => each.id === id);
  return project ? contentsOf(project) : [];
}

const editPhotos = (now: Catalogs, change: (photos: Photos) => Photos): Catalogs => ({
  ...now,
  photography: { ...now.photography, photos: change(now.photography.photos) },
});

const isBlank = (item?: Item) =>
  item?.kind === "text" && !item.html.replace(/<[^>]*>|&nbsp;/g, "").trim();

/** What the open project's videos take on disk together, 0 until measured. */
function useVideoBytes(project?: Project): number {
  const [bytes, setBytes] = useState(0);
  const sources = (project?.media ?? []).flatMap((item) =>
    item.kind === "video" ? [item.src] : [],
  );
  const key = JSON.stringify(sources);
  useEffect(() => {
    let stopped = false;
    void window.portfolio["media.videoBytes"](JSON.parse(key) as string[]).then((result) => {
      if (!stopped && result.ok) setBytes(result.value);
    });
    return () => {
      stopped = true;
    };
  }, [key]);
  return bytes;
}
