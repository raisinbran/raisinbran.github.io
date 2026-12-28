import type { Corner, Protection } from "../backend/api/api";

/** What Studio can put on a file against copying, with the names the windows use. */
export const PROTECTION_LABELS: Record<Protection, string> = {
  corner: "Corner watermark",
  tiled: "Tiled watermark",
  copyright: "Copyright",
  ai: "AI notice",
};

/** One sentence on what each does and where it ends. */
export const PROTECTION_HINTS: Record<Protection, string> = {
  corner: "Puts your logo and name in one corner, which cropping can cut off.",
  tiled: "Repeats your name across the whole picture, too faint to notice until you zoom in.",
  copyright: "Writes your name and copyright line inside the file, where it does not show.",
  ai: "Writes a note inside the file that AI training is not allowed, which it cannot enforce.",
};

export const PROTECTIONS = Object.keys(PROTECTION_LABELS) as Protection[];

/** Those in the picture itself, which only a conversion can add. */
export const VISIBLE_MARKS: Protection[] = ["corner", "tiled"];

export const CORNER_LABELS: Record<Corner, string> = {
  "bottom-right": "Bottom right",
  "bottom-left": "Bottom left",
  "top-right": "Top right",
  "top-left": "Top left",
};

export const CORNERS = Object.keys(CORNER_LABELS) as Corner[];
export const DEFAULT_CORNER: Corner = "bottom-right";

/** Such as "Corner and tiled watermark, copyright". */
export function protectionList(found: Protection[]): string {
  const has = (protection: Protection) => found.includes(protection);
  const marks = [has("corner") && "corner", has("tiled") && "tiled"].filter(Boolean).join(" and ");
  const parts = [
    marks && `${marks} watermark`,
    has("copyright") && "copyright",
    has("ai") && "AI notice",
  ].filter(Boolean);
  const text = parts.join(", ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "None";
}

/** Why a protection that was asked for is not on the finished image. */
export const MISSING_REASONS: Partial<Record<Protection, string>> = {
  corner: "too small to fit",
  tiled: "the picture cannot hold it",
};
