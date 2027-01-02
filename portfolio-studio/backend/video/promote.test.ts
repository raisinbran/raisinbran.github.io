import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, vi } from "vitest";
import { ffmpegPath, optimizeVideo } from "./encode";

vi.mock("node:fs/promises", async (original) => ({
  ...(await original<typeof import("node:fs/promises")>()),
  link: async () => {
    throw new Error("no space left on device");
  },
}));

test("a failure while putting the finished clip in place leaves nothing behind", async () => {
  const ffmpeg = ffmpegPath(fileURLToPath(new URL("../../vendor/ffmpeg", import.meta.url)));
  const folder = await mkdtemp(path.join(tmpdir(), "studio-video-"));
  try {
    const source = path.join(folder, "clip.mp4");
    execFileSync(ffmpeg, [
      ...["-v", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=30"],
      ...["-t", "1", "-c:v", "libx264", "-pix_fmt", "yuv420p", source],
    ]);
    await expect(optimizeVideo(ffmpeg, source, path.join(folder, "out.mp4"))).rejects.toThrow(
      "no space left on device",
    );
    expect(await readdir(folder)).toEqual(["clip.mp4"]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
