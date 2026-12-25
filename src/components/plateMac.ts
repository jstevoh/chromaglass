/**
 * The page's plate on the Mac app's Dawn helper (PLAN 13-native-6b-7): the
 * worker's port, swapped.
 *
 * `plateWorker.ts` plays the page's plate on an engine in a web worker: it
 * posts the worker's lane (`engine/workerLane.ts`) and hears the engine's
 * voice back. The Mac app's helper runs that same engine in Node on Dawn
 * (13-native-6b-6) and draws into the app's IOSurfaces, so the page plays it
 * the same way, through this: a thread with a worker's `postMessage` whose
 * messages go, one JSON line each, through the door the app injects
 * (`mac/Sources/ChromaGlassShellCore/Resources/engine.js`) to the app's
 * script message handler, which writes them to the helper; the helper's
 * lines come back through the same door. Which of the worker's messages go
 * and which stay on the page is `engine/macWire.ts`'s answer; each kind that
 * stays is said once in the console, so a missing film on the Mac's plate
 * reads as "not carried yet" and not as a fault.
 *
 * The door is there only when the app was started to play the page on the
 * helper (a DEBUG build's `--dawn-plate … --from-page`), so the web, the
 * phone and the Electron app never see this and their worker stays as it is.
 */
import { useSyncExternalStore } from 'react';
import { macStepLine } from './plateMacStep';
import { wireOf } from '../engine/macWire';
import { isTakeAnswer, type MacTakeAnswer } from '../engine/macTake';
import type { ToWorker, FromWorker } from '../engine/workerLane';
import { PLATE_TAKEN_BACK } from '../lib/macApp';

/** The app's door (engine.js): a line out, and who hears the helper's lines. */
export interface MacEngineDoor {
  post(line: string): boolean;
  listen(hear: ((line: string) => void) | null): void;
}

declare global {
  interface Window {
    /** The Mac app's engine door (mac/…/Resources/engine.js), there only when the app plays the page's plate on its Dawn helper (PLAN 13-native-6b-7). */
    __cgMacEngine?: MacEngineDoor;
    /** The same app's door for the Design desk's Preview (the draft plate), which has a helper of its own in the app (PLAN 13-native-6c-2). */
    __cgMacEngineDraft?: MacEngineDoor;
    /** True once this page has said the lost Metal helper itself, so the app leaves its own note off the picture (`PlateFallback.pageKnowsMark`, PLAN 13-native-6b-14n). */
    __cgPageKnowsHelperLost?: boolean;
  }
}

/**
 * The door, where the Mac app made one for this page.
 *
 * `draft` asks for the Preview's door (PLAN 13-native-6c-2). The draft plate
 * is a second plate with a look of its own (the one being built while the
 * wall keeps playing what was sent), so it cannot be a second view of the
 * wall's frames, and it cannot share the wall's door either: both plates post
 * an `open`, a `rect` and a `close`, and a line carries no word for which
 * plate it is from. The app answers with a second helper behind a second
 * door, and a draft takes that one or none: an app from before the draft's
 * door (only `__cgMacEngine`) leaves the draft on the page's own engine, as
 * it was, and never on the wall's door.
 */
export function macEngineDoor(draft = false): MacEngineDoor | null {
  if (typeof window === 'undefined' || doorsShut) return null;
  return (draft ? window.__cgMacEngineDraft : window.__cgMacEngine) ?? null;
}

/**
 * The event the Mac app fires when it takes the plate back from its helper
 * (PLAN 13-native-6b-14i); defined in `lib/macApp.ts`, where the stream hears
 * it too (13-native-9c-3), and named here for the plate's own readers.
 */
export { PLATE_TAKEN_BACK };

/*
 * Why the page closes its doors rather than the app taking them away. The
 * take-back (13-native-6b-14e) is the app's answer to a helper that ended or
 * froze: the app stops listening to the helper and draws nothing under the
 * page, so the page must draw its own plate again. Until this item it did
 * that by reloading the page without the door's script, which lost
 * everything the page held only in memory: the set's place, an open desk, a
 * playing film. The door cannot be taken back from the outside: `engine.js`
 * defines it with `Object.defineProperty(…, { configurable: false })` so
 * that page code cannot replace it with a counterfeit, which also means no
 * script can delete it. So the page keeps a word of its own, `doorsShut`,
 * that `macEngineDoor` reads first: once the app says it took the plate back,
 * every door reads as absent for the rest of this page's life, and a plate
 * mounted after that is the page's own engine, as on the web.
 */
let doorsShut = false;
const takenBack = new Set<{ draft: boolean; fn: () => void }>();
let listening = false;

