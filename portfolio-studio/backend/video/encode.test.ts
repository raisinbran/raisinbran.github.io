import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { VIDEO_SETTINGS, canKeepOriginal, optimizeVideo, probeVideo, stripVideo } from "./encode";
import { FFMPEG, makeTestClip } from "./test-clips";

const ffmpeg = FFMPEG;
// Making a clip took up to 5 s, Vitest's default limit, on GitHub's Windows runner while the other
// tests ran ffmpeg too.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const PLACE = "+37.7749-122.4194/";
let folder: string;
const file = (name: string) => path.join(folder, name);

/** A one-second 60 fps clip larger than the limit, with a location and the given sound. */
const makeClip = (name: string, sound: "tone" | "silent" | "none", codec?: string) =>
  makeTestClip(file(name), { sound: sound === "none" ? undefined : sound, codec });

const describe = (name: string) =>
  spawnSync(ffmpeg, ["-hide_banner", "-i", file(name)], { encoding: "utf8" }).stderr;

/** A fingerprint of every decoded frame. */
const frames = (name: string) =>
  execFileSync(ffmpeg, ["-v", "error", "-i", file(name), "-map", "0:v", "-f", "framemd5", "-"], {
    encoding: "utf8",
  });

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "studio-video-"));
  makeClip("tone.mov", "tone");
});
afterAll(() => rm(folder, { recursive: true, force: true }));

test("the setting does not change unnoticed", () => {
  expect(VIDEO_SETTINGS).toEqual({
    longSide: 1280,
    fps: 30,
    crf: 23,
    preset: "slow",
    maxRate: 2500,
    audioRate: "128k",
  });
});

test("optimizing limits size and rate and drops sound and location", async () => {
  const before = await readFile(file("tone.mov"));
  expect(before.includes(PLACE)).toBe(true);
  const progress: number[] = [];
  await optimizeVideo(ffmpeg, file("tone.mov"), file("small.mp4"), {
    onProgress: (fraction) => progress.push(fraction),
  });
  const log = describe("small.mp4");
  expect(log).toMatch(/Video: h264 \(High\).*yuv420p.*1280x720.* 30 fps/);
  expect(log).not.toContain("Audio:");
  expect(log).not.toContain("location");
  expect((await readFile(file("small.mp4"))).includes(PLACE)).toBe(false);
  expect(progress.at(-1)).toBeGreaterThan(0.9);
  expect(await readFile(file("tone.mov"))).toEqual(before);
});

test("the owner's size and rate are followed, and nothing is enlarged", async () => {
  const small = async (name: string, longSide: number | null, fps: number | null) => {
    await optimizeVideo(ffmpeg, file("tone.mov"), file(name), { longSide, fps });
    return describe(name);
  };
  expect(await small("own.mp4", null, null)).toMatch(/1920x1080.* 60 fps/);
  expect(await small("less.mp4", 960, 24)).toMatch(/960x540.* 24 fps/);
  expect(await small("more.mp4", 2560, 120)).toMatch(/1920x1080.* 60 fps/);
});

test("Keep sound keeps one AAC track and still no location", async () => {
  await optimizeVideo(ffmpeg, file("tone.mov"), file("loud.mp4"), { keepSound: true });
  expect(describe("loud.mp4").match(/Audio: aac.*stereo/g)).toHaveLength(1);
  expect((await readFile(file("loud.mp4"))).includes(PLACE)).toBe(false);
});

test("a silent or missing sound track is nothing to keep", async () => {
  expect((await probeVideo(ffmpeg, file("tone.mov"))).hasSound).toBe(true);
  for (const sound of ["silent", "none"] as const) {
    const clip = makeClip(`${sound}.mp4`, sound);
    expect((await probeVideo(ffmpeg, clip)).hasSound).toBe(false);
  }
});

