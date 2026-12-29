import { randomUUID } from "node:crypto";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import type {
  ClipFiles,
  ClipHandle,
  ClipReady,
  ClipStatus,
  ClipVersion,
  Corner,
  ClipChoices,
  HiddenKind,
  ImageSettings,
  Protection,
  VideoFacts,
} from "../api/api";
import { HIDDEN_KINDS } from "../../shared/hidden";
import { DEFAULT_CORNER, PROTECTIONS } from "../../shared/protections";
import { DEFAULT_FRAME_RATE, DEFAULT_VIDEO_SIZE } from "../../shared/sizes";
import type { VideoCheckJob, VideoMarks, VideoMarksJob } from "../imaging/video-marks";
import { marksXmp, rightsXmp, xmpBlock } from "../imaging/xmp";
import {
  canKeepOriginal,
  optimizeVideo,
  probeVideo,
  sampleFrames,
  stillImage,
  stripVideo,
  tagVideo,
  videoNotes,
  type VideoInfo,
  type VideoTag,
} from "./encode";
import { appendXmp } from "./xmp-box";

/** Where the chosen version goes: a project's folder, or the place of a file already on the site. */
export type ClipTarget = { ownerId: string } | { src: string };

/** What drawing a watermark needs from the rest of Studio. */
export interface ClipMarks {
  settings: () => ImageSettings;
  draw: (
    job: Omit<VideoMarksJob, "fontFile" | "siteFolder">,
    signal: AbortSignal,
  ) => Promise<VideoMarks>;
  check: (job: VideoCheckJob, signal: AbortSignal) => Promise<boolean>;
}

type VisibleMark = VideoMarksJob["marks"][number];
const isVisible = (each: Protection): each is VisibleMark => each === "corner" || each === "tiled";

/** The finished files with one choice of visible marks, before anything is written into them. */
interface Pictures {
  /** By the name the window asks for, such as "smaller-sound". */
  files: Map<string, string>;
  facts: Map<string, VideoFacts>;
  /** The marks that each version really shows. */
  marks: Partial<Record<ClipVersion, VisibleMark[]>>;
}

interface Clip extends ClipHandle {
  file: string;
  target: ClipTarget;
  folder: string;
  stop: AbortController;
  status: ClipStatus;
  /** Settles when ffmpeg has let go of every file in `folder`. */
  done: Promise<void>;
  choices: Required<ClipChoices>;
  /** Both known once the file has been read. */
  info?: VideoInfo;
  chosen?: VideoFacts;
  /** Kept for each choice of marks, because going back to one must not convert again. */
  made: Map<string, Pictures>;
  /** What the window plays: the ones for the current choice. */
  pictures?: Pictures;
  /** Those files with the copyright, the notice and the hidden data the owner keeps. */
  finished: Map<string, string>;
}

const versionName = (version: ClipVersion, sound: boolean) => version + (sound ? "-sound" : "");

/**
 * The videos chosen for import, converted one after another in a folder of their own. Image jobs
 * replace each other (`imaging/jobs.ts`), so videos cannot share that queue.
 */
export class Clips {
  private readonly clips = new Map<string, Clip>();
  private last: Promise<void> = Promise.resolve();

  /** `folder` belongs to this queue alone: it is emptied whenever the queue is. */
  constructor(
    private readonly ffmpeg: string,
    private readonly folder: string,
    private readonly marks: ClipMarks,
  ) {}

  add(file: string, target: ClipTarget): ClipHandle {
    const id = randomUUID();
    const name = path.basename(file);
    const clip: Clip = {
      ...{ id, name, file, target, folder: path.join(this.folder, id) },
      stop: new AbortController(),
      status: { state: "working", progress: 0 },
      done: Promise.resolve(),
      choices: {
        keep: [],
        protect: this.marks.settings().protect.videos,
        corner: DEFAULT_CORNER,
        longSide: DEFAULT_VIDEO_SIZE,
        fps: DEFAULT_FRAME_RATE,
      },
      ...{ made: new Map(), finished: new Map() },
    };
    this.clips.set(id, clip);
    clip.done = this.last = this.last.then(() => this.prepare(clip));
    return { id, name };
  }

  status(id: string): ClipStatus | null {
    return this.clips.get(id)?.status ?? null;
  }

  /** The finished file called `name`, such as "original" or "still". */
  file(id: string, name: string): string | null {
    return this.clips.get(id)?.pictures?.files.get(name) ?? null;
  }

  /** What goes into the website folder, or null when it is not ready. */
  chosen(id: string, version: ClipVersion, keepSound: boolean) {
    const clip = this.clips.get(id);
    if (clip?.status.state !== "ready") return null;
    const { status, file, target } = clip;
    const sound = keepSound && status.chosen.hasSound;
    const chosen = clip.finished.get(versionName(version, sound));
    return chosen ? { status, target, sound, source: file, file: chosen } : null;
  }

