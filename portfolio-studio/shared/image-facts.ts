import type { ImageChange, ImageFacts } from "../backend/api/api";
import { protectionList } from "./protections";
import { megabytes, type FactRow } from "./clips";

const FACTS: [label: string, (file: ImageFacts) => string][] = [
  ["Size", ({ bytes }) => megabytes(bytes)],
  ["Resolution", ({ width, height }) => `${width} × ${height}`],
  ["Format", ({ format }) => format],
  ["Color", ({ color }) => color],
  ["Hidden data", ({ hidden }) => sentence(hidden.join(", ")) || "None"],
];
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const colorChanges = ({ from, to }: ImageChange): boolean => from?.color !== to.color;

/**
 * What Studio changes in an image, measured on both files. Color is there only when it changes,
 * unless a list of several images needs the row for all of them.
 * An original that could not be read is "Unknown" rather than a guess.
 */
export function imageRows(change: ImageChange, color = colorChanges(change)): FactRow[] {
  const { from, to, protections } = change;
  const rows = FACTS.map(([label, read]) => ({
    label,
    from: from ? read(from) : "Unknown",
    to: [read(to)],
  })).filter((row) => row.label !== "Color" || color);
  // Whether the original already has a mark in its picture cannot be measured.
  return [...rows, { label: "Protections", from: "", to: [protectionList(protections)] }];
}
