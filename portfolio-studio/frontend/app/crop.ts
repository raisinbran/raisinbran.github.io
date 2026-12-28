export interface Size {
  width: number;
  height: number;
}

/** How much larger than its file a picture is drawn to cover `box`. */
export const drawnScale = (box: Size, picture: Size): number =>
  Math.max(box.width / picture.width, box.height / picture.height);

const parts = (position: string) =>
  position.split(" ").map((part) => Number.parseFloat(part) || 0) as [number, number];

/** Where the picture's top left corner sits in the box, in pixels, for a CSS position. */
export function pictureOffset(position: string, box: Size, drawn: Size) {
  const [left, top] = parts(position);
  return {
    left: ((box.width - drawn.width) * left) / 100,
    top: ((box.height - drawn.height) * top) / 100,
  };
}

/** One view of the box: its middle, at `zoom`. */
export interface Frame extends Size {
  label?: string;
  zoom?: number;
}

/** Where the picture's top left corner sits in a frame that shows the middle of the box. */
export function offsetInFrame(position: string, box: Size, drawn: Size, frame: Frame) {
  const { zoom = 1 } = frame;
  const { left, top } = pictureOffset(position, box, drawn);
  return {
    left: (frame.width - box.width * zoom) / 2 + left * zoom,
    top: (frame.height - box.height * zoom) / 2 + top * zoom,
  };
}

/**
 * The CSS position after moving a picture drawn at `drawn` by `x` and `y` pixels. A side that
 * already fits the box has nowhere to go and keeps its value.
 */
export function movedPosition(
  position: string,
  by: { x: number; y: number },
  box: Size,
  drawn: Size,
): string {
  const [left, top] = parts(position);
  const moved = (from: number, pixels: number, hidden: number) =>
    hidden < 1 ? from : Math.max(0, Math.min(100, from - (pixels / hidden) * 100));
  return [moved(left, by.x, drawn.width - box.width), moved(top, by.y, drawn.height - box.height)]
    .map((value) => `${Math.round(value * 10) / 10}%`)
    .join(" ");
}