function hearTakeBack(e: Event): void {
  if (doorsShut) { e.preventDefault(); return; }
  // Which doors there were, read before they shut: a plate whose door was
  // never there (a draft under an app from before the draft's door) is on the
  // page's engine already and has nothing to swap.
  const had = { wall: !!window.__cgMacEngine, draft: !!window.__cgMacEngineDraft };
  // A page with no door at all (the web, or an app that never offered one)
  // has nothing to take back: it leaves the event uncancelled, so the app
  // falls back to its reload rather than hearing "taken" from a page that
  // swapped nothing.
  if (!had.wall && !had.draft) return;
  doorsShut = true;
  // preventDefault is the page's answer, "taken in place": the app removes its
  // clearing style and does not reload. A page from before this item has no
  // listener, the event goes uncancelled, and the app reloads as it did.
  e.preventDefault();
  publishHelperLost(had.wall ? 'wall' : 'draft', (e as CustomEvent<{ words?: unknown } | null>).detail?.words);
  for (const s of [...takenBack]) if (s.draft ? had.draft : had.wall) s.fn();
}

/*
 * The page's own word that the Metal helper was lost (PLAN 13-native-6b-14j).
 *
 * Until this item the only sign of a take-back was the app's: a note it laid
 * over the top of the page for about eight seconds (`PlateFallback.noteScript`
 * in `mac/Sources/ChromaGlassShellCore`). That note is the app's, not the
 * page's, so it sits where the app puts it, over whatever the desk has at the
 * top, and it is gone after eight seconds while the plate stays on the page's
 * own engine for the rest of the launch. Nothing the page draws knew, so the
 * desk's status strip said "Nothing lost" through a show that had lost its
 * Metal plate, and the phone in the performer's hand never heard of it at all.
 *
 * So the page keeps the fact itself, here, at the one place that knows it was
 * taken: the moment `hearTakeBack` shuts the doors. It is set once and never
 * cleared, because the doors never open again in this page's life either (see
 * `doorsShut`); the next launch of the app starts a fresh page with the helper
 * up again. The desk's strip puts it in its Lost slot (`stageMode.ts`'s
 * `lostSummary`), the phone's strip counts it in its own, and the remote link
 * carries it to the iPhone controller as `plateLost` (`remoteSnapshot.ts`).
 *
 * Why it is set only here, and the listener is not installed by a reader: the
 * answer to the app's event is "taken in place" only when a plate on the page
 * remounts on the page's engine (`onPlateTakenBack`'s subscribers, the
 * visualizer). A status strip that installed the listener on its own would
 * cancel the event on a page whose plate did not remount, and the app would
 * then skip the reload that page needs. So a strip only reads. The event goes
 * uncancelled only on a page with no door (the web, where nothing was lost)
 * or with no plate mounted to take back, and there the app's reload and its
 * note are the whole account, as before this item.
 *
 * What becomes of the app's own note (13-native-6b-14n): it lies over the
 * picture, in the window the room sees, so a page that has said the loss
 * itself is better off without it. The app cannot tell such a page from one
 * from before this item unless it is told, so the page marks its window
 * (`__cgPageKnowsHelperLost`) here, in the same breath as the word. The app
 * reads the mark after the event has been answered, and dispatch is
 * synchronous, so the mark is always there by then. It is set when the word is
 * said and not when the module loads: a page that never heard the event has
 * said nothing, and its note must still come.
 *
 * `plate` says which plate went: 'wall' when the wall's door was there (the
 * take-back shuts every door, the Preview's with it), 'draft' when only the
 * Preview's was (a page under an app whose wall plate was never on Metal).
 * `item` is the few words a strip's Lost slot shows beside "Ear quiet" and
 * "Film camera"; `words` the sentence the phone shows, in the app note's
 * terms, so the owner reads one account of it wherever they look. The app sends
 * its own sentence with the event (`detail.words`, 13-native-6b-29b), because it
 * alone knows whether the plate could not open, could not follow the window's
 * size, stopped answering or stopped; the sentence here is for an app from
 * before that. The app only ever sends the wall's, so the Preview keeps its own.
 */
export interface HelperLost {
  plate: 'wall' | 'draft';
  item: string;
  words: string;
  /** When the page heard it, ms since the epoch. */
  at: number;
}

let helperLost: HelperLost | null = null;
const lostListeners = new Set<() => void>();

