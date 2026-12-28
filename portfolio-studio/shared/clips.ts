import type { ClipReady, ClipVersion } from "../backend/api/api";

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

export const clipBytes = (clip: ClipReady, version: ClipVersion, keepSound: boolean): number =>
  clip[version][keepSound ? "withSound" : "silent"];

/** Why a version cannot go on the site, or null. */
export function clipProblem(
  clip: ClipReady,
  version: ClipVersion,
  keepSound: boolean,
): string | null {
  if (version === "original" && !clip.playable)
    return "Nonfunctional: some browsers cannot play this format.";
  return clipBytes(clip, version, keepSound) > CLIP_LIMITS.maxBytes
    ? "Nonfunctional: GitHub refuses files over 100 MB."
    : null;
}

/** The smaller version, unless making it did not save anything. */
export function defaultVersion(clip: ClipReady, keepSound: boolean): ClipVersion {
  const saves =
    clipBytes(clip, "smaller", keepSound) < clipBytes(clip, "original", keepSound) ||
    clipProblem(clip, "original", keepSound);
  return saves ? "smaller" : "original";
}
