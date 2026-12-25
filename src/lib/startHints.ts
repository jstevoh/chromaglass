/**
 * How many starts the app has taught a hand to press the plate, and whether this one should.
 *
 * Reported by the owner on 2026-12-24: the lines saying how to press the screen came up
 * every time the app was started, and should come only the first few times a person uses
 * it. Two places draw them (the phone's gesture lines in Play, the desk's three lines over
 * the preview) and each counted for itself, three showings against one, under two keys. One
 * rule now serves both.
 *
 * The count is kept in the page's storage, and that alone was not enough in the native app.
 * A check's launch is given an empty store on purpose (ShowWindow.swift), and storage is
 * per origin, so a show server that comes up on another port than last time hands the page
 * an empty one too. The app therefore counts its own starts in show.json and tells the page
 * (`startsBefore` on the bridge, StartCount.swift). Whichever of the two has counted more is
 * believed: a fresh store cannot forget what the app knows, and an app new to counting
 * cannot forget what the page knows.
 */

/** A person's first this-many starts are taught; after them the hints stay away. */
export const START_HINTS = 3;
/** The phone's key from before the desk shared it, kept so no phone starts counting again. */
export const START_HINTS_KEY = 'chromaglass-play-hints';
/**
 * The desk's mark from when it showed its lines once. Read and never written: a machine
 * that carries it and has no count has been used, and is not taught from the start again.
 */
const DESK_SEEN_KEY = 'chromaglass-desk-intro';

/**
 * Counts one start and answers whether it is one of the taught ones. `store` is the page's
 * storage, null or throwing where there is none (a private window: every visit is a first,
 * unless the app knows better). `appStarts` is how often the native app had started before,
 * zero in a browser.
 */
export function countStart(store: Pick<Storage, 'getItem' | 'setItem'> | null, appStarts: number): boolean {
  try {
    if (store) {
      const kept = store.getItem(START_HINTS_KEY);
      const here = kept !== null ? Number(kept) || 0 : store.getItem(DESK_SEEN_KEY) !== null ? START_HINTS : 0;
      const before = Math.max(here, appStarts);
      store.setItem(START_HINTS_KEY, String(before + 1));
      return before < START_HINTS;
    }
  } catch { /* shut storage: only the app's word is left */ }
  return appStarts < START_HINTS;
}

/*
  Once a page load, not once a mount: two trips from Play to All controls and back would
  otherwise use up all three showings in one visit.
*/
let thisStart: boolean | null = null;

/** Whether the start-up hints are drawn in this page load. */
export function startHintsWanted(): boolean {
  if (thisStart !== null) return thisStart;
  let store: Storage | null = null;
  try { store = localStorage; } catch { /* reading the name alone can throw */ }
  const app = (window as { __CHROMAGLASS_NATIVE__?: { startsBefore?: unknown } }).__CHROMAGLASS_NATIVE__;
  thisStart = countStart(store, Number(app?.startsBefore) || 0);
  return thisStart;
}
