// Where on the road from the song to the ear does the sound stop? Run as --check-eval in the debug app.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms) => { const e = performance.now() + ms; while (performance.now() < e) { try { const v = await f(); if (v) return v; } catch (x) { } await sleep(250); } return null; };
const timed = (p, ms) => Promise.race([Promise.resolve(p).then(() => 'ok', (e) => 'refused: ' + e), sleep(ms).then(() => 'no answer in ' + ms + ' ms')]);
const out = { ua: navigator.userAgent, visible: document.visibilityState, focus: document.hasFocus(), activation: navigator.userActivation ? { active: navigator.userActivation.isActive, been: navigator.userActivation.hasBeenActive } : null, search: location.search };
const dbg = () => window.chromaglassDebug && window.chromaglassDebug();
try {
  await until(() => window.chromaglassMusic && dbg() && dbg().webgpu && dbg().webgpu.frames > 30, 90000);
  out.captureStream = { audio: typeof HTMLAudioElement.prototype.captureStream, media: typeof HTMLMediaElement.prototype.captureStream };
  const Real = window.AudioContext, seen = [];
  const t0 = performance.now(), at = () => Math.round(performance.now() - t0);
  const probe = (ctx, node) => { const a = ctx.createAnalyser(); a.fftSize = 2048; node.connect(a); const b = new Float32Array(2048); return () => { a.getFloatTimeDomainData(b); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); return p; }; };
  class Watched extends Real {
    constructor(...a) { super(...a); const e = { ctx: this, made: at(), states: [this.state], taps: [], streams: [] }; this.__e = e; seen.push(e); this.addEventListener('statechange', () => e.states.push(at() + ':' + this.state)); }
    createMediaElementSource(el) { const n = super.createMediaElementSource(el); this.__e.taps.push({ kind: 'element', peak: probe(this, n) }); return n; }
    createMediaStreamSource(s) { const n = super.createMediaStreamSource(s); this.__e.taps.push({ kind: 'stream in', peak: probe(this, n) }); this.__e.streams.push(s); return n; }
    createMediaStreamDestination() { const n = super.createMediaStreamDestination(); this.__e.streams.push(n.stream); return n; }
  }
  window.AudioContext = Watched;
  const read = async (ms) => {
    const peaks = seen.map((e) => e.taps.map(() => 0)); let heard = 0, looks = 0, nul = 0;
    const c0 = seen.map((e) => e.ctx.currentTime);
    for (const end = performance.now() + ms; performance.now() < end; await sleep(100)) {
      seen.forEach((e, i) => e.taps.forEach((t, j) => { peaks[i][j] = Math.max(peaks[i][j] || 0, t.peak()); }));
      const h = dbg() && dbg().heard; looks++; if (!h) nul++; else heard = Math.max(heard, h.volume);
    }
    const el = document.querySelector('audio');
    return { heard, looks, nul,
      el: el ? { t: el.currentTime, d: el.duration, paused: el.paused, muted: el.muted, volume: el.volume, error: el.error && el.error.code, ready: el.readyState, net: el.networkState, src: el.currentSrc } : null,
      ctx: seen.map((e, i) => ({ made: e.made, state: e.ctx.state, ran: +(e.ctx.currentTime - (c0[i] || 0)).toFixed(2), rate: e.ctx.sampleRate, states: e.states, taps: e.taps.map((t, j) => ({ kind: t.kind, peak: peaks[i][j] })),
        tracks: e.streams.map((s) => s.getTracks().map((t) => t.kind + '/' + t.readyState + '/muted=' + t.muted + '/enabled=' + t.enabled)) })) };
  };
  // A. The soak's own first act, watched.
  out.track = window.chromaglassMusic('/music/ambisphere-c.mp3').src;
  await sleep(4000);
  out.A = await read(8000);
  out.earSource = await (async () => { try { const s = window.chromaglassCastState && window.chromaglassCastState(); return s && s.audio ? s.audio : null; } catch (e) { return String(e); } })();
  // B. Every context asked to run, from here.
  out.resume = []; for (const e of seen) out.resume.push({ before: e.ctx.state, said: await timed(e.ctx.resume(), 3000), after: e.ctx.state });
  out.B = await read(5000);
  // C. Does this web view's audio graph carry anything? An oscillator, no element.
  const c = new Real(); const osc = c.createOscillator(); const oscPeak = probe(c, osc); osc.start(); out.C = { first: c.state, resume: await timed(c.resume(), 3000) }; await sleep(1000); out.C.state = c.state; out.C.t = c.currentTime; out.C.peak = oscPeak();
  // D. A fresh element the same way, no app code: from the server, then the same bytes as a blob.
  const bytes = await (await fetch('/music/ambisphere-c.mp3')).arrayBuffer(); out.bytes = bytes.byteLength;
  const fresh = async (src) => { const a = new Audio(); a.src = src; const n = c.createMediaElementSource(a); const g = c.createGain(); g.gain.value = 0.05; n.connect(g); g.connect(c.destination); const p = probe(c, n); const played = await timed(a.play(), 5000); await sleep(5000); let m = 0; for (let i = 0; i < 30; i++) { m = Math.max(m, p()); await sleep(100); } const r = { played, t: a.currentTime, peak: m, muted: a.muted }; a.pause(); return r; };
  out.Dserver = await fresh('/music/ambisphere-c.mp3');
  out.Dblob = await fresh(URL.createObjectURL(new Blob([bytes.slice(0)], { type: 'audio/mpeg' })));
  // E. The same bytes decoded, and what level this stretch of the song has at all.
  try { const buf = await c.decodeAudioData(bytes.slice(0)); const ch = buf.getChannelData(0); let p = 0; const n = Math.min(ch.length, 12 * buf.sampleRate); for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(ch[i])); out.E = { seconds: buf.duration, first12sPeak: p }; } catch (e) { out.E = String(e); }
  // F. A second song through the page, then the first again: the road after the contexts have run.
  window.chromaglassMusic('/music/rainy-days.mp3'); await sleep(4000); out.F = await read(6000);
} catch (e) { out.error = String(e && e.stack || e); }
return JSON.stringify(out);
