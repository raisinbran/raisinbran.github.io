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
  const { id } = clips.add(file, { ownerId: "collapseBolt" });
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
  const { id } = clips.add(makeTestClip(source("old.mp4"), { sound: "silent", codec: "mpeg4" }), {
    ownerId: "collapseBolt",
  });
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

// Each kind is a separate choice, and the table must show what the finished file really says.
it("adds only the hidden data that was kept to every version, and takes it out again", async () => {
  const file = makeTestClip(source("phone.mov"), {
    sound: "tone",
    tags: {
      creation_time: "2026-01-02T03:04:05Z",
      "com.apple.quicktime.make": "Phone maker",
      title: "Two\nlines = one; #title",
    },
  });
  const { id } = clips.add(file, { ownerId: "collapseBolt" });
  await finished(id);
  const plain = clips.chosen(id, "smaller", true)!.file;
  expect(clips.status(id)).toMatchObject({
    chosen: { keepable: ["place", "date", "camera", "other"] },
  });

  for (const kind of ["place", "date", "camera", "other"] as const) {
    const ready = (await clips.keep(id, [kind]))!;
    for (const version of ["original", "smaller"] as const)
      for (const keepSound of [false, true]) {
        const facts = ready[version]![keepSound ? "withSound" : "silent"];
        const { file: kept } = clips.chosen(id, version, keepSound)!;
        expect(facts).toMatchObject({ hidden: [kind], bytes: (await stat(kept)).size });
        expect(await probeVideo(FFMPEG, kept)).toMatchObject({
          ...{ hidden: [kind], hasSound: keepSound, width: facts.width },
        });
      }
  }
  const { tags } = await probeVideo(FFMPEG, clips.chosen(id, "original", false)!.file);
  expect(tags.find(({ name }) => name === "title")?.value).toBe("Two\nlines = one; #title");

  await clips.keep(id, []);
  expect(clips.chosen(id, "smaller", true)!.file).toBe(plain);
  expect(clips.status(id)).toMatchObject({ smaller: { withSound: { hidden: [] } } });
}, 60_000);

it("keeps hidden data in a .webm", async () => {
  const { id } = clips.add(makeTestClip(source("old.webm"), { codec: "libvpx" }), {
    ownerId: "collapseBolt",
  });
  await finished(id);

  await clips.keep(id, ["place"]);
  const { file } = clips.chosen(id, "original", false)!;
  expect(path.extname(file)).toBe(".webm");
  expect((await probeVideo(FFMPEG, file)).tags).toMatchObject([{ value: "+37.7749-122.4194/" }]);
}, 60_000);

// One bad file must not take the rest of the import with it.
it("goes on after a damaged file, and leaves nothing behind once cleared", async () => {
  await writeFile(source("broken.mp4"), "not a video");
  const broken = clips.add(source("broken.mp4"), { ownerId: "collapseBolt" });
  const good = clips.add(makeTestClip(source("good.mp4")), { ownerId: "collapseBolt" });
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
  const file = makeTestClip(source("long.mp4"), { seconds: 20 });
  const [running, waiting] = [clips.add(file, { ownerId: "a" }), clips.add(file, { ownerId: "a" })];
  await expect
    .poll(() => (clips.status(running.id) as { progress?: number })?.progress, { timeout: 30_000 })
    .toBeGreaterThan(0);

  await clips.clear();

  expect(clips.status(waiting.id)).toBeNull();
  expect(await readdir(root)).toEqual(["long.mp4"]);
}, 60_000);

it("serves a version in the ranges a player asks for, and nothing else", async () => {
  const { id } = clips.add(makeTestClip(source("clip.mp4")), { ownerId: "collapseBolt" });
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
