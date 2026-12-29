import { execFileSync } from "node:child_process";
import path from "node:path";
import type { Protection } from "../api/api";
import { videoCheckJob, videoMarksJob } from "../imaging/video-marks";
import type { ClipMarks } from "./clips";
import { ffmpegPath } from "./encode";

/** The pinned ffmpeg, which `npm test` fetches first. */
export const FFMPEG = ffmpegPath(path.resolve(import.meta.dirname, "../../vendor/ffmpeg"));

interface TestClip {
  sound?: "tone" | "silent";
  codec?: string;
  seconds?: number;
  size?: string;
  /** What ffmpeg's lavfi draws, such as "color=gray". */
  picture?: string;
  /** Hidden data besides the location. */
  tags?: Record<string, string>;
}

/** Writes a moving test picture that carries a location, as phone clips do. */
export function makeTestClip(
  file: string,
  {
    sound,
    codec = "libx264",
    seconds = 1,
    size = "1920x1080",
    picture = "testsrc",
    tags = {},
  }: TestClip = {},
): string {
  const audio = sound && { tone: "sine=frequency=440", silent: "anullsrc" }[sound];
  execFileSync(FFMPEG, [
    ...[
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      `${picture}${picture.includes("=") ? ":" : "="}size=${size}:rate=60`,
    ],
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

const repository = path.resolve(import.meta.dirname, "../../..");

/** Draws marks without a worker thread, which needs the built app. */
export const testMarks = (protect: Protection[] = []): ClipMarks => {
  const files = {
    fontFile: path.join(repository, "portfolio-studio/assets/fonts/LiberationSans-Bold.ttf"),
    siteFolder: repository,
  };
  return {
    settings: () => ({
      rights: { author: "Owner", copyright: "(c) Owner & Co", usageTerms: "No AI training" },
      watermark: { text: "Test Author" },
      protect: { images: [], videos: protect },
    }),
    draw: (job) => videoMarksJob({ ...job, ...files }),
    check: videoCheckJob,
  };
};