function publishHelperLost(plate: 'wall' | 'draft', said?: unknown): void {
  if (helperLost) return;
  helperLost = plate === 'wall'
    ? { plate, item: 'Metal plate', words: typeof said === 'string' && said ? said : 'The Metal plate stopped, so the page is drawing the plate itself for the rest of this launch.', at: Date.now() }
    : { plate, item: 'Metal Preview', words: 'The Preview\'s Metal plate stopped, so the page is drawing the Preview itself for the rest of this launch.', at: Date.now() };
  window.__cgPageKnowsHelperLost = true;
  for (const fn of [...lostListeners]) fn();
}

/** The page's word that the Metal helper was lost, or null (always null outside the Mac app). The same object once set. */
export function readHelperLost(): HelperLost | null {
  return helperLost;
}

/** Call `fn` when the page hears the helper was lost (at most once in a page's life). Returns the unsubscribe. */
export function subscribeHelperLost(fn: () => void): () => void {
  lostListeners.add(fn);
  return () => { lostListeners.delete(fn); };
}

/** `readHelperLost` as React state, for the desk's and the phone's status strips. */
export function useHelperLost(): HelperLost | null {
  return useSyncExternalStore(subscribeHelperLost, readHelperLost, () => null);
}

/**
 * Call `fn` when the Mac app takes back the plate that `draft` names (the
 * wall's, or the Preview's), so its owner can mount it again on the page's
 * own engine. Returns the unsubscribe. Outside the Mac app the event never
 * comes and this costs one idle listener.
 */
export function onPlateTakenBack(draft: boolean, fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (!listening) { window.addEventListener(PLATE_TAKEN_BACK, hearTakeBack); listening = true; }
  const s = { draft, fn };
  takenBack.add(s);
  return () => { takenBack.delete(s); };
}

/** What the page's half of a plate posts to: a web worker, or the Mac app's helper. */
export interface EngineThread { postMessage(m: ToWorker, transfer?: Transferable[]): void }

/** What one Mac thread carried, for the checks: lines out by type, and what stayed home by type. */
export interface MacThreadCounts { sent: Record<string, number>; kept: Record<string, number>; heard: number; unread: number }

/**
 * A thread on the Mac app's door. `hear` takes each of the engine's messages
 * as the worker's `onmessage` would; a line that is not JSON is counted and
 * dropped (the helper's own stray output is 13-native-6b-12's).
 */
export function macThread(door: MacEngineDoor, hear: (m: FromWorker) => void, log: (s: string) => void = (s) => console.info(s)): EngineThread & { counts: MacThreadCounts; afterStep: (() => void) | null } {
  const counts: MacThreadCounts = { sent: {}, kept: {}, heard: 0, unread: 0 };
  const thread = {
    counts,
    /** Laid after each show step of a stepped film (plateWorker's ride lane; plateMacStep.ts). */
    afterStep: null as (() => void) | null,
    postMessage(m: ToWorker) {
      const w = wireOf(m);
      if ('drop' in w) {
        if (!counts.kept[m.type]) log(`[engine mac] ${m.type} stays on the page: ${w.drop}`);
        counts.kept[m.type] = (counts.kept[m.type] ?? 0) + 1;
        return;
      }
      counts.sent[m.type] = (counts.sent[m.type] ?? 0) + 1;
      door.post(JSON.stringify(w.line));
    },
  };
  door.listen((line) => {
    let m: FromWorker;
    try { m = JSON.parse(line) as FromWorker; } catch { counts.unread++; return; }
    if (!m || typeof m !== 'object' || typeof (m as { type?: unknown }).type !== 'string') { counts.unread++; return; }
    counts.heard++;
    // The app's answers to the page's Record and still (13-native-9b, engine/macTake.ts)
    // come back on this door with the helper's lines; the engine's `hear` would drop them.
    if (isTakeAnswer(m)) { tellMacTake(m); return; }
    // A stepped film's clock words are the app's, not the engine's (13-native-film-1c).
    if (macStepLine(m as { type: string }, (l) => door.post(l), thread.afterStep)) return;
    hear(m);
  });
  return thread;
}

/*
  The take's listeners (13-native-9b). The door has one listener a channel and
  the wall's plate thread holds it (above), so the app's answers to a Record or
  a still are passed on from there to whoever asked: app/useMacTake.ts. A set,
  not one slot, so a second listener (a check, the desk and the phone both
  mounted) never unhooks the first.
*/
const takeListeners = new Set<(m: MacTakeAnswer) => void>();

/** Hears each take answer the wall's door brings; returns the unhook. */
export function hearMacTake(fn: (m: MacTakeAnswer) => void): () => void {
  takeListeners.add(fn);
  return () => { takeListeners.delete(fn); };
}

function tellMacTake(m: MacTakeAnswer): void {
  for (const fn of takeListeners) {
    try { fn(m); } catch (e) { console.warn('[engine mac] a take listener threw', e); }
  }
}
