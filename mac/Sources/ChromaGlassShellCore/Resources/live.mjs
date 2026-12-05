// The live stream's helper in the native Mac app (PLAN.md 13-native-5).
//
// The Electron app's main process runs the RTMP client: `desktop/liveSession.js`'s
// `wireLive` hands ipcMain the stream's six messages, and `desktop/live.js` speaks RTMPS
// to each platform. This app has no Node in its own process, so it runs the very same
// `wireLive`, unchanged, in a process of its own, and this file is all that process
// adds: it is ipcMain for `wireLive`, with the app at the other end of a pipe.
//
// Why a process of its own and not the show server's (Resources/serve.mjs). The reason
// the app exists is that one part failing must not take the others with it. A stream
// in the show server's process would end whenever the server is brought back, and a
// fault in the RTMP client would take the phone remote with it. Here a helper that
// dies ends the stream and nothing else; the app says so to the page and starts a new
// helper the next time the page asks.
//
// The pipe (mac/…/LiveWire.swift says why it is shaped this way):
//
//  - stdin: records, `[length: u32 LE][kind: 1 byte][rest]`. The page's packets and
//    configurations (`v`, `a`, `V`, `A`), as the page wrote them, and the app's own
//    `J`, a JSON object: `{ id, op, body }` to be answered, or `{ answer, key }`, the
//    key this helper asked for.
//  - stdout: one line each, `cglive {json}`: `{ id, value }` or `{ id, error }` for an
//    answer, `{ event, payload }` for what the page is told on `live-event`, and
//    `{ ask: 'key', id, name }` when a stream is started on a key kept by name.
//
// The key: the Keychain is the app's, so the helper asks for a key by name when
// `wireLive` reads one, and holds it only as long as the stream it was asked for. Keys
// are set, listed and removed by the app alone, never here. Whether the page may hand
// over a key itself is the app's to say (`CHROMAGLASS_LIVE_PACKED`): a packed app never
// lets it, as `desktop/main.js` passes `app.isPackaged`.
//
// Dies with the app: the app holds stdin, and when it closes, however the app went, the
// stream is closed and this process ends.

import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const say = (o) => process.stdout.write(`cglive ${JSON.stringify(o)}\n`);
const root = process.env.CHROMAGLASS_LIVE_ROOT;
if (!root) {
  say({ event: 'helper', payload: { failed: 'no CHROMAGLASS_LIVE_ROOT' } });
  process.exit(2);
}
const { wireLive } = await import(pathToFileURL(join(root, 'liveSession.js')).href);

// ipcMain, as far as `wireLive` uses it: `handle` for the asked, `on` for the sent.
const handlers = new Map();
const listeners = new Map();
const ipcMain = {
  handle: (channel, fn) => { handlers.set(channel, fn); },
  on: (channel, fn) => { listeners.set(channel, fn); },
};

let asked = 0;
const waitingKeys = new Map();
const keys = {
  // The one thing `wireLive` reads; the rest are the app's.
  read: (name) => new Promise((resolve) => {
    const id = ++asked;
    waitingKeys.set(id, resolve);
    say({ ask: 'key', id, name: String(name) });
  }),
  set: () => { throw new Error('the app keeps the keys'); },
  list: () => { throw new Error('the app keeps the keys'); },
  remove: () => { throw new Error('the app keeps the keys'); },
};

const live = wireLive(ipcMain, {
  keys,
  isPackaged: process.env.CHROMAGLASS_LIVE_PACKED !== '0',
  // `wireLive` speaks on Electron's channel name; the page hears `live-event`.
  send: (_channel, payload) => say({ event: 'live-event', payload }),
});

const OPS = { start: 'chromaglass:live-start', stop: 'chromaglass:live-stop', state: 'chromaglass:live-state' };
async function control(m) {
  if (typeof m.answer === 'number') {
    const resolve = waitingKeys.get(m.answer);
    waitingKeys.delete(m.answer);
    resolve?.(typeof m.key === 'string' && m.key ? m.key : null);
    return;
  }
  const channel = OPS[m.op];
  try {
    if (!channel) throw new Error(`no such op: ${m.op}`);
    const value = await handlers.get(channel)({}, m.body ?? null);
    say({ id: m.id, value: value ?? null });
  } catch (e) {
    say({ id: m.id, error: String(e?.message ?? e) });
  }
}

const decoder = new TextDecoder();
const f64 = (buf, at) => buf.readDoubleLE(at);
function record(kind, rest) {
  switch (kind) {
    case 0x4a: { // J
      let m = null;
      try { m = JSON.parse(decoder.decode(rest)); } catch { return; }
      if (m && typeof m === 'object') void control(m);
      return;
    }
    case 0x76: { // v: [key][idLen][id][ts f64][data]
      const key = rest[0] === 1;
      const idLen = rest[1];
      const output = decoder.decode(rest.subarray(2, 2 + idLen));
      const ts = f64(rest, 2 + idLen);
      listeners.get('chromaglass:live-packet')?.({}, { kind: 'video', output, timestampMs: ts, key, data: rest.subarray(10 + idLen) });
      return;
    }
    case 0x61: // a: [ts f64][data]
      listeners.get('chromaglass:live-packet')?.({}, { kind: 'audio', timestampMs: f64(rest, 0), data: rest.subarray(8) });
      return;
    case 0x56: { // V: [idLen][id][description]
      const idLen = rest[0];
      void handlers.get('chromaglass:live-config')({}, { output: decoder.decode(rest.subarray(1, 1 + idLen)), video: rest.subarray(1 + idLen) });
      return;
    }
    case 0x41: // A: [codec][description]
      void handlers.get('chromaglass:live-config')({}, { audio: { codec: rest[0] === 0 ? 'aac' : 'opus', description: rest.subarray(1) } });
      return;
    default:
      // A kind this helper does not know is dropped whole; the length says where the next begins.
  }
}

// Records arrive cut wherever the pipe cut them. Each chunk Node hands over is a buffer of
// its own and is never written to again, so a packet is a view into it, not a copy: the
// RTMP client may hold it until its socket has room.
let pending = [];
let pendingBytes = 0;
process.stdin.on('data', (chunk) => {
  pending.push(chunk);
  pendingBytes += chunk.length;
  let buf = pending.length === 1 ? pending[0] : Buffer.concat(pending, pendingBytes);
  let at = 0;
  while (buf.length - at >= 4) {
    const length = buf.readUInt32LE(at);
    if (buf.length - at - 4 < length) break;
    if (length >= 1) record(buf[at + 4], buf.subarray(at + 5, at + 4 + length));
    at += 4 + length;
  }
  buf = buf.subarray(at);
  pending = buf.length ? [buf] : [];
  pendingBytes = buf.length;
});

const leave = () => {
  try { live.current()?.close(); } catch { /* going anyway */ }
  // The sockets' last bytes (the unpublish) get a moment to leave.
  setTimeout(() => process.exit(0), 200).unref();
};
process.stdin.on('end', leave);
process.stdin.on('close', leave);
process.stdin.on('error', leave);
say({ event: 'helper', payload: { ready: true, pid: process.pid } });
