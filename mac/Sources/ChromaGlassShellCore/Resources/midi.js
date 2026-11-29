// Web MIDI for the page, from the native Mac app (PLAN.md 13-native-3).
//
// The page's MIDI code (src/hooks/useMidi.ts) is written against the browser's
// `navigator.requestMIDIAccess`. Chromium has it, so the Electron app needs nothing;
// the Mac's own web engine does not (measured 2026-11-28, mac/README.md), so in the
// Swift app a controller would simply not be there. Rather than teach the page a
// second way to hear a controller, the app provides the browser's own door, shaped as
// the specification shapes it, over CoreMIDI (the app's MidiHost.swift): the same
// maps of ports, the same `midimessage` and `statechange` events, the same `send`.
// `useMidi.ts` does not change and never learns which engine it is in.
//
// What is here is the part of Web MIDI a controller needs: every input and output the
// Mac has, by a stable id; messages in, each stamped with the driver's own time moved
// onto the page's clock; messages out, now or at a time; ports coming and going.
// System exclusive is refused, as a browser refuses it without its own permission
// question, and the page asks for none (`sysex: false`).
//
// This is not part of `window.__CHROMAGLASS_NATIVE__` (bridge.js), which is the
// contract the two Mac apps share: it is the web platform, filled in. A web engine
// that already has Web MIDI keeps its own, so the day the Mac's gains it this file
// steps aside by itself. The app speaks to it through `__cgNativeMidi`, which like
// the bridge's own door cannot be seen or replaced from the page.
(() => {
  'use strict';
  const host = window.location && window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  const nav = window.navigator;
  if (!wire || !nav || typeof nav.requestMIDIAccess === 'function' || window.__cgNativeMidi) return;

  const invoke = (name, body) => {
    try { return Promise.resolve(wire.postMessage({ name, body: body === undefined ? null : body })); }
    catch (err) { return Promise.reject(err); }
  };
  const now = () => window.performance.now();
  const named = (name, message) => { const err = new Error(message); err.name = name; return err; };

  // The driver stamps each message on the Mac's clock; Web MIDI promises the page's
  // (`performance.now()`). The difference is measured by asking the app the time and
  // halving the round trip, keeping the quickest of four asks, and again every half
  // minute, because the two clocks need not count a sleeping Mac's night the same way.
  let offset = null;
  const calibrate = async () => {
    let best = Infinity;
    for (let i = 0; i < 4; i++) {
      const sent = now();
      let hostMs = null;
      try { hostMs = await invoke('midi-clock'); } catch { return; }
      const back = now();
      if (typeof hostMs !== 'number') return;
      if (back - sent < best) { best = back - sent; offset = (sent + back) / 2 - hostMs; }
    }
  };

  // Data bytes after a status byte; undefined for a byte that starts no message we carry
  // (the core's Midi.dataLength, which the check holds this to).
  const dataLength = (status) => {
    if (status >= 0x80 && status <= 0xbf) return 2;
    if (status >= 0xc0 && status <= 0xdf) return 1;
    if (status >= 0xe0 && status <= 0xef) return 2;
    if (status === 0xf1 || status === 0xf3) return 1;
    if (status === 0xf2) return 2;
    if (status === 0xf6 || (status >= 0xf8 && status <= 0xff)) return 0;
    return undefined;
  };
  /** Whole messages end to end, or the word for what is wrong with them. */
  const fault = (bytes) => {
    if (bytes.length === 0) return 'empty';
    for (let at = 0; at < bytes.length;) {
      const status = bytes[at];
      if (status === 0xf0 || status === 0xf7) return 'sysex';
      const count = Number.isInteger(status) ? dataLength(status) : undefined;
      if (count === undefined || at + count >= bytes.length) return 'malformed';
      for (let i = 1; i <= count; i++) if (!Number.isInteger(bytes[at + i]) || bytes[at + i] < 0 || bytes[at + i] > 0x7f) return 'malformed';
      at += 1 + count;
    }
    return null;
  };

  // The engine's own EventTarget would do, but the events here carry `data`, `port`
  // and a `timeStamp` of ours, which a real Event does not let anyone set.
  class Target {
    constructor() { this._heard = new Map(); }
    addEventListener(type, fn) {
      if (typeof fn !== 'function') return;
      let set = this._heard.get(type);
      if (!set) { set = new Set(); this._heard.set(type, set); }
      set.add(fn);
    }
    removeEventListener(type, fn) { const set = this._heard.get(type); if (set) set.delete(fn); }
    dispatchEvent(event) {
      // One listener's error is its own: the next still hears the note.
      const call = (fn) => { try { fn.call(this, event); } catch { /* the page's own error */ } };
      const handler = this[`on${event.type}`];
      if (typeof handler === 'function') call(handler);
      const set = this._heard.get(event.type);
      if (set) for (const fn of Array.from(set)) call(fn);
      return true;
    }
  }
  class Port extends Target {
    constructor(type, said) {
      super();
      this.id = String(said.id);
      this.name = said.name == null ? null : String(said.name);
      this.manufacturer = said.manufacturer == null ? '' : String(said.manufacturer);
      this.type = type;
      this.version = '';
      this.state = 'connected';
      // Open from the start: the app listens to every source, so nothing is lost
      // between a port appearing and the page's first handler.
      this.connection = 'open';
      this.onstatechange = null;
    }
    open() { if (this.state === 'connected') this.connection = 'open'; return Promise.resolve(this); }
    close() { this.connection = 'closed'; return Promise.resolve(this); }
  }
  class Input extends Port {
    constructor(said) { super('input', said); this.onmidimessage = null; }
  }
  class Output extends Port {
    constructor(said) { super('output', said); }
    send(data, timestamp) {
      const bytes = Array.from(data == null ? [] : data, Number);
      const wrong = fault(bytes);
      if (wrong === 'sysex') throw named('InvalidAccessError', 'System exclusive was not asked for.');
      if (wrong) throw new TypeError('Not whole MIDI messages.');
      if (this.state !== 'connected') throw named('InvalidStateError', 'The port is not connected.');
      // A time on the page's clock, moved to the Mac's; none, or one already past, is now.
      const at = typeof timestamp === 'number' && Number.isFinite(timestamp) && timestamp > now() && offset !== null ? timestamp - offset : 0;
      invoke('midi-send', { id: this.id, bytes, at }).catch(() => { /* the app's to log */ });
    }
    clear() { /* nothing is queued on this side */ }
  }
  class Access extends Target {
    constructor() {
      super();
      this.inputs = new Map();
      this.outputs = new Map();
      this.sysexEnabled = false;
      this.onstatechange = null;
    }
  }

  let access = null;
  let opening = null;
  /** Make the maps say what the app says is plugged in, and tell the page what changed. */
  const apply = (said, quiet) => {
    const changed = [];
    for (const [kind, map, Make] of [['inputs', access.inputs, Input], ['outputs', access.outputs, Output]]) {
      const there = new Map((said && Array.isArray(said[kind]) ? said[kind] : []).map((d) => [String(d.id), d]));
      for (const [id, port] of Array.from(map)) {
        if (there.has(id)) continue;
        map.delete(id);
        port.state = 'disconnected';
        port.connection = 'closed';
        changed.push(port);
      }
      for (const [id, d] of there) {
        if (map.has(id)) continue;
        const port = new Make(d);
        map.set(id, port);
        changed.push(port);
      }
    }
    if (quiet) return;
    for (const port of changed) {
      port.dispatchEvent({ type: 'statechange', port, target: port, currentTarget: port });
      access.dispatchEvent({ type: 'statechange', port, target: access, currentTarget: access });
    }
  };

  const request = (options) => {
    if (options && options.sysex) return Promise.reject(named('NotAllowedError', 'System exclusive is not available in this app.'));
    if (access) return Promise.resolve(access);
    if (!opening) {
      opening = invoke('midi-open').then(async (said) => {
        if (!said || typeof said !== 'object') throw named('NotSupportedError', 'MIDI did not start on this Mac.');
        const made = new Access();
        access = made;
        apply(said, true);
        await calibrate();
        if (typeof window.setInterval === 'function') window.setInterval(() => { void calibrate(); }, 30000);
        return made;
      }).finally(() => { opening = null; });
    }
    return opening;
  };

  Object.defineProperty(window, '__cgNativeMidi', {
    value: (kind, payload) => {
      if (!access) return;
      if (kind === 'ports') { apply(payload, false); return; }
      if (kind !== 'in' || !Array.isArray(payload)) return;
      for (const entry of payload) {
        const port = Array.isArray(entry) ? access.inputs.get(String(entry[0])) : null;
        if (!port || port.connection !== 'open' || !Array.isArray(entry[1])) continue;
        const heardAt = now();
        // Never from the future: the offset is good to a millisecond or so, and a
        // message cannot have been sent after it arrived.
        const timeStamp = offset === null || typeof entry[2] !== 'number' ? heardAt : Math.min(heardAt, entry[2] + offset);
        port.dispatchEvent({ type: 'midimessage', target: port, currentTarget: port, data: Uint8Array.from(entry[1]), timeStamp });
      }
    },
    writable: false,
    configurable: false,
    enumerable: false,
  });
  Object.defineProperty(nav, 'requestMIDIAccess', { value: request, writable: false, configurable: false, enumerable: true });
})();
