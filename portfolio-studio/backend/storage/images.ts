import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { siteImageRoot } from "./publication-paths";

const IMAGES = {
  folders: ["photography/thumbnails", "photography/published", "images"],
  extension: /\.(jpe?g|png|webp|heic|gif)$/i,
};
const VIDEOS = { folders: ["video"], extension: /\.(mp4|webm)$/i };

/**
 * Returns the image file that a `portfolio://site/<path>` URL names, or null.
 * The file must have an image extension and lie, after following symlinks, inside one of the image folders.
 */
export const resolveSiteImage = (folder: string, url: string) => resolve(folder, url, IMAGES);

/** The same for an image or a video, which the window shows but the photo tools never read. */
export const resolveSiteFile = async (folder: string, url: string) =>
  (await resolveSiteImage(folder, url)) ?? resolve(folder, url, VIDEOS);

async function resolve(
  folder: string,
  url: string,
  { folders, extension }: typeof IMAGES,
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
