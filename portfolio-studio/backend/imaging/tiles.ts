// Over 200 lines because the color math of the tiled watermark belongs in one place.
import sharp, { type OutputInfo, type Sharp } from "sharp";
import { drawText } from "./marks";

/**
 * The owner's target: basically impossible to spot at the size the Photography page shows, and
 * barely visible on a closer look. `docs/testing.md` has the measurements behind these numbers.
 *
 * The tiled watermark tints the text in the one direction of color that changes neither the
 * brightness seen nor the brightness a WebP or an H.264 file stores. Eyes resolve color far less
 * finely than brightness, so the text is lost at the size a page shows and appears when zoomed in.
 */
const STRENGTH = {
  /** How strongly the tint shows when zoomed in, on the scale of `tintVisibility`. */
  target: 5,
  /** The least and the most tint, in levels of the strongest channel. */
  least: 10,
  most: 30,
};
const ANGLE = -19;
/** The text's size as a share of the long side. */
export const TILE_SIZE = 0.024;
const MIN_SIZE = 22;
const TINT_LONG_SIDE = 2000;

// Shares of red, green and blue in the brightness seen, for linear light, and in the stored one.
const SEEN = [0.2126, 0.7152, 0.0722];
const STORED = [0.299, 0.587, 0.114];
// The response of the eye's long, medium and short cones to linear red, green and blue.
const CONES = [
  [0.17881, 0.43998, 0.03597],
  [0.03379, 0.27522, 0.03623],
  [0.00031, 0.00192, 0.01528],
];
// A screen's white and the room's reflection on it, in cd/m².
const SCREEN_WHITE = 100;
const REFLECTION = 0.5;
// The eye's sensitivity to blue-yellow and to red-green at the size of a zoomed-in letter.
const BLUE_YELLOW = 33;
const RED_GREEN = 130;

/**
 * The part of the image, in blocks, where the text must show. The 28 published photos that carry
 * the text measured 0.045 or more, and a night photo and every photo without the text 0.013 or less.
 */
const HELD_SHARE = 0.025;
const BLOCK = 32;

type Plane = Float32Array<ArrayBuffer>;

/** Three passes of a box blur, which come close to a Gaussian one and take the same time at any size. */
export function blur(source: Plane, width: number, height: number, sigma: number): Plane {
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1);
  const small = Math.floor(ideal) - (Math.floor(ideal) % 2 ? 0 : 1);
  const smallPasses = Math.round(
    (12 * sigma * sigma - 3 * small * small - 12 * small - 9) / (-4 * small - 4),
  );
  let from = source;
  for (let pass = 0; pass < 3; pass++) {
    const radius = ((pass < smallPasses ? small : small + 2) - 1) / 2;
    if (radius > 0) from = slide(slide(from, width, height, radius, true), width, height, radius);
  }
  return from;
}

/** The mean of the `2 * radius + 1` pixels around each one, along the rows or down the columns. */
function slide(from: Plane, width: number, height: number, radius: number, rows = false): Plane {
  const to = new Float32Array(from.length);
  const [lines, length, step, next] = rows ? [height, width, 1, width] : [width, height, width, 1];
  for (let line = 0; line < lines; line++) {
    const start = line * next;
    // Past an edge, the edge's own pixel repeats.
    const at = (index: number) => from[start + Math.max(0, Math.min(length - 1, index)) * step];
    let sum = 0;
    for (let index = -radius; index <= radius; index++) sum += at(index);
    for (let index = 0; index < length; index++) {
      to[start + index * step] = sum / (2 * radius + 1);
      sum += at(index + radius + 1) - at(index - radius);
    }
  }
  return to;
}

/**
 * The repeated text, about 1 inside the letters and slightly below 0 around them, so that it adds
 * no tint to the image as a whole.
 */
export async function tilePattern(
  width: number,
  height: number,
  text: string,
  fontFile: string,
  textSize = TILE_SIZE,
): Promise<Plane> {
  const size = Math.max(MIN_SIZE, Math.round(Math.max(width, height) * textSize));
  const letters = await drawText(text, size, fontFile);
  const pad = 2;
  const tile = await sharp(letters.data, {
    raw: { width: letters.width, height: letters.height, channels: 1 },
  })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#000000" })
    .rotate(ANGLE, { background: "#000000" })
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const short = Math.min(width, height);
  // Long text needs more room than the usual step, or the tiles would run into each other.
  const across = Math.max(215, Math.floor(short * 0.54), Math.round(tile.info.width * 1.15));
  const down = Math.max(140, Math.round(short * 0.3));
  const mask = new Float32Array(width * height);
  for (let row = 0, top = -down; top < height; row++, top += down) {
    for (let left = -across + (row % 2) * (across >> 1); left < width; left += across) {
      for (let y = Math.max(0, -top); y < Math.min(tile.info.height, height - top); y++) {
        for (let x = Math.max(0, -left); x < Math.min(tile.info.width, width - left); x++) {
          const at = (top + y) * width + left + x;
          mask[at] = Math.max(mask[at], tile.data[y * tile.info.width + x] / 255);
        }
      }
    }
  }
  const around = blur(mask, width, height, size / 6);
  const inside: number[] = [];
  for (let index = 0; index < mask.length; index++)
    if (mask[index] > 0.9) inside.push(mask[index] - around[index]);
  const middle = inside.sort((a, b) => a - b)[inside.length >> 1] ?? 1;
  return mask.map((value, index) => (value - around[index]) / middle);
}

