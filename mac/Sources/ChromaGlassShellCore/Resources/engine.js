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
// A line goes to the app's script message handler as `{ name: 'engine', body: line }`
// (`engineDraft` from the Preview's door, `window.__cgMacEngineDraft`, which exists only
// when the app's plate lies under the page: 13-native-6c-2, below);
// the app writes it to the helper's standard input (DawnPlate.swift `fromPage`). The
// helper's lines come back through `__cgNativeEngine('engine', line)`, which like the
// bridge's own door cannot be seen or replaced from the page. Lines are strings both
// ways: the page parses what it hears, and the app never reads a setting.
//
// The app injects this only in that DEBUG mode, so a shipped app, the web, the phone
// and the Electron app never have the door, and their plates stay as they are.
(() => {
  'use strict';
  // Whether the app has a second plate for the Design desk's Preview (13-native-6c-2).
  // It has one only when its plate lies under the page (View → Plate Drawn by Metal),
  // and says so with a one-line script placed just before this one
  // (PlateUnderPage.draftDoorScript). The word is read and taken away here, before the
  // page's first line, so the page can neither see it nor set it. Without it (a debug
  // `--from-page` run, whose plate is a window of its own) there is no Preview door,
  // and the page's Preview keeps its own engine: a door the app does not answer would
  // take the Preview's lines and draw nothing.
  const draft = window.__cgDraftDoor === true;
  try { delete window.__cgDraftDoor; } catch { /* a page that froze it keeps it; it opens nothing */ }
  const host = window.location && window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  if (!wire || window.__cgMacEngine || window.__cgMacEngineDraft || window.__cgNativeEngine) return;

  // One door per plate the helper side draws. The wall's is `engine`; the Design
  // desk's Preview (the draft plate, 13-native-6c-2) is a second plate with its own
  // look, so it has a second helper in the app and its own door here, `engineDraft`.
  // One door for both could not work: each page plate posts its own `open`, `rect`
  // and `close`, and a line carries no word for which plate it is from. Each door's
  // lines go out under its own message name and come back on its own channel.
  const hears = draft ? { engine: null, engineDraft: null } : { engine: null };
  const doorFor = (name) => Object.freeze({
    // One line for the helper; false when it is not a string or the wire refused it.
    post(line) {
      if (typeof line !== 'string') return false;
      try { Promise.resolve(wire.postMessage({ name, body: line })).catch(() => {}); return true; } catch { return false; }
    },
    // Who hears the helper's lines (one at a time: a reopen's page plate replaces the last).
    listen(fn) { hears[name] = typeof fn === 'function' ? fn : null; },
  });
  Object.defineProperty(window, '__cgMacEngine', { value: doorFor('engine'), writable: false, configurable: false, enumerable: false });
  if (draft) Object.defineProperty(window, '__cgMacEngineDraft', { value: doorFor('engineDraft'), writable: false, configurable: false, enumerable: false });
  Object.defineProperty(window, '__cgNativeEngine', {
    value: (channel, payload) => {
      if (typeof payload !== 'string' || !Object.prototype.hasOwnProperty.call(hears, channel)) return;
      const hear = hears[channel];
      if (!hear) return;
      try { hear(payload); } catch (err) { setTimeout(() => { throw err; }); }
    },
    writable: false, configurable: false, enumerable: false,
  });
})();
