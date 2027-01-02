import { describe, expect, it } from "vitest";
import type { Catalogs } from "../../backend/api/api";
import { deriveLibrary } from "../../shared/library";
import {
  addFiles,
  contentsOf,
  follow,
  insertItems,
  landing,
  moveContents,
  moveFromPhotography,
  moveToPhotography,
  removeContents,
  reorder,
  toPhotographyProblem,
  withContents,
} from "./contents";
import { newProject, type Project } from "./media";

const about = (src: string) => `about ${src}`;
const text = (html: string) => ({ kind: "text" as const, html });
const bolt: Project = {
  ...addFiles(
    newProject("bolt", "Bolt", "main"),
    [{ src: "images/a/1.webp" }, { src: "images/a/2.webp" }, { src: "v.mp4", sound: true }],
    about,
    0,
  ),
  bodyHtml: "<p>Bolt</p>",
};
const art = addFiles(newProject("art", "Art", "archive"), [{ src: "images/b/3.webp" }], about, 0);
const content = {
  photography: { schemaVersion: 1 as const, photoTags: ["Night"], photos: [] },
  projects: { schemaVersion: 1 as const, projects: [bolt, art] },
  home: { schemaVersion: 1 as const, blocks: [] },
};
const catalogs: Catalogs = { ...content, library: deriveLibrary(content) };
/** Each project's contents in order: a text's words, or a file's name. */
const shown = (each: Catalogs) =>
  each.projects.projects.map((project) =>
    contentsOf(project).map((item) =>
      item.kind === "text" ? item.html.replace(/<[^>]+>/g, "") : item.src.split("/").at(-1),
    ),
  );

describe("contents", () => {
  it("holds a first text as the body and any other text among the media", () => {
    const items = contentsOf(bolt);
    expect(items[0]).toEqual(text("<p>Bolt</p>"));

    const later = withContents(bolt, reorder(items, [0], 2));

    expect(later.bodyHtml).toBe("");
    expect(contentsOf(later).map((item) => item.kind)).toEqual(["image", "text", "image", "video"]);
    expect(withContents(later, reorder(contentsOf(later), [1], 0))).toEqual(bolt);
  });

  it("moves several items together, before the item they are dropped on", () => {
    expect(reorder(["a", "b", "c", "d", "e"], [1, 3], 5)).toEqual(["a", "c", "e", "b", "d"]);
    expect(reorder(["a", "b", "c", "d", "e"], [1, 3], 0)).toEqual(["b", "d", "a", "c", "e"]);
    expect(landing([1, 3], 5)).toBe(3);
  });

  it("gives a project without a picture its first photo", () => {
    const empty = newProject("new", "New", "main");
    expect(insertItems(empty, contentsOf(bolt).slice(2), 0).cover).toBe("images/a/2.webp");
    expect(insertItems(art, contentsOf(bolt), 0).cover).toBe("images/b/3.webp");
  });
});

describe("moving between projects", () => {
  it("takes a text and photos along in order, and moves their files' page", () => {
    const moved = moveContents(catalogs, "bolt", [0, 2], "art", 0);

    expect(shown(moved)).toEqual([
      ["1.webp", "v.mp4"],
      ["Bolt", "2.webp", "3.webp"],
    ]);
    const pages = Object.fromEntries(moved.library.items.map((item) => [item.src, item.pages]));
    expect(pages["images/a/2.webp"]).toEqual(["archive"]);
    expect(pages["images/a/1.webp"]).toEqual(["engineering"]);
  });

  // A photo that comes back must be the same photo: caption, crop and all.
  it("restores everything when the items move back", () => {
    const captioned = structuredClone(catalogs);
    Object.assign(captioned.projects.projects[0].media[1], {
      caption: "Second",
      credit: "Me",
      position: "10% 20%",
      prominence: "low",
    });
    const there = moveContents(captioned, "bolt", [2], "art", 1);

    expect(there.projects.projects[1].media[1]).toMatchObject({
      caption: "Second",
      position: "10% 20%",
      id: "art-media-02",
    });
    expect(moveContents(there, "art", [1], "bolt", 2)).toEqual({
      ...captioned,
      projects: {
        ...captioned.projects,
        projects: captioned.projects.projects.map((project) => ({
          ...project,
          media: project.media.map((item) =>
            "caption" in item && item.caption ? { ...item, id: "bolt-media-04" } : item,
          ),
        })),
      },
    });
  });

  it("removes items and leaves their files in the Library", () => {
    const removed = removeContents(catalogs, "bolt", [0, 1]);

    expect(shown(removed)[0]).toEqual(["2.webp", "v.mp4"]);
    expect(removed.library.items.map((item) => item.src)).toContain("images/a/1.webp");
  });
});

