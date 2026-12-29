import sharp from "sharp";
import type { ImageFacts } from "../api/api";

const FORMATS: Record<string, string> = { jpeg: "JPEG", webp: "WebP", png: "PNG", tiff: "TIFF" };
const DEPTH_BITS: Record<string, number> = { uchar: 8, ushort: 16, float: 32 };

/** What the image file itself says. Its pixels are not decoded. */
export async function imageFacts(bytes: Buffer): Promise<ImageFacts> {
  const image = await sharp(bytes).metadata();
  const { exif, iptc, icc, xmpAsString: xmp } = image;
  const kinds = new Set(exif ? exifKinds(exif) : []);
  if (iptc) kinds.add("other");
  if (xmp) {
    if (/exif:GPS/.test(xmp)) kinds.add("place");
    if (/dc:(creator|rights)/.test(xmp)) kinds.add("rights");
    if (/\b(xmp|xmpMM|photoshop|crs|lr):|dc:(title|description|subject)/.test(xmp))
      kinds.add("other");
  }
  const heif = image.compression === "av1" ? "AVIF" : "HEIC";
  return {
    bytes: bytes.length,
    ...image.autoOrient,
    format: image.format === "heif" ? heif : (FORMATS[image.format] ?? image.format.toUpperCase()),
    color: [
      image.space === "cmyk" ? "CMYK" : icc ? profileName(icc) : "sRGB",
      `${image.bitsPerSample ?? DEPTH_BITS[image.depth] ?? 8}-bit`,
      ...(image.hasAlpha ? ["transparency"] : []),
    ].join(", "),
    hidden: ["place", "date", "camera", "rights", "other"].filter((kind) => kinds.has(kind)),
  };
}

const EXIF_DIRECTORY = 0x8769;
const GPS_DIRECTORY = 0x8825;
// Date and time, with their time zones and fractions of a second.
const DATES = [0x0132, 0x9003, 0x9004, 0x9010, 0x9011, 0x9012, 0x9290, 0x9291, 0x9292];
// Artist, copyright and the author that Windows writes.
const RIGHTS = [0x013b, 0x8298, 0x9c9d];
// Software, descriptions, comments and keywords.
const TEXTS = [0x000b, 0x010e, 0x0131, 0x9286, 0x9c9b, 0x9c9c, 0x9c9e, 0x9c9f];
// How the file is laid out: orientation, resolution, color space, sizes, versions and padding.
const TECHNICAL = [
  ...[0x0100, 0x0101, 0x0102, 0x0103, 0x0106, 0x0112, 0x0115, 0x011a, 0x011b, 0x0128, 0x0213],
  ...[
    0x9000,
    0x9101,
    0xa000,
    0xa001,
    0xa002,
    0xa003,
    0xa005,
    0xc4a5,
    0xea1c,
    0xea1d,
    EXIF_DIRECTORY,
  ],
];

/** The kinds of tags in the first EXIF directory and in the camera's directory that it points to. */
function exifKinds(exif: Buffer): string[] {
  const start = Math.max(exif.indexOf("II*\0"), exif.indexOf("MM\0*"));
  if (start < 0) return ["other"];
  const tiff = exif.subarray(start);
  const little = tiff.toString("latin1", 0, 2) === "II";
  const u16 = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const u32 = (at: number) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  const kinds: string[] = [];
  const read = (directory: number) => {
    for (let index = 0; index < u16(directory); index++) {
      const entry = directory + 2 + index * 12;
      const tag = u16(entry);
      if (tag === EXIF_DIRECTORY) read(u32(entry + 8));
      if (tag === GPS_DIRECTORY) kinds.push("place");
      else if (DATES.includes(tag)) kinds.push("date");
      else if (RIGHTS.includes(tag)) kinds.push("rights");
      else if (TEXTS.includes(tag)) kinds.push("other");
      else if (!TECHNICAL.includes(tag)) kinds.push("camera");
    }
  };
  try {
    read(u32(4));
  } catch {
    // Cut short or damaged, so there may be more than was read.
    kinds.push("other");
  }
  return kinds;
}

/** The name an ICC profile gives itself, shortened for the two common color spaces. */
function profileName(icc: Buffer): string {
  for (let index = 0; index < icc.readUInt32BE(128); index++) {
    const entry = 132 + index * 12;
    if (icc.toString("latin1", entry, entry + 4) !== "desc") continue;
    const text = icc.subarray(icc.readUInt32BE(entry + 4)).subarray(0, icc.readUInt32BE(entry + 8));
    // Version 2 profiles hold ASCII; version 4 ones hold UTF-16 in several languages.
    const name =
      text.toString("latin1", 0, 4) === "mluc"
        ? Buffer.from(text.subarray(text.readUInt32BE(24)).subarray(0, text.readUInt32BE(20)))
            .swap16()
            .toString("utf16le")
        : text.toString("latin1", 12, 12 + text.readUInt32BE(8));
    // Profiles name the same two spaces in many ways, such as "sRGB IEC61966-2.1" and "Display P3".
    return /sRGB|P3/i.exec(name)?.[0] ?? name.replace(/\0/g, "").trim();
  }
  return "Other profile";
}
