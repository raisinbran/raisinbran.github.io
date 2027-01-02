import { expect, it } from "vitest";
import { GROUP_GAP, SHELF_GAP, shelfLayout } from "./shelf-layout";

// The owner must see every project at once, whatever the window's size.
it.each([
  { name: "today's projects", width: 1088, main: 7, archive: 2, rows: 1 },
  { name: "twice as many", width: 1088, main: 13, archive: 6, rows: 2 },
  { name: "three times as many", width: 1088, main: 20, archive: 9, rows: 3 },
  { name: "a narrow window", width: 700, main: 7, archive: 2, rows: 2 },
  { name: "none", width: 1088, main: 0, archive: 0, rows: 1 },
])("fits $name in $rows rows", ({ width, main, archive, rows }) => {
  const layout = shelfLayout(width, main, archive);
  const { columns } = layout;
  const across = columns.main + 1 + columns.archive;

  expect(layout.rows).toBe(rows);
  expect(columns.main * rows).toBeGreaterThanOrEqual(main);
  expect(columns.archive * rows).toBeGreaterThanOrEqual(archive);
  expect(across * layout.width + 2 * GROUP_GAP + (across - 3) * SHELF_GAP).toBeLessThanOrEqual(
    width,
  );
});
