import { expect, it } from "vitest";
import type { ImageFacts } from "../backend/api/api";
import { imageRows } from "./image-facts";

const to: ImageFacts = {
  ...{ bytes: 98 * 1024, width: 1000, height: 750, format: "WebP", color: "sRGB, 8-bit" },
  hidden: ["rights"],
  keepable: [],
};

it("lists what importing changes, with color only when it changes", () => {
  const from: ImageFacts = {
    ...{ bytes: 4.2 * 1024 * 1024, width: 4032, height: 3024, format: "HEIC" },
    ...{ color: "Display P3, 8-bit", hidden: ["place", "date"], keepable: [] },
  };

  expect(
    imageRows({ from, to, protect: [], protections: ["corner", "tiled", "copyright"] }),
  ).toEqual([
    { label: "Size", from: "4.2 MB", to: ["98 KB"] },
    { label: "Resolution", from: "4032 × 3024", to: ["1000 × 750"] },
    { label: "Format", from: "HEIC", to: ["WebP"] },
    { label: "Color", from: "Display P3, 8-bit", to: ["sRGB, 8-bit"] },
    { label: "Hidden data", from: "Place, date", to: ["Rights"] },
    { label: "Protections", from: "", to: ["Corner and tiled watermark, copyright"] },
  ]);
  const same = imageRows({
    from: { ...from, color: to.color },
    to,
    protect: [],
    protections: ["corner", "tiled", "copyright"],
  });
  expect(same.map(({ label }) => label)).not.toContain("Color");
  expect(
    imageRows({ from, to, protect: [], protections: ["corner", "tiled", "copyright"] }, false),
  ).toHaveLength(5);
});

it("says Unknown for an original it could not read, never a guess", () => {
  const rows = imageRows({ from: null, to, protect: [], protections: [] });

  expect(rows.slice(0, -1).every((row) => row.from === "Unknown")).toBe(true);
  expect(rows.at(-1)!.to).toEqual(["None"]);
});
