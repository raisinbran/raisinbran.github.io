import { expect, it } from "vitest";
import { drawnScale, movedPosition, offsetInFrame, pictureOffset } from "./crop";

// Covering 100 × 300, this picture hides 500 px of its width and none of its height.
const box = { width: 100, height: 300 };
const picture = { width: 1200, height: 600 };
const drawn = { width: 600, height: 300 };

it("draws a picture as CSS does when it covers a box", () => {
  expect(drawnScale(box, picture)).toBe(0.5);
  expect(pictureOffset("20% 50%", box, drawn)).toEqual({ left: -100, top: 0 });
});

// The Home page sizes a bookmark's picture once and shows the middle of it, zoomed when open.
it("shows the middle of the box in each frame", () => {
  expect(offsetInFrame("20% 50%", box, drawn, { width: 50, height: 300 })).toEqual({
    left: -125,
    top: 0,
  });
  expect(offsetInFrame("20% 50%", box, drawn, { width: 100, height: 200, zoom: 2 })).toEqual({
    left: -250,
    top: -200,
  });
});

it("moves the picture with the pointer, and stops at its edges", () => {
  const drag = (x: number, y: number) => movedPosition("50% 20%", { x, y }, box, drawn);
  expect(drag(50, 40)).toBe("40% 20%");
  expect(drag(-125, 0)).toBe("75% 20%");
  expect(drag(900, 0)).toBe("0% 20%");
});
