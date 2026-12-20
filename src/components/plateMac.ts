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
  if (typeof window === 'undefined') return null;
  return (draft ? window.__cgMacEngineDraft : window.__cgMacEngine) ?? null;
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