const linear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const slope = (value: number) =>
  value <= 0.04045 ? 1 / 12.92 : (2.4 / 1.055) * ((value + 0.055) / 1.055) ** 1.4;

type Color = [red: number, green: number, blue: number];

/** The change of color that alters neither brightness, scaled so its strongest channel is 1. */
function tintDirection(color: Color): Color {
  const [r, g, b] = color.map((value, channel) => SEEN[channel] * slope(Math.max(value, 4) / 255));
  const turned = [
    g * STORED[2] - b * STORED[1],
    b * STORED[0] - r * STORED[2],
    r * STORED[1] - g * STORED[0],
  ];
  const strongest = Math.max(...turned.map(Math.abs), 1e-9);
  // Always the same side of the two, so that letters never change color halfway.
  const sign = turned[2] < 0 ? -1 : 1;
  return turned.map((value) => (sign * value) / strongest) as Color;
}

/** How strongly one level of tint shows when zoomed in, on a scale where 1 is only just visible. */
function tintVisibility(color: Color, tint: Color): number {
  const light = color.map((value) => linear(value / 255) * SCREEN_WHITE + REFLECTION);
  const change = color.map(
    (value, channel) => (slope(Math.max(value, 4) / 255) * tint[channel] * SCREEN_WHITE) / 255,
  );
  const cones = (values: number[]) =>
    CONES.map((row) => row[0] * values[0] + row[1] * values[1] + row[2] * values[2]);
  const [long, medium, short] = cones(light);
  const [longer, mediumer, shorter] = cones(change);
  const blueYellow = shorter / short - (longer + mediumer) / (long + medium);
  const redGreen = longer / long - mediumer / medium;
  // Colors fade from sight in the dark.
  return (
    Math.hypot(BLUE_YELLOW * blueYellow, RED_GREEN * redGreen) *
    Math.min(1, Math.sqrt((long + medium) / 20))
  );
}

/** The tint of the tiled watermark for each pixel and channel, in levels, before it is added. */
export function tintFor(
  data: Buffer,
  { width, height, channels }: Pick<OutputInfo, "width" | "height" | "channels">,
  pattern: Plane,
): [Plane, Plane, Plane] {
  const pixels = width * height;
  const plane = () => new Float32Array(pixels);
  const soften = (values: Plane, sigma: number) => blur(values, width, height, sigma);
  const image = [0, 1, 2].map((channel) =>
    plane().map((_, index) => data[index * channels + channel]),
  );
  const base = image.map((values) => soften(values, 4));

  // The photo's own fine changes of color hide the tint, so there it can be stronger.
  const hue = image.map((values) =>
    values.map(
      (value, index) =>
        value -
        STORED[0] * image[0][index] -
        STORED[1] * image[1][index] -
        STORED[2] * image[2][index],
    ),
  );
  const smoothHue = hue.map((values) => soften(values, 6));
  const detail = soften(
    plane().map((_, index) =>
      hue.reduce(
        (sum, values, channel) => sum + (values[index] - smoothHue[channel][index]) ** 2,
        0,
      ),
    ),
    8,
  );

  const direction = [plane(), plane(), plane()] as [Plane, Plane, Plane];
  let amount = plane();
  // The blurred photo hardly changes from one pixel to the next, so one in four stands for all.
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const index = y * width + x;
      const color = base.map((values) => values[index]) as Color;
      const tint = tintDirection(color);
      const visibility = tintVisibility(color, tint);
      const hidden = (Math.sqrt(Math.max(0, detail[index])) * visibility * 0.32) ** 2;
      const wanted = (STRENGTH.target / visibility) * (1 + hidden) ** 0.35;
      // A large step in a dim channel is no longer in balance with the other two.
      const balanced = Math.min(
        ...tint.map(
          (value, channel) => (0.3 * color[channel] + 5) / Math.max(Math.abs(value), 0.05),
        ),
      );
      const strength = Math.min(balanced, STRENGTH.most, Math.max(STRENGTH.least, wanted));
      for (let row = index; row <= index + width && row < pixels; row += width) {
        for (let at = row; at <= row + 1 && at < row - x + width; at++) {
          amount[at] = strength;
          for (let channel = 0; channel < 3; channel++) direction[channel][at] = tint[channel];
        }
      }
    }
  }
  amount = soften(amount, 6);

  // Where one channel has no room left, all three shrink together, which keeps the brightness.
  const room = soften(
    plane().map((_, index) => {
      let least = 1;
      for (let channel = 0; channel < 3; channel++) {
        const step = amount[index] * pattern[index] * direction[channel][index];
        const left = step > 0 ? 255 - image[channel][index] : image[channel][index];
        if (Math.abs(step) > left) least = Math.min(least, left / Math.abs(step));
      }
      return least;
    }),
    1.5,
  );
  return direction.map((values) =>
    values.map((value, index) => value * amount[index] * pattern[index] * Math.min(1, room[index])),
  ) as [Plane, Plane, Plane];
}

