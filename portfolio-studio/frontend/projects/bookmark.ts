import type { BookmarkIcon } from "../../shared/bookmark-icons";
import type { Project } from "./media";

type Bookmark = NonNullable<Project["bookmark"]>;

/** Changes some of a project's bookmark. A blank field goes away, so the project's own shows again. */
export function editBookmark(project: Project, values: Partial<Bookmark>): Project {
  const { bookmark, ...rest } = project;
  const kept = Object.fromEntries(
    Object.entries({ ...bookmark, ...values }).filter(([, value]) => value),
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
 * How many letters the narrowest bookmark still shows whole, measured on the Home page with 60 made-up
 * titles of each length, from 721 px wide up. An archive bookmark is narrower and lower, so it holds less.
 */
export const TITLE_LIMIT = { main: 44, archive: 24 };
export const SUBTITLE_LIMIT = 28;
