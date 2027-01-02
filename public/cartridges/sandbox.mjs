// The room a loaded cartridge's 2D code runs in (public/cartridges/sandbox.mjs).
//
// What was reported (the review of 2027-01-02, PLAN 34a-9s): the Studio turned the `code` of any
// imported `.cgcart.json` into a function with `new Function` and called it sixty times a second
// in the page itself. The page is served from the app's own address, so that code could read
// what the app keeps in the browser for that address (the licence, the show, the settings),
// change the page a person is looking at, and call the network as the person. A cartridge is a
// file people are meant to pass to each other, so the code in it is a stranger's.
//
// Why a frame and not a filter on the text: no reading of JavaScript's text can say what it will
// do (`this.constructor.constructor(...)` is one of a hundred ways round any list of forbidden
// words). What can be held is where the code runs. The frame below is made with
// `sandbox="allow-scripts"` and nothing else, which gives its document an origin of its own that
// is nobody's: the browser refuses it the app's storage, cookies and databases, refuses it the
// parent's document, and refuses it pop-ups, dialogs, downloads and moving the page. Its own
// content policy then refuses it the network (no fetch, no picture, no socket, no worker, no
// frame of its own). What is left to the code is arithmetic and a canvas, which is all a 2D
// cartridge is.
//
// Why `srcdoc` and not a file beside this one: a file could be opened by its own address, and
// then it would be a page of the app's origin running whatever it was sent. A `srcdoc` document
// exists only inside the frame that was made for it.
//
// How a picture gets out: the page sends the frame the numbers for one picture (size, time, the
// sound's levels, the dials) down a private MessageChannel, the code draws on a canvas inside
// the frame, and the frame sends back a copy of that canvas as an ImageBitmap, which the page
// draws on the stage. The canvas in the frame is kept between pictures, as the stage's own was,
// so a cartridge that leaves trails still leaves them. One request is in flight at a time, so a
// slow cartridge draws fewer pictures and never queues them.
//
// What comes back is a stranger's too. The code can rewrite the frame's own globals, so the page
// believes nothing it is sent: a picture must be an ImageBitmap and answer the request in
// flight, words are cut to a length and only ever set as text, and anything else ends the frame.
//
// A loop that never ends: browsers that give a sandboxed frame a process of its own (Chromium
// does) keep the page alive, and after STALL_MS with no answer the page drops the frame and
// says so. A browser that runs the frame in the page's own process hangs as it did before this
// file; that is the one thing a frame cannot mend, and `npm run studiopage` measures it in
// Chromium only.

/** The only permission the frame is given. Adding `allow-same-origin` here undoes the whole file. */
export const SANDBOX_ATTR = 'allow-scripts';

/** The frame's own content policy: inline script and `new Function`, and nothing fetched from anywhere. */
export const FRAME_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; form-action 'none'";

/** How long a request may go unanswered, while the page itself is drawing, before the frame is dropped. */
export const STALL_MS = 3000;

/** The names a 2D cartridge's code is given, in order; the starters in starters.mjs take the same. */
const ARG_NAMES = ['ctx', 'w', 'h', 't', 'audio', 'state', 'params', 'triggers'];

const MAX_WORDS = 400;

// This function is never called here. Its text is the frame's whole program: it is written as a
// function so an editor reads it as code, and placed in the frame's document by `toString`.
function frameProgram(argNames, maxWords) {
  let port = null;
  let fn = null;
  let canvas = null;
  let ctx = null;
  const say = (err) => String((err && err.message) || err).slice(0, maxWords);
  const onMessage = async (e) => {
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'load') {
      try {
        fn = new Function(...argNames, String(m.code));
        port.postMessage({ type: 'loaded', ok: true });
      } catch (err) {
        fn = null;
        port.postMessage({ type: 'loaded', ok: false, error: say(err) });
      }
      return;
    }
    if (m.type !== 'frame') return;
    try {
      if (!fn) throw new Error('no code loaded');
      if (!canvas || canvas.width !== m.w || canvas.height !== m.h) {
        canvas = document.createElement('canvas');
        canvas.width = m.w;
        canvas.height = m.h;
        ctx = canvas.getContext('2d');
      }
      fn(ctx, m.w, m.h, m.t, m.audio, m.state, m.params, m.triggers);
      const bitmap = await createImageBitmap(canvas);
      port.postMessage({ type: 'frame', seq: m.seq, bitmap }, [bitmap]);
    } catch (err) {
      port.postMessage({ type: 'frame', seq: m.seq, error: say(err) });
    }
  };
  addEventListener('message', (e) => {
    if (port || e.source !== parent || !e.ports || !e.ports[0]) return;
    port = e.ports[0];
    port.onmessage = onMessage;
    port.postMessage({ type: 'ready' });
  });
}

