import { execFileSync } from "node:child_process";
import path from "node:path";
import { ffmpegPath } from "./encode";

/** The pinned ffmpeg, which `npm test` fetches first. */
export const FFMPEG = ffmpegPath(path.resolve(import.meta.dirname, "../../vendor/ffmpeg"));

interface TestClip {
  sound?: "tone" | "silent";
  codec?: string;
  seconds?: number;
  size?: string;
  /** Hidden data besides the location. */
  tags?: Record<string, string>;
}

/** Writes a moving test picture that carries a location, as phone clips do. */
export function makeTestClip(
  file: string,
  { sound, codec = "libx264", seconds = 1, size = "1920x1080", tags = {} }: TestClip = {},
): string {
  const audio = sound && { tone: "sine=frequency=440", silent: "anullsrc" }[sound];
  execFileSync(FFMPEG, [
    ...["-v", "error", "-f", "lavfi", "-i", `testsrc=size=${size}:rate=60`],
    ...(audio ? ["-f", "lavfi", "-i", audio] : []),
    ...["-t", String(seconds), "-c:v", codec, "-pix_fmt", "yuv420p"],
    ...["-c:a", file.endsWith(".webm") ? "libopus" : "aac"],
    ...Object.entries(tags).flatMap(([name, value]) => ["-metadata", `${name}=${value}`]),
    // Without this an MP4 or MOV drops the names it does not know.
    ...(Object.keys(tags).length ? ["-movflags", "use_metadata_tags"] : []),
    ...["-metadata", "location=+37.7749-122.4194/", file],
  ]);
  return file;
}