/** Adds the tint to a copy of the image. */
export function addTint(data: Buffer, channels: number, tint: [Plane, Plane, Plane]): Buffer {
  const marked = Buffer.from(data);
  for (let index = 0; index < tint[0].length; index++)
    for (let channel = 0; channel < 3; channel++) {
      const at = index * channels + channel;
      marked[at] = Math.max(0, Math.min(255, Math.round(data[at] + tint[channel][index])));
    }
  return marked;
}

/**
 * The tint of an image of any size. It is worked out on at most `TINT_LONG_SIDE` pixels and spread
 * over a larger image, because its planes would not fit in memory for a whole camera original.
 */
export async function tintOf(
  image: { data: Buffer; info: OutputInfo },
  text: string,
  font: string,
) {
  const { width, height, channels } = image.info;
  const shrunk = (source: Sharp) =>
    source
      .resize(TINT_LONG_SIDE, TINT_LONG_SIDE, { fit: "inside", withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true });
  const { data, info } =
    Math.max(width, height) > TINT_LONG_SIDE
      ? await shrunk(sharp(image.data, { raw: { width, height, channels } }))
      : image;
  const tint = tintFor(data, info, await tilePattern(info.width, info.height, text, font));
  return {
    add: () =>
      info.width === width ? addTint(data, channels, tint) : spreadTint(image, tint, info),
    /** Whether the finished file still shows it, which black, white and compression can prevent. */
    held: async (file: Buffer) => {
      const after = await shrunk(sharp(file).removeAlpha());
      return tintStays(data, info.width, channels, tint, after.data, after.info.channels);
    },
  };
}

/** Adds the tint of a smaller copy, `from`, to the whole image. */
function spreadTint(
  { data, info: { width, height, channels } }: { data: Buffer; info: OutputInfo },
  tint: [Plane, Plane, Plane],
  from: OutputInfo,
): Buffer {
  const marked = Buffer.from(data);
  for (let y = 0; y < height; y++) {
    const v = Math.max(0, Math.min(from.height - 1.001, ((y + 0.5) * from.height) / height - 0.5));
    const row = Math.floor(v);
    for (let x = 0; x < width; x++) {
      const u = Math.max(0, Math.min(from.width - 1.001, ((x + 0.5) * from.width) / width - 0.5));
      const left = Math.floor(u);
      const at = row * from.width + left;
      const [right, down] = [u - left, v - row];
      for (let channel = 0; channel < 3; channel++) {
        const plane = tint[channel];
        const upper = plane[at] * (1 - right) + plane[at + 1] * right;
        const lower = plane[at + from.width] * (1 - right) + plane[at + from.width + 1] * right;
        const index = (y * width + x) * channels + channel;
        const value = data[index] + upper * (1 - down) + lower * down;
        marked[index] = Math.max(0, Math.min(255, Math.round(value)));
      }
    }
  }
  return marked;
}

/** Whether `after` still shows the tint that was added to `before`. */
export function tintStays(
  before: Buffer,
  width: number,
  channels: number,
  tint: [Plane, Plane, Plane],
  after: Buffer,
  afterChannels: number,
): boolean {
  const across = Math.ceil(width / BLOCK);
  const blocks = Array.from({ length: across * Math.ceil(tint[0].length / width / BLOCK) }, () => ({
    together: 0,
    own: 0,
    count: 0,
  }));
  for (let index = 0; index < tint[0].length; index++) {
    const column = Math.floor((index % width) / BLOCK);
    const block = blocks[Math.floor(index / width / BLOCK) * across + column];
    for (let channel = 0; channel < 3; channel++) {
      const added = tint[channel][index];
      block.together +=
        added * (after[index * afterChannels + channel] - before[index * channels + channel]);
      block.own += added * added;
    }
    block.count++;
  }
  const held = blocks.filter(
    // Compression blurs the letters, so they keep only part of the tint even where they show.
    ({ together, own, count }) => own / count > 1 && together / own >= 0.15,
  );
  return held.length / blocks.length >= HELD_SHARE;
}
