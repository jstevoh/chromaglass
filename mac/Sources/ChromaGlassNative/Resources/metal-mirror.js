// The show's frames, out of the page and onto the app's Metal projector (PLAN.md 13-native-1b).
//
// Injected only when the app is started with CG_METAL_PROJECTOR (ws or scheme), at the start
// of the main frame, before the page's own code. It stands where the projector window's
// `paint` stands today: the show calls `window.__chromaglassMirror(canvas)` in the frame task
// that drew the canvas (LiquidVisualizer, "The projector window, in this task"), and this
// copies that frame into a buffer the CPU can read and sends the bytes to the app, which
// copies them into an IOSurface and hands it to CGMetalWall.
//
// Why a copy and not a share: a WKWebView's WebGPU textures live in its GPU process and the
// page has no handle the app can open. The readback (copyTextureToBuffer, mapAsync) is the one
// door out, and what this measures is what that door costs.
//
// The canvas is configured with COPY_SRC by the stage, and asking `getCurrentTexture()` a
// second time in the same frame returns the texture the frame drew into, so the copy reads
// the finished frame. The device is not on the canvas, so `configure` is wrapped to note it.
//
// A projector that falls behind must drop, never build a backlog that becomes latency: at most
// one mapped frame waits for the link, the newest, and an older one waiting is let go.
(() => {
  'use strict';
  if (window.top !== window || /[?&]cast\b/.test(location.search)) return;
  const wire = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.chromaglass;
  if (!wire || typeof GPUCanvasContext === 'undefined') return;
  const ask = (name, body) => Promise.resolve(wire.postMessage({ name, body: body === undefined ? null : body }));

  const HEADER = 32;
  const MAGIC = 0x31464743; // "CGF1", little endian
  let POOL = 6;  // buffers in flight (Round 2: 6); start({ pool }) can change it

  const devices = new WeakMap();
  const configure = GPUCanvasContext.prototype.configure;
  GPUCanvasContext.prototype.configure = function (desc) {
    if (desc && desc.device) devices.set(this, desc.device);
    return configure.call(this, desc);
  };

  // Round 2's send rule (the coordinator's brief): a frame whose map resolves while a send is
  // still in flight is not dropped. It waits, and the moment the send completes the newest
  // waiting frame goes; an older one still waiting is released and counted as superseded. So
  // the only skips are "no free buffer" (at the tap) and "superseded" (after the map), and the
  // drain check of Round 1, which refused to tap at all while a send was in flight, is gone.
  const fresh = () => ({
    frames: 0, sent: 0, skipLink: 0, skipBuffer: 0, superseded: 0, errors: 0,
    tap: [], done: [], map: [], wait: [], send: [], mapAt: [], frameAt: [],
  });
  let stats = fresh();
  let link = null;
  let pool = [];
  let poolKey = '';
  let seq = 0;
  let waiting = null;   // the newest mapped frame waiting for the link
  let READ = 'buffer';  // 'buffer' (copyTextureToBuffer + mapAsync) or 'videoframe' (new VideoFrame(canvas) + copyTo)
  let vfFormat = null;
  let tapping = false;  // true while the copy asks for the frame's texture, so a frame clock can tell its call from the show's

  const slotFor = (device, w, h, bpr) => {
    const key = `${w}x${h}`;
    if (key !== poolKey) {
      for (const s of pool) { try { s.buffer && s.buffer.destroy(); } catch { /* gone */ } }
      pool = [];
      poolKey = key;
      for (let i = 0; i < POOL; i++) {
        pool.push({
          busy: false,
          buffer: device ? device.createBuffer({ size: bpr * h, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }) : null,
          staging: new Uint8Array(HEADER + bpr * h),
          mappedAt: 0,
        });
      }
    }
    return pool.find((s) => !s.busy) || null;
  };

  const header = (slot, frame, w, h, bpr) => {
    const head = new DataView(slot.staging.buffer, 0, HEADER);
    head.setUint32(0, MAGIC, true);
    head.setUint32(4, frame, true);
    head.setUint32(8, w, true);
    head.setUint32(12, h, true);
    head.setUint32(16, bpr, true);
    head.setUint32(20, 0, true);
  };

  const sendNow = (slot) => {
    const t = performance.now();
    stats.wait.push(t - slot.mappedAt);
    new DataView(slot.staging.buffer, 0, HEADER).setFloat64(24, performance.timeOrigin + t, true);
    link.send(slot.staging);
    stats.send.push(performance.now() - t);
    stats.sent++;
    slot.busy = false; // the link copied the bytes
  };

  /** A frame's bytes are in hand: send them, or wait as the newest. */
  const deliver = (slot) => {
    if (!link) { slot.busy = false; return; }
    if (!link.busy()) { sendNow(slot); return; }
    if (waiting) { waiting.busy = false; stats.superseded++; }
    waiting = slot;
  };
  const linkIdle = () => {
    if (!waiting || !link || link.busy()) return;
    const slot = waiting;
    waiting = null;
    sendNow(slot);
  };

  const mapped = (slot) => {
    const t = performance.now();
    stats.mapAt.push(t);
    slot.mappedAt = t;
  };

  const mirror = (canvas) => {
    stats.frames++;
    stats.frameAt.push(performance.now());
    if (!link || !link.ready()) { stats.skipLink++; return; }
    const ctx = canvas.getContext('webgpu');
    const device = ctx && devices.get(ctx);
    if (!device) { stats.skipLink++; return; }
    const frame = ++seq;
    if (READ === 'videoframe') {
      const w = canvas.width, h = canvas.height, bpr = w * 4;
      const slot = slotFor(null, w, h, bpr);
      if (!slot) { stats.skipBuffer++; return; }
      slot.busy = true;
      const t0 = performance.now();
      let vf;
      try { vf = new VideoFrame(canvas, { timestamp: frame }); } catch (e) { slot.busy = false; stats.errors++; stats.lastError = String(e); return; }
      vfFormat = vf.format;
      const t1 = performance.now();
      stats.tap.push(t1 - t0);
      vf.copyTo(slot.staging.subarray(HEADER), { layout: [{ offset: 0, stride: bpr }] }).then(() => {
        vf.close();
        stats.map.push(performance.now() - t1);
        mapped(slot);
        header(slot, frame, w, h, bpr);
        deliver(slot);
      }).catch((e) => { try { vf.close(); } catch { /* closed */ } stats.errors++; stats.lastError = String(e); slot.busy = false; });
      return;
    }
    const t0 = performance.now();
    tapping = true;
    const tex = ctx.getCurrentTexture();
    tapping = false;
    const w = tex.width, h = tex.height;
    const bpr = Math.ceil((w * 4) / 256) * 256;
    const slot = slotFor(device, w, h, bpr);
    if (!slot) { stats.skipBuffer++; return; }
    slot.busy = true;
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: tex }, { buffer: slot.buffer, bytesPerRow: bpr, rowsPerImage: h }, { width: w, height: h });
    device.queue.submit([enc.finish()]);
    const t1 = performance.now();
    stats.tap.push(t1 - t0);
    // When the GPU finished the queue up to this copy, beside when the map came back.
    device.queue.onSubmittedWorkDone().then(() => { stats.done.push(performance.now() - t1); });
    slot.buffer.mapAsync(GPUMapMode.READ).then(() => {
      stats.map.push(performance.now() - t1);
      mapped(slot);
      slot.staging.set(new Uint8Array(slot.buffer.getMappedRange()), HEADER);
      slot.buffer.unmap();
      header(slot, frame, w, h, bpr);
      deliver(slot);
    }).catch(() => { stats.errors++; slot.busy = false; });
  };

  /** Transport A: a WebSocket to the app's listener on 127.0.0.1 (dropped in Round 2; kept working). */
  const wsLink = (port) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.binaryType = 'arraybuffer';
    let timer = 0;
    return {
      ready: () => ws.readyState === WebSocket.OPEN,
      busy: () => ws.bufferedAmount > 0,
      // send() copies the view's bytes; a WebSocket has no "sent" event, so poll the buffer until it drains.
      send: (bytes) => {
        ws.send(bytes);
        if (!timer) timer = setInterval(() => { if (ws.bufferedAmount === 0) { clearInterval(timer); timer = 0; linkIdle(); } }, 1);
      },
      close: () => ws.close(),
    };
  };

  /** Transport B: a POST to the app's own URL scheme, one request a frame. */
  const schemeLink = (scheme) => {
    let pending = 0;
    return {
      ready: () => true,
      busy: () => pending > 0,
      send: (bytes) => {
        pending++;
        // A copy: fetch reads the body after this returns, and the slot is reused.
        fetch(`${scheme}://frame`, { method: 'POST', body: bytes.slice(), mode: 'no-cors', cache: 'no-store' })
          .catch(() => { stats.errors++; })
          .finally(() => { pending--; linkIdle(); });
      },
      close: () => {},
    };
  };

  const summary = (xs) => {
    if (!xs.length) return { n: 0, mean: 0, p95: 0, max: 0 };
    const s = [...xs].sort((a, b) => a - b);
    const mean = s.reduce((a, b) => a + b, 0) / s.length;
    return { n: s.length, mean: +mean.toFixed(3), p95: +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(3), max: +s[s.length - 1].toFixed(3) };
  };

  // The show takes a projector window it did not open through this hook (useCastSession's
  // `adopt`); a stand-in that is never closed and never full screen is enough to make the show
  // cast, and the `stage` message then sizes its canvas to the wall's, as the cast window does.
  const fakeWall = {
    closed: false, postMessage() {}, focus() {}, close() {},
    document: { fullscreenElement: null }, innerWidth: 0, innerHeight: 0, screen: { width: 1, height: 1 },
  };

  window.__cgMetal = {
    get inTap() { return tapping; },
    async start({ width, height, pool, read }) {
      if (pool > 0) POOL = pool;
      if (read) READ = read;
      const info = await ask('metal-projector');
      if (!info) throw new Error('no metal projector in this build');
      let port = info.port;
      for (let i = 0; info.transport === 'ws' && !port && i < 50; i++) {
        await new Promise((r) => setTimeout(r, 100));
        port = (await ask('metal-projector')).port;
      }
      link = info.transport === 'ws' ? wsLink(port) : schemeLink(info.scheme);
      window.__chromaglassMirror = mirror;
      const back = window.__chromaglassWallBack;
      const took = typeof back === 'function' ? back(fakeWall) : 'no hook';
      const stage = () => { try { const bc = new BroadcastChannel('chromaglass-cast'); bc.postMessage({ type: 'stage', width, height }); bc.close(); } catch { /* none */ } };
      stage();
      setTimeout(stage, 500);
      setTimeout(stage, 2000);
      return { info: { ...info, port }, took };
    },
    reset() { stats = fresh(); },
    stats() {
      // Gaps between successive map resolutions: one a frame (~16.7 ms at 60) or in bursts?
      const gaps = stats.mapAt.slice(1).map((t, i) => t - stats.mapAt[i]);
      const frameGaps = stats.frameAt.slice(1).map((t, i) => t - stats.frameAt[i]);
      return {
        frames: stats.frames, sent: stats.sent, skipLink: stats.skipLink, skipBuffer: stats.skipBuffer, superseded: stats.superseded,
        errors: stats.errors, lastError: stats.lastError || null,
        tapMs: summary(stats.tap), doneMs: summary(stats.done), mapMs: summary(stats.map), waitMs: summary(stats.wait), sendMs: summary(stats.send),
        mapGapMs: summary(gaps), mapGapsUnder2ms: gaps.filter((g) => g < 2).length, mapCount: stats.mapAt.length, frameGapMs: summary(frameGaps),
        size: poolKey, pool: POOL, read: READ, videoFrameFormat: vfFormat,
      };
    },
    stop() { if (link) link.close(); link = null; },
  };
})();
