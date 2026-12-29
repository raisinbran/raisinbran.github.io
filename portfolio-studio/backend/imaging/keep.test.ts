import { readFile } from "node:fs/promises";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { HiddenKind } from "../api/api";
import type { PhotoOutputFormat } from "../../shared/photo-format";
import { readExif, writeExif, type ExifTag } from "./exif";
import { imageFacts } from "./facts";
import { renderJob } from "./render";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");
// Carries GPS and the camera's Make and Model.
const PHONE_PHOTO = path.join(repositoryDir, "images/Bolt/20160726_144633.jpg");
const RENDER_TIMEOUT_MS = 30_000;

let folder: string;
beforeAll(() => (folder = mkdtempSync(path.join(tmpdir(), "studio-keep-"))));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function render(file: string, keep?: HiddenKind[], format: PhotoOutputFormat = "webp") {
  const { bytes, change } = await renderJob({
    ...{ kind: "render", file, recipe: { rotation: 0, straighten: 0, keep }, format },
    settings: {
      rights: { author: "Owner", copyright: "(c) Owner", usageTerms: "Ask" },
      watermark: { text: "Owner" },
      protect: { images: ["corner", "copyright", "ai"], videos: [] },
    },
    fontFile: path.resolve(import.meta.dirname, "../../assets/fonts/LiberationSans-Bold.ttf"),
    siteFolder: repositoryDir,
  });
  const metadata = await sharp(bytes).metadata();
  return {
    bytes,
    change: change!,
    tags: readExif(metadata.exif!).tags,
    xmp: metadata.xmpAsString!,
  };
}

const value = (tags: ExifTag[], directory: ExifTag["directory"], id: number) =>
  tags.find((tag) => tag.directory === directory && tag.id === id)?.data;

const LATITUDE = 2;
const MAKER_NOTE = 0x927c;
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);

