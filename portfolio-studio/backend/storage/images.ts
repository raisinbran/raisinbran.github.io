import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { siteImageRoot } from "./publication-paths";

const IMAGE_FOLDERS = ["photography/thumbnails", "photography/published", "images"];
const IMAGE_FILE = /\.(jpe?g|png|webp|heic|gif)$/i;
const VIDEO_FILE = /\.(mp4|webm)$/i;

/**
 * Returns the image file that a `portfolio://site/<path>` URL names, or null.
 * The file must have an image extension and lie, after following symlinks, inside one of IMAGE_FOLDERS.
 */
export const resolveSiteImage = (folder: string, url: string): Promise<string | null> =>
  resolveInside(folder, url, IMAGE_FILE, IMAGE_FOLDERS);

/** The same for a video, which must lie inside `video/`. */
export const resolveSiteVideo = (folder: string, url: string): Promise<string | null> =>
  resolveInside(folder, url, VIDEO_FILE, ["video"]);

async function resolveInside(
  folder: string,
  url: string,
  extension: RegExp,
  folders: string[],
): Promise<string | null> {
  const { host, pathname } = new URL(url);
  if (host !== "site") return null;
  try {
    const relative = decodeURIComponent(pathname.slice(1));
    if (!extension.test(relative)) return null;
    const file = await realpath(path.resolve(folder, relative));
    for (const name of folders) {
      const allowed = await siteImageRoot(folder, name.split("/"));
      if (allowed && file.startsWith(allowed + path.sep) && (await stat(file)).isFile())
        return file;
    }
    return null;
  } catch {
    return null;
  }
}
