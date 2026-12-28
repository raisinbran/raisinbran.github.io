import { expect, it } from "vitest";
import { bookmarkPicture, editBookmark } from "./bookmark";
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
