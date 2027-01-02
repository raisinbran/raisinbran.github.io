import { temporal } from "zundo";
import { create } from "zustand";
import type { Catalogs, PortfolioView } from "../../backend/api/api";

interface Editor {
  /** The folder as last loaded or saved. */
  view: PortfolioView | null;
  /** The catalogs with unsaved edits; the same object as `view.catalogs` until the first edit. */
  catalogs: Catalogs | null;
}

// Edits less than this far apart, such as the keystrokes of one word, share one undo step.
const UNDO_STEP_MS = 500;
let lastEdit = 0;

export const useEditor = create<Editor>()(
  temporal((): Editor => ({ view: null, catalogs: null }), {
    partialize: ({ catalogs }) => ({ catalogs }),
    // A change to `view` alone is not an undo step.
    equality: (past, current) => past.catalogs === current.catalogs,
    handleSet: (record) => (pastState, replace) => {
      const now = Date.now();
      if (now - lastEdit > UNDO_STEP_MS) record(pastState, replace);
      lastEdit = now;
    },
  }),
);

export const isDirty = (state: Editor) => state.catalogs !== (state.view?.catalogs ?? null);

/** Shows `view` and drops the unsaved edits and their undo history. */
export function loadView(view: PortfolioView | null): void {
  useEditor.setState({ view, catalogs: view?.catalogs ?? null });
  useEditor.temporal.getState().clear();
}

/** Shows the saved `view`; edits made after `sent` went to the save stay unsaved, with their undo history. */
export function showSaved(view: PortfolioView, sent: Catalogs): void {
  if (useEditor.getState().catalogs === sent) loadView(view);
  else useEditor.setState({ view });
}

export function editCatalogs(change: (catalogs: Catalogs) => Catalogs): void {
  useEditor.setState(({ catalogs }) => ({ catalogs: catalogs && change(catalogs) }));
}

/** An edit that undo takes back alone, such as a move, however soon it follows another. */
export function editInOneStep(change: (catalogs: Catalogs) => Catalogs): void {
  lastEdit = 0;
  editCatalogs(change);
  lastEdit = 0;
}

type StepListener = (before: Catalogs, after: Catalogs) => void;
const stepListeners = new Set<StepListener>();

/** Calls `listener` after each undo and redo, for a screen that holds places in the catalogs. */
export function onHistoryStep(listener: StepListener): () => void {
  stepListeners.add(listener);
  return () => void stepListeners.delete(listener);
}

function step(direction: "undo" | "redo"): void {
  const before = useEditor.getState().catalogs;
  // Undo and redo bypass handleSet, so the next edit must start a new undo step.
  lastEdit = 0;
  useEditor.temporal.getState()[direction]();
  const after = useEditor.getState().catalogs;
  if (before && after && before !== after)
    for (const listener of stepListeners) listener(before, after);
}

export const undo = (): void => step("undo");
export const redo = (): void => step("redo");

export function confirmDiscard(): boolean {
  return !isDirty(useEditor.getState()) || window.confirm("Discard unsaved edits?");
}
