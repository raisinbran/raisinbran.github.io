import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
};

/**
 * Answers a request for a video. Chromium asks for one in ranges, and cannot loop or seek in one
 * that is not served that way.
 */
export async function videoResponse(file: string | null, range: string | null): Promise<Response> {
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
      "content-type": TYPES[path.extname(file).toLowerCase()],
      "content-length": String(end - start + 1),
      "accept-ranges": "bytes",
      // Optimize puts another file at the same path.
      "cache-control": "no-store",
      ...(asked ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}
