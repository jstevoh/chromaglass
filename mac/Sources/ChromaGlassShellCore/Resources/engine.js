// The page's plate on the Mac app's Dawn helper (PLAN.md 13-native-6b-7).
//
// The page can run its plate's engine in a web worker (src/components/plateWorker.ts):
// it posts the worker's messages and hears the engine's voice back. The Mac app's
// helper runs that same engine in Node on Dawn (13-native-6b-6) and draws into the
// app's own IOSurfaces, so when the app is started to play the page there
// (a DEBUG build's `--dawn-plate … --from-page`), this gives the page a door to it:
// `window.__cgMacEngine`, whose `post` takes one JSON line for the helper and whose
// `listen` takes who hears the helper's lines. The page finds the door
// (src/components/plateMac.ts) and plays the same worker plate through it, so nothing
// in the engine knows which thread it is on.
//
// A line goes to the app's script message handler as `{ name: 'engine', body: line }`;
// the app writes it to the helper's standard input (DawnPlate.swift `fromPage`). The
// helper's lines come back through `__cgNativeEngine('engine', line)`, which like the
// bridge's own door cannot be seen or replaced from the page. Lines are strings both
// ways: the page parses what it hears, and the app never reads a setting.
//
// The app injects this only in that DEBUG mode, so a shipped app, the web, the phone
// and the Electron app never have the door, and their plates stay as they are.
(() => {
  'use strict';
  const host = window.location && window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  if (!wire || window.__cgMacEngine || window.__cgNativeEngine) return;

  let hear = null;
  const door = Object.freeze({
    // One line for the helper; false when it is not a string or the wire refused it.
    post(line) {
      if (typeof line !== 'string') return false;
      try { Promise.resolve(wire.postMessage({ name: 'engine', body: line })).catch(() => {}); return true; } catch { return false; }
    },
    // Who hears the helper's lines (one at a time: a reopen's page plate replaces the last).
    listen(fn) { hear = typeof fn === 'function' ? fn : null; },
  });
  Object.defineProperty(window, '__cgMacEngine', { value: door, writable: false, configurable: false, enumerable: false });
  Object.defineProperty(window, '__cgNativeEngine', {
    value: (channel, payload) => {
      if (channel !== 'engine' || typeof payload !== 'string' || !hear) return;
      try { hear(payload); } catch (err) { setTimeout(() => { throw err; }); }
    },
    writable: false, configurable: false, enumerable: false,
  });
})();
