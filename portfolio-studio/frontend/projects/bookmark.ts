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

/** The bookmark's picture and crop as the Home page shows them. */
export const bookmarkPicture = ({ bookmark, cover, coverPosition }: Project) => ({
  image: bookmark?.image || cover,
  position: bookmark?.position || coverPosition,
});

interface Size {
  width: number;
  height: number;
}

/**
 * The CSS position after dragging a picture that covers `box` by `x` and `y` pixels. A side that
 * already fits the box exactly has nowhere to go and keeps its value.
 */
export function draggedPosition(
  position: string,
  by: { x: number; y: number },
  box: Size,
  picture: Size,
): string {
  const [left, top] = position.split(" ").map((part) => Number.parseFloat(part) || 0);
  const scale = Math.max(box.width / picture.width, box.height / picture.height);
  const moved = (from: number, pixels: number, hidden: number) =>
    hidden < 1 ? from : Math.max(0, Math.min(100, from - (pixels / hidden) * 100));
  const next = [
    moved(left, by.x, picture.width * scale - box.width),
    moved(top, by.y, picture.height * scale - box.height),
  ];
  return next.map((value) => `${Math.round(value * 10) / 10}%`).join(" ");
}