describe("Photography", () => {
  const measured = { "images/a/2.webp": { width: 4, height: 3, version: "x" } };

  it("takes photos only", () => {
    expect(toPhotographyProblem(catalogs, contentsOf(bolt).slice(0, 2))).toMatch(/photos only/);
    expect(toPhotographyProblem(catalogs, contentsOf(bolt).slice(3))).toMatch(/photos only/);
    expect(toPhotographyProblem(catalogs, contentsOf(bolt).slice(1, 3))).toBeNull();
  });

  it("keeps the caption and the crop while the photo is there, for its way back", () => {
    const captioned = structuredClone(catalogs);
    const crop = { cropMode: "square", displayRatio: 1, position: "10% 20%", variant: "crop" };
    Object.assign(captioned.projects.projects[0].media[1], {
      ...{ caption: "Second", credit: "Me" },
      ...crop,
    });
    const before = structuredClone(captioned.projects.projects[0].media[1]);
    const there = moveToPhotography(captioned, "bolt", [2], measured, ["Night"]);

    expect(shown(there)[0]).toEqual(["Bolt", "1.webp", "v.mp4"]);
    expect(there.photography.photos).toMatchObject([
      { file: "2.webp", alt: "about images/a/2.webp", tags: ["Night"], caption: "Second" },
    ]);
    expect(there.photography.photos[0].projectCrop).toEqual(crop);
    expect(there.library.items.find((item) => item.src === "images/a/2.webp")?.pages).toEqual([
      "photography",
    ]);

    const back = moveFromPhotography(there, ["2.webp"], "art", 0);
    expect(back.photography.photos).toEqual([]);
    expect(back.projects.projects[1].media[0]).toEqual({ ...before, id: undefined });
    expect(back.library.items.find((item) => item.src === "images/a/2.webp")?.pages).toEqual([
      "archive",
    ]);
  });
});

describe("follow", () => {
  const [words, first, second, video] = contentsOf(bolt);

  // An open editor writes to the place it holds, so a wrong place would change another item.
  it.each([
    { name: "moved", after: [words, second, first, video], index: 1, to: 2 },
    { name: "behind an item that left", after: [words, second, video], index: 2, to: 1 },
    { name: "a first text, made anew", after: [first, text("<p>Bolt</p>")], index: 0, to: 1 },
    {
      name: "edited in its place",
      after: [words, { ...first, caption: "New" }, second, video],
      index: 1,
      to: 1,
    },
    { name: "gone", after: [words, second, video], index: 1, to: undefined },
    { name: "gone, with another at its place", after: [words, second, video, text("x")], index: 1 },
  ])("finds an item: $name", ({ after, index, to }) => {
    expect(follow([words, first, second, video], after, index)).toBe(to);
  });

  it("does not take a text for another that reads the same", () => {
    const same = () => text("<p>Same</p>");
    // Undoing an edit makes the last text read like the first one.
    expect(follow([same(), first, text("<p>Edited</p>")], [same(), first, same()], 2)).toBe(2);
    // Undoing an added text leaves the first one, which reads the same.
    expect(follow([same(), first, same()], [same(), first], 2)).toBeUndefined();
  });
});
