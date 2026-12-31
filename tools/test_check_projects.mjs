import assert from "node:assert/strict";
import { test } from "node:test";
import { projectProblems } from "./check_projects.mjs";

const full = {
  id: "a",
  visible: true,
  title: "Bridge",
  heading: "",
  context: "",
  bodyHtml: "<p>Built in 2020.</p>",
  cover: "images/a.jpg",
  media: [],
};
const problems = (change, exists = () => true) =>
  projectProblems({ projects: [{ ...full, ...change }] }, exists);

test("accepts text without photos, and photos without text", () => {
  assert.deepEqual(problems({}), []);
  assert.deepEqual(
    problems({ bodyHtml: "", media: [{ kind: "image", src: "images/b.jpg", caption: "" }] }),
    [],
  );
  assert.deepEqual(problems({ bodyHtml: "", media: [{ kind: "text", html: "<p>Hi</p>" }] }), []);
});

test("refuses an Active project with nothing in it, and leaves an inactive one alone", () => {
  const blank = { bodyHtml: "<p>\u200b<br>&nbsp;</p>", cover: "" };
  assert.deepEqual(problems(blank), [
    "Bridge: has no bookmark picture",
    "Bridge: has no text, photo or video",
  ]);
  assert.deepEqual(problems({ ...blank, visible: false }), []);
});

test("refuses placeholder text and missing files", () => {
  assert.deepEqual(problems({ context: "[your role]" }), [
    'Bridge: still has the placeholder "[your role]"',
  ]);
  assert.deepEqual(problems({ bodyHtml: "<p>Year: TBD</p>" }), [
    'Bridge: still has the placeholder "TBD"',
  ]);
  assert.deepEqual(problems({}, () => false), ["Bridge: names a missing file, images/a.jpg"]);
});

test("refuses a blank title, even when the bookmark has its own", () => {
  const bookmark = { title: "Bridge" };
  for (const title of ["", "  ", "\u200b"])
    assert.deepEqual(problems({ title, bookmark }), ["a: has no title"]);
  assert.deepEqual(problems({ bookmark: { title: " " } }), ["Bridge: has a blank bookmark title"]);
  assert.deepEqual(problems({ bookmark }), []);
});

test("refuses a missing cover or video poster behind the bookmark's own picture", () => {
  const bookmark = { image: "images/b.jpg" };
  const clip = { kind: "video", src: "images/c.mp4", poster: "images/c.jpg" };
  assert.deepEqual(
    problems({ bookmark, media: [clip] }, (file) => file === "images/b.jpg" || file === clip.src),
    [
      "Bridge: names a missing file, images/a.jpg",
      "Bridge: names a missing file, images/c.jpg",
    ],
  );
});
