import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp, { type Region } from "sharp";
import { afterEach, beforeEach, expect, it } from "vitest";
import { CORNERS } from "../../shared/protections";
import { Clips } from "./clips";
import type { ClipChoices, Protection } from "../api/api";
import { probeVideo, sampleFrames } from "./encode";
import { clipResponse } from "./handlers";
import { FFMPEG, makeTestClip, testMarks } from "./test-clips";

let root: string;
let clips: Clips;
const work = () => path.join(root, "work");
const source = (name: string) => path.join(root, name);
const finished = (id: string) =>
  expect.poll(() => clips.status(id)?.state, { timeout: 60_000 }).not.toBe("working");

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "studio-clips-"));
  clips = new Clips(FFMPEG, work(), testMarks());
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
  expect(clips.status(id)).toMatchObject({
    chosen: { keepable: ["place", "date", "camera", "other"] },
  });

  for (const kind of ["place", "date", "camera", "other"] as const) {
    const ready = (await clips.change(id, { keep: [kind] }))!;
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

  await clips.change(id, { keep: [] });
  const last = await probeVideo(FFMPEG, clips.chosen(id, "smaller", true)!.file);
  expect(last).toMatchObject({ hidden: [], tags: [] });
  expect(clips.status(id)).toMatchObject({ smaller: { withSound: { hidden: [] } } });
}, 60_000);

