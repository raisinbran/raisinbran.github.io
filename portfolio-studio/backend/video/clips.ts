import { randomUUID } from "node:crypto";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import type {
  ClipFiles,
  ClipHandle,
  ClipReady,
  ClipStatus,
  ClipVersion,
  HiddenKind,
  VideoFacts,
} from "../api/api";
import { HIDDEN_KINDS } from "../../shared/hidden";
import {
  canKeepOriginal,
  optimizeVideo,
  probeVideo,
  stillImage,
  stripVideo,
  tagVideo,
  videoHidden,
  type VideoTag,
} from "./encode";

/** Where the chosen version goes: a project's folder, or the place of a file already on the site. */
export type ClipTarget = { ownerId: string } | { src: string };

interface Clip extends ClipHandle {
  file: string;
  target: ClipTarget;
  folder: string;
  stop: AbortController;
  status: ClipStatus;
  /** Settles when ffmpeg has let go of every file in `folder`. */
  done: Promise<void>;
  /** The finished files by the name the window asks for, such as "smaller-sound". */
  files: Map<string, string>;
  /** The chosen file's hidden data. */
  tags: VideoTag[];
  /** The same names, for copies that carry the hidden data the owner keeps. */
  kept: Map<string, string>;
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
  ) {}

  add(file: string, target: ClipTarget): ClipHandle {
    const id = randomUUID();
    const name = path.basename(file);
    const clip: Clip = {
      ...{ id, name, file, target, folder: path.join(this.folder, id) },
      stop: new AbortController(),
      status: { state: "working", progress: 0 },
      done: Promise.resolve(),
      ...{ files: new Map(), tags: [], kept: new Map() },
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
    return this.clips.get(id)?.files.get(name) ?? null;
  }

  /** What goes into the website folder, or null when it is not ready. */
  chosen(id: string, version: ClipVersion, keepSound: boolean) {
    const clip = this.clips.get(id);
    if (clip?.status.state !== "ready") return null;
    const { status, file, target } = clip;
    const sound = keepSound && status.chosen.hasSound;
    const name = versionName(version, sound);
    const chosen = clip.kept.get(name) ?? clip.files.get(name);
    return chosen ? { status, target, sound, source: file, file: chosen } : null;
  }

  /**
   * Copies every finished version with these kinds of hidden data. The copies wait beside the
   * plain ones, which the window goes on playing. Null when the clip is not ready.
   */
  async keep(id: string, keep: HiddenKind[]): Promise<ClipReady | null> {
    const clip = this.clips.get(id);
    if (clip?.status.state !== "ready") return null;
    const { status } = clip;
    const work = this.tag(clip, status, keep);
    clip.done = work.then(
      () => {},
      () => {},
    );
    return (clip.status = await work);
  }

  private async tag(clip: Clip, status: ClipReady, keep: HiddenKind[]): Promise<ClipReady> {
    const { signal } = clip.stop;
    const tags = clip.tags.filter(({ kind }) => keep.includes(kind));
    const before = [...clip.kept.values()];
    const kept = new Map<string, string>();
    const facts = async (version: ClipVersion, sound: boolean, plain: VideoFacts) => {
      const name = versionName(version, sound);
      let file = clip.files.get(name);
      // Without a sound track both names mean the silent file.
      if (!file) return null;
      if (tags.length) {
        const tagged = path.join(clip.folder, `${randomUUID()}${path.extname(file)}`);
        await tagVideo(this.ffmpeg, file, tagged, tags, signal);
        kept.set(name, tagged);
        file = tagged;
      }
      const hidden = await videoHidden(this.ffmpeg, file, signal);
      return { ...plain, hidden, bytes: (await stat(file)).size };
    };
    const both = async (version: ClipVersion, files: ClipFiles): Promise<ClipFiles> => {
      const silent = (await facts(version, false, files.silent))!;
      return { silent, withSound: (await facts(version, true, files.withSound)) ?? silent };
    };
    const { original, smaller } = status;
    const next = {
      ...status,
      original: original && (await both("original", original)),
      smaller: await both("smaller", smaller),
    };
    clip.kept = kept;
    await Promise.all(before.map(remove));
    return next;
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
      clip.status = await this.convert(clip);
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

  private async convert(clip: Clip): Promise<ClipStatus> {
    const { file, folder, files } = clip;
    const { signal } = clip.stop;
    const info = await probeVideo(this.ffmpeg, file, signal);
    await mkdir(folder, { recursive: true });
    const output = (name: string, extension: string) => {
      files.set(name, path.join(folder, `${name}.${extension}`));
      return files.get(name)!;
    };

    const { hasSound } = info;
    const smaller = output(versionName("smaller", hasSound), "mp4");
    await optimizeVideo(this.ffmpeg, file, smaller, {
      keepSound: hasSound,
      signal,
      onProgress: (progress) => (clip.status = { state: "working", progress }),
    });
    // The silent copy shares the picture, so the slow encode runs once.
    if (hasSound) await stripVideo(this.ffmpeg, smaller, output("smaller", "mp4"), { signal });

    const playable = canKeepOriginal(info);
    if (playable) {
      const extension = info.codec === "h264" ? "mp4" : "webm";
      for (const keepSound of hasSound ? [false, true] : [false])
        await stripVideo(this.ffmpeg, file, output(versionName("original", keepSound), extension), {
          keepSound,
          signal,
        });
    } else await stillImage(this.ffmpeg, file, output("still", "jpg"), signal);

    clip.tags = info.tags;
    const facts = async (measured: string): Promise<VideoFacts> => {
      const { tags, ...facts } = await probeVideo(this.ffmpeg, measured, signal);
      const keepable = HIDDEN_KINDS.filter((kind) => tags.some((tag) => tag.kind === kind));
      return { ...facts, keepable, bytes: (await stat(measured)).size };
    };
    const both = async (version: ClipVersion): Promise<ClipFiles> => {
      const silent = await facts(files.get(version)!);
      const loud = files.get(versionName(version, true));
      return { silent, withSound: loud ? await facts(loud) : silent };
    };
    return {
      state: "ready",
      chosen: await facts(file),
      original: playable ? await both("original") : null,
      smaller: await both("smaller"),
    };
  }
}

/** Windows keeps a file busy for a moment after the window stops playing it. */
const remove = (file: string) =>
  rm(file, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
