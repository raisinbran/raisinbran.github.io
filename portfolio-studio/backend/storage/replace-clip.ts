import { randomUUID } from "node:crypto";
import { constants, existsSync } from "node:fs";
import { copyFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import type { PhotoChange, Result, Revision } from "../api/api";
import { moveItem, repointUses, setKeptSound } from "../../shared/library";
import { resolveSiteVideo } from "./images";
import { trashUnused, type TrashFile } from "./manage";
import { place } from "./media";
import { loadPortfolio, savePortfolio, TEMPORARY_SUFFIX } from "./portfolio";

/** The file of a video on the site, or null when it is missing or not under `video/`. */
export const siteVideo = (folder: string, src: string): Promise<string | null> =>
  resolveSiteVideo(folder, `portfolio://site/${src.split("/").map(encodeURIComponent).join("/")}`);

/**
 * Puts `file`, a version of the site video `src`, in its place, moves the old one to the Trash and
 * saves whether every use has sound. The path stays the same, unless the format does not: a
 * `.webm` made smaller is an `.mp4`, so its uses then follow it to a new path.
 */
export async function replaceClip(
  folder: string,
  revision: Revision,
  src: string,
  file: string,
  sound: boolean,
  trash: TrashFile,
): Promise<Result<PhotoChange>> {
  const old = await siteVideo(folder, src);
  if (!old) return invalid(`The video ${src} is missing from the website folder`);
  const { catalogs } = await loadPortfolio(folder);
  const marked = setKeptSound(catalogs, src, sound);
  const extension = path.extname(file).slice(1);

  if (path.extname(src).slice(1).toLowerCase() !== extension) {
    const { name } = path.parse(src);
    const next = await place(folder, path.posix.dirname(src), name, extension, file);
    const moved = moveItem(repointUses(marked, src, next.src), src, next.src);
    const saved = await savePortfolio(folder, revision, moved).catch(async (error) => {
      if (next.created) await rm(path.join(folder, next.src), { force: true });
      throw error;
    });
    if (!saved.ok) {
      if (next.created) await rm(path.join(folder, next.src), { force: true });
      return saved;
    }
    return { ok: true, value: { view: saved.value, warning: await trashUnused([old], trash) } };
  }

  // Beside the old file, so the last step is a rename and never leaves half a video on the site.
  const temporary = old + TEMPORARY_SUFFIX;
  // A name of its own, so a file of the owner's is never written over or cleaned up.
  const kept = `${old}.${randomUUID()}.old`;
  try {
    await copyFile(file, temporary);
    // The Trash gives nothing back, so a copy stands by until the new file is in place.
    await copyFile(old, kept, constants.COPYFILE_EXCL);
    // Saving first refuses files that changed outside the app before anything is moved.
    const saved = await savePortfolio(folder, revision, marked);
    if (!saved.ok) return saved;
    const undo = async (reason: string) => {
      await savePortfolio(folder, saved.value.revision, catalogs);
      return invalid(`${path.basename(src)} ${reason}, so it was kept`);
    };
    try {
      await trash(old);
    } catch {
      return await undo("could not be moved to the Trash");
    }
    try {
      await rename(temporary, old);
    } catch {
      await rename(kept, old);
      return await undo("could not be replaced");
    }
    return { ok: true, value: { view: saved.value } };
  } finally {
    await rm(temporary, { force: true });
    // If even putting it back failed, the copy is the only one left on the site.
    if (existsSync(old)) await rm(kept, { force: true });
  }
}

const invalid = (message: string): Result<PhotoChange> => ({
  ok: false,
  error: { code: "invalid", message },
});
