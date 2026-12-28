import { crc32 } from "node:zlib";
import type { HiddenKind } from "../api/api";
import type { PhotoOutputFormat } from "../../shared/photo-format";

/** One value stored in a photo's EXIF block. */
export interface ExifTag {
  directory: "image" | "camera" | "place";
  id: number;
  type: number;
  count: number;
  /** The value in little-endian order, whatever order the file uses. */
  data: Buffer;
  /** Null for how the file is laid out, such as its orientation, which says nothing of the photo. */
  kind: HiddenKind | "rights" | null;
}

const POINTERS: Record<number, ExifTag["directory"]> = { 0x8769: "camera", 0x8825: "place" };
// Bytes in one value, and in each number inside it, by EXIF type.
const TYPE_SIZES = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];
const NUMBER_SIZES = [0, 1, 1, 2, 4, 4, 1, 1, 2, 4, 4, 4, 8, 4];

// Date and time, with their time zones and fractions of a second.
const DATES = [0x0132, 0x9003, 0x9004, 0x9010, 0x9011, 0x9012, 0x9290, 0x9291, 0x9292];
// The satellites' time and date, which sit among the coordinates.
const PLACE_DATES = [0x0007, 0x001d];
// Artist, copyright and the author that Windows writes.
const RIGHTS = [0x013b, 0x8298, 0x9c9d];
// Document name, software, descriptions, host computer, comments and keywords.
const TEXTS = [
  ...[0x000b, 0x010d, 0x010e, 0x0131, 0x013c, 0x9286],
  ...[0x9c9b, 0x9c9c, 0x9c9e, 0x9c9f],
];
// Orientation, resolution, color space, sizes, versions and padding.
const TECHNICAL = [
  ...[0x0100, 0x0101, 0x0102, 0x0103, 0x0106, 0x0112, 0x0115, 0x011a, 0x011b, 0x0128, 0x0213],
  ...[0x9000, 0x9101, 0xa000, 0xa001, 0xa002, 0xa003, 0xa005, 0xc4a5, 0xea1c, 0xea1d],
  // How a TIFF file stores its pixels, and the other blocks it holds.
  ...[0x00fe, 0x00ff, 0x010a, 0x0111, 0x0116, 0x0117, 0x011c, 0x0129, 0x012d, 0x013d, 0x013e],
  ...[0x013f, 0x0140, 0x0142, 0x0143, 0x0144, 0x0145, 0x014a, 0x0152, 0x0153, 0x015b],
  ...[0x0211, 0x0212, 0x0214, 0x02bc, 0x83bb, 0x8649, 0x8773],
];
/** The camera maker's own block. Its contents point at places in the original file. */
const MAKER_NOTE = 0x927c;

function kindOf(directory: ExifTag["directory"], id: number): ExifTag["kind"] {
  if (directory === "place") return PLACE_DATES.includes(id) ? "date" : id === 0 ? null : "place";
  if (DATES.includes(id)) return "date";
  if (RIGHTS.includes(id)) return "rights";
  if (TEXTS.includes(id)) return "other";
  return TECHNICAL.includes(id) ? null : "camera";
}

/**
 * The tags of an EXIF block, or of a whole TIFF file, which has the same structure. The small
 * preview that cameras store beside them is left out. When the block is damaged, not `whole`, there
 * may be more in it than can be read.
 */
export function readExif(exif: Buffer): { tags: ExifTag[]; whole: boolean } {
  const start = exif.toString("latin1", 0, 16).search(/II\*\0|MM\0\*/);
  if (start < 0) return { tags: [], whole: false };
  const tiff = exif.subarray(start);
  const little = tiff.toString("latin1", 0, 2) === "II";
  const u16 = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  const tags: ExifTag[] = [];
  const read = (at: number, directory: ExifTag["directory"]) => {
    for (let index = 0; index < u16(at); index++) {
      const entry = at + 2 + index * 12;
      const id = u16(entry);
      const [type, count] = [u16(entry + 2), u32(entry + 4)];
      // Only the first directory points at the others, so a damaged file cannot make a loop.
      if (directory === "image" && POINTERS[id]) {
        read(u32(entry + 8), POINTERS[id]);
        continue;
      }
      const length = (TYPE_SIZES[type] ?? 0) * count;
      const from = length > 4 ? u32(entry + 8) : entry + 8;
      if (from + length > tiff.length) throw new RangeError("The value is cut short");
      const data = Buffer.from(tiff.subarray(from, from + length));
      if (!little) swap(data, NUMBER_SIZES[type]);
      tags.push({ directory, id, type, count, data, kind: kindOf(directory, id) });
    }
  };
  try {
    read(u32(4), "image");
  } catch {
    return { tags, whole: false };
  }
  return { tags, whole: true };
}

function swap(data: Buffer, size: number): void {
  if (size === 2) data.swap16();
  else if (size === 4) data.swap32();
  else if (size === 8) data.swap64();
}

/** The original's rights are never copied, because Studio writes the owner's own. */
export const canKeep = ({ kind, id, type }: ExifTag): boolean =>
  kind !== null && kind !== "rights" && id !== MAKER_NOTE && !!TYPE_SIZES[type];

