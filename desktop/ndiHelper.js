/**
 * The NDI® helper: a utility process that holds libndi and sends the plate
 * (PLAN.md 13.3). Started by desktop/ndi.js when NDI Out is switched on,
 * ended when it is switched off.
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * Why a process of its own. libndi is closed code that compresses every
 * frame and runs its own network threads; in the show's renderer a fault in
 * it would take the plate down mid-song, and in the main process it would
 * take the menu, the show server and the projector with it. Here it can only
 * end this process: the main process sees the exit, says so in the menu, and
 * the show plays on. It is also where the sends block, off every thread the
 * show needs.
 *
 * What it is told, from the main process (`process.parentPort`):
 *   { type: 'start', name }   with a MessagePort the show page sends frames on
 *   { type: 'port' }          with a fresh port, after the page reloaded
 *   { type: 'stop' }
 * and from the page, on that port, one message a frame:
 *   { width, height, stride, format, fps, data: ArrayBuffer }
 * which it answers on the same port with `{ type: 'ack' }` once the frame is
 * sent or dropped, so the page never has more than two in the post.
 *
 * What it says back to the main process, `{ type: 'state', ... }`: whether
 * libndi loaded, from where and its version, whether it is sending and under
 * what name, how many receivers are connected, frames sent and dropped, and
 * the last compress time. Once a second while sending, and at each change.
 */
import { loadNdi } from './libndi.js';
import { createNdiSender, NDI_SOURCE_NAME } from './ndiSender.js';

/**
 * The helper's whole life on `parent` (Electron's `process.parentPort`, or the
 * check's stand-in with the same `on('message')` and `postMessage`). `exit`
 * ends the process; the check passes its own.
 */
export function runNdiHelper(parent, { load = loadNdi, exit = (code) => process.exit(code) } = {}) {
  const state = {
    loaded: false, from: null, version: null, error: null,
    serving: false, name: null, source: null,
    receivers: 0, received: 0, sent: 0, dropped: 0, refused: {}, sendMs: 0, width: 0, height: 0, format: null, fps: 0,
  };
  let sender = null;
  let port = null;
  let pending = null;
  let busy = false;
  let tick = null;

  const say = () => parent.postMessage({ type: 'state', ...state });

  function takePort(p) {
    if (port) { try { port.close(); } catch { /* gone */ } }
    port = p ?? null;
    if (!port) return;
    port.on('message', (e) => onFrame(e.data));
    port.start();
  }

  function refuse(why) {
    state.dropped += 1;
    state.refused[why] = (state.refused[why] ?? 0) + 1;
    // A frame with no pixels is never the page's intent: it is a frame lost
    // between the page and here (Electron delivers a message whose buffer was
    // in the transfer list as null). Said once, where the menu and the phone
    // show it, instead of a sender that serves and sends nothing.
    if (why === 'empty' && state.refused.empty === 1) { state.error = 'NDI Out gets no pixels from the show page'; say(); }
  }

  function onFrame(f) {
    state.received += 1;
    // Tested here as well as in the sender, so a frame that cannot be sent is
    // dropped at once and acknowledged, and the page's count of frames in the
    // post stays true. The reason is counted (`state.refused`), so a check can
    // tell a short buffer from a lost one.
    const why = sender ? sender.refusal(f) : 'closed';
    if (why) { refuse(why); ack(); return; }
    // The newest frame wins: one that waited behind a slow compress is dropped,
    // and acknowledged, so the page's count of frames in the post stays true.
    if (pending) { state.dropped += 1; state.refused.behind = (state.refused.behind ?? 0) + 1; ack(); }
    pending = f;
    if (!busy) setImmediate(drain);
  }

  function ack() { try { port?.postMessage({ type: 'ack' }); } catch { /* the page went away */ } }

  function drain() {
    if (!pending || !sender) return;
    busy = true;
    const f = pending;
    pending = null;
    try {
      if (sender.send(f)) {
        state.sent = sender.stats.sent;
        state.sendMs = Math.round(sender.stats.sendMs * 100) / 100;
        state.width = f.width; state.height = f.height; state.format = f.format; state.fps = f.fps;
      } else refuse(sender.refusal(f) ?? 'closed');
    } catch (e) {
      state.error = `NDI could not send a frame: ${e.message}`;
    }
    ack();
    busy = false;
    if (pending) setImmediate(drain);
  }

  function start(name) {
    if (sender) return;
    const loaded = load();
    state.loaded = loaded.ok;
    if (!loaded.ok) {
      state.error = `${loaded.error}${loaded.tried.length ? ` (looked in: ${loaded.tried.join('; ')})` : ''}`;
      say();
      return;
    }
    state.from = loaded.from;
    state.version = loaded.lib.version();
    try {
      sender = createNdiSender(loaded.lib, { name: name || NDI_SOURCE_NAME });
    } catch (e) {
      state.error = e.message;
      say();
      return;
    }
    state.serving = true;
    state.name = sender.name;
    state.error = null;
    state.source = sender.source()?.p_ndi_name ?? null;
    say();
    tick = setInterval(() => {
      state.receivers = sender ? sender.connections(0) : 0;
      state.source = sender?.source()?.p_ndi_name ?? state.source;
      say();
    }, 1000);
  }

  function stop() {
    clearInterval(tick);
    tick = null;
    pending = null;
    if (sender) { try { sender.close(); } catch { /* closing is best effort */ } }
    sender = null;
    state.serving = false;
    state.receivers = 0;
    say();
  }

  parent.on('message', (e) => {
    const m = e.data ?? {};
    if (m.type === 'start') { takePort(e.ports?.[0]); start(m.name); }
    else if (m.type === 'port') takePort(e.ports?.[0]);
    else if (m.type === 'stop') { stop(); takePort(null); setTimeout(() => exit(0), 50); }
  });
  return { state };
}

if (process.parentPort) runNdiHelper(process.parentPort);
