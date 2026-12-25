// The Mac's displays for the page, from the native Mac app (PLAN.md 13-native-2b).
//
// The page finds the projector with the browser's Window Management API
// (src/hooks/useProjector.ts, src/hooks/useCastSession.ts): `window.getScreenDetails()`
// for every screen and the one this window is on, its `screenschange` event for a
// projector plugged in or taken away, and the `window-management` permission, which
// the Electron app grants its own page. The Mac's own web engine has none of it
// (measured 2026-11-28, mac/README.md), so in the Swift app the show would never see
// the wall. As with Web MIDI (midi.js), the app provides the browser's own door,
// shaped as the specification shapes it, from what AppKit says about each NSScreen
// (the core's Screens.swift does the arithmetic): the page does not change and never
// learns which engine it is in.
//
// The app speaks to this through `__cgNativeScreens`, which like the bridge's own door
// cannot be seen or replaced from the page: once at the page's first ask and again on
// every change macOS reports (`NSApplication.didChangeScreenParametersNotification`)
// and each time this window moves to another screen. A web engine that has the API
// keeps its own, so the day the Mac's gains it this file steps aside by itself.
(() => {
  'use strict';
  const host = window.location && window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  if (!wire || typeof window.getScreenDetails === 'function' || window.__cgNativeScreens) return;

  const invoke = (name, body) => {
    try { return Promise.resolve(wire.postMessage({ name, body: body === undefined ? null : body })); }
    catch (err) { return Promise.reject(err); }
  };
  const FIELDS = ['label', 'left', 'top', 'width', 'height', 'availLeft', 'availTop', 'availWidth', 'availHeight',
    'devicePixelRatio', 'isPrimary', 'isInternal', 'colorDepth', 'pixelDepth',
    // Ours, not the specification's: the screen picked for the show in the app's
    // Projector menu, which `pickProjector` puts before its own choice.
    'isWall'];

  // Events, with an `on<name>` property beside the listeners, as the specification's
  // objects have. Our own small one rather than the engine's EventTarget, so the
  // check can run this file in a bare stand-in page exactly as the app injects it.
  const evented = (obj, names) => {
    const listeners = new Map();
    const handlers = {};
    for (const n of names) {
      Object.defineProperty(obj, 'on' + n, { get: () => handlers[n] || null, set: (fn) => { handlers[n] = typeof fn === 'function' ? fn : null; }, enumerable: true });
    }
    obj.addEventListener = (type, fn) => { if (typeof fn !== 'function') return; if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); };
    obj.removeEventListener = (type, fn) => { listeners.get(type)?.delete(fn); };
    obj.dispatchEvent = (event) => {
      const type = event && event.type;
      const all = [...(listeners.get(type) || [])];
      if (handlers[type]) all.push(handlers[type]);
      for (const fn of all) { try { fn.call(obj, event); } catch (err) { setTimeout(() => { throw err; }); } }
      return true;
    };
    return obj;
  };
  const event = (type) => { try { return new Event(type); } catch { return { type }; } };

  // Each screen stays the same object while its display stays plugged in (by
  // CoreGraphics' id), changed in place and told `change`, as a browser keeps it.
  const byId = new Map();
  const screenFor = (said) => {
    let s = byId.get(said.id);
    let changed = false;
    if (!s) {
      s = evented({}, ['change']);
      // Not in the specification's shape, so out of sight of a spread or a JSON of it:
      // the app's id for the display, which the check reads.
      Object.defineProperty(s, 'id', { value: said.id, enumerable: false });
      byId.set(said.id, s);
    }
    for (const k of FIELDS) {
      if (s[k] !== said[k]) { changed = s[k] !== undefined || changed; s[k] = said[k]; }
    }
    s.orientation = { type: said.orientation, angle: 0 };
    return { s, changed };
  };

  const details = evented({}, ['screenschange', 'currentscreenchange']);
  let screens = [];
  let current = null;
  const take = (said, quiet) => {
    if (!said || !Array.isArray(said.screens)) return;
    const was = screens.map((s) => s.id);
    const wall = () => { const s = screens.find((one) => one.isWall === true); return s ? s.id : null; };
    const wallWas = wall();
    const changes = [];
    const next = said.screens.map((one) => { const got = screenFor(one); if (got.changed) changes.push(got.s); return got.s; });
    for (const id of [...byId.keys()]) if (!said.screens.some((one) => one.id === id)) byId.delete(id);
    const before = current;
    screens = next;
    current = byId.get(said.current) || screens[0] || null;
    if (quiet) return;
    const now = screens.map((s) => s.id);
    // A different screen picked for the show is a change of screens to the page: what it
    // would open on is another one. A projector that only changed its resolution is not,
    // since the app fits the window itself (Projectors.swift) and a page told of new
    // screens would open the show again on a wall the performer had closed.
    if (was.length !== now.length || was.some((id, i) => id !== now[i]) || wall() !== wallWas) details.dispatchEvent(event('screenschange'));
    if (current !== before || changes.includes(current)) details.dispatchEvent(event('currentscreenchange'));
    for (const s of changes) s.dispatchEvent(event('change'));
    // The Projector menu's "Put the Show on the Projector" with no projector window open:
    // only the page can open one, so it is asked to (useProjector listens).
    if (said.send === true) details.dispatchEvent(event('projectorsend'));
  };
  // Read as properties, the specification's way: the list is a fresh frozen copy, so
  // the page cannot edit what the app said.
  Object.defineProperty(details, 'screens', { get: () => Object.freeze(screens.slice()), enumerable: true });
  Object.defineProperty(details, 'currentScreen', { get: () => current, enumerable: true });

  let asked = null;
  const getScreenDetails = () => {
    if (!asked) {
      asked = invoke('screens').then((said) => {
        if (!said || !Array.isArray(said.screens)) throw Object.assign(new Error('The app did not say what screens there are.'), { name: 'NotAllowedError' });
        take(said, true);
        return details;
      });
      // A failed ask may be asked again, as a refused permission can be.
      asked.catch(() => { asked = null; });
    }
    return asked;
  };
  Object.defineProperty(window, 'getScreenDetails', { value: getScreenDetails, writable: false, configurable: false, enumerable: true });
  // `screen.isExtended`: true when there is more than this screen, as Chromium says it.
  try {
    if (window.screen && !('isExtended' in window.screen)) {
      Object.defineProperty(window.screen, 'isExtended', { get: () => screens.length > 1, enumerable: true });
    }
  } catch { /* the engine's own screen will not take it */ }

  // The permission, granted to this app's own page, as the Electron app grants it
  // (desktop/main.js `setPermissionCheckHandler`). The page asks under the API's
  // name and under its old one; anything else is the engine's own question.
  const perms = window.navigator && window.navigator.permissions;
  if (perms && typeof perms.query === 'function') {
    const own = perms.query.bind(perms);
    const granted = (name) => evented({ name, state: 'granted' }, ['change']);
    const query = (d) => (d && (d.name === 'window-management' || d.name === 'window-placement') ? Promise.resolve(granted(d.name)) : own(d));
    try { Object.defineProperty(perms, 'query', { value: query, writable: false, configurable: false }); } catch { /* left as it was */ }
  }

  Object.defineProperty(window, '__cgNativeScreens', {
    value: (channel, payload) => { if (channel === 'screens') take(payload, false); },
    writable: false, configurable: false, enumerable: false,
  });
})();
