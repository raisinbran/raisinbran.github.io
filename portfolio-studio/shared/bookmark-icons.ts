/**
 * The small icons on a phone's bookmarks, drawn for this site: lines on a 24 by 24 grid. css/home.css
 * sets their color, size and line width.
 */
export const BOOKMARK_ICONS = {
  train:
    '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4M9 14h.01M15 14h.01"/>',
  plane: '<path d="M12 3v18M3 14l9-5 9 5M8 20l4-3 4 3"/>',
  filter: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
  fruit: '<circle cx="12" cy="14" r="7"/><path d="M12 7c0-3 2-4 5-4 0 3-2 4-5 4z"/>',
  outlet: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9.5v5M14.5 9.5v5"/>',
  thermometer: '<path d="M10 5a2 2 0 0 1 4 0v8.5a4.5 4.5 0 1 1-4 0zM12 10v7"/>',
  hat: '<path d="M2.5 16c2 4.5 17 4.5 19 0-2 1-3 1-5 1 0-6-1.5-11-4.5-11s-4.5 5-4.5 11c-2 0-3 0-5-1z"/>',
  mug: '<path d="M4 6h12v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM16 8.5h1.5a3 3 0 0 1 0 6H16"/>',
  wrench:
    '<path d="M20.3 7.2a5.3 5.3 0 0 1-7 6.2L7.2 19.5a2.2 2.2 0 0 1-3.1-3.1l6.1-6.1a5.3 5.3 0 0 1 6.2-7L13.2 6.5l.6 3.3 3.3.6z"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.4"/>',
  brush:
    '<path d="M20.5 3.5 11 13M11 13a3.5 3.5 0 0 0-5.5 3c0 2-1 3-2.5 3.5 3 2 8.5 1.5 9.5-2.5a3.5 3.5 0 0 0-1.5-4z"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/>',
  box: '<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>',
} as const;

export type BookmarkIcon = keyof typeof BOOKMARK_ICONS;
export const BOOKMARK_ICON_NAMES = Object.keys(BOOKMARK_ICONS) as [BookmarkIcon, ...BookmarkIcon[]];

/** A project without an icon of its own gets the one for its kind of work. */
export const defaultIcon = (place: "main" | "archive"): BookmarkIcon =>
  place === "archive" ? "box" : "wrench";
