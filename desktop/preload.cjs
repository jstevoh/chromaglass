/**
 * What the page is told about the app it is in.
 *
 * `__CHROMAGLASS_NATIVE__` is the name `detectTier()` (src/lib/platform.ts)
 * already looked for, so the show gets the native tier's quality ladder. And
 * `shell: 'desktop'` is what `isDesktopApp()` reads: in this app a projector
 * that appears is used at once, with no click (useProjector), because the app
 * opens the window itself and a popup needs no gesture here.
 *
 * `requireSignIn` says the app opens only on a Home or Pro key (always, in the
 * app as it ships; main.js), and `license` is the key main.js verified at
 * launch, so a licensed launch never shows the gate for a frame.
 *
 * `updates` is the profile sheet's view of what the app's updater found
 * (desktop/updates.js): `state()` asks, `act()` does what the menu item does
 * (open the new download, or restart into the one that has arrived),
 * `setAuto(on)` is Install Updates Automatically, and `onChange(fn)` hears
 * each change. Only those four calls cross, never ipcRenderer itself.
 *
 * CommonJS, because a sandboxed preload cannot be an ES module.
 */
const { contextBridge, ipcRenderer } = require('electron');

function parseArg(prefix) {
  const arg = (process.argv || []).find((a) => typeof a === 'string' && a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : null;
}

let license = { valid: false, tier: 'free', email: null, id: null, exp: null, error: null, enforced: false };
try {
  const encoded = parseArg('--chromaglass-license=');
  if (encoded) {
    const json = decodeURIComponent(encoded);
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === 'object') license = parsed;
  }
} catch { /* fallback to default */ }

const requireSignIn = parseArg('--chromaglass-require-signin=') === '1';

