import { shell } from "electron";
import type { ClipVersion, PortfolioApi, Result } from "../api/api";
import { clipProblem } from "../../shared/clips";
import { importClip, videoBytes } from "../storage/media";
import { replaceClip, siteVideo } from "../storage/replace-clip";
import type { Clips } from "./clips";
import { videoResponse } from "./serve";

type ClipMethods = {
  [
    M in keyof PortfolioApi as M extends `clips.${string}` | "media.videoBytes" ? M : never
  ]: PortfolioApi[M];
};

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const failure = (code: "source-missing" | "invalid", message: string) =>
  ({ ok: false, error: { code, message } }) as const;

export function clipHandlers(folder: () => string, clips: Clips): ClipMethods {
  /** The version the owner picked, or why it cannot be used. */
  function pick(clipId: string, version: ClipVersion, keepSound: boolean) {
    const chosen = clips.chosen(clipId, version, keepSound);
    if (!chosen) return failure("source-missing", "Choose the video again");
    const problem = clipProblem(chosen.status, version, chosen.sound);
    return problem ? failure("invalid", problem) : ok(chosen);
  }
  return {
    async "media.videoBytes"(sources) {
      return ok(await videoBytes(folder(), sources));
    },
    async "clips.status"(clipId) {
      const status = clips.status(clipId);
      return status ? ok(status) : failure("source-missing", "Choose the video again");
    },
    async "clips.use"(clipId, version, keepSound) {
      const picked = pick(clipId, version, keepSound);
      if (!picked.ok) return picked;
      const { target, source, file, sound } = picked.value;
      if (!("ownerId" in target)) return failure("invalid", "This video is already on the site");
      const src = await importClip(folder(), target.ownerId, source, file);
      // The clip is on the site by now, so a file that will not go away must not undo that.
      await clips.drop(clipId).catch(() => {});
      return ok({ kind: "video", src, ...(sound ? { sound } : {}) });
    },
    async "clips.optimize"(src) {
      const file = await siteVideo(folder(), src);
      if (!file) return failure("invalid", `The video ${src} is missing from the website folder`);
      await clips.clear();
      return ok(clips.add(file, { src }));
    },
    async "clips.replace"(revision, clipId, version, keepSound) {
      const picked = pick(clipId, version, keepSound);
      if (!picked.ok) return picked;
      const { target, file, sound } = picked.value;
      if (!("src" in target)) return failure("invalid", "This video is not on the site yet");
      const replaced = await replaceClip(folder(), revision, target.src, file, sound, (old) =>
        shell.trashItem(old),
      );
      if (replaced.ok) await clips.drop(clipId).catch(() => {});
      return replaced;
    },
    async "clips.change"(clipId, choices) {
      const ready = await clips.change(clipId, choices);
      return ready ? ok(ready) : failure("source-missing", "Choose the video again");
    },
    async "clips.cancel"(clipId) {
      await clips.drop(clipId);
      return ok(null);
    },
  };
}

/** Answers `portfolio://clip/<id>/<name>`. */
export function clipResponse(clips: Clips, url: URL, range: string | null): Promise<Response> {
  const [id, name] = url.pathname.slice(1).split("/");
  return videoResponse(clips.file(id, name), range);
}
