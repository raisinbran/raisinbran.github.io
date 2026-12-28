import { describe, expect, it } from "vitest";
import type { ClipReady, VideoFacts } from "../backend/api/api";
import { clipProblem, clipRows, defaultVersion, megabytes } from "./clips";

const MB = 1024 * 1024;
const file = (megabytes: number, more: Partial<VideoFacts> = {}): VideoFacts => ({
  bytes: megabytes * MB,
  duration: 16,
  width: 1920,
  height: 1080,
  fps: 59.94,
  format: "MOV",
  codec: "h264",
  pixelFormat: "yuv420p",
  audio: null,
  hasSound: false,
  hidden: [],
  keepable: [],
  protections: [],
  ...more,
});
const clip = (original: number, smaller: number, playable = true): ClipReady => ({
  state: "ready",
  chosen: file(original + 1),
  original: playable ? { silent: file(original), withSound: file(original + 1) } : null,
  smaller: { silent: file(smaller), withSound: file(smaller + 1) },
  protect: [],
  pictures: "plain",
});

describe("choosing a version", () => {
  it("picks the smaller file, and the original when nothing was saved", () => {
    expect(defaultVersion(clip(48, 3), false)).toBe("smaller");
    expect(defaultVersion(clip(3, 4), false)).toBe("original");
    expect(defaultVersion(clip(3, 4, false), false)).toBe("smaller");
  });

  // GitHub rejects the push, so such a file would block publishing everything else.
  it("refuses a file over 100 MB, counting kept sound", () => {
    expect(clipProblem(clip(100, 3), "original", false)).toBeNull();
    expect(clipProblem(clip(100, 3), "original", true)).toMatch(/100 MB/);
    expect(clipProblem(clip(100, 3), "smaller", true)).toBeNull();
    expect(clipProblem(clip(9, 3, false), "original", false)).toMatch(/cannot play/);
  });
});

it("shows small files in KB, never as 0 MB", () => {
  expect([megabytes(3 * 1024), megabytes(48.23 * MB)]).toEqual(["3 KB", "48.2 MB"]);
});

// The owner decides from this table, so each value must be the file's own.
it("lists what each version changes in the chosen file", () => {
  const phone = file(48, {
    codec: "hevc",
    pixelFormat: "yuv420p10le",
    audio: "aac, mono, 69 kb/s",
    hasSound: true,
    hidden: ["place", "camera"],
  });
  const small = {
    width: 1280,
    height: 720,
    fps: 29.97,
    format: "MP4",
    protections: ["corner"],
  } as const;
  const silent = file(3, small);
  const loud = file(3.5, { ...small, audio: "aac, stereo, 128 kb/s", hasSound: true });
  const ready: ClipReady = {
    state: "ready",
    chosen: phone,
    original: null,
    smaller: { silent, withSound: loud },
    protect: ["corner"],
    pictures: "corner",
  };
  const rows = (keepSound: boolean) =>
    Object.fromEntries(
      clipRows(ready, ["original", "smaller"], keepSound).map((row) => [
        row.label,
        [row.from, ...row.to],
      ]),
    );

  expect(rows(false)).toEqual({
    Size: ["48.0 MB", null, "3.0 MB"],
    Resolution: ["1920 × 1080", null, "1280 × 720"],
    "Bit rate": ["25.2 Mbit/s", null, "1.6 Mbit/s"],
    "Frame rate": ["59.94 fps", null, "29.97 fps"],
    Format: ["MOV, HEVC", null, "MP4, H.264"],
    Color: ["10-bit 4:2:0", null, "8-bit 4:2:0"],
    Sound: ["AAC, mono, 69 kbit/s", null, "None"],
    "Hidden data": ["Place, camera", null, "None"],
    Protections: ["", null, "Corner watermark"],
  });
  expect(rows(true).Sound).toEqual(["AAC, mono, 69 kbit/s", null, "AAC, stereo, 128 kbit/s"]);
  expect(rows(true).Size[2]).toBe("3.5 MB");
  expect(clipRows(clip(9, 3), ["smaller"], false).map((row) => row.label)).not.toContain("Color");
});
