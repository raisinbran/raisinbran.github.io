import sharp from "sharp";
import type { ImageFacts } from "../api/api";
import { HIDDEN_KINDS } from "../../shared/hidden";
import { canKeep, readExif } from "./exif";
import { textsInXmp } from "./xmp";

const FORMATS: Record<string, string> = { jpeg: "JPEG", webp: "WebP", png: "PNG", tiff: "TIFF" };
const DEPTH_BITS: Record<string, number> = { uchar: 8, ushort: 16, float: 32 };

/** What the image file itself says. Its pixels are not decoded. */
export async function imageFacts(bytes: Buffer): Promise<ImageFacts> {
  const image = await sharp(bytes).metadata();
  const { iptc, icc, xmpAsString: xmp } = image;
  const { tags, whole } = originalTags(bytes, image);
  const kinds = new Set<string>(tags.map(({ kind }) => kind ?? ""));
  if (iptc || !whole) kinds.add("other");
  if (xmp) {
    if (/exif:GPS/.test(xmp)) kinds.add("place");
    if (/dc:(creator|rights)|xmpRights:|plus:DataMining/.test(xmp)) kinds.add("rights");
    if (/\b(xmp|xmpMM|photoshop|crs|lr):|dc:(title|description|subject)/.test(xmp))
      kinds.add("other");
  }
  // Studio copies nothing from a damaged block, where values can be mixed up.
  const copied = new Set<string>(whole ? tags.filter(canKeep).map(({ kind }) => kind!) : []);
  if (xmp && textsInXmp(xmp)) copied.add("other");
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
    keepable: HIDDEN_KINDS.filter((kind) => copied.has(kind)),
  };
}

/** The original's tags, wherever its format keeps them. */
export function originalTags(
  bytes: Buffer,
  { exif, format }: { exif?: Buffer; format: string },
): ReturnType<typeof readExif> {
  // sharp does not return a TIFF file's tags, which are the file's own first directory.
  const block = format === "tiff" ? bytes : exif;
  return block ? readExif(block) : { tags: [], whole: true };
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
