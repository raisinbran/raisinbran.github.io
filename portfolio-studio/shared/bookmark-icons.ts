/**
 * The small icons on a phone's bookmarks, drawn for this site: lines on a 24 by 24 grid. css/home.css
 * sets their color, size and line width.
 */
export const BOOKMARK_ICONS = {
  train:
    '<rect x="5" y="2.6" width="14" height="10.9" rx="2.6"/><path d="M5 8.5h14M12 3v5"/><path d="M8.5 11h.01M15.5 11h.01"/><path d="M10 1.5h4"/><path d="M8.5 15.5 5 22.5M15.5 15.5l3.5 7"/><path d="M5 17.5h14M3.5 21h17" stroke-width="1.5"/>',
  car: '<path d="M5 17H2.5v-4.5L6 11l2.5-4.5h7L19 11l2.5 1.5V17H19M9.5 17h5M6 11h13"/><circle cx="7.2" cy="17" r="2.2"/><circle cx="16.8" cy="17" r="2.2"/>',
  peeler:
    '<rect x="6.2" y="1.5" width="11.6" height="4" rx="1" stroke-width="1.7"/><path d="M3.8 3.5C3.5 8.8 7 11.5 10.2 12.5M20.2 3.5c.3 5.3-3.2 8-6.4 9" stroke-width="2.2"/><path d="M4 3.5h2M18 3.5h2" stroke-width="1.7"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M9.2 11.5h5.6l.9 8a3.7 3.7 0 0 1-7.4 0zM12 18a1.5 1.5 0 1 0 .01 0z"/>',
  outlet:
    '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 8v3.5M15 8v3.5M10.5 17v-.5a1.5 1.5 0 0 1 3 0v.5z"/>',
  mask: '<path d="M5.5 7.5 12 6l6.5 1.5v6.5c0 2-3.5 4-6.5 4s-6.5-2-6.5-4zM5.5 9C3 8 1.5 9 2 11s2 3 3.5 3M18.5 9c2.5-1 4 0 3.5 2s-2 3-3.5 3M9 11h6M9 14h6"/>',
  hat: '<path d="M8 15.5C8 9 9 4.5 12 4.5s4 4.5 4 11"/><path d="M8 13c-3.5.5-6 1.5-6 3 0 2 4.5 3.5 10 3.5s10-1.5 10-3.5c0-1.5-2.5-2.5-6-3"/>',
  clip: '<path d="M9 10.8H4.2L2.7 21h18.6l-1.5-10.2H15"/><path d="M6.8 17 10.2 8.8C7.3 6.8 7.8 2 12 2s4.7 4.8 1.8 6.8L17.2 17"/>',
  camera:
    '<path d="M6 7h.8c.5 0 .9-.2 1.2-.6L9.2 4.9c.4-.5 1-.9 1.7-.9h2.2c.7 0 1.3.4 1.7.9L16 6.4c.3.4.7.6 1.2.6h.8a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-5a4 4 0 0 1 4-4z"/><circle cx="12" cy="13.2" r="3.5"/>',
  brush:
    '<g transform="rotate(45 12 12)"><path d="M12-1.5v10" stroke-width="3"/><path fill="currentColor" d="M9.5 12.5h5c1.2 1.4 1.9 2.9 1.9 4.5 0 3.3-2.5 5-4.4 7.5-1.9-2.5-4.4-4.2-4.4-7.5 0-1.6.7-3.1 1.9-4.5z" stroke-width="1.5"/></g>',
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
