/*
  Two guards for the Mac app's main process, kept beside main.js (which is past
  the 40 KB line) rather than in it.

  What was reported (the owner, 2026-11-28): the app put up Electron's
  "Uncaught Exception" box,

    TypeError: Object has been destroyed
      at BrowserWindow.visibilityChanged (node:electron/js2c/browser_init)
      at BrowserWindow.emit (node:events)

  `visibilityChanged` is not ours. Electron's own BrowserWindow constructor
  (lib/browser/api/browser-window.ts, Electron 44) listens to every window's
  'show', 'hide', 'minimize', 'maximize' and 'restore' and asks the window
  `isVisible()` to tell its page whether it is visible. When the native window
  sends one of those after the window has been destroyed, `isVisible()` on the
  dead window throws, and with no listener for `uncaughtException` Electron
  shows that box and waits for a click. Which teardown sent it on the owner's
  Mac is not known (the box carries no window); the likeliest is a projector
  window in the Mac's own full screen (fillProjector falls back to
  `setFullScreen(true)`), destroyed by the show window's 'closed' or by the
  Mac, which tells it that it was hidden as it leaves its Space after it is
  already gone. Whichever it was, nothing in our code touches the window
  there, so an `isDestroyed()` check in our own handlers cannot reach it: the
  throw is inside Electron's handler. `npm run desktop` reproduces the throw
  itself, exactly: a destroyed window sent 'hide' threw "Object has been
  destroyed" before this guard and is dropped after it.

  So the first guard drops a visibility event that reaches a window already
  destroyed. Every BrowserWindow (the show, each projector window.open makes,
  the window picker) passes through `browser-window-created`, after its
  constructor has added Electron's listener, and the native side delivers an
  event by calling the object's own `emit`; an own `emit` that returns before
  the listeners when the window is gone keeps the event from them. A destroyed
  window has no page left to tell, so nothing is lost. The obvious other
  routes are worse: removing the listeners before each `destroy()` misses the
  windows the Mac closes itself (the red button on a projector, Escape out of
  a Space), and leaving full screen before destroying costs the Mac's 0.7 s
  animation per window on every quit.

  The second guard is for whatever else throws in the main process: it is
  written to the app's log (~/Library/Logs/ChromaGlass/main.log on the Mac)
  and kept for the check, never a box over the show. A box mid-set waits for
  a click the performer is not there to give, and the show behind it keeps
  running anyway. The startup failure keeps its own box (`fail` in main.js):
  then there is no show to keep, and the person has to know why.
*/
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const VISIBILITY_EVENTS = new Set(['show', 'hide', 'minimize', 'maximize', 'restore']);

export function guardWindowEvents(app) {
  app.on('browser-window-created', (_event, win) => {
    const emit = win.emit;
    win.emit = function guardedEmit(name, ...args) {
      if (VISIBILITY_EVENTS.has(name) && win.isDestroyed()) return false;
      return emit.call(this, name, ...args);
    };
  });
}

// A log that rolls once past 1 MB: one old copy kept, so a week of a noisy
// error cannot fill the disk, and the last one is always there to read.
const LOG_CAP = 1_000_000;

export function logMainErrors(app) {
  const kept = [];
  globalThis.__chromaglassMainErrors = kept;
  const write = (kind, err) => {
    const text = err?.stack ?? String(err);
    kept.push({ kind, message: String(err?.message ?? err), at: Date.now() });
    if (kept.length > 20) kept.shift();
    console.error(`[${kind}]`, text);
    try {
      const dir = app.getPath('logs');
      mkdirSync(dir, { recursive: true });
      const file = join(dir, 'main.log');
      try { if (statSync(file).size > LOG_CAP) renameSync(file, `${file}.1`); } catch { /* not there yet */ }
      appendFileSync(file, `${new Date().toISOString()} ${kind} ${text}\n`);
    } catch { /* a log that cannot be written must not throw from the handler */ }
  };
  process.on('uncaughtException', (err) => write('uncaughtException', err));
  process.on('unhandledRejection', (err) => write('unhandledRejection', err));
}
