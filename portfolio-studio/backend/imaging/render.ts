import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import decodeHeic from "heic-decode";
import sharp, { type Sharp } from "sharp";
import type {
  HiddenKind,
  ImageChange,
  ImageSettings,
  Orientation,
  PhotoAppearance,
  Recipe,
} from "../api/api";
import { estimateTilt, type Tilt } from "./autolevel";
import { canKeep, readExif, replaceExif, writeExif } from "./exif";
import { imageFacts, originalTags } from "./facts";
import { cornerMark, SITE_LOGO } from "./marks";
import { addTint, tilePattern, tintFor, tintHeld } from "./tiles";
import { rightsInXmp, rightsXmp, textsInXmp, xmpBlock } from "./xmp";
import { PROTECTIONS } from "../../shared/protections";
import { DEFAULT_PHOTO_OUTPUT_FORMAT, type PhotoOutputFormat } from "../../shared/photo-format";

export const OUTPUT_LONG_SIDE = 1000;
export const PROXY_LONG_SIDE = 1600;
export const WEBP_QUALITY = 78;
export const PIXEL_LIMIT = 100_000_000;
export type Job =
  | { kind: "appearance"; photos: { key: string; file: string }[] }
  | { kind: "measure"; file: string }
  | { kind: "proxy"; file: string; orientation: Orientation }
  | { kind: "level"; file: string; orientation: Orientation }
  | {
      kind: "render";
      file: string;
      recipe: Recipe;
      /** The actual encoded file format; old render callers default to WebP. */
      format?: PhotoOutputFormat;
      settings: ImageSettings;
      fontFile: string;
      /** The website folder, which holds the logo. */
      siteFolder: string;
    };

export interface Rendered {
  bytes: Uint8Array;
  width: number;
  height: number;
  format?: PhotoOutputFormat;
  /** Of a render only: what it changed in the original. */
  change?: ImageChange;
}

/** The lean of the straightened photo's dominant lines, or null when there are none to measure. */
export interface Leveled {
  tilt: Tilt | null;
}

/** An image's shape as shown (orientation applied) and a short fingerprint of its bytes. */
export interface Measured {
  width: number;
  height: number;
  version: string;
}

export type AppearanceMap = Record<string, PhotoAppearance>;

// HEIF files start with an "ftyp" box; AVIF shares the container, and sharp decodes it itself.
function isHeic(bytes: Buffer): boolean {
  const header = bytes.subarray(0, 64).toString("latin1");
  return (
    header.slice(4, 8) === "ftyp" && !/avif|avis/.test(header) && /hei[cxms]|hev[cx]/.test(header)
  );
}

async function decode(file: string): Promise<{ image: Sharp; width: number; height: number }> {
  const bytes = await readFile(file);
  if (!isHeic(bytes)) {
    const image = sharp(bytes, { limitInputPixels: PIXEL_LIMIT }).autoOrient();
    const { autoOrient } = await image.metadata();
    return { image, ...autoOrient };
  }
  // libheif applies the HEIF rotation and mirroring while decoding.
  const { width, height, data } = await decodeHeic({ buffer: bytes });
  if (width * height > PIXEL_LIMIT) throw new Error("The original is over 100 megapixels");
  const image = sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width, height, channels: 4 },
  });
  return { image, width, height };
}

/**
 * Returns the largest rectangle with the image's own aspect ratio that fits inside the image after
 * rotating it by `degrees`, so a crop inside it never shows the blank corners that rotating adds.
 */
