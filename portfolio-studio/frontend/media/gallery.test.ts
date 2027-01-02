import { describe, expect, it } from "vitest";
import type { Catalogs } from "../../backend/api/api";
import { deriveLibrary } from "../../shared/library";
import { addFiles } from "../projects/contents";
import { newProject } from "../projects/media";
import { addToLibrary, filesToPick, usedIn } from "./gallery";

const peeler = addFiles(
  newProject("peeler", "Peeler", "main"),
  [{ src: "images/a/clamp.webp" }, { src: "video/spin.mp4" }],
  (src) => (src.includes("clamp") ? "Wooden clamp" : ""),
  0,
);
const content = {
  photography: { schemaVersion: 1 as const, photoTags: [], photos: [] },
  projects: { schemaVersion: 1 as const, projects: [peeler] },
  home: { schemaVersion: 1 as const, blocks: [] },
};
const catalogs: Catalogs = addToLibrary({ ...content, library: deriveLibrary(content) }, [
  "images/a/new.webp",
  "images/a/clamp.webp",
]);
const names = (choice: Partial<Parameters<typeof filesToPick>[1]>) =>
  filesToPick(catalogs, { search: "", filter: "all", ...choice }).map((file) => file.name);

describe("the Add gallery", () => {
  it("shows every file once, a just imported one first", () => {
    expect(names({})).toEqual(["new.webp", "spin.mp4", "clamp.webp"]);
  });

  it.each([
    { choice: { filter: "photos" as const }, expected: ["new.webp", "clamp.webp"] },
    { choice: { filter: "videos" as const }, expected: ["spin.mp4"] },
    { choice: { filter: "unused" as const }, expected: ["new.webp"] },
    { choice: { images: true }, expected: ["new.webp", "clamp.webp"] },
    { choice: { search: "wooden" }, expected: ["clamp.webp"] },
    { choice: { search: "Peeler" }, expected: ["spin.mp4", "clamp.webp"] },
  ])("narrows with $choice", ({ choice, expected }) => {
    expect(names(choice)).toEqual(expected);
  });

  it("says where a file is used", () => {
    const [imported, , clamp] = filesToPick(catalogs, { search: "", filter: "all" });

    expect(usedIn(imported)).toBe("Not used yet");
    expect(usedIn(clamp)).toBe("Used in Peeler");
  });
});
