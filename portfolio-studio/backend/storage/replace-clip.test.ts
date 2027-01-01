import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hasKeptSound } from "../../shared/library";
import { loadPortfolio, savePortfolio, TEMPORARY_SUFFIX } from "./portfolio";
import { replaceClip } from "./replace-clip";
import { copyRepository, COPY_TIMEOUT_MS, hashFiles } from "./test-folder";

let folder: string;
let chosen: string;
let trashed: string[];
const inSite = (src: string) => path.join(folder, src);
const trash = async (file: string) => {
  trashed.push(readFileSync(file, "utf8"));
  rmSync(file);
};
const version = (extension: string) => {
  const file = path.join(chosen, `smaller.${extension}`);
  writeFileSync(file, "smaller");
  return file;
};

/** The first video of the site, holding known bytes. */
async function firstVideo() {
  const view = await loadPortfolio(folder);
  const media = view.catalogs.projects.projects.flatMap((project) => project.media);
  const { src } = media.find((item) => item.kind === "video")!;
  writeFileSync(inSite(src), "old video");
  return { view, src };
}

beforeEach(() => {
  folder = copyRepository({ legacy: false });
  chosen = mkdtempSync(path.join(os.tmpdir(), "studio-chosen-"));
  trashed = [];
}, COPY_TIMEOUT_MS);
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
  rmSync(chosen, { recursive: true, force: true });
}, COPY_TIMEOUT_MS);

describe("replaceClip", () => {
  it("replaces the file at its own path, trashes the old one and changes nothing else", async () => {
    const { view, src } = await firstVideo();
    const before = hashFiles(folder);

    const result = await replaceClip(folder, view.revision, src, version("mp4"), false, trash);

    expect(result).toMatchObject({ ok: true, value: { view: { revision: view.revision } } });
    expect(readFileSync(inSite(src), "utf8")).toBe("smaller");
    expect(trashed).toEqual(["old video"]);
    const after = hashFiles(folder);
    expect({ ...after, [src]: "" }).toEqual({ ...before, [src]: "" });
  });

  it("saves kept sound on the page, and takes it off again", async () => {
    const { view, src } = await firstVideo();

    const loud = await replaceClip(folder, view.revision, src, version("mp4"), true, trash);
    if (!loud.ok) throw new Error(loud.error.message);
    expect(hasKeptSound(loud.value.view.catalogs, src)).toBe(true);
    const page = () => readFileSync(inSite("engineeringdesign.html"), "utf8");
    expect(page()).toContain("data-sound");

    const { revision } = loud.value.view;
    const silent = await replaceClip(folder, revision, src, version("mp4"), false, trash);
    expect(silent.ok).toBe(true);
    expect(page()).not.toContain("data-sound");
    expect((await loadPortfolio(folder)).catalogs).toEqual(view.catalogs);
  });

  // The page would otherwise point at a file that is no longer there.
  it("repoints every use of a .webm that became an .mp4, without replacing another file", async () => {
    const { view, src } = await firstVideo();
    const webm = src.replace(/\.mp4$/, ".webm");
    renameSync(inSite(src), inSite(webm));
    writeFileSync(inSite(src), "someone else's");
    const catalogs = JSON.parse(JSON.stringify(view.catalogs).replaceAll(src, webm));
    const saved = await savePortfolio(folder, view.revision, catalogs);
    if (!saved.ok) throw new Error(saved.error.message);

    const { revision } = saved.value;
    const result = await replaceClip(folder, revision, webm, version("mp4"), false, trash);

    if (!result.ok) throw new Error(result.error.message);
    const next = src.replace(/\.mp4$/, "-2.mp4");
    expect(readFileSync(inSite(next), "utf8")).toBe("smaller");
    expect(readFileSync(inSite(src), "utf8")).toBe("someone else's");
    expect(existsSync(inSite(webm))).toBe(false);
    expect(JSON.stringify(result.value.view.catalogs)).toContain(next);
    expect(JSON.stringify(result.value.view.catalogs)).not.toContain(webm);
  });

  it("changes nothing when the catalogs changed outside, or the Trash refuses the file", async () => {
    const { view, src } = await firstVideo();
    const before = hashFiles(folder);
    const stale = { ...view.revision, "data/projects-catalog.json": "other" };
    const refuse = () => Promise.reject(new Error("no Trash here"));

    for (const extension of ["mp4", "webm"])
      expect(await replaceClip(folder, stale, src, version(extension), true, trash)).toMatchObject({
        ok: false,
        error: { code: "changed-outside" },
      });
    expect(
      await replaceClip(folder, view.revision, src, version("mp4"), true, refuse),
    ).toMatchObject({ ok: false, error: { message: expect.stringContaining("was kept") } });

    expect(hashFiles(folder)).toEqual(before);
    expect(readdirSync(path.dirname(inSite(src))).join()).not.toContain("tmp");
  });

  // The old file is already in the Trash by then, so the page would point at nothing.
  it("puts the old video back when the new one cannot take its place", async () => {
    const { view, src } = await firstVideo();
    const before = hashFiles(folder);
    const folderOf = path.dirname(inSite(src));
    const trashAndLoseTheNewFile = async (file: string) => {
      await trash(file);
      for (const name of readdirSync(folderOf))
        if (name.endsWith(TEMPORARY_SUFFIX)) rmSync(path.join(folderOf, name));
    };

    const result = await replaceClip(
      folder,
      view.revision,
      src,
      version("mp4"),
      true,
      trashAndLoseTheNewFile,
    );

    expect(result).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("could not be replaced, so it was kept") },
    });
    expect(trashed).toEqual(["old video"]);
    expect(hashFiles(folder)).toEqual(before);
    expect((await loadPortfolio(folder)).catalogs).toEqual(view.catalogs);
  });

  // Such a file is the owner's own; only copies made by the replacement may be cleaned up.
  it("leaves a file that is named like its own copy alone, whether it works or fails", async () => {
    const { view, src } = await firstVideo();
    const own = `${inSite(src)}.old`;
    writeFileSync(own, "the owner's own copy");
    const refuse = async () => {
      throw new Error("no Trash");
    };

    const failed = await replaceClip(folder, view.revision, src, version("mp4"), false, refuse);
    expect(failed.ok).toBe(false);
    expect(readFileSync(own, "utf8")).toBe("the owner's own copy");

    const { revision } = await loadPortfolio(folder);
    const done = await replaceClip(folder, revision, src, version("mp4"), false, trash);
    expect(done.ok).toBe(true);
    expect(readFileSync(own, "utf8")).toBe("the owner's own copy");
    const beside = readdirSync(path.dirname(own)).filter((name) => name.endsWith(".old"));
    expect(beside).toEqual([path.basename(own)]);
  });

  it("refuses a path that is not a video of the site", async () => {
    const { view } = await firstVideo();
    for (const src of ["data/media-catalog.json", "video/../index.html", "video/none.mp4"])
      expect((await replaceClip(folder, view.revision, src, version("mp4"), false, trash)).ok).toBe(
        false,
      );
    expect(trashed).toEqual([]);
  });
}, 60_000);
