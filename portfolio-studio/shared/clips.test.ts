import { describe, expect, it } from "vitest";
import type { ClipReady } from "../backend/api/api";
import { clipProblem, defaultVersion, megabytes } from "./clips";

const MB = 1024 * 1024;
const clip = (original: number, smaller: number, playable = true): ClipReady => ({
  state: "ready",
  seconds: 5,
  hasSound: true,
  playable,
  original: { silent: original * MB, withSound: (original + 1) * MB },
  smaller: { silent: smaller * MB, withSound: (smaller + 1) * MB },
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
