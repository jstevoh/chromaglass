/**
 * What the page alone can hear, told to the engine's worker (PLAN 50d-5e-5,
 * 50d-5e-6c), and which of the worker's words are a page canvas's.
 *
 * A worker has no window: the tab covered, the licence changed, the window
 * dragged to a screen of another range, and a hand's knock on the desk are
 * all events of the page's. `watchPage` listens for the four and posts each
 * as its own word of the worker's lane (`engine/workerLane.ts`):
 *
 *   - `visibility`, `license`: as they were posted from `plateWorker.ts`.
 *   - `media`: every answer the engine's media queries have, whenever one
 *     changes (`watchMedia`, `engine/workerGlobals.ts`). Before this the
 *     worker kept the answers it was opened with, so a plate opened on an HDR
 *     laptop and dragged to the projector went on writing past white there.
 *   - `handMark`: a gesture that makes a sound, by the moment its event is
 *     stamped with, on the page's clock, which is the worker's too. The ear's
 *     port brings a microphone's readings straight to the worker, past the
 *     page where these gestures are marked (`lib/handSounds.ts`), so the
 *     worker takes the operator's own clicks out by these
 *     (`engine/workerEar.ts`).
 *
 * The Mac app's helper gets none of them: its plate has no tab, reads no
 * page storage, asks AppKit for its screen's range, and its ear is read on
 * the page, beside the page's own marks (`engine/macEar.ts`).
 */
import type { ToWorker } from '../engine/workerLane';
import { watchMedia } from '../engine/workerGlobals';
import { listenForHands } from '../lib/handSounds';

/**
 * The words that are a page canvas's or a page's own, which `plateWorker.ts`
 * posts to a worker and never through the Mac app's door (13-native-6c-5):
 * the one list, so a word added above is dropped under the door too.
 */
const PAGE_WORDS: ReadonlySet<ToWorker['type']> = new Set<ToWorker['type']>(['resize', 'frame', 'calls', 'visibility', 'license', 'media', 'handMark', 'canvas']);
export const isPageWord = (m: ToWorker): boolean => PAGE_WORDS.has(m.type);

/** Listens until the returned function is called. */
export function watchPage(post: (m: ToWorker) => void): () => void {
  const seen = () => post({ type: 'visibility', visibility: document.visibilityState });
  const licence = () => post({ type: 'license' });
  const LICENCE = ['chromaglass:license-changed', 'cg-license-changed'];
  document.addEventListener('visibilitychange', seen);
  for (const t of LICENCE) window.addEventListener(t, licence);
  const unmedia = watchMedia((media) => post({ type: 'media', media }));
  const unhand = listenForHands(window, { mark: (t) => post({ type: 'handMark', at: t }) });
  return () => {
    document.removeEventListener('visibilitychange', seen);
    for (const t of LICENCE) window.removeEventListener(t, licence);
    unmedia();
    unhand();
  };
}
