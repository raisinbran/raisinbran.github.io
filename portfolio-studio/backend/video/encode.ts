// Over 400 lines, because everything that starts ffmpeg stays together.
import { spawn } from "node:child_process";
import { link, mkdtemp, rm, stat } from "node:fs/promises";
import path from "node:path";
import { PROTECTIONS } from "../../shared/protections";
import { DEFAULT_FRAME_RATE, DEFAULT_VIDEO_SIZE } from "../../shared/sizes";
import type { Corner, HiddenKind, Protection } from "../api/api";
import type { VideoMarks } from "../imaging/video-marks";
import { cornerInXmp, marksInXmp, rightsInXmp } from "../imaging/xmp";
import { readXmp } from "./xmp-box";

/** For the smaller version, whose size and frame rate the owner chooses. */
export const VIDEO_SETTINGS = {
  longSide: DEFAULT_VIDEO_SIZE,
  fps: DEFAULT_FRAME_RATE,
  crf: 23,
  preset: "slow",
  /** In kbit/s at 1280 × 720 and 30 fps. A larger or faster video may use more in proportion. */
  maxRate: 2500,
  audioRate: "128k",
} as const;

/** For a video that keeps its size but needs a new conversion, close to the look of its source. */
const FULL_SIZE = { crf: 18, preset: "medium" } as const;

export interface Size {
  width: number;
  height: number;
}

export interface VideoInfo {
  /** In seconds; 0 when the file does not say. */
  duration: number;
  codec: string;
  pixelFormat: string;
  hdr: boolean;
  /** Whether its colors are stored as HD video does. */
  hd: boolean;
  /** As shown, so a clip filmed upright is taller than wide. */
  width: number;
  height: number;
  /** Null when the file does not say. */
  fps: number | null;
  /** The kind of file, such as "MOV". */
  format: string;
  audioCodec: string | null;
  /** Such as "aac, stereo, 128 kb/s", or null without a sound track. */
  audio: string | null;
  /** What the file says besides its picture and sound. */
  hidden: string[];
  /** The part of that which can be copied to another file. */
  tags: VideoTag[];
  /** What Studio put on the file earlier, and any copyright or notice from elsewhere. */
  protections: Protection[];
  /** Where Studio drew the corner watermark. */
  corner?: Corner;
  /** False for no sound track and for a silent one, so Keep sound has nothing to keep. */
  hasSound: boolean;
}

export interface VideoTag {
  kind: HiddenKind | "rights";
  name: string;
  value: string;
}

export interface EncodeOptions {
  keepSound?: boolean;
  /** Laid over every frame. Only a new conversion can hold them. */
  marks?: VideoMarks;
  /** Of the smaller version; null keeps the source's own. */
  longSide?: number | null;
  fps?: number | null;
  /** Keeps the size, the frame rate and more of the detail. */
  fullSize?: boolean;
  signal?: AbortSignal;
  /** Called with 0 to 1 while ffmpeg works. */
  onProgress?: (fraction: number) => void;
}

/** The ffmpeg that `scripts/fetch-ffmpeg.mjs` put in `directory`. */
export function ffmpegPath(directory: string): string {
  return path.join(directory, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
}

/** `file:` and the whitelist stop a name or a playlist from making ffmpeg open anything else. */
const input = (file: string) => ["-protocol_whitelist", "file", "-i", `file:${file}`];

function run(
  ffmpeg: string,
  args: string[],
  signal?: AbortSignal,
  onStdout?: (text: string) => void,
): Promise<{ code: number | null; log: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, ["-hide_banner", "-nostdin", ...args], {
      signal,
      killSignal: "SIGKILL",
      windowsHide: true,
    });
    let log = "";
    let failure: Error | undefined;
    child.stderr.setEncoding("utf8").on("data", (text: string) => {
      log = (log + text).slice(-100_000);
    });
    child.stdout.setEncoding("utf8").on("data", (text: string) => onStdout?.(text));
    child.on("error", (error) => (failure = error));
    // Only "close" means the output file is free to delete, which Windows insists on.
    child.on("close", (code) => (failure ? reject(failure) : resolve({ code, log })));
  });
}

