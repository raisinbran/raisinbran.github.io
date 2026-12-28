import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { PortfolioApi, Result } from "../api/api";
import { clipProblem } from "../../shared/clips";
import { importClip, videoBytes } from "../storage/media";
import type { Clips } from "./clips";

type ClipMethods = {
  [
    M in keyof PortfolioApi as M extends `clips.${string}` | "media.videoBytes" ? M : never
  ]: PortfolioApi[M];
};

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
};

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const failure = (code: "source-missing" | "invalid", message: string) =>
  ({ ok: false, error: { code, message } }) as const;

export function clipHandlers(folder: () => string, clips: Clips): ClipMethods {
  return {
    async "media.videoBytes"(sources) {
      return ok(await videoBytes(folder(), sources));
    },
    async "clips.status"(clipId) {
      const status = clips.status(clipId);
      return status ? ok(status) : failure("source-missing", "Import the video again");
    },
    async "clips.use"(clipId, version, keepSound) {
      const chosen = clips.chosen(clipId, version, keepSound);
      if (!chosen) return failure("source-missing", "Import the video again");
      const { status, ownerId, source, file, sound } = chosen;
      const problem = clipProblem(status, version, sound);
      if (problem) return failure("invalid", problem);
      const src = await importClip(folder(), ownerId, source, file);
      // The clip is on the site by now, so a file that will not go away must not undo that.
      await clips.drop(clipId).catch(() => {});
      return ok({ kind: "video", src, ...(sound ? { sound } : {}) });
    },
    async "clips.cancel"(clipId) {
      await clips.drop(clipId);
      return ok(null);
    },
  };
}

/**
 * Answers `portfolio://clip/<id>/<name>`. Chromium asks for a video in ranges, and cannot loop or
 * seek in one that is not served that way.
 */
export async function clipResponse(
  clips: Clips,
  url: URL,
  range: string | null,
): Promise<Response> {
  const [id, name] = url.pathname.slice(1).split("/");
  const file = clips.file(id, name);
  const size = file && (await stat(file).catch(() => null))?.size;
  if (!file || !size) return new Response("Not found", { status: 404 });
  const asked = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  const start = asked ? Number(asked[1]) : 0;
  const end = asked?.[2] ? Math.min(Number(asked[2]), size - 1) : size - 1;
  if (start > end)
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: asked ? 206 : 200,
    headers: {
      "content-type": TYPES[path.extname(file)],
      "content-length": String(end - start + 1),
      "accept-ranges": "bytes",
      ...(asked ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}
