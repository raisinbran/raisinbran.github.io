import {
  Button,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useEffect, useState } from "react";
import type { ClipHandle, ImportedMedia } from "../../backend/api/api";
import { CLIP_LIMITS, megabytes } from "../../shared/clips";
import { describeSource, hasKeptSound, PLACE_PAGE } from "../../shared/library";
import { editCatalogs, useEditor } from "../app/editor";
import { EditorColumns } from "../app/EditorColumns";
import { ItemList, ReorderButtons, moveItem, newId, removeItem } from "../app/ItemList";
import { siteImage } from "../app/portfolio";
import { RichText } from "../app/RichText";
import { LibraryPicker } from "../media/LibraryPicker";
import { bookmarkPicture } from "./bookmark";
import { BookmarkEditor } from "./BookmarkEditor";
import { ClipWindow } from "./ClipWindow";
import { MediaEditor } from "./MediaEditor";
import {
  addMedia,
  filesOf,
  grouped,
  mediaKeys,
  moveProject,
  newProject,
  replaceSource,
  shiftProject,
  type Item,
  type Media,
  type Place,
  type Project,
} from "./media";

const PLACE_HEADINGS: Record<Place, string> = {
  main: "Main · Engineering page",
  archive: "Archive · Design page",
};

/** The picture that stands for a project in the list, as on its bookmark. */
function pictureOf(project: Project): string | undefined {
  const { image } = bookmarkPicture(project);
  return image && siteImage(image);
}

interface ProjectsViewProps {
  projects: Project[];
  /** Tells the app which page Preview opens. */
  onPlace: (place: Place) => void;
}

/** One list of every project, grouped by the page that shows it, and the selected one's editor. */
export function ProjectsView({ projects, onPlace }: ProjectsViewProps) {
  const [selected, setSelected] = useState(0);
  const [title, setTitle] = useState("");
  const list = grouped(projects);
  const project = list[selected];
  const change = (next: (all: Project[]) => Project[]) =>
    editCatalogs((catalogs) => ({
      ...catalogs,
      projects: { ...catalogs.projects, projects: next(grouped(catalogs.projects.projects)) },
    }));

  // Reported from the selection itself, which undo, removal and reopening change too.
  const place = project?.place;
  useEffect(() => {
    if (place) onPlace(place);
  }, [place, onPlace]);

  function move(from: number, to: number, place: Place) {
    editCatalogs((catalogs) => moveProject(catalogs, from, to, place));
    setSelected(to);
  }

  function addProject() {
    const id = newId(
      title,
      projects.map((item) => item.id),
    );
    // A new project joins the group of the selected one, at its end.
    const place = project?.place ?? "main";
    const end = list.filter((item) => item.place === "main" || place === "archive").length;
    const added = newProject(id, title.trim(), place);
    change((all) => [...all.slice(0, end), added, ...all.slice(end)]);
    setSelected(end);
    setTitle("");
  }

  return (
    <EditorColumns
      sidebarWidth={340}
      sidebar={
        <Stack gap="xs" pr="xs">
          <Group gap="xs" wrap="nowrap">
            <TextInput
              flex={1}
              placeholder="New project title"
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
            <Button variant="default" disabled={!title.trim()} onClick={addProject}>
              Add
            </Button>
            <ReorderButtons
              noun="project"
              canMove={(direction) => shiftProject(list, selected, direction) !== null}
              onMove={(direction) => {
                const next = shiftProject(list, selected, direction);
                if (next) move(selected, next.to, next.place);
              }}
            />
          </Group>
          <ItemList
            items={list.map((item, at) => ({
              key: item.id,
              label: item.title,
              image: pictureOf(item),
              badges: item.visible ? [] : [{ label: "Inactive", color: "gray" }],
              heading: list[at - 1]?.place === item.place ? undefined : PLACE_HEADINGS[item.place],
            }))}
            selected={selected}
            onSelect={setSelected}
            // A dragged row joins the group of the row it is dropped on.
            onMove={(from, to) => move(from, to, list[to].place)}
          />
        </Stack>
      }
      details={
        project && (
          <ProjectEditor
            key={project.id}
            project={project}
            onPlace={(place) => {
              const mains = list.filter((item) => item.place === "main").length;
              // The project moves to the edge of the other group nearest its old one.
              move(selected, place === "archive" ? mains - 1 : mains, place);
            }}
            onEdit={(edit) =>
              change((all) => all.map((item, at) => (at === selected ? edit(item) : item)))
            }
            onRemove={() => {
              change((all) => removeItem(all, selected));
              setSelected(Math.max(0, selected - 1));
            }}
          />
        )
      }
    />
  );
}

interface ProjectEditorProps {
  project: Project;
  onPlace: (place: Place) => void;
  onEdit: (change: (project: Project) => Project) => void;
  onRemove: () => void;
}