/** Reads what the rules need from ffmpeg's description of the file. */
export async function probeVideo(
  ffmpeg: string,
  file: string,
  signal?: AbortSignal,
): Promise<VideoInfo> {
  const unreadable = () => new Error(`${path.basename(file)} could not be read as a video`);
  const { log } = await run(ffmpeg, input(file), signal);
  const streams = log.split("\n").filter((line) => /^\s*Stream #\d+:\d+/.test(line));
  const video = streams.find((line) => / Video: /.test(line) && !line.includes("(attached pic)"));
  if (!video) throw unreadable();
  const description = video.slice(video.indexOf(" Video: ") + 8).replace(/\([^()]*\/ 0x\w+\)/, "");
  const [codec, pixelFormat] = description.split(/, (?![^()]*\))/);
  const [, width, height] = /, (\d+)x(\d+)/.exec(description) ?? [];
  if (!width) throw unreadable();
  const older = /smpte170m|bt470|bt601/.test(description);
  // "displaymatrix" before ffmpeg 8, "Display Matrix" since.
  const turned = /display ?matrix: rotation of -?(90|270)\.00/i.test(log);
  const time = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log);
  const sound = streams.map((line) => / Audio: (.*)/.exec(line)?.[1]).find(Boolean);
  const audioCodec = sound && /^\w+/.exec(sound)![0];
  let hasSound = false;
  if (audioCodec) {
    const volume = await run(
      ffmpeg,
      [...input(file), "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"],
      signal,
    );
    if (volume.code !== 0) throw unreadable();
    // Digital silence measures about -91 dB.
    const peak = /max_volume: (-?[\d.]+|-inf) dB/.exec(volume.log)?.[1];
    hasSound = peak !== undefined && peak !== "-inf" && Number(peak) > -90;
  }
  return {
    duration: time ? Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]) : 0,
    codec: codec.split(" ")[0],
    pixelFormat: pixelFormat?.split("(")[0] ?? "",
    hdr: /smpte2084|arib-std-b67/.test(video),
    hd: /bt709/.test(description) || (!older && Math.max(Number(width), Number(height)) >= 1280),
    width: Number(turned ? height : width),
    height: Number(turned ? width : height),
    fps: Number(/, ([\d.]+) fps/.exec(description)?.[1]) || null,
    format: /^Input #0, matroska/m.test(log)
      ? "WebM"
      : /major_brand *: qt/.test(log)
        ? "MOV"
        : "MP4",
    audioCodec: audioCodec || null,
    audio: sound
      ? [audioCodec, /Hz, ([^,]+)/.exec(sound)?.[1], /\d+ kb\/s/.exec(sound)?.[0]]
          .filter(Boolean)
          .join(", ")
      : null,
    ...hiddenData(log, await readXmp(file)),
    hasSound,
  };
}

// Written by the program that made the file, and says nothing about the clip.
const TECHNICAL_TAGS =
  /^(major_brand|minor_version|compatible_brands|encoder|handler_name|vendor_id|duration)$/i;

function kindOf(tag: string): VideoTag["kind"] | null {
  if (/(^|\.)(copyright|artist|author|license|terms_of_use)(-|$)/i.test(tag)) return "rights";
  if (/location|gps/i.test(tag)) return "place";
  if (/^date$|creation_?(time|date)/i.test(tag)) return "date";
  if (/make|model|software|camera|lens/i.test(tag)) return "camera";
  return TECHNICAL_TAGS.test(tag) ? null : "other";
}

