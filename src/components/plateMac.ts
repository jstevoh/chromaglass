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
import { wireOf } from '../engine/macWire';
import { isTakeAnswer, type MacTakeAnswer } from '../engine/macTake';
import type { ToWorker, FromWorker } from '../engine/workerLane';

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
 * The event the Mac app fires on the page when it takes the plate back from
 * its helper (PLAN 13-native-6b-14i). Its value is the contract with
 * `PlateFallback.takeBackScript` in `mac/Sources/ChromaGlassShellCore`: the
 * two are spelled alike on purpose, and `scripts/metalpage.mjs` fires this
 * very name at the built page.
 */
export const PLATE_TAKEN_BACK = 'chromaglass:plate-taken-back';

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
  for (const s of [...takenBack]) if (s.draft ? had.draft : had.wall) s.fn();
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
export function macThread(door: MacEngineDoor, hear: (m: FromWorker) => void, log: (s: string) => void = (s) => console.info(s)): EngineThread & { counts: MacThreadCounts } {
  const counts: MacThreadCounts = { sent: {}, kept: {}, heard: 0, unread: 0 };
  door.listen((line) => {
    let m: FromWorker;
    try { m = JSON.parse(line) as FromWorker; } catch { counts.unread++; return; }
    if (!m || typeof m !== 'object' || typeof (m as { type?: unknown }).type !== 'string') { counts.unread++; return; }
    counts.heard++;
    // The app's answers to the page's Record and still (13-native-9b, engine/macTake.ts)
    // come back on this door with the helper's lines; the engine's `hear` would drop them.
    if (isTakeAnswer(m)) { tellMacTake(m); return; }
    hear(m);
  });
  return {
    counts,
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
