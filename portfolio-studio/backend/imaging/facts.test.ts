import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { imageFacts } from "./facts";
import { renderJob } from "./render";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");
const picture = (width: number, height: number, channels: 3 | 4 = 3) =>
  sharp({ create: { width, height, channels, background: "#336699" } });

describe("imageFacts", () => {
  // The owner reads this before publishing, so a photo that says where it was taken must show it.
  it("names a phone photo's color profile and hidden data, and its size as shown", async () => {
    const photo = await picture(400, 300)
      .withExif({
        IFD0: { Make: "Phone", Copyright: "Me" },
        IFD2: { DateTimeOriginal: "2026:01:02 03:04:05" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "37/1 46/1 0/1" },
      })
      .withMetadata({ orientation: 6 })
      .withIccProfile("p3")
      .jpeg()
      .toBuffer();

    expect(await imageFacts(photo)).toEqual({
      ...{ bytes: photo.length, width: 300, height: 400, format: "JPEG" },
      color: "P3, 8-bit",
      hidden: ["place", "date", "camera", "rights"],
      keepable: ["place", "date", "camera"],
    });
  });

  it("finds nothing hidden in a plain file, and sees transparency and depth", async () => {
    const plain = await picture(20, 10).jpeg().toBuffer();
    const deep = await picture(20, 10, 4).toColourspace("rgb16").png().toBuffer();

    expect(await imageFacts(plain)).toMatchObject({ color: "sRGB, 8-bit", hidden: [] });
    expect((await imageFacts(deep)).color).toBe("sRGB, 16-bit, transparency");
  });

  it("reads a .heic", async () => {
    const file = path.join(import.meta.dirname, "fixtures/rotated.heic");
    const { change } = await renderJob({
      ...{ kind: "render", file, recipe: { rotation: 0, straighten: 0 }, format: "webp" },
      settings: {
        rights: { author: "A", copyright: "C", usageTerms: "U" },
        watermark: { text: "A" },
        protect: { images: ["corner", "copyright", "ai"], videos: [] },
      },
      fontFile: path.resolve(import.meta.dirname, "../../assets/fonts/LiberationSans-Bold.ttf"),
      siteFolder: repositoryDir,
    });

    expect(change).toMatchObject({
      from: { width: 32, height: 64, format: "HEIC", color: "sRGB, 8-bit", hidden: [] },
      to: { width: 32, height: 64, format: "WebP", hidden: ["rights"] },
      // Too small for the mark.
      protections: ["copyright", "ai"],
    });
  }, 30_000);
});
