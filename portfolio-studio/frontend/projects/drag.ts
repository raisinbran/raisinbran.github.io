import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** What is dragged: some items of the open project, or one project's bookmark. */
export type Dragged =
  { kind: "items"; from: string; indexes: number[] } | { kind: "project"; id: string };

/** Where it would land: on a bookmark, before an item of the open project, or in an empty group. */
export type Spot =
  | { on: "bookmark"; id: string; after: boolean }
  | { on: "contents"; at: number }
  | { on: "group"; place: "main" | "archive" };

export interface Drag {
  what: Dragged;
  x: number;
  y: number;
  spot: Spot | null;
}

/** A press that moves less than this is a click. */
const THRESHOLD = 5;
const OPEN_AFTER_MS = 500;
const EDGE = 40;

/** The one of `elements` that is nearest to the pointer. */
function nearest(elements: HTMLElement[], x: number, y: number): HTMLElement | undefined {
  const distance = (element: HTMLElement) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
  };
  return elements.toSorted((a, b) => distance(a) - distance(b))[0];
}

/** Reads the spot under the pointer from the `data-drop` marks that the shelf and the contents set. */
function spotAt({ kind: dragged }: Dragged, x: number, y: number): Spot | null {
  let element = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
  if (!element) return null;
  // Between two tiles, the nearer one counts; below the last one, the list's end does.
  const tiles = [...element.querySelectorAll<HTMLElement>("[data-drop]")];
  const below = tiles.length > 0 && y > tiles.at(-1)!.getBoundingClientRect().bottom;
  if (element.dataset.drop === "group" ? dragged === "project" : !below)
    element = nearest(tiles, x, y) ?? element;
  const [kind, value] = [element.dataset.drop!, element.dataset.dropValue ?? ""];
  const { left, width } = element.getBoundingClientRect();
  const after = x > left + width / 2;
  if (kind === "bookmark") return { on: "bookmark", id: value, after };
  if (kind === "item") return { on: "contents", at: Number(value) + (after ? 1 : 0) };
  if (kind === "contents") return { on: "contents", at: Number(value) };
  return { on: "group", place: value as "main" | "archive" };
}

/** Scrolls the list under the pointer while it is held near the list's top or bottom edge; true when it moved. */
function scrollNearEdge(x: number, y: number): boolean {
  const list = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-scroll]");
  if (!list) return false;
  const before = list.scrollTop;
  const { top, bottom } = list.getBoundingClientRect();
  if (y < top + EDGE) list.scrollTop -= 12;
  else if (y > bottom - EDGE) list.scrollTop += 12;
  return list.scrollTop !== before;
}

interface DragHandlers {
  onDrop: (what: Dragged, spot: Spot) => void;
  /** Items held still over a bookmark open it, so that they can go to an exact spot. */
  onHold: (id: string) => void;
  /** Escape, or a drop outside, after `onHold` opened another project. */
  onCancel: (what: Dragged) => void;
}

/**
 * Drags with the pointer. The app's lists use dnd-kit, but here the open project changes while an item
 * is held, which removes the element that a dnd-kit drag needs.
 */
export function useDrag(handlers: DragHandlers) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  /** Call on pointer down. `what` is asked only once the pointer has moved far enough to be a drag. */
  function start(event: ReactPointerEvent, what: () => Dragged) {
    if (event.button !== 0) return;
    const from = { x: event.clientX, y: event.clientY };
    let current: Drag | null = null;
    let hold: { id: string; timer: number } | null = null;

    const watchHold = () => {
      const { spot } = current!;
      const id = current!.what.kind === "items" && spot?.on === "bookmark" ? spot.id : null;
      if (hold?.id === id) return;
      if (hold) clearTimeout(hold.timer);
      hold = id
        ? { id, timer: window.setTimeout(() => latest.current.onHold(id), OPEN_AFTER_MS) }
        : null;
    };
    const show = (x: number, y: number) => {
      current = { what: current!.what, x, y, spot: spotAt(current!.what, x, y) };
      watchHold();
      setDrag(current);
    };
    const move = (moved: PointerEvent) => {
      const { clientX: x, clientY: y } = moved;
      if (!current && Math.hypot(x - from.x, y - from.y) < THRESHOLD) return;
      current ??= { what: what(), x, y, spot: null };
      show(x, y);
    };
    // The list also moves under a pointer that is held still.
    const scroll = window.setInterval(() => {
      if (current && scrollNearEdge(current.x, current.y)) show(current.x, current.y);
    }, 30);
    const end = () => {
      stop.current = null;
      clearInterval(scroll);
      if (hold) clearTimeout(hold.timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      setDrag(null);
    };
    const cancel = () => {
      const dragged = current?.what;
      end();
      if (dragged) latest.current.onCancel(dragged);
    };
    const up = () => {
      if (!current?.spot) return cancel();
      const { what: dragged, spot } = current;
      end();
      // The click that follows a drop would select what is under the pointer.
      const swallow = (click: MouseEvent) => click.stopPropagation();
      window.addEventListener("click", swallow, true);
      setTimeout(() => window.removeEventListener("click", swallow, true));
      latest.current.onDrop(dragged, spot);
    };
    const key = (pressed: KeyboardEvent) => {
      if (!current) return;
      // Other keys wait for the drop: an undo would leave other items at the dragged places.
      pressed.stopPropagation();
      if (pressed.key === "Escape") cancel();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    stop.current = end;
  }

  return { drag, start };
}