/** Tags of the whole file can be copied. Those of one track, such as a timecode, cannot. */
function hiddenData(
  log: string,
  xmp: string,
): Pick<VideoInfo, "hidden" | "tags" | "protections" | "corner"> {
  const kinds = new Set<string>();
  const tags: VideoTag[] = [];
  let inTags = false;
  let wholeFile = true;
  let last = "";
  for (const line of log.split(/\r?\n/)) {
    if (/^\s*(Duration|Chapters?|Stream|Program)\b/.test(line)) wholeFile = inTags = false;
    else if (line.trim() === "Side data:") inTags = false;
    else if (line.trim() === "Metadata:") inTags = true;
    else if (inTags) {
      const [, name, value] = /^\s+([^\s:][^:]*?) *: (.*)/.exec(line) ?? [];
      if (!name) {
        // A value of several lines goes on after an empty name.
        const [, more] = /^\s+: (.*)/.exec(line) ?? [];
        if (more === undefined) inTags = false;
        else if (wholeFile && tags.length && last === tags.at(-1)!.name)
          tags.at(-1)!.value += `\n${more}`;
        continue;
      }
      last = name;
      const kind = kindOf(name);
      if (!kind) continue;
      kinds.add(kind);
      if (wholeFile) tags.push({ kind, name, value });
    }
  }
  const names = new Set(tags.map(({ name }) => name));
  const found = [...marksInXmp(xmp), ...rightsInXmp(xmp)];
  if (found.some((each) => each === "copyright" || each === "ai")) kinds.add("rights");
  if (tags.some(({ name }) => /copyright/i.test(name))) found.push("copyright");
  if (tags.some(({ name }) => /terms_of_use/i.test(name))) found.push("ai");
  return {
    hidden: ["place", "date", "camera", "rights", "other"].filter((kind) => kinds.has(kind)),
    protections: PROTECTIONS.filter((each) => found.includes(each)),
    corner: cornerInXmp(xmp),
    // ffmpeg lists some tags twice, the second time with a language, such as "location-eng".
    tags: tags.filter(
      ({ name }) =>
        !name.includes("=") && !(/-[a-z]{3}$/.test(name) && names.has(name.slice(0, -4))),
    ),
  };
}

/** Whether browsers play the picture as it is, so "Keep original" can be offered. */
export function canKeepOriginal(info: VideoInfo): boolean {
  return /^(h264|vp8|vp9)$/.test(info.codec) && /^yuvj?420p$/.test(info.pixelFormat);
}

/** The long side is capped without enlarging, and both sides stay even as 4:2:0 requires. */
export function sizeWithin({ width, height }: Size, longSide: number): Size {
  const long = Math.floor(Math.min(longSide, Math.max(width, height)) / 2) * 2;
  const other = (short: number, whole: number) =>
    Math.max(2, Math.round((long * short) / whole / 2) * 2);
  return width >= height
    ? { width: long, height: other(height, width) }
    : { width: other(width, height), height: long };
}

const scaleTo = ({ width, height }: Size) => `scale=${width}:${height}`;

/** ffmpeg's inputs and filters for a picture of this size with these marks over it. */
function pictureArgs(size: Size, marks?: VideoMarks): { inputs: string[]; args: string[] } {
  if (!marks?.corner && !marks?.tint)
    return { inputs: [], args: ["-map", "0:V:0", "-vf", scaleTo(size)] };
  const { corner, tint } = marks;
  const inputs: string[] = [];
  // The number that ffmpeg gives the file, after the video itself.
  const add = (file: string) => inputs.push(...input(file)) / input(file).length;
  const steps = [`[0:V:0]${scaleTo(size)},format=yuv420p[picture]`];
  if (tint) {
    // The tint goes into the two color planes alone, so no brightness changes.
    const half = scaleTo({ width: size.width / 2, height: size.height / 2 });
    steps.push(
      "[picture]extractplanes=y+u+v[y][u][v]",
      `[${add(tint.u)}:v]${half},format=gray[tu]`,
      `[${add(tint.v)}:v]${half},format=gray[tv]`,
      "[u][tu]blend=all_mode=grainmerge[um]",
      "[v][tv]blend=all_mode=grainmerge[vm]",
      "[y][um][vm]mergeplanes=0x001020:yuv420p[picture]",
    );
  }
  if (corner) {
    // Marks are drawn for at most `MARKS_LONG_SIDE`, and grow with a larger picture.
    const grow = size.width / marks.width;
    const [left, top] = [corner.left, corner.top].map((value) => Math.round(value * grow));
    steps.push(
      `[${add(corner.file)}:v]scale=iw*${grow}:ih*${grow}[corner]`,
      `[picture][corner]overlay=${left}:${top}:format=yuv420[picture]`,
    );
  }
  return { inputs, args: ["-filter_complex", steps.join(";"), "-map", "[picture]"] };
}