test("Keep original leaves the picture identical and drops the rest", async () => {
  await stripVideo(ffmpeg, file("tone.mov"), file("original.mp4"));
  expect(frames("original.mp4")).toBe(frames("tone.mov"));
  expect(describe("original.mp4")).not.toContain("Audio:");
  expect((await readFile(file("original.mp4"))).includes(PLACE)).toBe(false);
});

test("a format browsers may not play cannot be kept as it is", async () => {
  const clip = makeClip("old.mp4", "none", "mpeg4");
  expect(canKeepOriginal(await probeVideo(ffmpeg, clip))).toBe(false);
  await expect(stripVideo(ffmpeg, clip, file("old-copy.mp4"))).rejects.toThrow(/browsers/);
});

test("a damaged file, a cancel and a taken name leave no stray files", async () => {
  await writeFile(file("broken.mp4"), "not a video");
  const before = (await readdir(folder)).sort();
  await expect(optimizeVideo(ffmpeg, file("broken.mp4"), file("a.mp4"))).rejects.toThrow(
    "broken.mp4 could not be read as a video",
  );
  const abort = new AbortController();
  await expect(
    optimizeVideo(ffmpeg, file("tone.mov"), file("b.mp4"), {
      signal: abort.signal,
      onProgress: () => abort.abort(),
    }),
  ).rejects.toThrow(/abort/i);
  await expect(optimizeVideo(ffmpeg, file("tone.mov"), file("broken.mp4"))).rejects.toThrow(
    "already exists",
  );
  expect((await readdir(folder)).sort()).toEqual(before);
  expect(await readFile(file("broken.mp4"), "utf8")).toBe("not a video");
});

test("a file that appears under the output name during an encode is left alone", async () => {
  for (const [name, cancel] of [
    ["raced-cancel.mp4", true],
    ["raced-finish.mp4", false],
  ] as const) {
    const abort = new AbortController();
    const encode = optimizeVideo(ffmpeg, file("tone.mov"), file(name), {
      signal: abort.signal,
      onProgress: () => {
        writeFileSync(file(name), "theirs");
        if (cancel) abort.abort();
      },
    });
    await expect(encode).rejects.toThrow(cancel ? /abort/i : /already exists/);
    expect(await readFile(file(name), "utf8")).toBe("theirs");
  }
});

// A phone stores an upright clip sideways with a rotation, and browsers show it upright.
test("a file is described as it is shown, with the tags that say where and how it was made", async () => {
  execFileSync(ffmpeg, [
    ...["-v", "error", "-display_rotation", "90", "-i", file("tone.mov"), "-c", "copy"],
    ...["-metadata", "location=+37.7749-122.4194/", "-metadata", "make=Phone"],
    ...["-metadata", "creation_time=2026-01-02T03:04:05Z", "-metadata", "comment=Mine"],
    file("upright.mov"),
  ]);
  const upright = await probeVideo(ffmpeg, file("upright.mov"));
  expect(upright).toMatchObject({
    ...{ width: 1080, height: 1920, fps: 60, format: "MOV", codec: "h264", pixelFormat: "yuv420p" },
    hidden: ["place", "date", "camera", "other"],
  });
  expect(upright.audio).toMatch(/^aac, mono, \d+ kb\/s$/);

  await optimizeVideo(ffmpeg, file("upright.mov"), file("upright-small.mp4"), { keepSound: true });
  await stripVideo(ffmpeg, file("upright.mov"), file("upright-original.mp4"));
  expect(await probeVideo(ffmpeg, file("upright-small.mp4"))).toMatchObject({
    ...{ width: 720, height: 1280, fps: 30, format: "MP4", hidden: [] },
    audio: expect.stringMatching(/^aac, stereo/),
  });
  expect(await probeVideo(ffmpeg, file("upright-original.mp4"))).toMatchObject({
    ...{ width: 1080, height: 1920, fps: 60, format: "MP4", hidden: [], audio: null },
  });

  const webm = await probeVideo(ffmpeg, makeClip("clip.webm", "none", "libvpx-vp9"));
  expect(webm).toMatchObject({ format: "WebM", codec: "vp9", width: 1920, fps: 60 });
});