contextBridge.exposeInMainWorld('__CHROMAGLASS_NATIVE__', {
  shell: 'desktop',
  platform: process.platform,
  requireSignIn,
  license,
  onSystemAudioPcm(fn) {
    if (typeof fn !== 'function') return () => {};
    const listener = (_event, samples, sampleRate) => {
      try { fn(samples, sampleRate); } catch { /* ignore */ }
    };
    ipcRenderer.on('chromaglass:system-audio-pcm', listener);
    return () => ipcRenderer.removeListener('chromaglass:system-audio-pcm', listener);
  },
  // The native app's count of what its tap on the system's sound has heard (PLAN.md
  // 13-native-3a, mac's bridge.js). This app has no tap to count: its system sound
  // comes back from Chromium's own loopback, whose picker asks macOS and shows the
  // refusal itself. The member is here, answering that there is no count, so the two
  // bridges stay one contract (`npm run macshell`) and the page asks one question.
  systemAudioStats() {
    return Promise.resolve(null);
  },
  // The native app's button under its silence notice (PLAN.md 13-native-3a-3) opens
  // the Screen & System Audio Recording pane. This app never shows that notice (its
  // count above is null), so the member only keeps the two bridges one contract and
  // answers that it opened nothing.
  openSystemAudioSettings() {
    return Promise.resolve(false);
  },
  // The hand-over to the native app (PLAN.md 54n-2c, src/lib/handoverKit.ts). This app
  // writes the show kit the native app reads at its first launch: saveHandoverKit keeps
  // it beside show.json (updates.js), and handoverKit, the native app's side, has
  // nothing here to hand over. The two members are on both bridges (`npm run macshell`).
  saveHandoverKit(text) {
    return ipcRenderer.invoke('chromaglass:handover-kit-save', typeof text === 'string' ? text : '');
  },
  handoverKit() {
    return Promise.resolve(null);
  },
  // The native app's host log for a feedback note (PLAN.md 54n item 6, 39e restated). This
  // app takes fixes only from 2026-12-19, and its main.log stays where 13-destroyed put
  // it: the member answers that there are no lines, so the two bridges stay one
  // contract (`npm run macshell`) and the page asks one question.
  hostLog() {
    return Promise.resolve(null);
  },
  onAmbientChange(fn) {
    if (typeof fn !== 'function') return () => {};
    const listener = (_event, on) => {
      try { fn(Boolean(on)); } catch { /* ignore */ }
    };
    ipcRenderer.on('chromaglass:ambient', listener);
    return () => ipcRenderer.removeListener('chromaglass:ambient', listener);
  },
  // The Show menu's Ableton Link item (PLAN.md 13.5-link-menu): the page
  // switches Link as its own Link button does, so it stays remembered.
  onLinkMenu(fn) {
    if (typeof fn !== 'function') return () => {};
    const listener = (_event, on) => {
      try { fn(Boolean(on)); } catch { /* ignore */ }
    };
    ipcRenderer.on('chromaglass:link', listener);
    return () => ipcRenderer.removeListener('chromaglass:link', listener);
  },
  // The Show menu's Pro upgrade link opens the Account sheet inside the app.
  onOpenAccount(fn) {
    if (typeof fn !== 'function') return () => {};
    const listener = () => {
      try { fn(); } catch { /* ignore */ }
    };
    ipcRenderer.on('chromaglass:open-account', listener);
    return () => ipcRenderer.removeListener('chromaglass:open-account', listener);
  },
  setAmbient(on) {
    ipcRenderer.send('chromaglass:set-ambient', Boolean(on));
  },
  // A sign-in that must finish in the real browser (PLAN.md 23.17d): main.js
  // opens only this app's own address.
  openInBrowser: (url) => ipcRenderer.invoke('chromaglass:open-browser', String(url)),
  // And back again: the window comes to the front when the sign-in it sent to
  // the browser comes back (PLAN.md 23.17f-3; lib/macApp.ts bringAppToFront).
  bringToFront: () => ipcRenderer.invoke('chromaglass:bring-to-front'),
  // The laptop's "Make it full screen" for the projector window this show
  // opened (main.js `fillProjector`): no gesture needed from this side.
  fillProjector: () => ipcRenderer.invoke('chromaglass:fill-projector'),
  // The live stream (PLAN.md 37x-4b; src/lib/liveStream.ts is the page's
  // side, desktop/live.js the other). The page names a key; it never holds
  // one. `packet` is send, not invoke: thirty frames and fifty audio packets a
  // second have nothing to wait for.
  live: {
    start: (req) => ipcRenderer.invoke('chromaglass:live-start', req),
    config: (cfg) => ipcRenderer.invoke('chromaglass:live-config', cfg),
    packet: (p) => ipcRenderer.send('chromaglass:live-packet', p),
    stop: () => ipcRenderer.invoke('chromaglass:live-stop'),
    state: () => ipcRenderer.invoke('chromaglass:live-state'),
    onEvent: (fn) => {
      const listener = (_e, ev) => { try { fn(ev); } catch { /* the page's own error */ } };
      ipcRenderer.on('chromaglass:live-event', listener);
      return () => ipcRenderer.removeListener('chromaglass:live-event', listener);
    },
    keys: {
      set: (name, key) => ipcRenderer.invoke('chromaglass:live-key-set', String(name), String(key)),
      list: () => ipcRenderer.invoke('chromaglass:live-key-list'),
      remove: (name) => ipcRenderer.invoke('chromaglass:live-key-remove', String(name)),
    },
  },
  updates: {
    state: () => ipcRenderer.invoke('chromaglass:update-state'),
    act: () => ipcRenderer.invoke('chromaglass:update-act'),
    setAuto: (on) => ipcRenderer.invoke('chromaglass:update-auto', on === true),
    onChange: (fn) => {
      const listener = (_e, state) => { try { fn(state); } catch { /* the page's own error */ } };
      ipcRenderer.on('chromaglass:update', listener);
      return () => ipcRenderer.removeListener('chromaglass:update', listener);
    },
  },
  /*
    NDI® Out (PLAN.md 13.3, desktop/ndi.js). The frames do not cross this
    bridge: the main process hands the page one end of a MessagePort whose
    other end is in the NDI helper process, and the port is passed on to the
    page's world with window.postMessage (a port cannot cross contextBridge),
    tagged so src/lib/ndiOut.ts knows it. Switching and the state are plain
    calls, the Show menu's own switch.
  */
  /*
    The projector drawn by Metal (PLAN.md 13-native-1b) is the native Mac
    app's (mac/, MetalProjector.swift): this app cannot give a projector the
    show's frames by Metal (PLAN 13.8a found why, and the owner chose the
    native app for it, 2026-11-28). The member is here so the two bridges stay
    one contract (`npm run macshell`), and it answers what is true here: none.
    src/lib/metalProjector.ts then opens the web-view projector, as always.
  */
  metalProjector: {
    state: () => Promise.resolve({ available: false, chosen: false, open: false }),
    open: () => Promise.resolve({ available: false, chosen: false, open: false }),
    close: () => Promise.resolve({ available: false, chosen: false, open: false }),
    choose: () => Promise.resolve({ available: false, chosen: false, open: false }),
    stats: () => Promise.resolve(null),
    rays: () => Promise.resolve({ available: false, chosen: false, open: false }),
    standby: () => Promise.resolve({ available: false, chosen: false, open: false }),
    onChange: () => () => {},
  },
  /*
    The Mac's touch screen on the plate (PLAN 13-native-touch) is the native
    app's (mac/, Fingers.swift): measured on the touch-screen MacBook Pro
    (2026-12-08), Chromium hands a page no touch on a Mac, only the one mouse
    pointer, and Electron is Chromium. The member keeps the two bridges one
    contract (`npm run macshell`); here no finger ever comes.
  */
  fingers: {
    // false: the page attaches nothing here (`touch` is true only in the native bridge).
    touch: false,
    region: () => {},
    onTouch: () => () => {},
  },
  /*
    The Film panel's Window captured by the app itself (PLAN 13-native-3e,
    FilmCapture.swift): the native app's WKWebView has no getDisplayMedia, so
    that app shows the system's window picker. Electron's Chromium has
    getDisplayMedia and its own source picker (pickSource.js), so here the
    member says it is not there and the page asks the browser, as always. It
    is here so the two bridges stay one contract (`npm run macshell`).
  */
  filmWindow: {
    available: false,
    pick: () => Promise.resolve({ ok: false, why: 'not this app' }),
    stop: () => Promise.resolve(false),
    state: () => Promise.resolve(null),
    onEnded: () => () => {},
  },
  ndi: {
    set: (on) => ipcRenderer.invoke('chromaglass:ndi-set', on === true),
    state: () => ipcRenderer.invoke('chromaglass:ndi-state'),
    onState: (fn) => {
      const listener = (_e, state) => { try { fn(state); } catch { /* the page's own error */ } };
      ipcRenderer.on('chromaglass:ndi-state', listener);
      return () => ipcRenderer.removeListener('chromaglass:ndi-state', listener);
    },
  },
});

ipcRenderer.on('chromaglass:ndi-port', (e) => { window.postMessage({ chromaglassNdi: 'port' }, '*', e.ports); });
ipcRenderer.on('chromaglass:ndi-port-closed', () => { window.postMessage({ chromaglassNdi: 'closed' }, '*'); });
