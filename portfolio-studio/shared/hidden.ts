import type { HiddenKind } from "../backend/api/api";

/** The kinds of hidden data the owner can keep, each with what keeping it gives away. */
export const HIDDEN_WARNINGS: Record<HiddenKind, string> = {
  place: "Anyone can read where this was made, which may be your home.",
  date: "Anyone can read when this was made, often to the second.",
  camera:
    "Anyone can read which camera or phone made this, sometimes with its serial number or owner.",
  other: "Anyone can read its captions, keywords and notes, which may name people or places.",
};

export const HIDDEN_KINDS = Object.keys(HIDDEN_WARNINGS) as HiddenKind[];