/**
 * Writes the smaller copy to `output`, which must be a new `.mp4`. Location and other hidden data
 * are dropped, and so is sound unless kept. The source is only read.
 */
export async function optimizeVideo(
  ffmpeg: string,
  source: string,
  output: string,
  options: EncodeOptions = {},
): Promise<void> {
  const info = await usable(ffmpeg, source, options.signal);
  const sound = options.keepSound && info.hasSound;
  const s = VIDEO_SETTINGS;
  const { fullSize, marks, longSide = s.longSide, fps = s.fps } = options;
  const { preset, crf } = fullSize ? FULL_SIZE : s;
  const size = sizeWithin(info, fullSize ? Infinity : (longSide ?? Infinity));
  const rate = Math.min(fps ?? Infinity, info.fps ?? DEFAULT_FRAME_RATE);
  const more = Math.max(1, (size.width * size.height) / (1280 * 720)) * Math.max(1, rate / 30);
  const maxRate = Math.round(s.maxRate * more);
  const picture = pictureArgs(size, marks);
  const audio = fullSize && info.audioCodec === "aac" ? ["copy"] : ["aac", "-b:a", s.audioRate];
  await write(
    ...([ffmpeg, source, output, info, options] as const),
    [
      ...picture.args,
      ...["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p"],
      ...["-preset", preset, "-crf", String(crf)],
      ...(fullSize
        ? []
        : [
            ...(fps ? ["-fpsmax", String(fps)] : []),
            ...["-maxrate", `${maxRate}k`, "-bufsize", `${2 * maxRate}k`],
          ]),
      ...(sound ? ["-map", "0:a:0", "-c:a", ...audio] : []),
      ...(sound && audio[0] === "aac" ? ["-ac", "2"] : []),
      ...["-movflags", "+faststart", "-f", "mp4"],
    ],
    picture.inputs,
  );
}

/** The marks need no more detail than this, and drawing them takes long on a larger picture. */
const MARKS_LONG_SIDE = 1920;
const SAMPLES = 5;

/** Writes a few frames from all over the video as raw red, green and blue, and says their size. */
export async function sampleFrames(
  ffmpeg: string,
  source: string,
  output: string,
  info: Size & Pick<VideoInfo, "duration">,
  signal?: AbortSignal,
): Promise<Size> {
  const size = sizeWithin(info, MARKS_LONG_SIDE);
  const spread = info.duration ? `,fps=${(SAMPLES / info.duration).toFixed(6)}` : "";
  const { code } = await run(
    ffmpeg,
    [
      ...["-n", ...input(source), "-map", "0:V:0", "-vf", scaleTo(size) + spread],
      ...["-frames:v", String(SAMPLES), "-pix_fmt", "rgb24", "-f", "rawvideo", `file:${output}`],
    ],
    signal,
  );
  signal?.throwIfAborted();
  if (code !== 0) throw new Error(`${path.basename(source)} could not be converted`);
  return size;
}

/**
 * Copies the picture unchanged to `output`, still dropping hidden data, and sound unless kept.
 * VP8 and VP9 need a `.webm` output, H.264 an `.mp4`.
 */
export async function stripVideo(
  ffmpeg: string,
  source: string,
  output: string,
  options: EncodeOptions = {},
): Promise<void> {
  const info = await usable(ffmpeg, source, options.signal);
  if (!canKeepOriginal(info))
    throw new Error(`Some browsers cannot play the format of ${path.basename(source)}`);
  const mp4 = info.codec === "h264";
  const sound = options.keepSound && info.hasSound;
  const audio = !mp4 || info.audioCodec === "aac" ? ["copy"] : ["aac", "-b:a", "128k", "-ac", "2"];
  await write(ffmpeg, source, output, info, options, [
    ...["-map", "0:V:0", "-c:v", "copy"],
    ...(sound ? ["-map", "0:a:0", "-c:a", ...audio] : []),
    ...(mp4 ? ["-movflags", "+faststart", "-f", "mp4"] : ["-f", "webm"]),
  ]);
}

const isOwn = ({ name }: VideoTag) => name === "copyright" || name === "artist";

