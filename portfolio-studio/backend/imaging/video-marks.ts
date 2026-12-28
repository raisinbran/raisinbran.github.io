import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type OutputInfo } from "sharp";
import type { Corner } from "../api/api";
import { cornerMark, SITE_LOGO, type RawImage } from "./marks";
import { tilePattern, tintFor, tintStays } from "./tiles";

// Shares of red, green and blue in the brightness that a video stores.
const HD_SHARES = [0.2126, 0.7152, 0.0722];
const OLDER_SHARES = [0.299, 0.587, 0.114];
/** The text's size as a share of a video's long side. */
const TILE_SIZE = 0.022;

/** Draws the marks for a whole video as pictures that ffmpeg lays over every frame. */
export interface VideoMarksJob {
  kind: "video-marks";
  width: number;
  height: number;
  /** Whether the video stores its colors as HD video does, which is not how older video does. */
  hd: boolean;
  text: string;
  fontFile: string;
  /** Frames from all over the video, as raw red, green and blue, one after another. */
  frames: string;
  marks: ("corner" | "tiled")[];
  corner: Corner;
  /** The website folder, which holds the logo. */
  siteFolder: string;
  /** Where the pictures go. */
  folder: string;
}

export interface VideoMarks {
  /** The size that the marks were drawn for. */
  width: number;
  height: number;
  corner: { file: string; left: number; top: number } | null;
  /** What to add to the two color planes, where 128 adds nothing, and to red, green and blue. */
  tint: { u: string; v: string; rgb: string } | null;
}

/** Whether the tiled watermark is still there in a finished video. */
export interface VideoCheckJob {
  kind: "video-check";
  width: number;
  height: number;
  /** Frames of the source and of the finished video. */
  before: string;
  after: string;
  /** `VideoMarks.tint.rgb` */
  tint: string;
}

export type VideoJob = VideoMarksJob | VideoCheckJob;

export async function videoMarksJob(job: VideoMarksJob): Promise<VideoMarks> {
  const { width, height, marks, text, fontFile, siteFolder, folder } = job;
  const image = await meanFrame(job.frames, width, height);
  let corner: VideoMarks["corner"] = null;
  if (marks.includes("corner")) {
    const [mark] = await cornerMark(
      image,
      text,
      fontFile,
      path.join(siteFolder, SITE_LOGO),
      job.corner,
    );
    if (mark) {
      const file = path.join(folder, "corner.png");
      const { input, raw } = mark;
      await sharp(input as Buffer, { raw })
        .png()
        .toFile(file);
      corner = { file, left: mark.left!, top: mark.top! };
    }
  }
  let tint: VideoMarks["tint"] = null;
  if (marks.includes("tiled") && text.trim()) {
    const pattern = await tilePattern(width, height, text, fontFile, TILE_SIZE);
    const planes = tintFor(image.data, image.info, pattern);
    const [red, green, blue] = planes;
    const [r, g, b] = job.hd ? HD_SHARES : OLDER_SHARES;
    tint = {
      u: path.join(folder, "tint-u.png"),
      v: path.join(folder, "tint-v.png"),
      rgb: path.join(folder, "tint.f32"),
    };
    await writeFile(tint.rgb, Buffer.concat(planes.map(({ buffer }) => Buffer.from(buffer))));
    for (const [file, own, scale] of [
      [tint.u, blue, 2 * (1 - b)],
      [tint.v, red, 2 * (1 - r)],
    ] as const) {
      const plane = Buffer.alloc((width / 2) * (height / 2));
      for (let index = 0; index < plane.length; index++) {
        // Video stores one color for each square of four pixels.
        const at = Math.floor(index / (width / 2)) * 2 * width + (index % (width / 2)) * 2;
        let sum = 0;
        for (const pixel of [at, at + 1, at + width, at + width + 1])
          sum += own[pixel] - (r * red[pixel] + g * green[pixel] + b * blue[pixel]);
        plane[index] = Math.round(128 + ((sum / 4 / scale) * 224) / 255);
      }
      await sharp(plane, { raw: { width: width / 2, height: height / 2, channels: 1 } })
        .toColourspace("b-w")
        .png()
        .toFile(file);
    }
  }
  return { width, height, corner, tint };
}

export async function videoCheckJob(job: VideoCheckJob): Promise<boolean> {
  const { width, height } = job;
  const before = await meanFrame(job.before, width, height);
  const after = await meanFrame(job.after, width, height);
  // A copy, because a file's own buffer may not start where four-byte numbers can.
  const all = new Float32Array(new Uint8Array(await readFile(job.tint)).buffer);
  const plane = (index: number) => all.slice(index * width * height, (index + 1) * width * height);
  return tintStays(before.data, width, 3, [plane(0), plane(1), plane(2)], after.data, 3);
}

/** One picture for the whole video, because the marks do not change while it plays. */
async function meanFrame(file: string, width: number, height: number): Promise<RawImage> {
  const frames = await readFile(file);
  const size = width * height * 3;
  const count = Math.floor(frames.length / size);
  if (!count) throw new Error("The video has no picture to draw a watermark on");
  const data = Buffer.alloc(size);
  for (let index = 0; index < size; index++) {
    let sum = 0;
    for (let frame = 0; frame < count; frame++) sum += frames[frame * size + index];
    data[index] = Math.round(sum / count);
  }
  return { data, info: { width, height, channels: 3, format: "raw", size } as OutputInfo };
}