function ProjectEditor({ project, onPlace, onEdit, onRemove }: ProjectEditorProps) {
  const [selected, setSelected] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);
  const [picking, setPicking] = useState<"add" | "replace" | null>(null);
  const edit = (values: Partial<Project>) => onEdit((current) => ({ ...current, ...values }));
  const editMedia = (change: (items: Item[]) => Item[]) =>
    onEdit((current) => ({ ...current, media: change(current.media) }));
  const editSelected = (change: (item: Media) => Media) =>
    editMedia((items) =>
      items.map((item, at) => (at === selected && item.kind !== "text" ? change(item) : item)),
    );
  const [clips, setClips] = useState<ClipHandle[]>([]);
  const describe = (src: string) => describeSource(useEditor.getState().catalogs, src);
  const fromLibrary = (src: string) =>
    hasKeptSound(useEditor.getState().catalogs, src) ? { src, sound: true as const } : { src };
  const keys = mediaKeys(project.media);
  const media = project.media[selected];

  const videoBytes = useVideoBytes(project);

  function add(files: Pick<ImportedMedia, "src" | "sound">[]) {
    onEdit((current) => addMedia(current, files, describe));
    setSelected(project.media.length);
  }

  async function importFiles() {
    const result = await window.portfolio["media.import"](PLACE_PAGE[project.place], project.id);
    if (!result.ok) return setImportError(result.error.message);
    setImportError(null);
    if (!result.value) return;
    if (result.value.media.length) add(result.value.media);
    setClips(result.value.clips);
  }

  return (
    <Stack flex={1}>
      <Text size="sm" c="dimmed">
        Page anchor: #{project.id}
      </Text>
      <Group align="flex-end">
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            Place
          </Text>
          <SegmentedControl
            data={[
              { value: "main", label: "Main" },
              { value: "archive", label: "Archive" },
            ]}
            value={project.place}
            onChange={(place) => onPlace(place as Place)}
          />
        </Stack>
        <Switch
          label="Active"
          description="Shows on the site; its files stay public either way"
          checked={project.visible}
          onChange={(event) => edit({ visible: event.currentTarget.checked })}
        />
      </Group>
      <Group align="flex-end">
        <TextInput
          w={320}
          label="Title"
          value={project.title}
          onChange={(event) => edit({ title: event.currentTarget.value })}
        />
        <TextInput
          w={320}
          label="Heading"
          value={project.heading}
          onChange={(event) => edit({ heading: event.currentTarget.value })}
        />
        <TextInput
          w={320}
          label="Context"
          description="The line under the heading, such as the employer"
          value={project.context}
          onChange={(event) => edit({ context: event.currentTarget.value })}
        />
      </Group>
      <BookmarkEditor project={project} onEdit={onEdit} />
      <RichText label="Body" value={project.bodyHtml} onChange={(bodyHtml) => edit({ bodyHtml })} />
      <Group justify="space-between">
        <Title order={5}>Media</Title>
        <Group gap="xs">
          <Button variant="default" onClick={() => setPicking("add")}>
            Add from library
          </Button>
          <Button variant="default" onClick={() => void importFiles()}>
            Import files
          </Button>
        </Group>
      </Group>
      <LibraryPicker
        page={PLACE_PAGE[project.place]}
        opened={picking !== null}
        single={picking === "replace"}
        taken={picking === "add" ? filesOf(project.media).map(String) : []}
        onClose={() => setPicking(null)}
        onPick={(sources) => {
          if (picking === "replace")
            editSelected((item) =>
              replaceSource(item, fromLibrary(sources[0]), describe(sources[0])),
            );
          else add(sources.map(fromLibrary));
        }}
      />
      {clips.length > 0 && (
        <ClipWindow clips={clips} onUse={(media) => add([media])} onClose={() => setClips([])} />
      )}
      {videoBytes > CLIP_LIMITS.projectBytes && (
        <Text size="sm" c="orange">
          Videos: {megabytes(videoBytes)} together, over{" "}
          {megabytes(CLIP_LIMITS.projectBytes).replace(".0", "")}
        </Text>
      )}
      {importError && <Text c="red">{importError}</Text>}
      <ItemList
        items={project.media.map((item, at) => {
          if (item.kind === "text") return { key: keys[at], label: "Text" };
          const image = item.kind === "video" ? item.poster : item.src;
          return {
            key: keys[at],
            label: item.caption || item.src || "New media item",
            image: image && siteImage(image),
            badges: item.sound
              ? [{ label: "Sound", color: "gray" }]
              : item.kind === "image" && !item.alt.trim()
                ? [{ label: "No description", color: "yellow" }]
                : [],
          };
        })}
        selected={selected}
        onSelect={setSelected}
        onMove={(from, to) => {
          editMedia((items) => moveItem(items, from, to));
          setSelected(to);
        }}
      />
      {media && media.kind !== "text" && (
        <MediaEditor
          media={media}
          onReplace={() => setPicking("replace")}
          onChange={(values) => editSelected((item) => ({ ...item, ...values }))}
          onRemove={() => {
            editMedia((items) => removeItem(items, selected));
            setSelected(Math.max(0, selected - 1));
          }}
        />
      )}
      <Group>
        <Button color="red" variant="light" onClick={onRemove}>
          Remove project
        </Button>
        <Text size="sm" c="dimmed">
          Removing never deletes the files.
        </Text>
      </Group>
    </Stack>
  );
}

/** What the project's videos take on disk together, 0 until measured. */
function useVideoBytes(project: Project): number {
  const [bytes, setBytes] = useState(0);
  const sources = project.media.flatMap((item) => (item.kind === "video" ? [item.src] : []));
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
