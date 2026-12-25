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
// Owed, and absent on purpose until its step: `updates` (Sparkle, step 4). The page
// reads it with `?.` and shows nothing for it, which is the honest state of this app
// today. `live` arrived with step 5 (13-native-5), below.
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

  // The system's sound (PLAN.md 13-native-3, 13-native-3b): CoreAudio's tap on what
  // the Mac plays, folded to a left and a right by the app and sent as base64 of
  // 32-bit floats, the two in turn, with `channels` saying how many to a frame (the
  // core's Pcm.swift says why two: the page's recorder takes this stream). The page
  // is handed a Float32Array and the count, which is what it copies into an audio
  // buffer anyway; a payload with no count is one channel, as Electron's tap sends. Every Mac is little-endian, as the bytes are, so
  // the array is laid straight over them. A payload with `samples` already in it is
  // passed on as it is: the check speaks that way, as Electron's own tap does.
  const floats = (text) => {
    const raw = window.atob(text);
    const bytes = new Uint8Array(raw.length - (raw.length % 4));
    for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Float32Array(bytes.buffer);
  };
  //
  // A payload from the tap also says when it was heard (PLAN 54i-13a): `host`, the Mac's
  // host clock at the packet's first frame in nanoseconds, and `hostToWallMs`, what to
  // add to host/1e6 for the wall clock the page's Date.now() reads. Both go to the page
  // as a fourth argument, `{ host, wall }`, so the page can keep beside each buffer it
  // schedules the moment the Mac heard it and the ear's lines can say how old they are.
  // The page's own clock (performance.timeOrigin + now) is the wall clock read at load
  // and run on from there, so the wall form is the one it can subtract. A payload with
  // no stamp (Electron, the check's plain lines) gets the three arguments it always did.
  const stampOf = (p) => (p && typeof p.host === 'number'
    ? { host: p.host, wall: typeof p.hostToWallMs === 'number' ? p.host / 1e6 + p.hostToWallMs : null }
    : null);
  const onPcm = on('system-audio-pcm', (fn, p) => {
    const args = [
      p && (typeof p.f32 === 'string' ? floats(p.f32) : p.samples),
      p && p.sampleRate,
      p && p.channels > 1 ? Math.floor(p.channels) : 1,
    ];
    const stamp = stampOf(p);
    if (stamp) args.push(stamp);
    fn(...args);
  });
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

  // The live stream (PLAN.md 13-native-5; src/lib/liveStream.ts is the page's side).
  // The same members as the Electron preload's `live`, and the same meaning: the page
  // names a key and never holds one, the app's helper (LiveHelper.swift running
  // desktop/liveSession.js) speaks RTMPS, and `start`, `stop`, `state` and the keys are
  // asked and answered over the message handler.
  //
  // The packets and the two configurations are bytes, which the message handler would
  // carry as arrays of numbers, so they leave by the app's byte door instead
  // (`cgframe://frame/live`, FrameDoor.swift), as records (the core's LiveWire.swift
  // gives the shape and why). One request is in flight at a time and whatever waited
  // behind it goes in the next, in order: RTMP must see a sequence header before its
  // frames and every frame in its place, and requests made side by side are not
  // promised to arrive in the order they were made. The answer to a body comes only
  // once the app has written it down the helper's pipe, so a helper slow to read slows
  // this queue, and the queue is where a stall shows.
  //
  // A stall that lasts (the app's process stopped, the pipe full) would grow this queue
  // without end. Past LIVE_QUEUE_LIMIT the video waiting is let go to its output's next
  // keyframe (a frame without the ones before it is a smear on every viewer's screen;
  // the RTMP client drops a slow socket's video the same way, desktop/live.js) and
  // counted in `state()`'s `bridgeDropped`; the audio and the configurations are kept.
  const LIVE_DOOR = 'cgframe://frame/live';
  const LIVE_QUEUE_LIMIT = 16 * 1024 * 1024;
  const liveQueue = [];
  let liveQueued = 0;
  let liveInFlight = false;
  let liveDropped = 0;
  const liveSkipping = new Set();
  const bytesOf = (d) => (d instanceof Uint8Array ? d
    : d instanceof ArrayBuffer ? new Uint8Array(d)
      : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(0));
  /** One record: `[length u32 LE][kind][head][data]`, the length counting all but itself. */
  const liveRecord = (kind, head, data) => {
    const n = 1 + head.length + data.length;
    const out = new Uint8Array(4 + n);
    new DataView(out.buffer).setUint32(0, n, true);
    out[4] = kind.charCodeAt(0);
    out.set(head, 5);
    out.set(data, 5 + head.length);
    return out;
  };
  // An output's id as UTF-8, by the language's own functions: the bridge runs before the
  // page's first line and leans on nothing the page could have replaced.
  const outputId = (o) => {
    const raw = unescape(encodeURIComponent(String(o ?? ''))).slice(0, 255);
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };
  const stamp = (ms) => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, Number(ms) || 0, true); return b; };
  const liveFlush = () => {
    if (liveInFlight || liveQueue.length === 0) return;
    const batch = liveQueue.splice(0, liveQueue.length);
    liveQueued = 0;
    const body = new Uint8Array(batch.reduce((n, r) => n + r.bytes.length, 0));
    let at = 0;
    for (const r of batch) { body.set(r.bytes, at); at += r.bytes.length; }
    liveInFlight = true;
    const settle = (ok) => {
      liveInFlight = false;
      for (const r of batch) if (r.done) r.done(ok);
      liveFlush();
    };
    try {
      fetch(LIVE_DOOR, { method: 'POST', body, mode: 'no-cors', cache: 'no-store' }).then(() => settle(true), () => settle(false));
    } catch { settle(false); }
  };
  const liveEnqueue = (r) => {
    liveQueue.push(r);
    liveQueued += r.bytes.length;
    if (liveQueued > LIVE_QUEUE_LIMIT) {
      for (let i = liveQueue.length - 1; i >= 0; i--) {
        const q = liveQueue[i];
        if (q.video) { liveQueue.splice(i, 1); liveQueued -= q.bytes.length; liveDropped++; liveSkipping.add(q.output); }
      }
    }
    liveFlush();
  };
  const liveVideoPacket = (p) => {
    const output = String(p.output ?? '');
    const key = Boolean(p.key);
    if (liveSkipping.has(output)) {
      if (!key) { liveDropped++; return; }
      liveSkipping.delete(output);
    }
    const id = outputId(output);
    const head = new Uint8Array(2 + id.length + 8);
    head[0] = key ? 1 : 0;
    head[1] = id.length;
    head.set(id, 2);
    head.set(stamp(p.timestampMs), 2 + id.length);
    liveEnqueue({ bytes: liveRecord('v', head, bytesOf(p.data)), video: true, output });
  };
  // The app's own picture for the stream (PLAN.md 13-native-9c). Under the Metal plate the
  // page's canvas is empty, so a stream the page encoded went out black; now the page asks the
  // app to encode the wall's own frames (`video`, the outputs, rate and key spacing, and how
  // long ago the stream's clock started) and the app's packets join the page's sound in the
  // same RTMPS session. What only the page draws (the song's caption, the show's warning, the
  // stand-by card) comes as pictures laid over the app's frames: `overlay` POSTs each to
  // `cgframe://frame/liveover` as `[layer][idLen][id][alpha f32 LE][image]` (the core's
  // LiveOverlay). One in flight; a newer picture for the same layer and output replaces one
  // still waiting, so a slow door never shows an old caption after a new one. A strength
  // alone (no picture: the caption fading) that replaces one still waiting keeps that one's
  // picture, or the app would fade a caption it was never sent.
  const OVER_DOOR = 'cgframe://frame/liveover';
  const OVER_LAYERS = { caption: 0, warning: 1, cover: 2 };
  const overWaiting = new Map();
  let overInFlight = false;
  const overBody = (w) => {
    const body = new Uint8Array(2 + w.id.length + 4 + w.image.length);
    body[0] = OVER_LAYERS[w.layer];
    body[1] = w.id.length;
    body.set(w.id, 2);
    new DataView(body.buffer).setFloat32(2 + w.id.length, w.alpha, true);
    body.set(w.image, 6 + w.id.length);
    return body;
  };
  const overFlush = () => {
    if (overInFlight || overWaiting.size === 0) return;
    const [k, w] = overWaiting.entries().next().value;
    overWaiting.delete(k);
    overInFlight = true;
    const settle = () => { overInFlight = false; overFlush(); };
    try {
      fetch(OVER_DOOR, { method: 'POST', body: overBody(w), mode: 'no-cors', cache: 'no-store' }).then(settle, settle);
    } catch { settle(); }
  };
  const overlay = (o) => {
    if (!o || typeof o !== 'object' || !(o.layer in OVER_LAYERS)) return false;
    const id = outputId(o.output);
    if (!id.length) return false;
    const alpha = Math.min(1, Math.max(0, Number(o.alpha) || 0));
    const k = o.layer + '\u0000' + String(o.output);
    let image = bytesOf(o.image);
    if (!image.length && overWaiting.has(k)) image = overWaiting.get(k).image;
    // Deleted first, so a replaced picture goes to the back of the line, after the other layers'.
    overWaiting.delete(k);
    overWaiting.set(k, { layer: o.layer, id, alpha, image });
    overFlush();
    return true;
  };
  const live = Object.freeze({
    start: (req) => {
      // A new show starts clean: nothing of the last one's queue or count is carried.
      liveSkipping.clear();
      liveDropped = 0;
      return invoke('live', { op: 'start', req: req === undefined ? null : req });
    },
    config: (cfg) => new Promise((resolve) => {
      if (!cfg || typeof cfg !== 'object') { resolve(false); return; }
      const parts = [];
      if (cfg.video) {
        const id = outputId(cfg.output);
        const head = new Uint8Array(1 + id.length);
        head[0] = id.length;
        head.set(id, 1);
        parts.push(liveRecord('V', head, bytesOf(cfg.video)));
      }
      if (cfg.audio) parts.push(liveRecord('A', Uint8Array.of(cfg.audio.codec === 'aac' ? 0 : 1), bytesOf(cfg.audio.description)));
      if (!parts.length) { resolve(false); return; }
      parts.forEach((bytes, i) => liveEnqueue({ bytes, done: i === parts.length - 1 ? resolve : null }));
    }),
    packet: (p) => {
      if (!p || typeof p !== 'object') return;
      if (p.kind === 'video') liveVideoPacket(p);
      else if (p.kind === 'audio') liveEnqueue({ bytes: liveRecord('a', stamp(p.timestampMs), bytesOf(p.data)) });
    },
    stop: () => { overWaiting.clear(); return invoke('live', { op: 'stop' }); },
    video: (spec) => invoke('live', { op: 'video', video: spec === undefined ? null : spec }),
    videoStop: () => { overWaiting.clear(); return invoke('live', { op: 'video-stop' }); },
    overlay,
    state: () => invoke('live', { op: 'state' }).then((st) => (st && typeof st === 'object' ? Object.assign({}, st, { bridgeDropped: liveDropped }) : st)),
    onEvent: on('live-event', (fn, p) => fn(p)),
    keys: Object.freeze({
      set: (name, key) => invoke('live', { op: 'key-set', name: String(name), key: String(key) }),
      list: () => invoke('live', { op: 'key-list' }),
      remove: (name) => invoke('live', { op: 'key-remove', name: String(name) }),
    }),
  });

  /*
    NDI® Out (PLAN.md 13.3-7, the app's NdiHost.swift, the core's NdiOut.swift): the
    Electron preload's `ndi` member, call for call. `set` answers what desktop/main.js
    answers `chromaglass:ndi-set` (`{ error, state }`), `state` the sender's state, and
    the app says each change on "ndi-state".

    The frames take the Electron app's road as far as the page can see it: a
    MessagePort handed over by `window.postMessage({ chromaglassNdi: 'port' })`, frames
    `{ width, height, stride, format, fps, data }` posted on it, each answered with
    `{ type: 'ack' }` (src/lib/ndiOut.ts, unchanged). In Electron the port's other end
    is in the helper process; here it is this bridge, which makes the port itself and
    carries each frame to the app as bytes by `cgframe://frame/ndi` (FrameDoor.swift):
    the message handler would carry a frame's pixels as an array of numbers, eight
    million of them for 1080p, thirty times a second.

    The port follows the sender's state, every state this bridge sees (an answer or an
    "ndi-state"): on with no port, a port is made and handed over; off with one, it is
    closed and the page told 'closed', as desktop/ndi.js does on `stop`. A page that
    reloads asks `state()` as it starts and so gets a port again (Electron's `pageLoaded`).

    One frame is in flight to the app at a time, and the newest waiting frame goes
    next: a frame overtaken while it waited is acknowledged at once, so the page's own
    count of frames in flight never sticks, and counted in the next frame's header
    (`dropped before`), so the sender's `dropped` says how many the road let go. The
    answer to a frame comes only once the app has handed it to NDI, so a slow receiver
    shows here as frames overtaken, never as a queue that grows.
  */
  const NDI_DOOR = 'cgframe://frame/ndi';
  const NDI_FORMATS = ['BGRA', 'BGRX', 'RGBA', 'RGBX'];
  let ndiPort = null;
  let ndiInFlight = false;
  let ndiWaiting = null;
  let ndiOvertaken = 0;
  /** `[CGN1][width][height][stride][format][fps x 1000][dropped before]` and the pixels (NdiOut.swift `NdiFrame`). */
  const ndiBody = (f, droppedBefore) => {
    const pixels = bytesOf(f.data);
    const out = new Uint8Array(28 + pixels.length);
    const v = new DataView(out.buffer);
    out.set([67, 71, 78, 49], 0);
    const width = Math.max(0, Math.floor(Number(f.width) || 0));
    v.setUint32(4, width, true);
    v.setUint32(8, Math.max(0, Math.floor(Number(f.height) || 0)), true);
    v.setUint32(12, Math.max(0, Math.floor(Number(f.stride) || width * 4)), true);
    // A format this side does not know goes as four spaces, and the app refuses it
    // by name (`format`), as the helper refuses one.
    const format = NDI_FORMATS.includes(f.format) ? f.format : '    ';
    for (let i = 0; i < 4; i++) out[16 + i] = format.charCodeAt(i);
    v.setUint32(20, Math.max(0, Math.min(0xffffffff, Math.round((Number(f.fps) || 0) * 1000))), true);
    v.setUint32(24, droppedBefore >>> 0, true);
    out.set(pixels, 28);
    return out;
  };
  const ndiAck = (port) => { try { port.postMessage({ type: 'ack' }); } catch { /* closed */ } };
  const ndiFlush = (port) => {
    if (ndiInFlight || !ndiWaiting || port !== ndiPort) return;
    const f = ndiWaiting;
    ndiWaiting = null;
    const body = ndiBody(f, ndiOvertaken);
    ndiOvertaken = 0;
    ndiInFlight = true;
    const settle = () => { ndiInFlight = false; ndiAck(port); ndiFlush(port); };
    try {
      fetch(NDI_DOOR, { method: 'POST', body, mode: 'no-cors', cache: 'no-store' }).then(settle, settle);
    } catch { settle(); }
  };
  const ndiFollow = (state) => {
    // On and not refused by the runtime: a switch thrown on a Mac with no NDI stays on with
    // its reason (`loaded: false`, as desktop/ndi.js keeps it), and frames sent to it would
    // be read back and copied for nothing.
    const onNow = Boolean(state && typeof state === 'object' && state.on === true && state.loaded !== false);
    if (onNow && !ndiPort) {
      const channel = new MessageChannel();
      const port = channel.port2;
      ndiPort = port;
      ndiInFlight = false;
      ndiWaiting = null;
      ndiOvertaken = 0;
      port.onmessage = (e) => {
        const f = e.data;
        if (port !== ndiPort || !f || typeof f !== 'object') { ndiAck(port); return; }
        if (ndiWaiting) { ndiOvertaken++; ndiAck(port); }
        ndiWaiting = f;
        ndiFlush(port);
      };
      window.postMessage({ chromaglassNdi: 'port' }, '*', [channel.port1]);
    } else if (!onNow && ndiPort) {
      const port = ndiPort;
      ndiPort = null;
      ndiWaiting = null;
      try { port.close(); } catch { /* already */ }
      window.postMessage({ chromaglassNdi: 'closed' }, '*');
    }
    return state;
  };
  // The app's own word comes first: this listener is in before the page's (it is the
  // bridge's, made before the page's first line), so the port is handed over before the
  // page reads the state that asked for it.
  on('ndi-state', (fn, p) => fn(p))(ndiFollow);
  const ndi = Object.freeze({
    set: (onNow) => invoke('ndi-set', onNow === true).then((r) => { if (r && typeof r === 'object') ndiFollow(r.state); return r; }),
    state: () => invoke('ndi-state').then(ndiFollow),
    onState: on('ndi-state', (fn, p) => fn(p)),
  });

  /*
    The updater (PLAN 13-native-4, the core's UpdateRules.swift, the app's Updater.swift):
    the profile sheet's view of it, the Electron preload's `updates` member for member.
    `state` asks, `act` does what the menu item does (only ever a click), `setAuto` is
    Install Updates Automatically, and the app says each change on "update".
  */
  const updates = Object.freeze({
    state: () => invoke('updates', { op: 'state' }),
    act: () => invoke('updates', { op: 'act' }),
    setAuto: (onNow) => invoke('updates', { op: 'auto', on: onNow === true }),
    onChange: on('update', (fn, p) => fn(p)),
  });

  const api = {
    shell: 'desktop',
    platform: 'darwin',
    updates,
    requireSignIn: Boolean(boot && boot.requireSignIn === true),
    // How often the app had started before this launch (StartCount.swift): the page draws
    // its how-to-press hints only on a person's first starts, and its own storage alone
    // cannot be trusted to remember them here (src/lib/startHints.ts).
    startsBefore: Math.max(0, Number(boot && boot.startsBefore) || 0),
    license: Object.freeze(license),
    onSystemAudioPcm,
    // What the tap on the system's sound has heard so far (PLAN.md 13-native-3a):
    // SystemSound's own count of callbacks, frames and the loudest sample, and the
    // reason it gave when it could not start. macOS never tells an app that it was
    // refused the system's sound; a refused tap runs like any other and delivers
    // silence, so the count is the only thing the page can read to say "allow
    // ChromaGlass under System Audio Recording Only" (src/lib/systemHeard.ts).
    systemAudioStats: () => invoke('system-audio-stats'),
    // The silence notice's button (PLAN.md 13-native-3a-3): opens System Settings on
    // the Screen & System Audio Recording pane, where "System Audio Recording Only"
    // is (ShowHost.swift says which anchor and why). Answers whether macOS took it.
    openSystemAudioSettings: () => invoke('open-system-audio-settings'),
    // The hand-over from the Electron copy (PLAN.md 54n-2c, src/lib/handoverKit.ts):
    // the show kit that copy's page wrote on its way out, carried over at first
    // launch (Handover.swift), handed to this page once and then set aside, so a
    // kit that fails to import is never offered again. saveHandoverKit is the
    // Electron side's, answering here that this app writes none.
    handoverKit: () => invoke('handover-kit'),
    saveHandoverKit: () => Promise.resolve(false),
    // The host log's last lines (PLAN.md 54n item 6, 39e restated): why the app last stopped,
    // and what the show server and the stream's helper said before they did, with the
    // home folder written as ~ (HostLog.forNote). A feedback note asks for them only
    // with the sender's logs tick, and scrubs them like the page's own log (feedback.ts).
    hostLog: () => invoke('host-log'),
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
    live,
    ndi,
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
      // The stand-by card over that projector, played by the app (PLAN 54r-0c-2, WallCard.swift).
      standby: (onNow) => invoke('metal-projector', { op: 'standby', on: Boolean(onNow) }),
      onChange: on('metal-projector', (fn, p) => fn(p)),
    }),
    // The Mac's touch screen on the plate (PLAN 13-native-touch, src/engine/nativeFingers.ts):
    // the page says where its plates are, in CSS pixels, and the app's gesture recognizer
    // (Fingers.swift) catches the fingers that land there and sends them back on this
    // channel, `{ phase, fingers: [{ id, x, y }] }`. Electron's preload has the member too,
    // answering nothing: no web engine on the Mac hands a page a touch.
    fingers: Object.freeze({
      touch: true,
      region: (rects) => { send('fingers', { op: 'region', rects: Array.isArray(rects) ? rects.slice(0, 16) : [] }); },
      onTouch: on('fingers', (fn, p) => fn(p)),
    }),
    // The Film panel's Window (PLAN 13-native-3e, FilmCapture.swift): WKWebView has no
    // getDisplayMedia, so the app shows the system's own window picker and captures the pick
    // itself. `pick` answers `{ ok, width, height }` or `{ ok: false, why }`; the frames go to
    // the plate as surfaces, and to the page as JPEGs read by GET from
    // `cgframe://frame/film-window` (src/lib/filmAppWindow.ts). `onEnded` hears the window
    // close or its sharing stopped from the menu bar. Electron's preload has the member too,
    // with `available: false`: its Chromium has getDisplayMedia, so the page uses the browser's
    // picker there (src/lib/filmAppWindow.ts asks `available`).
    filmWindow: Object.freeze({
      available: true,
      pick: () => invoke('film-window', { op: 'pick' }),
      stop: () => invoke('film-window', { op: 'stop' }),
      state: () => invoke('film-window', { op: 'state' }),
      onEnded: on('film-window', (fn, p) => fn(p)),
    }),
  };
  Object.defineProperty(window, '__CHROMAGLASS_NATIVE__', {
    value: Object.freeze(api),
    writable: false,
    configurable: false,
    enumerable: true,
  });
})();