export function safeRectangle(width: number, height: number, degrees: number) {
  const angle = (Math.abs(degrees) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const scale = Math.min(
    width / (width * cos + height * sin),
    height / (width * sin + height * cos),
  );
  return { width: width * scale, height: height * scale };
}

/** Rotates the original and cuts out the crop, measured inside the safe rectangle, as raw pixels. */
async function straightenAndCrop(file: string, recipe: Recipe, longSide: number) {
  const decoded = await decode(file);
  const turned =
    recipe.rotation % 180 ? [decoded.height, decoded.width] : [decoded.width, decoded.height];
  const rotated = await decoded.image
    .removeAlpha()
    .rotate(recipe.rotation + recipe.straighten, { background: "#000000" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const safe = safeRectangle(turned[0], turned[1], recipe.straighten);
  // Rotation blends the edge pixels with the background, so a straightened crop stays 1 px further in.
  const margin = recipe.straighten ? 1 : 0;
  const crop = recipe.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const left = (rotated.info.width - safe.width) / 2 + margin + crop.x * (safe.width - 2 * margin);
  const top =
    (rotated.info.height - safe.height) / 2 + margin + crop.y * (safe.height - 2 * margin);
  const right = left + crop.width * (safe.width - 2 * margin);
  const bottom = top + crop.height * (safe.height - 2 * margin);
  const region = {
    left: Math.ceil(left),
    top: Math.ceil(top),
    width: Math.max(1, Math.floor(right) - Math.ceil(left)),
    height: Math.max(1, Math.floor(bottom) - Math.ceil(top)),
  };
  return sharp(rotated.data, { raw: rotated.info })
    .extract(region)
    .resize(longSide, longSide, { fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
}

/** What the owner chose to keep of the original's hidden data. */
async function keptData(original: Buffer, keep: HiddenKind[]) {
  if (!keep.length) return { tags: [], texts: "" };
  const image = await sharp(original).metadata();
  const { tags, whole } = originalTags(original, image);
  return {
    tags: tags.filter((tag) => whole && canKeep(tag) && keep.includes(tag.kind as HiddenKind)),
    texts: keep.includes("other") ? textsInXmp(image.xmpAsString ?? "") : "",
  };
}

/**
 * Runs a proxy or render job. A render is the gallery image, at most 1000 px on the long side, with
 * the protections that its recipe or the settings ask for. Of the original's own metadata, such as GPS, it has only
 * the kinds in the recipe's `keep`.
 */
export async function analyzeJob(
  job: Extract<Job, { kind: "appearance" }>,
): Promise<AppearanceMap> {
  const appearance: AppearanceMap = {};
  for (const { key, file } of job.photos) {
    const { data, info } = await sharp(file, { limitInputPixels: PIXEL_LIMIT })
      .autoOrient()
      .resize(32, 32, { fit: "inside" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const totals = [0, 0, 0];
    for (let index = 0; index < data.length; index += info.channels) {
      for (let channel = 0; channel < 3; channel++) totals[channel] += data[index + channel];
    }
    const rgb = totals.map((value) => value / (info.width * info.height)) as [
      number,
      number,
      number,
    ];
    appearance[key] = {
      rgb,
      brightness: (rgb[0] + rgb[1] + rgb[2]) / 3,
      saturation: (Math.max(...rgb) - Math.min(...rgb)) / 255,
    };
  }
  return appearance;
}

export async function measureJob(job: Extract<Job, { kind: "measure" }>): Promise<Measured> {
  const {
    width = 0,
    height = 0,
    orientation = 1,
  } = await sharp(job.file, {
    limitInputPixels: PIXEL_LIMIT,
  }).metadata();
  const turned = orientation >= 5;
  const version = createHash("sha256")
    .update(await readFile(job.file))
    .digest("hex")
    .slice(0, 12);
  return { width: turned ? height : width, height: turned ? width : height, version };
}

export async function levelJob(job: Extract<Job, { kind: "level" }>): Promise<Leveled> {
  const shown = await straightenAndCrop(job.file, job.orientation, PROXY_LONG_SIDE);
  const { data, info } = await sharp(shown.data, { raw: shown.info })
    .greyscale()
    .resize(384, 384, { fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { tilt: estimateTilt(data, info.width, info.height) };
}

export async function renderJob(
  job: Exclude<Job, { kind: "appearance" | "level" | "measure" }>,
): Promise<Rendered> {
  if (job.kind === "proxy") {
    const { data, info } = await straightenAndCrop(job.file, job.orientation, PROXY_LONG_SIDE);
    const bytes = await sharp(data, { raw: info }).webp().toBuffer();
    return { bytes, width: info.width, height: info.height };
  }
  const image = await straightenAndCrop(job.file, job.recipe, OUTPUT_LONG_SIDE);
  const { info } = image;
  const { rights, watermark } = job.settings;
  const protect = job.recipe.protect ?? job.settings.protect.images;
  const logoFile = path.join(job.siteFolder, SITE_LOGO);
  const format = job.format ?? DEFAULT_PHOTO_OUTPUT_FORMAT;
  const tint =
    protect.includes("tiled") && watermark.text.trim()
      ? tintFor(
          image.data,
          info,
          await tilePattern(info.width, info.height, watermark.text, job.fontFile),
        )
      : null;
  // The corner mark picks its tone from the photo itself, not from the tint under it.
  const corner = protect.includes("corner")
    ? await cornerMark(image, watermark.text, job.fontFile, logoFile, job.recipe.corner)
    : [];
  const original = await readFile(job.file);
  const kept = await keptData(original, job.recipe.keep ?? []);
  const owner = protect.includes("copyright");
  const xmp = rightsXmp(rights, protect) + kept.texts;
  let output = sharp(tint ? addTint(image.data, info.channels, tint) : image.data, { raw: info });
  output = output.composite(corner);
  // Kept tags take the place of this block, so it is there for them too.
  if (owner || kept.tags.length)
    output = output.withExif({ IFD0: { Artist: rights.author, Copyright: rights.copyright } });
  if (xmp) output = output.withXmp(xmpBlock(xmp));

  // Match encoded bytes to the format displayed in the filetype selector.
  let bytes: Buffer;
  switch (format) {
    case "webp":
      bytes = await output.webp({ quality: WEBP_QUALITY }).toBuffer();
      break;
    case "jpg":
      bytes = await output.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
      break;
    case "png":
      bytes = await output.png({ compressionLevel: 9 }).toBuffer();
      break;
  }
  if (kept.tags.length) {
    // sharp takes tags only as text, which cannot hold them all, so they join its block afterwards.
    const { exif } = await sharp(bytes).metadata();
    const own = readExif(exif!).tags.filter(({ kind }) => owner || kind !== "rights");
    bytes = replaceExif(bytes, format, writeExif([...own, ...kept.tags]));
  }
  const tiled = tint && (await tintHeld(image.data, info.width, info.channels, tint, bytes));
  const written = rightsInXmp((await sharp(bytes).metadata()).xmpAsString ?? "");
  const change = {
    // The picture came out, so a header that sharp cannot read must not stop the photo.
    from: await imageFacts(original).catch(() => null),
    to: await imageFacts(bytes),
    protect,
    protections: PROTECTIONS.filter(
      (each) =>
        written.includes(each) ||
        (each === "corner" && corner.length > 0) ||
        (each === "tiled" && !!tiled),
    ),
  };
  return { bytes, width: info.width, height: info.height, format, change };
}