/** Copies a finished file to `output`, adding `tags`. The two need the same extension. */
export async function tagVideo(
  ffmpeg: string,
  source: string,
  output: string,
  tags: VideoTag[],
  signal?: AbortSignal,
): Promise<void> {
  const mp4 = path.extname(output) === ".mp4";
  await write(ffmpeg, source, output, { duration: 0 }, { signal }, [
    ...["-map", "0", "-c", "copy"],
    ...tags.flatMap(({ name, value }) => ["-metadata", `${name}=${value}`]),
    // An MP4 takes only a few names without this, and drops the rest without a word. With it, fewer
    // programs find the ones it does take.
    ...(mp4
      ? ["-movflags", tags.every(isOwn) ? "+faststart" : "+faststart+use_metadata_tags"]
      : []),
    ...["-f", mp4 ? "mp4" : "webm"],
  ]);
}

/** What a file says besides its picture and sound, without the slower look at its sound. */
export async function videoNotes(ffmpeg: string, file: string, signal?: AbortSignal) {
  const { log } = await run(ffmpeg, input(file), signal);
  const { hidden, protections, corner } = hiddenData(log, await readXmp(file));
  return { hidden, protections, corner };
}

/** Writes one frame, for a clip the window cannot play. */
export async function stillImage(
  ffmpeg: string,
  source: string,
  output: string,
  size: Size,
  signal?: AbortSignal,
): Promise<void> {
  const scale = scaleTo(sizeWithin(size, VIDEO_SETTINGS.longSide));
  const { code } = await run(
    ffmpeg,
    ["-n", ...input(source), "-map", "0:V:0", "-vf", scale, "-frames:v", "1", `file:${output}`],
    signal,
  );
  if (code !== 0) throw new Error(`${path.basename(source)} could not be converted`);
}

/** Such as "7.0.2-static", or null when ffmpeg does not start. */
export async function ffmpegVersion(ffmpeg: string): Promise<string | null> {
  let text = "";
  await run(ffmpeg, ["-version"], undefined, (more) => (text += more)).catch(() => null);
  return /^ffmpeg version (\S+)/.exec(text)?.[1] ?? null;
}

async function usable(ffmpeg: string, source: string, signal?: AbortSignal): Promise<VideoInfo> {
  const info = await probeVideo(ffmpeg, source, signal);
  // Converting HDR colors is untested, and without it the clip looks washed out.
  if (info.hdr) throw new Error(`${path.basename(source)} is an HDR clip, which is not supported`);
  return info;
}

async function write(
  ffmpeg: string,
  source: string,
  output: string,
  info: Pick<VideoInfo, "duration">,
  { signal, onProgress }: EncodeOptions,
  args: string[],
  moreInputs: string[] = [],
): Promise<void> {
  const taken = () => new Error(`${path.basename(output)} already exists`);
  if (await stat(output).catch(() => null)) throw taken();
  // ffmpeg writes into a folder only this call knows, beside the output so the two share a disk.
  const folder = await mkdtemp(path.join(path.dirname(output), "studio-encode-"));
  try {
    // The suffix is one git ignores, should a crash leave the file behind.
    const temporary = path.join(folder, `${path.basename(output)}.portfolio-studio-tmp`);
    const { code } = await run(
      ffmpeg,
      [
        ...["-n", "-progress", "pipe:1", "-nostats"],
        ...input(source),
        ...moreInputs,
        ...["-map_metadata", "-1", "-map_chapters", "-1"],
        ...args,
        `file:${temporary}`,
      ],
      signal,
      (text) => {
        const time = [...text.matchAll(/out_time_us=(\d+)/g)].at(-1)?.[1];
        if (time && info.duration)
          onProgress?.(Math.min(1, Number(time) / 1_000_000 / info.duration));
      },
    );
    // A cancel that arrives as ffmpeg exits must still count.
    signal?.throwIfAborted();
    if (code !== 0) throw new Error(`${path.basename(source)} could not be converted`);
    // A link puts the whole file in place at once, and fails rather than replace one.
    await link(temporary, output).catch((error) => {
      throw (error as NodeJS.ErrnoException).code === "EEXIST" ? taken() : error;
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
