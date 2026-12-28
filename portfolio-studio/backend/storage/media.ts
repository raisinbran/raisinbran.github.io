import { constants } from "node:fs";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ImportedMedia, MediaSection } from "../api/api";

const IMAGE = /\.(jpe?g|png|webp|tiff?|heic|heif|avif)$/i;
const VIDEO = /\.(mp4|mov|webm)$/i;
const RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const OWNER_ID = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** The file types the open dialog offers for a project. */
export const MEDIA_EXTENSIONS = [
  ..."jpg jpeg png webp tif tiff heic heif avif".split(" "),
  ..."mp4 mov webm".split(" "),
];

/** Whether a chosen file goes through the video import window instead of `importMedia`. */
export const isClip = (file: string): boolean => VIDEO.test(file);

/**
 * Puts each chosen image in `images/<owner>/`, re-encoded by `encode` with the same rules as
 * photos, and returns the paths for the catalog. A name already taken by different bytes gets a
 * numbered name; the same bytes reuse the old file. Nothing is ever deleted, and the chosen
 * originals are only read.
 */
export async function importMedia(
  folder: string,
  section: MediaSection,
  ownerId: string,
  files: string[],
  encode: (file: string) => Promise<Uint8Array>,
): Promise<ImportedMedia[]> {
  checkImages(section, ownerId, files);
  const imported: ImportedMedia[] = [];
  for (const file of files) {
    const bytes = await encode(file);
    imported.push({
      kind: "image",
      src: (await place(folder, `images/${ownerId}`, siteName(file) || "image", "webp", bytes)).src,
    });
  }
  return imported;
}

/** Throws unless all of `files` can be imported, so a bad one late in the list stops the rest too. */
export function checkImages(section: MediaSection, ownerId: string, files: string[]): void {
  checkOwner(ownerId);
  for (const file of files) {
    if (!IMAGE.test(file))
      throw new Error(`${path.basename(file)} is not a file type this ${section} page can use`);
  }
}

/**
 * Copies `file`, the version the owner chose of the video `source`, to `video/<owner>/` under the
 * source's name, by the same naming rules as `importMedia`.
 */
export async function importClip(
  folder: string,
  ownerId: string,
  source: string,
  file: string,
): Promise<string> {
  checkOwner(ownerId);
  const extension = path.extname(file).slice(1);
  const name = siteName(source) || "video";
  return (await place(folder, `video/${ownerId}`, name, extension, file)).src;
}

/** The bytes these videos of the website take together. A missing file counts as nothing. */
export async function videoBytes(folder: string, sources: string[]): Promise<number> {
  const root = path.join(folder, "video") + path.sep;
  const files = [...new Set(sources.map((src) => path.resolve(folder, src)))];
  const sizes = await Promise.all(
    files.map(async (file) =>
      file.startsWith(root) ? ((await stat(file).catch(() => null))?.size ?? 0) : 0,
    ),
  );
  return sizes.reduce((sum, size) => sum + size, 0);
}

function checkOwner(ownerId: string): void {
  if (!OWNER_ID.test(ownerId)) throw new Error(`"${ownerId}" is not a valid project id`);
}

/** "#" and "%" would break the page's URL, and Windows reserves names such as CON. */
function siteName(file: string): string {
  const name = path
    .parse(file)
    .name.replace(/[\\/<>:"|?*#%\x00-\x1f]/g, "_")
    .replace(/[. ]+$/, "");
  return RESERVED_NAME.test(name) ? `${name}_` : name;
}

/**
 * Writes bytes, or copies a source file, to the first free `<name>[-n].<extension>`. `created` is
 * false when that name already held the same bytes.
 */
export async function place(
  folder: string,
  directory: string,
  name: string,
  extension: string,
  content: Uint8Array | string,
): Promise<{ src: string; created: boolean }> {
  await mkdir(path.join(folder, directory), { recursive: true });
  for (let number = 1; ; number++) {
    const filename = `${name}${number === 1 ? "" : `-${number}`}.${extension}`;
    const destination = path.join(folder, directory, filename);
    try {
      if (typeof content === "string")
        await copyFile(content, destination, constants.COPYFILE_EXCL);
      else await writeFile(destination, content, { flag: "wx" });
      return { src: `${directory}/${filename}`, created: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const bytes = typeof content === "string" ? await readFile(content) : content;
      if (Buffer.from(bytes).equals(await readFile(destination)))
        return { src: `${directory}/${filename}`, created: false };
    }
  }
}
