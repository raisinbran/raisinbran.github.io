import { expect, it, vi } from "vitest";
import { parseSettings } from "./settings";

vi.mock("electron-store", () => ({ default: class {} }));

// Someone who had turned the corner mark off must not find it back on after an update.
it("keeps an older choice to leave the corner mark out", () => {
  const older = (corner: boolean) =>
    parseSettings({ folder: null, watermark: { text: "Owner", corner } }).protect.images;

  expect(older(true)).toEqual(["corner", "tiled", "copyright", "ai"]);
  expect(older(false)).toEqual(["tiled", "copyright", "ai"]);
});

it("keeps the folder when the protections are damaged", () => {
  const settings = parseSettings({ folder: "/site", protect: { images: ["lock"] } });
  expect(settings).toMatchObject({ folder: "/site", watermark: { text: "Brandon J. Chen" } });
  expect(settings.protect.images).toHaveLength(4);
});
