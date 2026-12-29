import type { Catalogs } from "../../backend/api/api";
import { descriptionOf, isVideo, usesByFile } from "../../shared/library";

export type FileFilter = "all" | "photos" | "videos" | "unused";

export interface GalleryFile {
  src: string;
  name: string;
  video: boolean;
  /** The picture that stands for it: the image itself, or a video's poster if some project gave it one. */
  still?: string;
  /** The projects and pages that show it. */
  places: string[];
}

interface Choice {
  search: string;
  filter: FileFilter;
  images?: boolean;
}

/** The Library's files that match, the last one added first. */
export function filesToPick(catalogs: Catalogs, { search, filter, images }: Choice): GalleryFile[] {
  const uses = usesByFile(catalogs);
  const posters = new Map(
    catalogs.projects.projects.flatMap(({ media }) =>
      media.flatMap((item) =>
        item.kind === "video" && item.poster ? [[item.src, item.poster] as const] : [],
      ),
    ),
  );
  const query = search.trim().toLowerCase();
  return catalogs.library.items.toReversed().flatMap((item) => {
    const { src } = item;
    const video = isVideo(src);
    const places = [
      ...new Set(
        (uses.get(src) ?? []).map(({ page, where }) =>
          page === "photography" ? "Photography" : page === "home" ? "Home" : where,
        ),
      ),
    ];
    if (video ? images || filter === "photos" : filter === "videos") return [];
    if (filter === "unused" && places.length) return [];
    if (![src, descriptionOf(catalogs, item), ...places].join(" ").toLowerCase().includes(query))
      return [];
    const name = src.slice(src.lastIndexOf("/") + 1);
    return [{ src, name, video, still: video ? posters.get(src) : src, places }];
  });
}

export const usedIn = ({ places }: GalleryFile): string =>
  places.length ? `Used in ${places.join(", ")}` : "Not used yet";

/** Puts imported files in the Library before anything uses them, so that the gallery can show them. */
export const addToLibrary = (catalogs: Catalogs, sources: string[]): Catalogs => {
  const known = new Set(catalogs.library.items.map((item) => item.src));
  const added = sources.filter((src) => !known.has(src)).map((src) => ({ src, pages: [] }));
  return {
    ...catalogs,
    library: { ...catalogs.library, items: [...catalogs.library.items, ...added] },
  };
};
