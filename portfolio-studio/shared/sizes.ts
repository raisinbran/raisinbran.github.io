/** The long sides a website image can have, in pixels, besides the original's own. */
export const IMAGE_SIZES = [1000, 1600, 2400];
export const DEFAULT_IMAGE_SIZE = 1000;

/** The same for the smaller version of a video. */
export const VIDEO_SIZES = [960, 1280, 1920, 2560];
export const DEFAULT_VIDEO_SIZE = 1280;

/** The frame rates the smaller version of a video can have, besides the original's own. */
export const FRAME_RATES = [24, 30, 60];
export const DEFAULT_FRAME_RATE = 30;

/** Those that are smaller than the original's own value, because nothing is ever enlarged. */
export const below = (values: number[], own: number | null | undefined): number[] =>
  values.filter((value) => !own || value < own);

/** What the choice comes to for this file: a listed value, or null for the original's own. */
export const chosenValue = (
  choice: number | null | undefined,
  standard: number,
  own: number | null | undefined,
): number | null => {
  const value = choice === undefined ? standard : choice;
  return value !== null && own && value >= own ? null : value;
};
