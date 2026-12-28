import { expect, it } from "vitest";
import { bookmarkPicture, draggedPosition, editBookmark } from "./bookmark";
import { newProject } from "./media";

const bolt = { ...newProject("collapseBolt", "Bolt", "main"), cover: "cover.jpg" };

// A blank field must not reach the catalog, or a save would change files that nobody edited.
it("drops blank fields, and the whole bookmark with the last one", () => {
  const titled = editBookmark(bolt, { title: "Peeler", text: "Jamaica" });
  expect(titled.bookmark).toEqual({ title: "Peeler", text: "Jamaica" });
  expect(editBookmark(titled, { text: "" }).bookmark).toEqual({ title: "Peeler" });
  expect(editBookmark(titled, { title: "", text: "" })).toEqual(bolt);
});

it("shows the cover until the bookmark has a picture of its own", () => {
  expect(bookmarkPicture(bolt)).toEqual({ image: "cover.jpg", position: "50% 50%" });
  const own = editBookmark(bolt, { image: "tall.jpg", position: "10% 0%" });
  expect(bookmarkPicture(own)).toEqual({ image: "tall.jpg", position: "10% 0%" });
});

it("moves the picture with the pointer, and stops at its edges", () => {
  // Covering 100 × 300, a 600 × 300 picture hides 500 px of its width and none of its height.
  const drag = (x: number, y: number) =>
    draggedPosition("50% 20%", { x, y }, { width: 100, height: 300 }, { width: 1200, height: 600 });
  expect(drag(50, 40)).toBe("40% 20%");
  expect(drag(-125, 0)).toBe("75% 20%");
  expect(drag(900, 0)).toBe("0% 20%");
});