it("keeps hidden data in a .webm", async () => {
  const { id } = clips.add(makeTestClip(source("old.webm"), { codec: "libvpx" }), {
    ownerId: "collapseBolt",
  });
  await finished(id);

  await clips.change(id, { keep: ["place"] });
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

/** The first of a video's sampled frames. */
async function look(file: string, width: number, height: number) {
  const raw = path.join(root, `${path.basename(file)}.rgb`);
  await sampleFrames(FFMPEG, file, raw, { width, height, duration: 1 });
  const data = (await readFile(raw)).subarray(0, width * height * 3);
  await rm(raw);
  return sharp(data, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}
const difference = async (a: Buffer, b: Buffer, area?: Region) => {
  const read = (image: Buffer) =>
    (area ? sharp(image).extract(area) : sharp(image)).raw().toBuffer();
  const [one, other] = await Promise.all([read(a), read(b)]);
  return one.reduce((sum, value, index) => sum + Math.abs(value - other[index]), 0) / one.length;
};

// The owner asked for the marks on every video, with a choice for each file. A mark goes in during
// the one conversion, and "Original" then needs one of its own.
it("puts the chosen marks on both versions, and copies the original again without them", async () => {
  await clips.clear();
  clips = new Clips(FFMPEG, work(), testMarks(["corner"]));
  const file = makeTestClip(source("yard.mp4"), { sound: "tone" });
  const { id } = clips.add(file, { ownerId: "collapseBolt" });
  await finished(id);

  const pictures = async (version: "original" | "smaller", width: number, height: number) =>
    look(clips.file(id, version)!, width, height);
  expect(clips.status(id)).toMatchObject({
    protect: ["corner"],
    chosen: { protections: [] },
    original: { silent: { width: 1920, height: 1080, fps: 60, protections: ["corner"] } },
    smaller: { withSound: { width: 1280, height: 720, fps: 30, protections: ["corner"] } },
  });
  const marked = await pictures("smaller", 1280, 720);
  const large = await pictures("original", 1920, 1080);

  const plain = (await clips.change(id, { protect: [] }))!;
  expect(plain.original!.silent).toMatchObject({ protections: [], hidden: [] });
  const clean = await pictures("smaller", 1280, 720);
  const corner = { left: 1040, top: 670, width: 230, height: 40 };
  const elsewhere = await difference(marked, clean, { ...corner, left: 100, top: 100 });
  expect(await difference(marked, clean, corner)).toBeGreaterThan(0.5 + 2 * elsewhere);
  // Without a visible mark, the original's picture is copied bit by bit.
  const same = await look(file, 1920, 1080);
  expect(await difference(await pictures("original", 1920, 1080), same)).toBe(0);
  const largeCorner = { left: 1560, top: 1005, width: 345, height: 60 };
  const middle = await difference(large, same, { ...largeCorner, left: 100, top: 100 });
  expect(await difference(large, same, largeCorner)).toBeGreaterThan(0.5 + middle);
}, 120_000);

// A smaller size or fewer frames must be a choice, and the original does not depend on it.
it("makes the smaller version in the chosen size and rate, and leaves the original", async () => {
  const { id } = clips.add(makeTestClip(source("yard.mp4")), { ownerId: "collapseBolt" });
  await finished(id);
  await clips.change(id, { protect: ["corner"] });
  const original = await readFile(clips.file(id, "original")!);
  const size = async (choices: ClipChoices) => {
    const { smaller } = (await clips.change(id, choices))!;
    expect(await readFile(clips.file(id, "original")!)).toEqual(original);
    const { width, height, fps, protections } = smaller.silent;
    expect(protections).toEqual(["corner"]);
    return [width, height, fps];
  };
  expect(await size({ longSide: null, fps: null })).toEqual([1920, 1080, 60]);
  expect(await size({ longSide: 960 })).toEqual([960, 540, 60]);
  expect(await size({ longSide: 1280, fps: 30 })).toEqual([1280, 720, 30]);
}, 120_000);

it("tints every frame of a video, and says so only where the tint shows", async () => {
  await clips.clear();
  clips = new Clips(FFMPEG, work(), testMarks(["tiled"]));
  const gray = clips.add(makeTestClip(source("gray.mp4"), { picture: "color=gray" }), {
    ownerId: "collapseBolt",
  });
  const black = clips.add(makeTestClip(source("black.mp4"), { picture: "color=black" }), {
    ownerId: "collapseBolt",
  });
  await finished(black.id);

  expect(clips.status(gray.id)).toMatchObject({ smaller: { silent: { protections: ["tiled"] } } });
  expect(clips.status(black.id)).toMatchObject({
    ...{ protect: ["tiled"], smaller: { silent: { protections: [] } } },
  });
  const marked = await sharp(await look(clips.file(gray.id, "smaller")!, 1280, 720)).stats();
  const [red, green, blue] = marked.channels;
  // The letters are bluer than the gray, and the whole picture keeps its color and brightness.
  expect(blue.max - 128).toBeGreaterThan(8);
  for (const { mean } of [red, green, blue]) expect(Math.abs(mean - 128)).toBeLessThan(2.5);
  const luma = 0.2126 * red.stdev + 0.0722 * blue.stdev - 0.7152 * green.stdev;
  expect(Math.abs(luma)).toBeLessThan(blue.stdev / 4);
}, 120_000);

// The corner is a choice for each file, because something else may be in the usual one.
it.each([
  { shape: "landscape", width: 960, height: 540 },
  { shape: "portrait", width: 540, height: 960 },
])(
  "puts the corner mark in the chosen corner ($shape)",
  async ({ width, height }) => {
    await clips.clear();
    clips = new Clips(FFMPEG, work(), testMarks([]));
    const size = `${width}x${height}`;
    const { id } = clips.add(makeTestClip(source("gray.mp4"), { size, picture: "color=gray" }), {
      ownerId: "collapseBolt",
    });
    await finished(id);
    const plain = await look(clips.file(id, "smaller")!, width, height);
    const area = { width: 200, height: 30 };
    const places = {
      "bottom-right": { left: width - 212, top: height - 42, ...area },
      "bottom-left": { left: 12, top: height - 42, ...area },
      "top-right": { left: width - 212, top: 12, ...area },
      "top-left": { left: 12, top: 12, ...area },
    };
    for (const corner of CORNERS) {
      await clips.change(id, { protect: ["corner"], corner });
      for (const version of ["original", "smaller"] as const) {
        const marked = await look(clips.file(id, version)!, width, height);
        for (const place of CORNERS) {
          const change = await difference(marked, plain, places[place]);
          if (place === corner) expect(change).toBeGreaterThan(1);
          else expect(change).toBeLessThan(0.2);
        }
      }
    }
  },
  120_000,
);

// Each note is written into the file, and the table must show what the file really says.
it("writes the copyright and the AI notice into an .mp4 and a .webm", async () => {
  for (const [name, options] of [
    ["new.mp4", {}],
    ["old.webm", { codec: "libvpx" }],
  ] as const) {
    const { id } = clips.add(makeTestClip(source(name), options), { ownerId: "collapseBolt" });
    await finished(id);
    for (const protect of [["copyright"], ["ai"], ["copyright", "ai"]] as Protection[][]) {
      const ready = (await clips.change(id, { protect, keep: ["place"] }))!;
      const { file } = clips.chosen(id, "original", false)!;
      expect(path.extname(file)).toBe(path.extname(name));
      expect(ready.original!.silent).toMatchObject({
        protections: protect,
        hidden: ["place", "rights"],
      });
      const bytes = await readFile(file);
      expect(bytes.includes("(c) Owner")).toBe(protect.includes("copyright"));
      expect(bytes.includes("No AI training")).toBe(protect.includes("ai"));
    }
  }
}, 120_000);

// Optimize opens files that Studio marked before; a second mark over the first would be a smudge.
it("does not draw a mark on a video that has it already", async () => {
  await clips.clear();
  clips = new Clips(FFMPEG, work(), testMarks(["corner", "ai"]));
  const first = clips.add(makeTestClip(source("first.mp4")), { ownerId: "collapseBolt" });
  await finished(first.id);
  await clips.change(first.id, { corner: "top-left" });
  const site = source("site.mp4");
  await writeFile(site, await readFile(clips.chosen(first.id, "smaller", false)!.file));

  const { id } = clips.add(site, { src: "video/site.mp4" });
  await finished(id);
  expect(clips.status(id)).toMatchObject({
    chosen: { protections: ["corner", "ai"], corner: "top-left" },
    protect: ["ai"],
    original: { silent: { protections: ["corner", "ai"], corner: "top-left" } },
    smaller: { silent: { protections: ["corner", "ai"], corner: "top-left" } },
  });
}, 120_000);
