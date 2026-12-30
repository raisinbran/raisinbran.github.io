/**
 * The small icons on a phone's bookmarks, drawn for this site: lines on a 24 by 24 grid. css/home.css
 * sets their color, size and line width.
 */
export const BOOKMARK_ICONS = {
  train:
    '<rect x="5.5" y="1.5" width="13" height="11.5" rx="3"/><path d="M5.5 6.5h13M9 9.7h.01M15 9.7h.01M8.5 15.5 5 22.5M15.5 15.5l3.5 7"/><path d="M5 17.5h14M3.5 21h17" stroke-width="1.5"/>',
  car: '<path d="M5 17H2.5v-4.5L6 11l2.5-4.5h7L19 11l2.5 1.5V17H19M9.5 17h5M6 11h13"/><circle cx="7.2" cy="17" r="2.2"/><circle cx="16.8" cy="17" r="2.2"/>',
  peeler:
    '<path d="M5.5 2.5V7c0 4 6.5 3 6.5 7M18.5 2.5V7c0 4-6.5 3-6.5 7"/><path d="M5.5 4.5h13M5.5 8h13" stroke-width="1.7"/><path d="M12 16v4" stroke-width="4.5"/>',
  outlet:
    '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 8v3.5M15 8v3.5M10.5 17v-.5a1.5 1.5 0 0 1 3 0v.5z"/>',
  mask: '<path d="M5.5 7.5 12 6l6.5 1.5v6.5c0 2-3.5 4-6.5 4s-6.5-2-6.5-4zM5.5 9C3 8 1.5 9 2 11s2 3 3.5 3M18.5 9c2.5-1 4 0 3.5 2s-2 3-3.5 3M9 11h6M9 14h6"/>',
  hat: '<path d="M8 15.5C8 9 9 4.5 12 4.5s4 4.5 4 11"/><path d="M8 13c-3.5.5-6 1.5-6 3 0 2 4.5 3.5 10 3.5s10-1.5 10-3.5c0-1.5-2.5-2.5-6-3"/>',
  clip: '<path d="M3.5 13.5h17l1 7h-19z" fill="currentColor"/><path d="M6.5 13.5 10 9C6.5 7 7.5 2 12 2s5.5 5 2 7l3.5 4.5"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.4"/>',
  brush:
    '<path d="M20.5 3.5 11 13M11 13a3.5 3.5 0 0 0-5.5 3c0 2-1 3-2.5 3.5 3 2 8.5 1.5 9.5-2.5a3.5 3.5 0 0 0-1.5-4z"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4"/>',
  wrench:
    '<path d="M20.3 7.2a5.3 5.3 0 0 1-7 6.2L7.2 19.5a2.2 2.2 0 0 1-3.1-3.1l6.1-6.1a5.3 5.3 0 0 1 6.2-7L13.2 6.5l.6 3.3 3.3.6z"/>',
  box: '<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>',
} as const;

export type BookmarkIcon = keyof typeof BOOKMARK_ICONS;
export const BOOKMARK_ICON_NAMES = Object.keys(BOOKMARK_ICONS) as [BookmarkIcon, ...BookmarkIcon[]];

/** A project without an icon of its own gets the one for its kind of work. */
export const defaultIcon = (place: "main" | "archive"): BookmarkIcon =>
  place === "archive" ? "box" : "wrench";
