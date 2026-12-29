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
