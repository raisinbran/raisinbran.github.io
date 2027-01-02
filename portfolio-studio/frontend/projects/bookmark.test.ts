import { expect, it } from "vitest";
import { bookmarkPicture, choosePicture, editBookmark } from "./bookmark";
import { newProject } from "./media";

const bolt = { ...newProject("collapseBolt", "Bolt", "main"), cover: "cover.jpg" };

// The site's closed bookmarks show a short title that this screen has no field for, so edits must keep it.
it("keeps the short title while the other fields change", () => {
  const short = { ...bolt, bookmark: { shortTitle: "Fruit" } };
  expect(editBookmark(short, { title: "Peeler" }).bookmark).toEqual({
    shortTitle: "Fruit",
    title: "Peeler",
  });
  expect(choosePicture(short, "tall.jpg").bookmark?.shortTitle).toBe("Fruit");
});

// A blank field must not reach the catalog, or a save would change files that nobody edited.
it("drops blank fields, and the whole bookmark with the last one", () => {
  const titled = editBookmark(bolt, { title: "Peeler", text: "Jamaica" });
  expect(titled.bookmark).toEqual({ title: "Peeler", text: "Jamaica" });
  expect(editBookmark(titled, { text: "" }).bookmark).toEqual({ title: "Peeler" });
  expect(editBookmark(titled, { title: "", text: "" })).toEqual(bolt);
});

// The older pages still show the cover, so a choice for the bookmark must not change it.
it("keeps the cover when another picture is chosen, and fills an empty one", () => {
  const own = choosePicture(bolt, "tall.jpg");
  expect([own.cover, bookmarkPicture(own).image]).toEqual(["cover.jpg", "tall.jpg"]);
  expect(choosePicture({ ...bolt, cover: "" }, "tall.jpg").cover).toBe("tall.jpg");
});

it("shows the cover until the bookmark has a picture of its own", () => {
  expect(bookmarkPicture(bolt)).toEqual({ image: "cover.jpg", position: "50% 50%" });
  const own = editBookmark(bolt, { image: "tall.jpg", position: "10% 0%" });
  expect(bookmarkPicture(own)).toEqual({ image: "tall.jpg", position: "10% 0%" });
});

// The closed title is stored beside the title; clearing it makes the site use the title again.
it("keeps the closed title apart from the title, and drops it when blank", () => {
  const short = editBookmark(bolt, { title: "Collapse bolt", shortTitle: "Bolt" });
  expect(short.bookmark).toEqual({ title: "Collapse bolt", shortTitle: "Bolt" });
  expect(editBookmark(short, { shortTitle: "" }).bookmark).toEqual({ title: "Collapse bolt" });
});

// The site prefers any closed title it finds, so spaces alone would draw an empty bookmark.
it("treats a title of spaces only as blank", () => {
  const short = editBookmark(bolt, { title: "Collapse bolt", shortTitle: "Bolt" });
  expect(editBookmark(short, { shortTitle: "   " }).bookmark).toEqual({ title: "Collapse bolt" });
  expect(editBookmark(bolt, { shortTitle: " " })).toEqual(bolt);
});
