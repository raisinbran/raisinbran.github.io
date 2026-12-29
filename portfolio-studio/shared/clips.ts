import type { ClipReady, ClipVersion, VideoFacts } from "../backend/api/api";
import { protectionList } from "./protections";

const MB = 1024 * 1024;

export const CLIP_LIMITS = {
  /** GitHub warns above 50 MB. */
  largeBytes: 50 * MB,
  /** GitHub refuses a file above 100 MB. */
  maxBytes: 100 * MB,
  seconds: 60,
  /** All the videos of one project together. */
  projectBytes: 20 * MB,
} as const;

export const megabytes = (bytes: number): string =>
  bytes < MB ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`;

/** The file that a choice puts on the site, or null when the original cannot be used. */
export const clipFile = (
  clip: ClipReady,
  version: ClipVersion,
  keepSound: boolean,
): VideoFacts | null => clip[version]?.[keepSound ? "withSound" : "silent"] ?? null;

/** Why a version cannot go on the site, or null. */
export function clipProblem(
  clip: ClipReady,
  version: ClipVersion,
  keepSound: boolean,
): string | null {
  const file = clipFile(clip, version, keepSound);
  if (!file) return "Nonfunctional: some browsers cannot play this format.";
  return file.bytes > CLIP_LIMITS.maxBytes
    ? "Nonfunctional: GitHub refuses files over 100 MB."
    : null;
}

/** The smaller version, unless making it did not save anything. */
export function defaultVersion(clip: ClipReady, keepSound: boolean): ClipVersion {
  const original = clipFile(clip, "original", keepSound);
  const saves =
    !original ||
    clipProblem(clip, "original", keepSound) ||
    clipFile(clip, "smaller", keepSound)!.bytes < original.bytes;
  return saves ? "smaller" : "original";
}

const CODECS: Record<string, string> = {
  h264: "H.264",
  hevc: "HEVC",
  prores: "ProRes",
  opus: "Opus",
  vorbis: "Vorbis",
};
const codecName = (codec: string) => CODECS[codec] ?? codec.toUpperCase();

/** The whole file's average, which is the one rate every format allows to be measured. */
function bitRate({ bytes, duration }: VideoFacts): string {
  if (!duration) return "Unknown";
  const kilobits = (bytes * 8) / duration / 1000;
  return kilobits < 1000
    ? `${Math.round(kilobits)} kbit/s`
    : `${(kilobits / 1000).toFixed(1)} Mbit/s`;
}

function color({ pixelFormat }: VideoFacts): string {
  const [, sampling, bits] = /(4\d\d)p?(\d\d)?/.exec(pixelFormat) ?? [];
  return sampling ? `${bits ?? 8}-bit ${[...sampling].join(":")}` : pixelFormat;
}

function sound({ audio, hasSound }: VideoFacts): string {
  if (!audio) return "None";
  if (!hasSound) return "Silent";
  return audio.replace(/^\w+/, codecName).replace("kb/s", "kbit/s");
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const FACTS: [label: string, (file: VideoFacts) => string][] = [
  ["Size", ({ bytes }) => megabytes(bytes)],
  ["Resolution", ({ width, height }) => `${width} × ${height}`],
  ["Bit rate", bitRate],
  ["Frame rate", ({ fps }) => (fps ? `${fps} fps` : "Unknown")],
  ["Format", ({ format, codec }) => `${format}, ${codecName(codec)}`],
  ["Color", color],
  ["Sound", sound],
  ["Hidden data", ({ hidden }) => sentence(hidden.join(", ")) || "None"],
  ["Protections", ({ protections }) => protectionList(protections)],
];

export interface FactRow {
  label: string;
  /** The file the owner picked. */
  from: string;
  /** One value for each column, or null for a version that cannot be used. */
  to: (string | null)[];
}

/**
 * What each version changes in the chosen file, measured on the files themselves. Color is a
 * technical detail that rarely changes, so it is there only when it does.
 */
export function clipRows(clip: ClipReady, versions: ClipVersion[], keepSound: boolean): FactRow[] {
  const files = versions.map((version) => clipFile(clip, version, keepSound));
  return FACTS.map(([label, read]) => ({
    label,
    // Only a mark that Studio drew can be told from the picture, so none found is not "None".
    from: label === "Protections" && !clip.chosen.protections.length ? "" : read(clip.chosen),
    to: files.map((file) => file && read(file)),
  })).filter(
    ({ label, from, to }) => label !== "Color" || to.some((value) => value && value !== from),
  );
}
