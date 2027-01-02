import type { BookmarkIcon } from "../../shared/bookmark-icons";
import type { Project } from "./media";

type Bookmark = NonNullable<Project["bookmark"]>;

/**
 * Changes some of a project's bookmark. A blank field, spaces only included, goes away, so the
 * project's own shows again; the site would otherwise show the spaces.
 */
export function editBookmark(project: Project, values: Partial<Bookmark>): Project {
  const { bookmark, ...rest } = project;
  const kept = Object.fromEntries(
    Object.entries({ ...bookmark, ...values }).filter(([, value]) =>
      typeof value === "string" ? value.trim() : value,
    ),
  ) as Bookmark;
  // Written in the catalog's own field order, which saving uses too.
  return Object.keys(kept).length ? { ...rest, bookmark: kept } : rest;
}

/**
 * Gives the project another picture, centered, because the last crop says nothing about it. A project
 * without a cover gets it as its cover too, which the older pages still show.
 */
export const choosePicture = (project: Project, src: string): Project =>
  editBookmark(project.cover ? project : { ...project, cover: src }, {
    image: src,
    position: "50% 50%",
  });

/** The bookmark's picture and crop as the Home page shows them. */
export const bookmarkPicture = ({ bookmark, cover, coverPosition }: Project) => ({
  image: bookmark?.image || cover,
  position: bookmark?.position || coverPosition,
});

/** What each icon shows, for screen readers and under the pointer. */
export const ICON_LABELS: Record<BookmarkIcon, string> = {
  train: "Train",
  car: "Car",
  peeler: "Peeler",
  outlet: "Outlet",
  mask: "Surgical mask",
  hat: "Sombrero",
  clip: "Binder clip",
  camera: "Camera",
  brush: "Paintbrush",
  pencil: "Pencil",
  wrench: "Wrench",
  box: "Archive box",
};

/**
 * How many letters the Home page still shows whole while a bookmark is wide or chosen, measured with 40
 * made-up titles of each length on computers and phones. A phone held sideways and the archive hold least.
 */
export const TITLE_LIMIT = 44;
export const SUBTITLE_LIMIT = 28;
