import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Clips } from "./clips";
import { probeVideo } from "./encode";
import { clipResponse } from "./handlers";
import { FFMPEG, makeTestClip } from "./test-clips";

let root: string;
let clips: Clips;
const work = () => path.join(root, "work");
const source = (name: string) => path.join(root, name);
const finished = (id: string) =>
  expect.poll(() => clips.status(id)?.state, { timeout: 30_000 }).not.toBe("working");

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "studio-clips-"));
  clips = new Clips(FFMPEG, work());
});
afterEach(async () => {
  await clips.clear();
  await rm(root, { recursive: true, force: true });
});

// The window shows four sizes and must copy the file whose size it showed.
it("makes both versions with and without sound, and only reads the chosen file", async () => {
  const file = makeTestClip(source("bridge.mov"), { sound: "tone" });
  const before = await readFile(file);
  const { id } = clips.add(file, "collapseBolt");
  await finished(id);

  expect(clips.status(id)).toMatchObject({
    state: "ready",
    chosen: { bytes: before.length, width: 1920, height: 1080, fps: 60, hidden: ["place"] },
    original: { silent: { width: 1920, height: 1080, fps: 60, audio: null, hidden: [] } },
    smaller: { silent: { width: 1280, height: 720, fps: 30, audio: null, hidden: [] } },
  });
  for (const version of ["original", "smaller"] as const)
    for (const keepSound of [false, true]) {
      const chosen = clips.chosen(id, version, keepSound)!;
      const { size } = await stat(chosen.file);
      expect(chosen.status[version]![keepSound ? "withSound" : "silent"].bytes).toBe(size);
      expect(chosen.sound).toBe(keepSound);
      expect((await probeVideo(FFMPEG, chosen.file)).hasSound).toBe(keepSound);
      expect((await readFile(chosen.file)).includes("37.7749")).toBe(false);
    }
  expect(await readFile(file)).toEqual(before);
}, 60_000);

it("has no sound to keep from a silent track, and a still for a format it cannot play", async () => {
  const { id } = clips.add(
    makeTestClip(source("old.mp4"), { sound: "silent", codec: "mpeg4" }),
    "collapseBolt",
  );
  await finished(id);

  expect(clips.status(id)).toMatchObject({
    state: "ready",
    chosen: { hasSound: false },
    original: null,
  });
  expect(clips.chosen(id, "smaller", true)?.sound).toBe(false);
  expect(clips.chosen(id, "original", false)).toBeNull();
  expect(path.extname(clips.file(id, "still")!)).toBe(".jpg");
}, 60_000);

// One bad file must not take the rest of the import with it.
it("goes on after a damaged file, and leaves nothing behind once cleared", async () => {
  await writeFile(source("broken.mp4"), "not a video");
  const broken = clips.add(source("broken.mp4"), "collapseBolt");
  const good = clips.add(makeTestClip(source("good.mp4")), "collapseBolt");
  await finished(good.id);

  expect(clips.status(broken.id)).toEqual({
    state: "failed",
    message: "broken.mp4 could not be read as a video",
  });
  expect(clips.status(good.id)?.state).toBe("ready");
  await clips.drop(good.id);
  expect(await readdir(work())).toEqual([]);
  await clips.clear();
  expect((await readdir(root)).sort()).toEqual(["broken.mp4", "good.mp4"]);
}, 60_000);

// Closing Studio clears the queue. An ffmpeg left running would keep writing after it.
it("stops ffmpeg when cleared, for the running clip and the waiting one", async () => {
  // H.264 would take most of the time here on a busy machine.
  const file = makeTestClip(source("long.mp4"), { seconds: 20, codec: "mpeg4" });
  const [running, waiting] = [clips.add(file, "a"), clips.add(file, "a")];
  await expect
    .poll(() => (clips.status(running.id) as { progress?: number })?.progress, { timeout: 30_000 })
    .toBeGreaterThan(0);

  const start = Date.now();
  await clips.clear();

  // Left to finish, ffmpeg would need many seconds more.
  expect(Date.now() - start).toBeLessThan(5_000);
  expect(clips.status(waiting.id)).toBeNull();
  expect(await readdir(root)).toEqual(["long.mp4"]);
}, 60_000);

it("serves a version in the ranges a player asks for, and nothing else", async () => {
  const { id } = clips.add(makeTestClip(source("clip.mp4")), "collapseBolt");
  await finished(id);
  const bytes = await readFile(clips.file(id, "smaller")!);
  const get = (name: string, range: string | null = null) =>
    clipResponse(clips, new URL(`portfolio://clip/${id}/${name}`), range);

  const whole = await get("smaller");
  expect(whole.status).toBe(200);
  expect(whole.headers.get("content-type")).toBe("video/mp4");
  expect(Buffer.from(await whole.arrayBuffer())).toEqual(bytes);
  const part = await get("smaller", "bytes=10-19");
  expect(part.status).toBe(206);
  expect(part.headers.get("content-range")).toBe(`bytes 10-19/${bytes.length}`);
  expect(Buffer.from(await part.arrayBuffer())).toEqual(bytes.subarray(10, 20));
  expect((await get("smaller", `bytes=${bytes.length}-`)).status).toBe(416);
  expect((await get("../clip.mp4")).status).toBe(404);
}, 60_000);