/** Writes `tags` as a new EXIF block. */
export function writeExif(tags: ExifTag[]): Buffer {
  const directory = (name: ExifTag["directory"]) =>
    tags.filter((tag) => tag.directory === name).map((tag) => ({ ...tag }));
  const [image, camera, place] = [directory("image"), directory("camera"), directory("place")];
  const version = (id: number, type: number, name: "camera" | "place", data: Buffer) => ({
    ...{ directory: name, id, type, count: 4, data, kind: null },
  });
  // Readers expect the two inner directories to say which version of the format they follow.
  if (camera.length && !camera.some(({ id }) => id === 0x9000))
    camera.push(version(0x9000, 7, "camera", Buffer.from("0232")));
  if (place.length && !place.some(({ id }) => id === 0))
    place.push(version(0, 1, "place", Buffer.from([2, 3, 0, 0])));
  const pointer = (id: number) => {
    const tag: ExifTag = {
      ...{ directory: "image", id, type: 4, count: 1, data: Buffer.alloc(4), kind: null },
    };
    image.push(tag);
    return tag;
  };
  const cameraPointer = camera.length ? pointer(0x8769) : null;
  const placePointer = place.length ? pointer(0x8825) : null;

  const pad = (data: Buffer) => data.length + (data.length % 2);
  const size = (entries: ExifTag[]) =>
    entries.reduce((sum, { data }) => sum + (data.length > 4 ? pad(data) : 0), 0) +
    (entries.length ? 6 + entries.length * 12 : 0);
  const cameraAt = 8 + size(image);
  const placeAt = cameraAt + size(camera);
  cameraPointer?.data.writeUInt32LE(cameraAt);
  placePointer?.data.writeUInt32LE(placeAt);

  const block = Buffer.alloc(placeAt + size(place));
  block.write("II*\0", "latin1");
  block.writeUInt32LE(8, 4);
  for (const [at, entries] of [
    [8, image],
    [cameraAt, camera],
    [placeAt, place],
  ] as const) {
    if (!entries.length) continue;
    block.writeUInt16LE(entries.length, at);
    let free = at + 6 + entries.length * 12;
    entries
      .sort((a, b) => a.id - b.id)
      .forEach(({ id, type, count, data }, index) => {
        const entry = at + 2 + index * 12;
        block.writeUInt16LE(id, entry);
        block.writeUInt16LE(type, entry + 2);
        block.writeUInt32LE(count, entry + 4);
        if (data.length <= 4) return data.copy(block, entry + 8);
        block.writeUInt32LE(free, entry + 8);
        data.copy(block, free);
        free += pad(data);
      });
  }
  return Buffer.concat([Buffer.from("Exif\0\0", "latin1"), block]);
}

/** Puts `exif` in the place of the EXIF block that sharp wrote in an encoded image. */
export function replaceExif(image: Buffer, format: PhotoOutputFormat, exif: Buffer): Buffer {
  const splice = (from: number, to: number, part: Buffer) =>
    Buffer.concat([image.subarray(0, from), part, image.subarray(to)]);
  const u32 = (value: number, little: boolean) => {
    const bytes = Buffer.alloc(4);
    if (little) bytes.writeUInt32LE(value);
    else bytes.writeUInt32BE(value);
    return bytes;
  };
  if (format === "webp") {
    for (let at = 12; at < image.length;) {
      const length = image.readUInt32LE(at + 4);
      const next = at + 8 + length + (length % 2);
      if (image.toString("latin1", at, at + 4) === "EXIF") {
        const padding = Buffer.alloc(exif.length % 2);
        const head = [Buffer.from("EXIF"), u32(exif.length, true)];
        const file = splice(at, next, Buffer.concat([...head, exif, padding]));
        file.writeUInt32LE(file.length - 8, 4);
        return file;
      }
      at = next;
    }
  } else if (format === "png") {
    for (let at = 8; at < image.length;) {
      const next = at + 12 + image.readUInt32BE(at);
      if (image.toString("latin1", at + 4, at + 8) === "eXIf") {
        // PNG stores the block without the prefix that the other two formats use.
        const body = Buffer.concat([Buffer.from("eXIf"), exif.subarray(6)]);
        const parts = [u32(body.length - 4, false), body, u32(crc32(body), false)];
        return splice(at, next, Buffer.concat(parts));
      }
      at = next;
    }
  } else {
    for (let at = 2; image[at] === 0xff && image[at + 1] !== 0xda;) {
      const next = at + 2 + image.readUInt16BE(at + 2);
      if (image[at + 1] === 0xe1 && image.toString("latin1", at + 4, at + 8) === "Exif") {
        // A JPEG segment holds its own length in 16 bits.
        if (exif.length + 2 > 0xffff)
          throw new Error("The hidden data is too large for a JPEG file");
        const head = Buffer.from([0xff, 0xe1, 0, 0]);
        head.writeUInt16BE(exif.length + 2, 2);
        return splice(at, next, Buffer.concat([head, exif]));
      }
      at = next;
    }
  }
  throw new Error("The converted image has no place for hidden data");
}
