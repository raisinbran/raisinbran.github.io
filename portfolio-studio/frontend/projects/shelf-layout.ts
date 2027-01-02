export const SHELF_GAP = 7;
export const GROUP_GAP = 18;
const WIDEST = 110;
/** A bookmark narrower than this no longer holds a title that can be read. */
const NARROWEST = 88;

export interface ShelfLayout {
  rows: number;
  /** Bookmarks beside each other in the Main and the Archive group. */
  columns: { main: number; archive: number };
  width: number;
  height: number;
}

/** Fits every bookmark into `width` pixels without scrolling, in as few rows as titles allow. */
export function shelfLayout(width: number, main: number, archive: number): ShelfLayout {
  for (let rows = 1; ; rows++) {
    // An empty group keeps room for one bookmark, so something can be dropped there.
    const columns = {
      main: Math.max(1, Math.ceil(main / rows)),
      archive: Math.max(1, Math.ceil(archive / rows)),
    };
    const across = columns.main + 1 + columns.archive;
    const gaps = 2 * GROUP_GAP + (across - 3) * SHELF_GAP;
    const fit = Math.floor((width - gaps) / across);
    if (fit >= NARROWEST || across === 3)
      return {
        rows,
        columns,
        width: Math.max(1, Math.min(WIDEST, fit)),
        height: rows === 1 ? 78 : 58,
      };
  }
}
