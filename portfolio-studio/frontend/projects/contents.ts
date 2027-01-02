import type { Catalogs, ImportedMedia } from "../../backend/api/api";
import {
  hasKeptSound,
  isVideo,
  joinPhotography,
  leavePhotography,
  photographyProblem,
  photoSrc,
  PLACE_PAGE,
  repairLibrary,
} from "../../shared/library";
import { filesOf, leavePage, newMediaId, type Item, type Media, type Project } from "./media";

type Photo = Catalogs["photography"]["photos"][number];
/** What the site needs to know about an image that joins Photography. */
export type Measured = Record<string, { width: number; height: number; version: string }>;

/** A project's texts, photos and videos in page order. The catalog holds a first text as `bodyHtml`. */
export const contentsOf = ({ bodyHtml, media }: Project): Item[] =>
  bodyHtml ? [{ kind: "text", html: bodyHtml }, ...media] : media;

export function withContents(project: Project, items: Item[]): Project {
  const [first, ...rest] = items;
  return first?.kind === "text"
    ? { ...project, bodyHtml: first.html, media: rest }
    : { ...project, bodyHtml: "", media: items };
}

const isPicked = (indexes: number[]) => (_: unknown, at: number) => indexes.includes(at);
const isLeft = (indexes: number[]) => (_: unknown, at: number) => !indexes.includes(at);

/** Where the items land when `indexes` leave the list and join again before the item now at `at`. */
export const landing = (indexes: number[], at: number): number =>
  at - indexes.filter((index) => index < at).length;

/** Moves items inside one list, together and in their order. */
export function reorder<T>(items: T[], indexes: number[], at: number): T[] {
  const left = items.filter(isLeft(indexes));
  left.splice(landing(indexes, at), 0, ...items.filter(isPicked(indexes)));
  return left;
}

/**
 * Where the item of `before` at `index` is in `after`, one undo or redo later: moved, or in its place,
 * edited or not. Undefined when it left the list, or when two texts read the same and either may be it.
 */
export function follow<T>(before: T[], after: T[], index: number): number | undefined {
  const moved = after.indexOf(before[index]);
  if (moved >= 0) return moved;
  // A project's first text is a new object each time, so what is left compares by its content.
  const content = JSON.stringify(before[index]);
  const inPlace = before.every(
    (item, at) => at === index || JSON.stringify(item) === JSON.stringify(after[at]),
  );
  if (inPlace && before.length === after.length) return index;
  const alike = (items: T[]) =>
    items.flatMap((item, at) => (JSON.stringify(item) === content ? [at] : []));
  const found = alike(after);
  return found.length === 1 && alike(before).length === 1 ? found[0] : undefined;
}

/** Adds items to a project at `at`. A project without a picture gets the first added photo as its own. */
export function insertItems(project: Project, items: Item[], at: number): Project {
  const added = items.reduce<{ project: Project; items: Item[] }>(
    (current, item) => {
      // Two items of one project must not share an id, so an item gets a new one where it lands.
      const next =
        item.kind !== "text" && item.id ? { ...item, id: newMediaId(current.project) } : item;
      return {
        project: { ...current.project, media: [...current.project.media, next] },
        items: [...current.items, next],
      };
    },
    { project, items: [] },
  ).items;
  const next = withContents(project, contentsOf(project).toSpliced(at, 0, ...added));
  const photo = items.find((item): item is Media => item.kind === "image");
  return next.cover || !photo ? next : { ...next, cover: photo.src };
}

/** A file that joins a project, and whether a video keeps its sound there. */
export type Added = Pick<ImportedMedia, "src" | "sound">;

/** A file the Library has. Its sound is as another project shows it, because its path does not tell. */
export const fromLibrary = (catalogs: Catalogs | null, src: string): Added =>
  hasKeptSound(catalogs, src) ? { src, sound: true } : { src };

/** Adds files at `at`, each with the description the Library has for it. */
export const addFiles = (
  project: Project,
  files: Added[],
  describe: (src: string) => string,
  at: number,
): Project =>
  insertItems(
    project,
    files.map(({ src, sound }) => ({
      id: newMediaId(project),
      kind: isVideo(src) ? "video" : "image",
      src,
      alt: describe(src),
      caption: "",
      credit: "",
      ...(sound ? { sound } : {}),
    })),
    at,
  );

export const editProject = (
  catalogs: Catalogs,
  id: string,
  change: (project: Project) => Project,
) => ({
  ...catalogs,
  projects: {
    ...catalogs.projects,
    projects: catalogs.projects.projects.map((project) =>
      project.id === id ? change(project) : project,
    ),
  },
});

