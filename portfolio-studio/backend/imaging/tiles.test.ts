import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Protection } from "../api/api";
import { renderJob } from "./render";
import { addTint, blur, tilePattern, tintFor, tintOf } from "./tiles";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");
const fontFile = path.resolve(import.meta.dirname, "../../assets/fonts/LiberationSans-Bold.ttf");
const TIMEOUT_MS = 60_000;
const photo = (name: string) => path.join(repositoryDir, "images/Photography", name);

let folder: string;
beforeAll(() => (folder = mkdtempSync(path.join(tmpdir(), "studio-tiles-"))));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const pixels = (image: Buffer | string) =>
  sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });

async function render(file: string, protect: Protection[], longSide?: null) {
  const { bytes, change } = await renderJob({
    ...{ kind: "render", file, fontFile, siteFolder: repositoryDir },
    recipe: { rotation: 0, straighten: 0, protect, longSide },
    settings: {
      rights: { author: "Owner", copyright: "(c) Owner", usageTerms: "No AI training" },
      watermark: { text: "Test Author" },
      protect: { images: ["corner", "tiled", "copyright", "ai"], videos: [] },
    },
  });
  return { ...(await pixels(Buffer.from(bytes))), bytes, change: change! };
}

async function flat(background: string) {
  const file = path.join(folder, `${background.slice(1)}.png`);
  await sharp({ create: { width: 900, height: 600, channels: 3, background } })
    .png()
    .toFile(file);
  return file;
}

/** The mean of |red, green and blue mixed by `shares`|, over every pixel after `size` px of blur. */
function difference(a: Buffer, b: Buffer, width: number, shares: number[], size: number) {
  const height = a.length / 3 / width;
  const mixed = new Float32Array(width * height).map((_, index) =>
    shares.reduce((sum, share, at) => sum + share * (b[index * 3 + at] - a[index * 3 + at]), 0),
  );
  const seen = blur(mixed, width, height, size);
  return seen.reduce((sum, value) => sum + Math.abs(value), 0) / seen.length;
}

// Eyes resolve brightness finely and color coarsely, so a tint that changes brightness shows at
// page size. The old tiled watermark did, on every photo.
it.each(["DSCF7534_crop.jpg.webp", "DSCF2527_crop.jpg.webp", "DSCF4154_crop.webp"])(
  "tints %s without changing its brightness",
  async (name) => {
    const { data, info } = await pixels(photo(name));
    const pattern = await tilePattern(info.width, info.height, "Test Author", fontFile);
    const marked = addTint(data, 3, tintFor(data, info, pattern));

    const brightness = difference(data, marked, info.width, [0.299, 0.587, 0.114], 1);
    const blue = difference(data, marked, info.width, [0, 0, 1], 1);
    expect(blue).toBeGreaterThan(0.1);
    expect(brightness).toBeLessThan(blue / 25);
  },
  TIMEOUT_MS,
);

// The tiles cover the image, or cropping would leave a clean part.
it(
  "puts the text in every part of the image",
  async () => {
    const pattern = await tilePattern(1000, 750, "Test Author", fontFile);
    for (let top = 0; top < 750; top += 250)
      for (let left = 0; left < 1000; left += 500) {
        let most = 0;
        for (let y = top; y < top + 250; y++)
          for (let x = left; x < left + 500; x++) most = Math.max(most, pattern[y * 1000 + x]);
        expect(most).toBeGreaterThan(0.9);
      }
  },
  TIMEOUT_MS,
);

// The table says what the finished file has, so a mark that nothing can show must not be listed.
it(
  "lists the tiled watermark only where it survives",
  async () => {
    const has = async (file: string) =>
      (await render(file, ["tiled"])).change.protections.includes("tiled");
    expect(await has(await flat("#808080"))).toBe(true);
    expect(await has(photo("DSCF2527_crop.jpg.webp"))).toBe(true);
    expect(await has(await flat("#000000"))).toBe(false);
    expect(await has(await flat("#ffffff"))).toBe(false);
    // A night photo, where WebP drops the tint.
    expect(await has(photo("DSCF1359_crop.jpg.webp"))).toBe(false);
  },
  TIMEOUT_MS,
);

// Each protection is a separate choice for each file.
it(
  "adds only the protections that were chosen",
  async () => {
    const file = photo("DSCF2527_crop.jpg.webp");
    const plain = await render(file, []);
    expect(plain.change.protections).toEqual([]);
    expect(plain.change.to.hidden).toEqual([]);

    for (const each of ["corner", "tiled", "copyright", "ai"] as const) {
      const { data, bytes, change } = await render(file, [each]);
      expect(change.protections).toEqual([each]);
      expect(data.equals(plain.data)).toBe(each === "copyright" || each === "ai");
      const { exif, xmpAsString = "" } = await sharp(bytes).metadata();
      expect(!!exif?.includes("(c) Owner")).toBe(each === "copyright");
      expect(xmpAsString.includes("(c) Owner")).toBe(each === "copyright");
      expect(xmpAsString.includes("PROHIBITED-AIMLTRAINING")).toBe(each === "ai");
      expect(xmpAsString.includes("No AI training")).toBe(each === "ai");
    }
  },
  TIMEOUT_MS,
);

// The owner can keep a photo's own size, which is far more than the tint is worked out on.
it(
  "tints a photo that keeps its size",
  async () => {
    const large = path.join(folder, "large.jpg");
    const small = await pixels(photo("DSCF2527_crop.jpg.webp"));
    const width = 2200;
    await sharp(small.data, { raw: small.info }).resize({ width }).jpeg().toFile(large);
    const { change, info } = await render(large, ["tiled"], null);
    expect(info.width).toBe(width);
    expect(change.protections).toEqual(["tiled"]);

    const image = await pixels(large);
    const marked = await (await tintOf(image, "Test Author", fontFile)).add();
    const seen = (shares: number[]) => difference(image.data, marked, width, shares, 3);
    expect(seen([0.299, 0.587, 0.114])).toBeLessThan(seen([0, 0, 1]) / 25);
  },
  TIMEOUT_MS,
);

it(
  "tints a gray JPEG, which has one channel",
  async () => {
    const gray = path.join(folder, "gray.jpg");
    await sharp(photo("DSCF2527_crop.jpg.webp")).greyscale().jpeg().toFile(gray);
    const { change, info } = await render(gray, ["tiled", "corner"]);
    expect(info.channels).toBe(3);
    expect(change.protections).toEqual(["corner", "tiled"]);
  },
  TIMEOUT_MS,
);