  /**
   * Makes every version again with these choices, or returns null when the clip is not ready. Only
   * a visible mark or another size needs a new conversion.
   */
  async change(id: string, choices: ClipChoices): Promise<ClipReady | null> {
    const clip = this.clips.get(id);
    if (clip?.status.state !== "ready") return null;
    const before = clip.status;
    const work = this.make(clip, { ...clip.choices, ...choices });
    clip.done = work.then(
      () => {},
      () => {},
    );
    try {
      return (clip.status = await work);
    } catch (error) {
      // The earlier files are all still there.
      clip.status = before;
      throw error;
    }
  }

  /** Stops the clip's ffmpeg and deletes everything made for it. */
  async drop(id: string): Promise<void> {
    const clip = this.clips.get(id);
    if (!clip) return;
    this.clips.delete(id);
    clip.stop.abort();
    await clip.done;
    await remove(clip.folder);
  }

  async clear(): Promise<void> {
    await Promise.all([...this.clips.keys()].map((id) => this.drop(id)));
    // Also what a crash left behind.
    await remove(this.folder);
  }

  /** Never rejects, because the next clip waits for it. */
  private async prepare(clip: Clip): Promise<void> {
    if (clip.stop.signal.aborted) return;
    try {
      await mkdir(clip.folder, { recursive: true });
      clip.info = await probeVideo(this.ffmpeg, clip.file, clip.stop.signal);
      clip.chosen = await factsOf(clip.info, clip.file);
      // A video that Studio marked before must not get the same mark twice.
      const there = clip.info.protections.filter(isVisible);
      const protect = clip.choices.protect.filter((each) => !there.some((mark) => mark === each));
      clip.status = await this.make(clip, { ...clip.choices, protect });
    } catch (error) {
      await remove(clip.folder);
      const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
      clip.status = {
        state: "failed",
        message: missing
          ? `${clip.name} or Studio's video converter is missing`
          : error instanceof Error
            ? error.message
            : String(error),
      };
    }
  }

  private async make(clip: Clip, choices: Required<ClipChoices>): Promise<ClipReady> {
    const marks = choices.protect.filter(isVisible);
    const look = [...marks, marks.includes("corner") && choices.corner].filter(Boolean).join("-");
    const name = `${look || "plain"}_${choices.longSide}_${choices.fps}`;
    let pictures = clip.made.get(name);
    if (!pictures) {
      clip.status = { state: "working", progress: 0 };
      // Another size of the smaller version leaves the original one as it was.
      const [, same] =
        [...clip.made].find(([made]) => made.startsWith(`${look || "plain"}_`)) ?? [];
      const folder = path.join(clip.folder, `${name}-${randomUUID()}`);
      pictures = await this.convert(clip, marks, choices, folder, same);
      clip.made.set(name, pictures);
    }
    const before = [...clip.finished.values()];
    const { finished, original, smaller } = await this.finish(clip, pictures, choices);
    clip.pictures = pictures;
    clip.choices = choices;
    clip.finished = finished;
    await Promise.all(before.map(remove));
    return {
      state: "ready",
      chosen: clip.chosen!,
      ...{ original, smaller: smaller!, protect: choices.protect, pictures: name },
    };
  }

  /** The slow part: every version with these marks, with and without sound. */
  private async convert(
    clip: Clip,
    marks: VisibleMark[],
    { corner, longSide, fps }: Required<ClipChoices>,
    folder: string,
    same?: Pictures,
  ): Promise<Pictures> {
    const { file } = clip;
    const { signal } = clip.stop;
    const info = clip.info!;
    const pictures: Pictures = { files: new Map(), facts: new Map(), marks: {} };
    const { files } = pictures;
    await mkdir(folder);
    const output = (name: string, extension: string) => {
      files.set(name, path.join(folder, `${name}.${extension}`));
      return files.get(name)!;
    };
    const look = marks.length ? await this.draw(clip, marks, corner, folder) : null;
    const playable = canKeepOriginal(info);
    const { hasSound } = info;

    // With a mark, the original needs a conversion of its own.
    const versions: ClipVersion[] =
      playable && look && !same ? ["smaller", "original"] : ["smaller"];
    for (const [at, version] of versions.entries()) {
      const made = output(versionName(version, hasSound), "mp4");
      await optimizeVideo(this.ffmpeg, file, made, {
        ...{ keepSound: hasSound, signal, marks: look?.marks, longSide, fps },
        fullSize: version === "original",
        onProgress: (progress) =>
          (clip.status = { state: "working", progress: (at + progress) / versions.length }),
      });
      // The silent copy shares the picture, so the slow encode runs once.
      if (hasSound) await stripVideo(this.ffmpeg, made, output(version, "mp4"), { signal });
      if (look) pictures.marks[version] = await look.shown(files.get(version)!);
    }
    if (same) {
      for (const [name, made] of same.files) if (!name.startsWith("smaller")) files.set(name, made);
      pictures.marks.original = same.marks.original;
    } else if (!playable) await stillImage(this.ffmpeg, file, output("still", "jpg"), info, signal);
    else if (!look) {
      const extension = info.codec === "h264" ? "mp4" : "webm";
      for (const keepSound of hasSound ? [false, true] : [false])
        await stripVideo(this.ffmpeg, file, output(versionName("original", keepSound), extension), {
          keepSound,
          signal,
        });
    }
    for (const [name, made] of files) {
      if (name === "still") continue;
      pictures.facts.set(name, await factsOf(await probeVideo(this.ffmpeg, made, signal), made));
    }
    return pictures;
  }