/** The frame's document, whole. Exported so the check reads the policy the browser is given. */
export const FRAME_SRCDOC = `<!doctype html><meta charset="utf-8">`
  + `<meta http-equiv="Content-Security-Policy" content="${FRAME_CSP}">`
  + `<script>(${frameProgram.toString()})(${JSON.stringify(ARG_NAMES)}, ${MAX_WORDS});</script>`;

/**
 * One sandbox for the Studio's 2D stage.
 *
 * `load(code, onError)` starts a fresh frame for the code (a fresh one each time, so nothing one
 * cartridge left behind, or a loop it is stuck in, reaches the next). `draw(ctx2d, input)` is
 * called once per picture by the Studio's own loop: it asks the frame for a picture if none is
 * being made, and the answer is drawn on `ctx2d` when it arrives. `drop()` ends the frame.
 * `onError(words)` is told of a syntax error, an error thrown while drawing, and a stall.
 */
export function createCartridgeSandbox(doc = document) {
  let frame = null;
  let port = null;
  let ready = false;
  let loaded = false;
  let code = '';
  let onError = () => {};
  let seq = 0;
  let waitingSeq = 0;
  let waitingSince = 0;
  let waitingTicks = 0;
  let target = null;

  function drop() {
    if (port) {
      port.onmessage = null;
      port.close();
    }
    if (frame) frame.remove();
    frame = null;
    port = null;
    ready = false;
    loaded = false;
    waitingSeq = 0;
    target = null;
  }

  function fail(words) {
    const report = onError;
    drop();
    report(words);
  }

  function onPortMessage(e) {
    const m = e.data;
    if (!m || typeof m !== 'object') return fail('The cartridge sent something that is not a picture, so it was stopped.');
    if (m.type === 'ready' && !ready) {
      ready = true;
      port.postMessage({ type: 'load', code });
      return undefined;
    }
    if (m.type === 'loaded' && ready && !loaded) {
      if (m.ok === true) {
        loaded = true;
        waitingSeq = 0;
        return undefined;
      }
      return fail(String(m.error || 'The code did not compile.').slice(0, MAX_WORDS));
    }
    if (m.type === 'frame' && loaded && waitingSeq && m.seq === waitingSeq) {
      waitingSeq = 0;
      if (typeof ImageBitmap !== 'undefined' && m.bitmap instanceof ImageBitmap) {
        if (target) target.drawImage(m.bitmap, 0, 0, target.canvas.width, target.canvas.height);
        m.bitmap.close();
        return undefined;
      }
      if (typeof m.error === 'string') {
        onError(`Runtime 2D error: ${m.error.slice(0, MAX_WORDS)}`);
        return undefined;
      }
    }
    if (m.bitmap && typeof m.bitmap.close === 'function') m.bitmap.close();
    return fail('The cartridge sent something that is not a picture, so it was stopped.');
  }

  function load(nextCode, report) {
    drop();
    code = String(nextCode);
    onError = typeof report === 'function' ? report : () => {};
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = onPortMessage;
    frame = doc.createElement('iframe');
    frame.setAttribute('sandbox', SANDBOX_ATTR);
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.dataset.cartridgeSandbox = '';
    frame.style.display = 'none';
    frame.srcdoc = FRAME_SRCDOC;
    const mine = frame;
    frame.addEventListener('load', () => {
      // A sandboxed frame's origin is "null", which cannot be named as a target, so the port is
      // posted to any origin: it goes to this one window, and the first document in it keeps it.
      if (frame === mine && !ready) mine.contentWindow.postMessage('port', '*', [channel.port2]);
    }, { once: true });
    // The wait for the frame to open and compile is timed by the same clock as a picture.
    waitingSeq = -1;
    waitingSince = performance.now();
    waitingTicks = 0;
    doc.body.appendChild(frame);
  }

  function draw(ctx2d, input) {
    if (!frame) return;
    const now = performance.now();
    if (waitingSeq) {
      // Counted in the page's own pictures as well as in time, so a tab left in the background
      // (where the page draws nothing and the clock runs on) is not taken for a stuck cartridge.
      waitingTicks += 1;
      if (now - waitingSince > STALL_MS && waitingTicks > 30) {
        fail('The cartridge stopped answering, as a loop that never ends would. Change the code to run it again.');
      }
      return;
    }
    if (!loaded) return;
    target = ctx2d;
    seq += 1;
    try {
      port.postMessage({ type: 'frame', seq, ...input });
    } catch (err) {
      onError(`Runtime 2D error: ${String(err?.message || err).slice(0, MAX_WORDS)}`);
      return;
    }
    waitingSeq = seq;
    waitingSince = now;
    waitingTicks = 0;
  }

  return { load, draw, drop, get active() { return frame !== null; } };
}
