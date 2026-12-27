/**
 * The page's half of the hand-over from the Electron app to the native one
 * (PLAN.md 54n-2c, Gate A row 30).
 *
 * What a performer built in the Electron app lives in two places: files in the
 * app's folder (the show, the licence, the TVs), which the native app copies
 * across at its first launch (mac/…/Handover.swift), and the page's own storage
 * (the looks, the set list, the sequences, the bindings, the music maps), which
 * no file copy can reach: Chromium keeps it in its own database and WebKit in
 * another, each keyed to its app. So the page carries it the way a performer
 * would by hand, as a show kit (showKit.ts, the same file Back Up Everything
 * writes), and the two apps pass the file between them.
 *
 * Writing, in the Electron app: from the moment its updater finds a release
 * marked as the hand-over (desktop/updates.js, `handover` in the feed) until
 * the app quits into it, the page hands the main process its kit, which keeps
 * it as `handover-kit.json` in the app's folder. Again at each step of the
 * update (found, downloading, ready) and every few minutes while it waits, so
 * the kit the native app finds is at most that old. Not on the page's way
 * out: the kit is read from IndexedDB, which is asynchronous, and a page
 * being torn down does not wait for it. What changes in the last minutes
 * before Restart is the gap this leaves (54n-2c-2 in the log's Found).
 *
 * Reading, in the native app: at the page's start, before anything is drawn,
 * it asks the app for the kit (`handoverKit()`), which the app hands over
 * once and then sets aside (Handover.takeKit), so a reload can never import
 * it again over the performer's later work. The kit goes into storage and the
 * page starts again, as a restore from a file does.
 *
 * Both halves run in both apps: Electron's bridge answers `handoverKit()` with
 * nothing and the native one answers `saveHandoverKit()` with false, and the
 * native updater never reports a hand-over, so neither app needs to be told
 * which it is.
 */

import type { DesktopUpdateState } from './macApp';

/** How often a waiting hand-over writes the kit again. */
export const HANDOVER_KIT_EVERY_MS = 5 * 60 * 1000;

/** Where the native app keeps the kit once the page has had it (mac/…/Handover.swift `kitTaken`, in Launch.swift's folder). */
export const KIT_SET_ASIDE = '~/Library/Application Support/ChromaGlass Native/handover-kit-taken.json';

/** The members of the Mac bridge this file uses (desktop/preload.cjs, mac/…/bridge.js). */
export interface HandoverBridge {
  handoverKit?: () => Promise<string | null>;
  saveHandoverKit?: (text: string) => Promise<boolean>;
  updates?: {
    state: () => Promise<DesktopUpdateState>;
    onChange: (fn: (s: DesktopUpdateState) => void) => () => void;
  };
}

/** Is a hand-over release on its way: found, coming down or waiting to install? */
export function handoverPending(s: DesktopUpdateState | null | undefined): boolean {
  return !!s && s.handover === true && (s.status === 'available' || s.status === 'downloading' || s.status === 'ready');
}

export interface WriterDeps {
  /** The show kit's text (showKit.ts's `exportShowKit`). */
  exportKit: () => Promise<string>;
  every?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

/**
 * Keep the kit written while a hand-over is pending. Answers a function that
 * stops it. One write at a time: a step of the update that arrives while a
 * write is under way asks for one more after it, not a second beside it.
 */
export function startHandoverWriter(bridge: HandoverBridge, deps: WriterDeps): () => void {
  const save = bridge.saveHandoverKit;
  const updates = bridge.updates;
  if (typeof save !== 'function' || !updates || typeof updates.onChange !== 'function') return () => {};
  const every = deps.every ?? HANDOVER_KIT_EVERY_MS;
  const setTimer = deps.setTimer ?? ((fn, ms) => setInterval(fn, ms));
  const clearTimer = deps.clearTimer ?? ((id) => clearInterval(id as ReturnType<typeof setInterval>));
  let timer: unknown = null;
  let writing = false;
  let again = false;
  let stopped = false;

  const write = async () => {
    if (writing) { again = true; return; }
    writing = true;
    try {
      do {
        again = false;
        try { await save.call(bridge, await deps.exportKit()); } catch (err) { console.warn('[handover] the show kit was not written', err); }
      } while (again && !stopped);
    } finally { writing = false; }
  };
  // A download's progress changes the state many times a second; the kit is
  // written when the hand-over is first found and each time its status moves
  // (found, downloading, ready to restart), not on every percent.
  let last: string | null = null;
  const seen = (s: DesktopUpdateState) => {
    if (stopped) return;
    if (handoverPending(s)) {
      if (s.status !== last) void write();
      last = s.status;
      if (timer === null) timer = setTimer(() => { void write(); }, every);
    } else if (timer !== null || last !== null) {
      last = null;
      if (timer !== null) clearTimer(timer);
      timer = null;
    }
  };
  const off = updates.onChange(seen);
  void updates.state().then(seen, () => { /* no state yet: the next change says */ });
  return () => {
    stopped = true;
    off();
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
}

/**
 * The native app's first start after a hand-over: the kit into storage.
 * Answers the kit's summary when one was taken in (the caller then reloads),
 * null when there was none. A kit that will not go in is logged and dropped:
 * the app has already set it aside, so a broken one cannot loop the page.
 *
 * `say` puts words in front of the person and holds the page until they are
 * read (window.alert). It is asked for songs that did not fit (PLAN 54n-2i):
 * nobody asked for this restore, so nobody would think to count, and a line in
 * the console was all there was. The kit the app set aside still has them, so
 * the words name that file, and say to do it first: a restore replaces the show.
 */
export async function takeHandoverKit(
  bridge: HandoverBridge,
  importKit: (text: string) => Promise<{ summary: string; missed?: string | null }>,
  say: (message: string) => void = () => {},
): Promise<string | null> {
  if (typeof bridge.handoverKit !== 'function') return null;
  let text: string | null = null;
  try { text = await bridge.handoverKit(); } catch { return null; }
  if (typeof text !== 'string' || text.length === 0) return null;
  try {
    const { summary, missed } = await importKit(text);
    // A song the disk refused (54n-2e) is said here too, where a loss of its fingerprint alone leaves the summary whole.
    if (missed) {
      console.warn(`[handover] ${missed}`);
      say(`Your show came across from the old ChromaGlass app, but some of what it had learnt of your songs did not.\n\n${missed[0].toUpperCase()}${missed.slice(1)}. Its storage may be full.\n\n`
        + `To bring them in, make room, then choose Set › Restore from backup…, press Shift-Command-G and open ${KIT_SET_ASIDE}. Do it before you change anything here: a restore puts the old show back as it was.`);
    }
    return summary;
  } catch (err) {
    console.warn('[handover] the Electron app\'s show kit did not go in', err);
    return null;
  }
}