  /** Draws the marks for this video, and returns how to tell which of them a finished file shows. */
  private async draw(clip: Clip, marks: VisibleMark[], corner: Corner, folder: string) {
    const { signal } = clip.stop;
    const info = clip.info!;
    const { text } = this.marks.settings().watermark;
    const before = path.join(folder, "before.rgb");
    const size = await sampleFrames(this.ffmpeg, clip.file, before, info, signal);
    const drawn = await this.marks.draw(
      { kind: "video-marks", frames: before, marks, corner, folder, ...size, hd: info.hd, text },
      signal,
    );
    const shown = async (file: string): Promise<VisibleMark[]> => {
      const after = path.join(folder, "after.rgb");
      let tiled = false;
      if (drawn.tint) {
        await sampleFrames(this.ffmpeg, file, after, info, signal);
        tiled = await this.marks.check(
          { kind: "video-check", before, after, tint: drawn.tint.rgb, ...size },
          signal,
        );
        await remove(after);
      }
      return [...(drawn.corner ? ["corner" as const] : []), ...(tiled ? ["tiled" as const] : [])];
    };
    return { marks: drawn, shown };
  }

  /** Copies every version with what the owner wants written into the file. */
  private async finish(clip: Clip, pictures: Pictures, choices: Required<ClipChoices>) {
    const { signal } = clip.stop;
    const { rights } = this.marks.settings();
    const { keep, protect } = choices;
    const info = clip.info!;
    const finished = new Map<string, string>();
    const kept = info.tags.filter(({ kind }) => keep.includes(kind as HiddenKind));
    const before = info.protections.filter(isVisible);
    const one = async (version: ClipVersion, sound: boolean): Promise<VideoFacts | null> => {
      const name = versionName(version, sound);
      const file = pictures.files.get(name);
      // Without a sound track both names mean the silent file.
      if (!file) return null;
      const extension = path.extname(file);
      const own: VideoTag[] = [];
      const add = (name: string, value: string) => own.push({ kind: "rights", name, value });
      if (protect.includes("copyright")) {
        add("copyright", rights.copyright);
        add("artist", rights.author);
      }
      // A WebM file has no place for the note that software reads, only for its words.
      if (protect.includes("ai") && extension === ".webm") add("TERMS_OF_USE", rights.usageTerms);
      const copy = path.join(clip.folder, `${randomUUID()}${extension}`);
      await tagVideo(this.ffmpeg, file, copy, [...kept, ...own], signal);
      if (extension === ".mp4") {
        const marks = [...before, ...(pictures.marks[version] ?? [])];
        const xmp =
          rightsXmp(
            rights,
            protect.filter((each) => !isVisible(each)),
          ) +
          marksXmp(
            marks,
            before.includes("corner") ? (info.corner ?? DEFAULT_CORNER) : choices.corner,
          );
        if (xmp) await appendXmp(copy, xmpBlock(xmp));
      }
      finished.set(name, copy);
      const notes = await videoNotes(this.ffmpeg, copy, signal);
      return { ...pictures.facts.get(name)!, ...notes, bytes: (await stat(copy)).size };
    };
    const both = async (version: ClipVersion): Promise<ClipFiles | null> => {
      const silent = await one(version, false);
      return silent && { silent, withSound: (await one(version, true)) ?? silent };
    };
    return { finished, original: await both("original"), smaller: await both("smaller") };
  }
}

async function factsOf(info: VideoInfo, file: string): Promise<VideoFacts> {
  const { tags, ...facts } = info;
  const keepable = HIDDEN_KINDS.filter((kind) => tags.some((tag) => tag.kind === kind));
  return { ...facts, keepable, bytes: (await stat(file)).size };
}

/** Windows keeps a file busy for a moment after the window stops playing it. */
const remove = (file: string) =>
  rm(file, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
