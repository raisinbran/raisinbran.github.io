import { expect, it } from "vitest";
import { drawnScale, movedPosition, pictureOffset } from "./crop";

// Covering 100 × 300, this picture hides 500 px of its width and none of its height.
const box = { width: 100, height: 300 };
const picture = { width: 1200, height: 600 };
const drawn = { width: 600, height: 300 };

it("draws a picture as CSS does: covering the box, or at a share of its width", () => {
  expect(drawnScale(box, picture)).toBe(0.5);
  expect(drawnScale(box, picture, "cover")).toBe(0.5);
  expect(drawnScale(box, picture, "150% auto")).toBe(0.125);
  expect(pictureOffset("20% 50%", box, drawn)).toEqual({ left: -100, top: 0 });
});

it("moves the picture with the pointer, and stops at its edges", () => {
  const drag = (x: number, y: number) => movedPosition("50% 20%", { x, y }, box, drawn);
  expect(drag(50, 40)).toBe("40% 20%");
  expect(drag(-125, 0)).toBe("75% 20%");
  expect(drag(900, 0)).toBe("0% 20%");
});