const projectOf = (catalogs: Catalogs, id: string) =>
  catalogs.projects.projects.find((project) => project.id === id);

/**
 * Moves the items at `indexes` of one project before the item at `at` of another, or of the same one.
 * Everything set on an item goes along. Its file stays where it is on disk.
 */
export function moveContents(
  catalogs: Catalogs,
  from: string,
  indexes: number[],
  to: string,
  at: number,
): Catalogs {
  if (from === to)
    return editProject(catalogs, from, (project) =>
      withContents(project, reorder(contentsOf(project), indexes, at)),
    );
  const source = projectOf(catalogs, from);
  if (!source || !projectOf(catalogs, to)) return catalogs;
  const moving = contentsOf(source).filter(isPicked(indexes));
  const left = removeContents(catalogs, from, indexes);
  return leavePage(
    editProject(left, to, (project) => insertItems(project, moving, at)),
    filesOf(moving),
    PLACE_PAGE[source.place],
  );
}

/** Takes items out of a project; the files stay in the Library. */
export const removeContents = (catalogs: Catalogs, from: string, indexes: number[]): Catalogs =>
  editProject(catalogs, from, (project) =>
    withContents(project, contentsOf(project).filter(isLeft(indexes))),
  );

/** Why these items cannot move to Photography, or null when they can. */
export function toPhotographyProblem(catalogs: Catalogs, items: Item[]): string | null {
  if (items.some((item) => item.kind !== "image" || isVideo(item.src)))
    return "Photography shows photos only";
  const sources = (items as Media[]).map((item) => item.src);
  if (new Set(sources).size !== sources.length) return "The same photo is selected twice";
  return sources.map((src) => photographyProblem(catalogs, src)).find(Boolean) ?? null;
}

/** The crop that an item has in its project, as Photography keeps it. */
function cropOf({ cropMode, displayRatio, position, variant }: Media): Pick<Photo, "projectCrop"> {
  const set = Object.entries({ cropMode, displayRatio, position, variant }).filter(
    ([, value]) => value !== undefined,
  );
  return set.length ? { projectCrop: Object.fromEntries(set) } : {};
}

/**
 * Moves photos from a project to the end of Photography. Photography shows no captions, credits or
 * project crops, so the photo keeps them for a move back.
 */
export function moveToPhotography(
  catalogs: Catalogs,
  from: string,
  indexes: number[],
  measured: Measured,
  tags: string[],
): Catalogs {
  const source = projectOf(catalogs, from);
  if (!source) return catalogs;
  const moving = contentsOf(source).filter(isPicked(indexes));
  if (!tags.length || toPhotographyProblem(catalogs, moving)) return catalogs;
  const joined = (moving as Media[]).reduce((current, item) => {
    const next = joinPhotography(current, item.src, measured[item.src], tags);
    return {
      ...next,
      photography: {
        ...next.photography,
        photos: next.photography.photos.map((photo) =>
          photoSrc(photo) !== item.src
            ? photo
            : {
                ...photo,
                displayPriority: item.prominence ?? "normal",
                ...(item.caption ? { caption: item.caption } : {}),
                ...(item.credit ? { credit: item.credit } : {}),
                ...cropOf(item),
              },
        ),
      },
    };
  }, catalogs);
  return leavePage(
    removeContents(joined, from, indexes),
    filesOf(moving),
    PLACE_PAGE[source.place],
  );
}

const itemOf = (photo: Photo): Media => ({
  kind: "image",
  src: photoSrc(photo),
  alt: photo.alt,
  caption: photo.caption ?? "",
  credit: photo.credit ?? "",
  ...photo.projectCrop,
  ...(photo.displayPriority === "normal" ? {} : { prominence: photo.displayPriority }),
});

/** Moves photos, named by their catalog keys, from Photography into a project. */
export function moveFromPhotography(
  catalogs: Catalogs,
  files: string[],
  to: string,
  at: number,
): Catalogs {
  const photos = catalogs.photography.photos.filter((photo) => files.includes(photo.file));
  if (!projectOf(catalogs, to)) return catalogs;
  // Joining first keeps the description on a use, so the Library does not need a copy of it.
  const joined = editProject(catalogs, to, (project) =>
    insertItems(project, photos.map(itemOf), at),
  );
  const left = photos.reduce(
    (current, photo) => leavePhotography(current, photoSrc(photo)),
    joined,
  );
  return { ...left, library: repairLibrary(left.library, left) };
}