describe("keeping hidden data", () => {
  // The owner publishes on the strength of the table, so one kind must never bring another along.
  it.each(["webp", "jpg", "png"] as const)(
    "copies only the kinds that were kept, with Studio's rights, to a %s",
    async (format) => {
      const original = readExif((await sharp(PHONE_PHOTO).metadata()).exif!).tags;
      for (const kind of ["place", "date", "camera"] as const) {
        const { bytes, change, tags } = await render(PHONE_PHOTO, [kind], format);
        expect(change.from!.keepable).toContain(kind);
        expect(change.to.hidden).toEqual(
          ["place", "date", "camera", "rights"].filter(
            (each) => each === kind || each === "rights",
          ),
        );
        expect(value(tags, "image", 0x8298)!.toString()).toContain("(c) Owner");
        expect(value(tags, "place", LATITUDE)).toEqual(
          kind === "place" ? value(original, "place", LATITUDE) : undefined,
        );
        // The picture still decodes after its EXIF block was replaced.
        expect((await sharp(bytes).raw().toBuffer()).length).toBeGreaterThan(0);
      }
      expect((await render(PHONE_PHOTO, undefined, format)).change.to.hidden).toEqual(["rights"]);
    },
    RENDER_TIMEOUT_MS,
  );

  // The preview shows the photo before cropping, and the maker's block can hold a serial number.
  it(
    "never copies the camera's preview, its maker's block or its orientation",
    async () => {
      // Stored on its side, with numbers in the other byte order.
      const file = path.join(repositoryDir, "images/Bolt/File_000.jpeg");
      const { exif: before } = await sharp(file).metadata();
      expect(value(readExif(before!).tags, "camera", MAKER_NOTE)).toBeDefined();
      expect(before!.includes(JPEG_START)).toBe(true);

      const { tags, bytes, change } = await render(file, ["place", "date", "camera", "other"]);
      expect(change.to.hidden).toContain("camera");
      expect(value(tags, "camera", MAKER_NOTE)).toBeUndefined();
      const { exif, width, height, orientation } = await sharp(bytes).metadata();
      expect(exif!.includes(JPEG_START)).toBe(false);
      expect([width, height, orientation ?? 1]).toEqual([750, 1000, 1]);
    },
    RENDER_TIMEOUT_MS,
  );

  it(
    "copies the title, description and keywords, without the editing history or another's rights",
    async () => {
      const file = path.join(folder, "edited.jpg");
      const xmp =
        `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
        `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" crs:Exposure2012="+0.50">` +
        `<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Nuts &amp; bolts</rdf:li></rdf:Alt></dc:title>` +
        `<dc:subject><rdf:Bag><rdf:li>bridge</rdf:li><rdf:li>night</rdf:li></rdf:Bag></dc:subject>` +
        `<dc:creator><rdf:Seq><rdf:li>Someone else</rdf:li></rdf:Seq></dc:creator>` +
        `</rdf:Description></rdf:RDF></x:xmpmeta>`;
      const plain = sharp({ create: { width: 40, height: 30, channels: 3, background: "#369" } });
      writeFileSync(file, await plain.withXmp(xmp).jpeg().toBuffer());

      const kept = await render(file, ["other"]);
      expect(kept.xmp).toContain("Nuts &amp; bolts");
      expect(kept.xmp).toContain("<rdf:li>bridge</rdf:li><rdf:li>night</rdf:li>");
      expect(kept.xmp).toContain("<rdf:li>Owner</rdf:li>");
      expect(kept.xmp).not.toMatch(/Exposure|Someone else/);
      expect(kept.change.to.hidden).toEqual(["rights", "other"]);
      expect((await render(file)).xmp).not.toContain("bridge");
    },
    RENDER_TIMEOUT_MS,
  );

  // Only a kind Studio can really copy may be offered.
  it("offers nothing from a damaged block or from data it cannot copy", async () => {
    const photo = await readFile(PHONE_PHOTO);
    const cut = Buffer.from(photo);
    // The number of tags in the first directory, now far more than there are.
    cut.writeUInt16LE(0xfff0, cut.indexOf("II*\0") + 8);
    expect(await imageFacts(cut)).toMatchObject({ keepable: [] });
    expect((await imageFacts(cut)).hidden).toContain("other");

    const edited = await sharp({ create: { width: 9, height: 9, channels: 3, background: "#369" } })
      .withXmp(`<x:xmpmeta xmlns:x="adobe:ns:meta/" xmlns:crs="c" crs:Exposure="1"/>`)
      .jpeg()
      .toBuffer();
    expect(await imageFacts(edited)).toMatchObject({ hidden: ["other"], keepable: [] });
  });

  // sharp does not report a TIFF's tags, so the window used to say "None" for them.
  it("reads the hidden data of a TIFF file", async () => {
    const place: ExifTag = {
      ...{ directory: "place", id: LATITUDE, type: 5, count: 3, data: Buffer.alloc(24, 1) },
      kind: "place",
    };
    const tiff = writeExif([place]).subarray(6);
    const image = await sharp({ create: { width: 9, height: 9, channels: 3, background: "#369" } })
      .tiff()
      .toBuffer();
    // The picture's own directory, joined to the end with a pointer to the coordinates.
    const { tags } = readExif(image);
    expect(tags.every(({ kind }) => kind === null)).toBe(true);
    const at = image.length + (image.length % 2);
    const moved = Buffer.alloc(at + 2 + (tags.length + 1) * 12 + 4 + tiff.length);
    image.copy(moved);
    const from = image.readUInt32LE(4);
    moved.writeUInt16LE(tags.length + 1, at);
    image.copy(moved, at + 2, from + 2, from + 2 + tags.length * 12);
    const entry = at + 2 + tags.length * 12;
    moved.writeUInt16LE(0x8825, entry);
    moved.writeUInt16LE(4, entry + 2);
    moved.writeUInt32LE(1, entry + 4);
    const inner = entry + 12 + 4;
    moved.writeUInt32LE(inner, entry + 8);
    moved.writeUInt16LE(1, inner);
    moved.writeUInt16LE(LATITUDE, inner + 2);
    moved.writeUInt16LE(1, inner + 4);
    moved.writeUInt32LE(4, inner + 6);
    moved.writeUInt32LE(at, 4);

    expect(await imageFacts(moved)).toMatchObject({ format: "TIFF", hidden: ["place"] });
  });
});

it("reads back the tags it wrote, from a camera that stores numbers the other way round", () => {
  const big = Buffer.alloc(8 + 2 + 12 + 4);
  big.write("MM\0*", "latin1");
  big.writeUInt32BE(8, 4);
  big.writeUInt16BE(1, 8);
  // One ISO speed of 800, a two-byte number.
  big.writeUInt16BE(0x8827, 10);
  big.writeUInt16BE(3, 12);
  big.writeUInt32BE(1, 14);
  big.writeUInt16BE(800, 18);

  const { tags, whole } = readExif(big);
  expect(whole).toBe(true);
  expect(readExif(writeExif(tags)).tags).toEqual(tags);
  expect(tags[0].data.readUInt16LE()).toBe(800);
});
