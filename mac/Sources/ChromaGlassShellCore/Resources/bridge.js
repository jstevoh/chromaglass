// The page's door to the native Mac app: `window.__CHROMAGLASS_NATIVE__` (PLAN.md 13-native-1).
//
// The page already speaks to a Mac app through this one object. In the Electron app
// `desktop/preload.cjs` makes it; here the Swift app injects this file at the start of
// every document, before any of the page's own code. The promise the plan makes is
// that the two hosts are one contract: the same names, the same kinds of value, so
// `src/` never asks which host it is in. `npm run macshell` holds them to it, reading
// both files and failing on a member one has and the other lacks, unless that member
// is written down there as owed with the step that brings it.
//
// What differs is only the wire. Electron's preload has `ipcRenderer`; a WKWebView has
// `window.webkit.messageHandlers.<name>.postMessage`, which returns a promise the app
// answers (WKScriptMessageHandlerWithReply), and the app speaks first by evaluating
// `__cgNativeEmit(channel, payload)`. Nothing here trusts the page more than Electron
// does: the app checks every message's origin and frame, and opens only its own
// address in the browser, exactly as desktop/main.js's handlers do.
//
// `__CG_BOOT__` below is replaced by the app with a JSON object: what the Electron
// preload reads from its command line (the licence the Mac holds, whether the app is
// asking for a sign-in).
//
// Owed, and absent on purpose until their step: `live` (the stream, step 5) and
// `updates` (Sparkle, step 4). The page reads both with `?.` and shows nothing for
// them, which is the honest state of this app today.
(() => {
  'use strict';
  if (window.__CHROMAGLASS_NATIVE__) return;
  // The app only ever loads its own server, and only that page may hold the door.
  const host = window.location && window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return;

  const boot = __CG_BOOT__;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  if (!wire) return;

  /** Ask the app and wait for its answer (Electron's `ipcRenderer.invoke`). */
  const invoke = (name, body) => {
    try { return Promise.resolve(wire.postMessage({ name, body: body === undefined ? null : body })); }
    catch (err) { return Promise.reject(err); }
  };
  /** Tell the app, with nothing to wait for (Electron's `ipcRenderer.send`). */
  const send = (name, body) => { invoke(name, body).catch(() => { /* the app's to log */ }); };

  const listeners = new Map();
  /** A listener for one channel the app speaks on; returns its own removal, as the preload's do. */
  const on = (channel, call) => (fn) => {
    if (typeof fn !== 'function') return () => {};
    const listener = (payload) => { try { call(fn, payload); } catch { /* the page's own error */ } };
    let set = listeners.get(channel);
    if (!set) { set = new Set(); listeners.set(channel, set); }
    set.add(listener);
    return () => { set.delete(listener); };
  };
  Object.defineProperty(window, '__cgNativeEmit', {
    value: (channel, payload) => {
      const set = listeners.get(String(channel));
      if (set) for (const listener of Array.from(set)) listener(payload);
    },
    writable: false,
    configurable: false,
    enumerable: false,
  });

  // What the Mac holds, over a whole "none": every field the page may read is always
  // there, as it is from the Electron preload, whatever the helper managed to say.
  const license = Object.assign(
    { valid: false, tier: 'free', email: null, id: null, exp: null, error: null, enforced: false },
    boot && boot.license && typeof boot.license === 'object' ? boot.license : null,
  );

  // The system's sound (PLAN.md 13-native-3): CoreAudio's tap on what the Mac plays,
  // folded to one channel by the app and sent as base64 of 32-bit floats (the core's
  // Pcm.swift says why). The page is handed a Float32Array, which is what it copies
  // into an audio buffer anyway. Every Mac is little-endian, as the bytes are, so
  // the array is laid straight over them. A payload with `samples` already in it is
  // passed on as it is: the check speaks that way, as Electron's own tap does.
  const floats = (text) => {
    const raw = window.atob(text);
    const bytes = new Uint8Array(raw.length - (raw.length % 4));
    for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Float32Array(bytes.buffer);
  };
  const onPcm = on('system-audio-pcm', (fn, p) => fn(p && (typeof p.f32 === 'string' ? floats(p.f32) : p.samples), p && p.sampleRate));
  // Electron's app is told the page wants the system's sound by the page asking to
  // share the screen. This app has no such question to answer, and a tap that ran
  // from launch would light the Mac's "recording the system's sound" mark all night
  // for a show on the microphone. So listening is the ask: the tap runs while
  // anything listens here, and stops with the last listener.
  let pcmListening = 0;
  const onSystemAudioPcm = (fn) => {
    if (typeof fn !== 'function') return () => {};
    const off = onPcm(fn);
    if (pcmListening++ === 0) send('system-audio', true);
    let gone = false;
    return () => {
      if (gone) return;
      gone = true;
      off();
      if (--pcmListening === 0) send('system-audio', false);
    };
  };

  const api = {
    shell: 'desktop',
    platform: 'darwin',
    requireSignIn: Boolean(boot && boot.requireSignIn === true),
    license: Object.freeze(license),
    onSystemAudioPcm,
    // The Show menu (AppDelegate's Menus, the core's ShowMenu) speaks on these three.
    onAmbientChange: on('ambient', (fn, p) => fn(Boolean(p))),
    onLinkMenu: on('link', (fn, p) => fn(Boolean(p))),
    onOpenAccount: on('open-account', (fn) => fn()),
    setAmbient: (onNow) => { send('set-ambient', Boolean(onNow)); },
    // A sign-in that must finish in the real browser (PLAN.md 23.17d): the app
    // opens only its own address.
    openInBrowser: (url) => invoke('open-browser', String(url)),
    bringToFront: () => invoke('bring-to-front'),
    fillProjector: () => invoke('fill-projector'),
    // The projector drawn by Metal (PLAN.md 13-native-1b, src/lib/metalProjector.ts):
    // this app's alone. Electron's preload has the member too, answering that there is
    // none, so the two stay one contract. The frames themselves do not come this way; they
    // are POSTed to `cgframe://frame/projector` (FrameDoor.swift), as bytes.
    metalProjector: Object.freeze({
      state: () => invoke('metal-projector', { op: 'state' }),
      open: () => invoke('metal-projector', { op: 'open' }),
      close: () => invoke('metal-projector', { op: 'close' }),
      choose: (onNow) => invoke('metal-projector', { op: 'choose', on: Boolean(onNow) }),
      stats: (reset) => invoke('metal-projector', { op: 'stats', reset: Boolean(reset) }),
      // The ray tracer drawing that projector from the page's fields (PLAN 52-13d,
      // RayShow.swift): its tier ('off' gives the projector back to the plate) and lamp.
      // The fields themselves are POSTed to `cgframe://frame/fields`.
      rays: (tier, lamp) => invoke('metal-projector', { op: 'rays', tier: String(tier), lamp: String(lamp) }),
      onChange: on('metal-projector', (fn, p) => fn(p)),
    }),
  };
  Object.defineProperty(window, '__CHROMAGLASS_NATIVE__', {
    value: Object.freeze(api),
    writable: false,
    configurable: false,
    enumerable: true,
  });
})();
