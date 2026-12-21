#!/usr/bin/env node
/**
 * `npm run onsettime`: when the ear says a hit landed, how far is that from
 * when it did? (PLAN 54i-3.)
 *
 * What was wrong. The ear read the analyser once an animation frame and
 * stamped each onset with that frame's time (`useAudioAnalyzer`), so a hit
 * was dated by whichever frame came next after it: up to a frame late, and
 * spread over a whole frame. At 30 frames a second the analyser's 21 ms
 * window does not even cover the 33 ms between two reads, so a short hat that
 * falls in the gap is never heard (PLAN 14d). The fix is the ear on the audio
 * clock (`src/lib/earWorklet.ts`): the same analyser arithmetic and the same
 * `AudioFeatures`, run in an AudioWorklet every 5 ms on the samples
 * themselves, each hit stamped with the time of the samples it was heard in.
 *
 * The click track: 120 bpm sixteenths for 24 s after two seconds of room,
 * a kick on each beat (a 110 to 50 Hz sweep with a beater's click on its
 * front) and a 30 ms closed hat on the other three sixteenths. Every hit is
 * nudged by up to a 60th of a second from a seeded stream, so the hits land
 * at every phase of a display's frames; a grid that kept step with the frames
 * would date every hit the same and show no spread at all.
 *
 * Each true hit is matched to the first onset of its own source heard from 5
 * ms before it to 80 ms after; its error is the heard time less the true
 * one. Printed: how many were heard, how many onsets matched no hit, and the
 * error's median, 95th percentile and spread (5th to 95th percentile).
 *
 * The arithmetic (node, no browser), at 48 and 44.1 kHz:
 *
 *   the frame ear    the analyser read at 60 and at 30 frames a second, as the
 *                    ear read it before: the before numbers, and the control.
 *                    At 30 a second it misses hats (if it did not, the track
 *                    would not be testing what 14d found).
 *   the band         the simulated band once round through the clock ear:
 *                    every source fires about as often as at 60 reads a
 *                    second, and with flux one 5 ms hop back (the control)
 *                    it does not: slow attacks (snares, notes) fall under
 *                    thresholds set on 60 Hz frames.
 *   the clock ear    the worklet's own loop (`EarHopReader`) every 5 ms on
 *                    the audio clock, in 128-sample blocks, with the flux
 *                    a 60th of a second back (`AudioFeaturesOptions.lag`):
 *                    every kick and hat heard, nothing heard that was not
 *                    played (a hat on a kick's own beater click is counted
 *                    apart, since it is a real high click), and the error
 *                    under the frame ear's at the median, the 95th percentile
 *                    and the spread.
 *   the page         the readings the worklet would post, through the page's
 *                    side (`EarWorkletReadings`) with messages arriving late
 *                    by a seeded 0 to 12 ms: the clock offset found from the
 *                    earliest arrivals, so the stamps keep the worklet's
 *                    spread rather than the delivery's, and no hit lost
 *                    between the page's reads at 30 a second.
 *                    And two hits posted between two reads: one hit read,
 *                    dated by the later, none on the read after.
 *   the cost         one hop's FFT and update, in µs, against the hop.
 *
 * The app (`npm run onsettime -- --app`, on the built site, no GPU): the
 * microphone is a stand-in stream playing the click track, and the ear's
 * onsets are read from `window.__onsets` (?debug). The true times are the
 * stand-in context's own, moved onto the page's clock by its
 * `getOutputTimestamp`; the stream between the two contexts adds a delay of
 * its own, and each page's timestamp an offset of its own, so the spreads
 * are the measure here and the medians are printed only.
 *
 *   the frame ear    `?earframes`, the ear as it was: hears the track (the
 *                    control that the stand-in reaches the ear at all).
 *   the clock ear    the worklet is what hears (its readings, not the
 *                    analyser's), every kick and hat heard, the spread under
 *                    two hops and half the frame ear's.
 *   the phone        the same on the phone's own layout.
 *   the band         the simulated band through the clock ear: kicks heard.
 *
 * What it cannot see: WebKit (the Mac app's WKWebView and Safari on the
 * phone) and a real microphone. Owed on the Mac (PLAN 54i-3b).
 */
import { AnalyserEmulator, AudioFeatures, SOURCE_NAMES } from '../src/lib/audioFeatures.ts';
import { earHop } from '../src/lib/earHop.ts';
import { EarWorkletReadings } from '../src/lib/earWorkletReadings.ts';
import { EarHopReader } from '../src/lib/earHopReader.ts';
import { renderBand } from './band.mjs';
import { port } from './ports.mjs';

const APP = process.argv.includes('--app');
const SECONDS = 24;

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  The click track, as a function the page can be handed as source too, so
  the node half and the app half hear the same hits.
*/
function makeTrack(SR, seconds) {
  const seeded = (seed) => {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const SIXTEENTH = 60 / 120 / 4;
  const n = Math.round(seconds * SR);
  const pcm = new Float32Array(n);
  const rnd = seeded(0x51ced);
  for (let i = 0; i < n; i++) pcm[i] = 0.0005 * (rnd() * 2 - 1);
  const kicks = [], hats = [];
  const phase = seeded(0xbea7);
  for (let k = 0; 2 + k * SIXTEENTH < seconds - 0.5; k++) {
    const at = Math.round((2 + k * SIXTEENTH + phase() / 60) * SR);
    if (k % 4 === 0) {
      kicks.push(at / SR);
      let ph = 0;
      for (let i = 0; i < 0.25 * SR && at + i < n; i++) {
        const s = i / SR;
        ph += (2 * Math.PI * (50 + 60 * Math.exp(-s / 0.03))) / SR;
        pcm[at + i] += 0.6 * Math.sin(ph) * Math.exp(-s / 0.06) + 0.15 * (rnd() * 2 - 1) * Math.exp(-s / 0.002);
      }
    } else {
      hats.push(at / SR);
      // 30 ms of noise, high-passed (a second difference), a fast decay.
      let x1 = 0, x2 = 0;
      for (let i = 0; i < 0.03 * SR && at + i < n; i++) {
        const x = rnd() * 2 - 1;
        pcm[at + i] += 0.12 * (x - 2 * x1 + x2) * Math.exp(-(i / SR) / 0.008);
        x2 = x1; x1 = x;
      }
    }
  }
  return { pcm, kicks, hats };
}

/**
 * Each true hit matched to the first heard onset in [t + d + lo, t + d + hi]
 * seconds, where d = `delay(t)` is what the path to the ear adds at that
 * moment (none in node), and its error is the rest.
 */
function score(truth, heard, kicks, lo = -0.005, hi = 0.08, delay = () => 0) {
  const errs = []; const used = new Set();
  for (const t of truth) {
    const d = delay(t);
    const j = heard.findIndex((h, k) => !used.has(k) && h >= t + d + lo && h <= t + d + hi);
    if (j < 0) continue;
    used.add(j); errs.push((heard[j] - t - d) * 1000);
  }
  // Onsets that matched nothing: on a kick's own beater click (a real high
  // click, within 30 ms after a kick, for the hats), or nowhere at all.
  let beater = 0, extra = 0;
  heard.forEach((h, k) => {
    if (used.has(k)) return;
    if (kicks && kicks.some((x) => h >= x + delay(x) + lo && h <= x + delay(x) + 0.03 + (hi - 0.08))) beater++; else extra++;
  });
  errs.sort((a, b) => a - b);
  const q = (p) => (errs.length ? errs[Math.min(errs.length - 1, Math.floor(p * errs.length))] : NaN);
  return { n: truth.length, heard: errs.length, extra, beater, median: q(0.5), p95: q(0.95), spread: q(0.95) - q(0.05) };
}
const fmt = (s) => `${s.heard}/${s.n} heard, ${s.extra} extra${s.beater ? ` (+${s.beater} on a kick's beater)` : ''}; error median ${s.median.toFixed(1)} ms, p95 ${s.p95.toFixed(1)}, spread ${s.spread.toFixed(1)}`;

/** The ear before 54i-3: the analyser read once a frame at `fps`, the onset dated by the frame. */
function frameEar(pcm, SR, fps) {
  const an = new AnalyserEmulator(SR);
  const f = new AudioFeatures();
  const out = { kick: [], hats: [] };
  const frames = Math.floor((pcm.length / SR) * fps);
  for (let i = 1; i < frames; i++) {
    const t = i / fps;
    // The node smooths once a read, whatever the gap between reads.
    const { bins, timeDomainData } = an.frame(pcm, Math.round(t * SR), 1 / 60);
    const r = f.update({ bins, timeDomainData, scale: 'db', sampleRate: SR, fftSize: an.fftSize }, t);
    if (r.onsets.kick.hit) out.kick.push(r.onsets.kick.at);
    if (r.onsets.hats.hit) out.hats.push(r.onsets.hats.at);
  }
  return out;
}

/**
 * The ear after 54i-3: the worklet's own loop (`EarHopReader`, what
 * `earWorklet.ts` runs), handed the samples in 128-frame blocks as an
 * AudioWorklet is. `post(msg)` is handed each message it would post. Returns
 * the onsets as stamped there, every source's count, and a hop's cost.
 */
function clockEar(pcm, SR, post = null, lag = undefined) {
  const reader = new EarHopReader(SR, lag);
  const out = { kick: [], hats: [], counts: Object.fromEntries(SOURCE_NAMES.map((n) => [n, 0])) };
  let spent = 0n;
  for (let f = 0; f + 128 <= pcm.length; f += 128) {
    const t0 = process.hrtime.bigint();
    const msg = reader.push([pcm.subarray(f, f + 128)], f);
    spent += process.hrtime.bigint() - t0;
    if (!msg) continue;
    const r = msg.reading;
    for (const n of SOURCE_NAMES) if (r.onsets[n].hit) out.counts[n]++;
    if (r.onsets.kick.hit) out.kick.push(r.onsets.kick.at);
    if (r.onsets.hats.hit) out.hats.push(r.onsets.hats.at);
    if (post) post(structuredClone(msg));
  }
  return { ...out, usPerHop: Number(spent / BigInt(reader.hops)) / 1000, hopMs: reader.hopS * 1000, hops: reader.hops };
}

/** Every source's onsets from the frame ear at 60 reads a second. */
function frameCounts(pcm, SR) {
  const an = new AnalyserEmulator(SR);
  const f = new AudioFeatures();
  const counts = Object.fromEntries(SOURCE_NAMES.map((n) => [n, 0]));
  for (let i = 1; i < (pcm.length / SR) * 60; i++) {
    const { bins, timeDomainData } = an.frame(pcm, Math.round((i / 60) * SR), 1 / 60);
    const r = f.update({ bins, timeDomainData, scale: 'db', sampleRate: SR, fftSize: an.fftSize }, i / 60);
    for (const n of SOURCE_NAMES) if (r.onsets[n].hit) counts[n]++;
  }
  return counts;
}

function arithmetic() {
  console.log('The ear in arithmetic: a click track at 120 bpm, kicks and 30 ms hats\n');
  band();
  merge();
  for (const SR of [48000, 44100]) {
    const { pcm, kicks, hats } = makeTrack(SR, SECONDS);
    const k = SR / 1000;
    const f60 = frameEar(pcm, SR, 60), f30 = frameEar(pcm, SR, 30);
    const s60 = { kick: score(kicks, f60.kick), hats: score(hats, f60.hats, kicks) };
    const s30 = { kick: score(kicks, f30.kick), hats: score(hats, f30.hats, kicks) };
    const c = clockEar(pcm, SR);
    const sc = { kick: score(kicks, c.kick), hats: score(hats, c.hats, kicks) };
    for (const [label, s] of [['frame ear, 60 reads/s', s60], ['frame ear, 30 reads/s', s30], ['clock ear, every 5 ms', sc]]) {
      console.log(`   ${k} kHz ${label}: kicks ${fmt(s.kick)}`);
      console.log(`   ${k} kHz ${label}: hats  ${fmt(s.hats)}`);
    }
    check(`${k} kHz: the control, the frame ear at 30 reads a second misses 30 ms hats (14d) and hears every kick`,
      s30.hats.heard < s30.hats.n && s30.kick.heard === s30.kick.n, `${s30.hats.n - s30.hats.heard} hats missed`);
    check(`${k} kHz: on the audio clock every kick and every hat is heard, and nothing that was not played`,
      sc.kick.heard === sc.kick.n && sc.hats.heard === sc.hats.n && sc.kick.extra === 0 && sc.hats.extra === 0,
      `kicks ${sc.kick.heard}/${sc.kick.n}, hats ${sc.hats.heard}/${sc.hats.n}; ${sc.kick.extra + sc.hats.extra} extra (${sc.hats.beater} hats on kicks' beater clicks, ${s60.hats.beater} at 60 reads/s)`);
    /*
      The spread's bar is the hop: a hit can only be dated to the 5 ms frame
      it was first heard in, so a spread wider than one hop (and half a
      millisecond for the hit's own shape) would mean the ear is dating
      something other than the samples. The frame ear's spread is its frame.
    */
    for (const src of ['kick', 'hats']) {
      const a = sc[src], b = s60[src];
      check(`${k} kHz: ${src} on the audio clock are dated better than at 60 reads a second: earlier at the median and the 95th percentile, and spread over one hop at most`,
        a.median < b.median && a.p95 < b.p95 && a.spread <= c.hopMs + 0.5,
        `median ${b.median.toFixed(1)} → ${a.median.toFixed(1)} ms, p95 ${b.p95.toFixed(1)} → ${a.p95.toFixed(1)}, spread ${b.spread.toFixed(1)} → ${a.spread.toFixed(1)} (hop ${c.hopMs.toFixed(2)})`);
    }
    /*
      The hop's bar (54i-3e, 2026-12-20). It was a tenth of the hop, about
      530 µs at 48 kHz, which only said the worklet did not eat the audio
      thread: it passed the ear before any of the work on its cost. 54i-3c
      (the hop's FFT and filters kept between hops) took a 48 kHz hop from
      213 µs to about 172, and 54i-3e (one onset pass per hop, not one per
      band) to about 75 in the cloud, 71 on CI's Linux runner and 75 on the
      Air (2026-12-19). A fixed 200 µs holds the gain of 54i-3c with room
      for the slowest of those three machines (2.7 times its reading), and
      a hop back at the cost before the work fails it: the tree before
      54i-3c reads 321 µs at 48 kHz and 285 at 44.1 kHz in the cloud
      (2026-12-20), against 78 and 106 after 54i-3e. The bar is
      in microseconds, not a share of the hop, because the cost is the
      thread's, and a 44.1 kHz hop (5.8 ms) does the same work as a 48 kHz
      one (5.3 ms).
    */
    check(`${k} kHz: a hop costs the audio thread under 200 µs (54i-3e; 213 before 54i-3c)`, c.usPerHop < 200,
      `${c.usPerHop.toFixed(0)} µs a hop of ${c.hopMs.toFixed(2)} ms (${((100 * c.usPerHop) / (c.hopMs * 1000)).toFixed(1)}%), ${c.hops} hops`);

    /*
      The page's side: the worklet's messages delivered late by 0 to 12 ms
      (a busy frame), read by the page at 30 a second. The page dates each
      hit from the earliest arrivals; the stamps should keep the worklet's
      own timing, not take on the delivery's.
    */
    const page = new EarWorkletReadings(null);
    const queue = [];
    let a = 0x7e57 >>> 0;
    const late = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // The page's clock runs 1000 s ahead of the context's: the offset must be found, not assumed.
    const AHEAD = 1000;
    clockEar(pcm, SR, (msg) => queue.push({ arrive: msg.t + AHEAD + 0.0005 + 0.012 * late(), msg }));
    queue.sort((x, y) => x.arrive - y.arrive);
    const got = { kick: [], hats: [] };
    let qi = 0;
    for (let read = AHEAD + 1 / 30; read < AHEAD + SECONDS; read += 1 / 30) {
      while (qi < queue.length && queue[qi].arrive <= read) { page.receive(queue[qi].msg, queue[qi].arrive, false); qi++; }
      const r = page.takeOrHold();
      if (!r) continue;
      for (const src of ['kick', 'hats']) if (r.onsets[src].hit) got[src].push(r.onsets[src].at - AHEAD);
    }
    const pk = score(kicks, got.kick), ph = score(hats, got.hats, kicks);
    check(`${k} kHz: through the page's side, read at 30 a second with messages up to 12 ms late, every hit read once and dated as the worklet dated it`,
      pk.heard === pk.n && ph.heard === ph.n && pk.extra === 0 && ph.extra === 0 && pk.spread <= sc.kick.spread + 1.5 && ph.spread <= sc.hats.spread + 1.5 && Math.abs(pk.median - sc.kick.median) < 2,
      `kicks ${fmt(pk)}; hats ${fmt(ph)}`);
  }
}

/*
  The band, once round (126 s at 48 kHz): every source's onsets on the audio
  clock against the frame ear's at 60 reads a second, which is what every
  threshold was set on. The click track's kicks and hats are loud, sharp and
  alone, and are heard at any lag; the band's snares and its melody's notes
  rise more slowly, and are not. The control: flux taken from one 5 ms frame
  to the next (lag 1), the obvious way, which this measured losing a third
  of the snares and every note (184 and 94 at 60 reads, 116 and 0).
*/
function band() {
  const SR = 48000;
  const { pcm, kicks } = renderBand(126, SR);
  const frame = frameCounts(pcm, SR);
  const lagged = clockEar(pcm, SR).counts, flat = clockEar(pcm, SR, null, 1).counts;
  const SRC = ['kick', 'bass', 'snare', 'hats', 'note', 'level'];
  const show = (c) => SRC.map((n) => `${n} ${c[n]}`).join(', ');
  console.log(`   the band, ${kicks.length} kicks played: frame ear at 60/s ${show(frame)}`);
  console.log(`   the band: clock ear, flux a 60th back      ${show(lagged)}`);
  console.log(`   the band: clock ear, flux one hop back     ${show(flat)}`);
  const near = (c) => SRC.every((n) => Math.abs(c[n] - frame[n]) <= Math.max(3, 0.15 * frame[n]));
  check('the band: flux one 5 ms hop back hears what 60 reads a second do not (the control: lag matters)', !near(flat), show(flat));
  check('the band: on the audio clock with flux a 60th back, every source fires as often as at 60 reads a second (within 15%), every kick played heard',
    near(lagged) && lagged.kick >= kicks.length - 1, `${show(lagged)}; frame ear ${show(frame)}`);
}

/*
  The page's merge of hits between two reads: two kicks posted 20 ms apart
  and read once is one hit, dated by the later; the next read with nothing
  new has none, and its date stays.
*/
function merge() {
  const page = new EarWorkletReadings(null);
  const reading = (t, hit) => ({ time: t, onsets: Object.fromEntries(SOURCE_NAMES.map((n) => [n, { hit: n === 'kick' && hit, strength: hit ? 0.8 : 0, at: hit ? t : null, last: 0.8 }])), beat: { hit: false, strength: 0, at: null, last: 0 } });
  page.receive({ reading: reading(10.000, false), t: 10.000, hops: 1 }, 110.001, false);
  page.receive({ reading: reading(10.010, true), t: 10.010, hops: 2 }, 110.011, false);
  page.receive({ reading: reading(10.030, true), t: 10.030, hops: 6 }, 110.031, false);
  const a = page.takeOrHold(), b = page.takeOrHold();
  check('the page: two kicks between two reads are read as a hit, dated by the later; the read after has none and keeps the date',
    a.onsets.kick.hit && Math.abs(a.onsets.kick.at - 110.031) < 1e-9 && !b.onsets.kick.hit && Math.abs(b.onsets.kick.at - 110.031) < 1e-9,
    `first read hit ${a.onsets.kick.hit} at ${a.onsets.kick.at?.toFixed(3)}, second hit ${b.onsets.kick.hit} at ${b.onsets.kick.at?.toFixed(3)}`);
}

/*
  The microphone, stood in for: a page AudioContext playing the click track
  into a stream, started a third of a second after the ear asks for it, and
  the true times of its hits moved onto the page's clock by the context's
  own output timestamp.
*/
const ROOM = (trackSrc, seconds) => {
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  // eslint-disable-next-line no-new-func
  const makeTrack = new Function(`return (${trackSrc})`)();
  const { pcm, kicks, hats } = makeTrack(ctx.sampleRate, seconds);
  const buf = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
  buf.getChannelData(0).set(pcm);
  window.__track = { started: false };
  window.__playTrack = () => {
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(dest);
    const when = ctx.currentTime + 0.3;
    src.start(when);
    // The context's clock against the page's, from its output timestamp, a few times over.
    const deltas = [];
    const sample = () => { const ts = ctx.getOutputTimestamp(); if (ts.contextTime > 0) deltas.push(ts.performanceTime / 1000 - ts.contextTime); };
    for (let i = 0; i < 5; i++) setTimeout(sample, 100 * i);
    setTimeout(() => {
      deltas.sort((x, y) => x - y);
      const d = deltas[deltas.length >> 1];
      window.__track = { started: true, kicks: kicks.map((t) => when + t + d), hats: hats.map((t) => when + t + d), ends: when + seconds + d, rate: ctx.sampleRate };
    }, 600);
  };
  const gum = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => (c && c.audio && !c.video ? (void ctx.resume(), dest.stream) : gum(c));
  const query = navigator.permissions?.query?.bind(navigator.permissions);
  if (query) navigator.permissions.query = async (d) => (d?.name === 'microphone' ? { state: 'granted', onchange: null } : query(d));
};

async function app() {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const { spawn, spawnSync } = await import('node:child_process');
  // On CI an earlier check in its part has built dist/; anywhere else build it, so a stale build is never measured.
  if (!process.env.CI) {
    const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
    if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); return; }
  }
  const PORT = port(4377, 'ONSETTIME_PORT');
  const notes = [];
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
  process.on('exit', stop);
  await new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
    server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
    server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
    server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
  });
  const browser = await launchChromium(chromium, { args: ['--autoplay-policy=no-user-gesture-required'] });
  // As long as the node half's track: with fewer than 40 kicks the 5th and 95th
  // percentiles are the single earliest and latest, and the spread one outlier.
  const SEC = SECONDS;
  // The hop at 48 kHz, the rate a headless Chromium's context runs at; 44.1's is longer.
  const HOP_MS = earHop(48000).hopS * 1000;
  const onsets = (page) => page.evaluate(() => (typeof window.__onsets === 'function' ? window.__onsets() : null));
  const open = async ({ touch = false, source = 'microphone', frames = false }) => {
    const ctx = await browser.newContext(touch
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    await page.addInitScript(([src, room, track, sec]) => {
      sessionStorage.setItem('chromaglass-audio-source', src);
      localStorage.setItem('chromaglass-desk-mode', 'perform');
      // eslint-disable-next-line no-new-func
      if (src === 'microphone') new Function('t', 's', `(${room})(t, s)`)(track, sec);
    }, [source, ROOM.toString(), makeTrack.toString(), SEC]);
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&play=0${frames ? '&earframes' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.__onsets === 'function', null, { timeout: 60_000 });
    return { ctx, page };
  };
  /** The click track through the app's ear: the scores, and which ear heard it. */
  const run = async (opts) => {
    const { ctx, page } = await open(opts);
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__playTrack());
    await page.waitForFunction(() => window.__track?.started, null, { timeout: 10_000 });
    const track = await page.evaluate(() => window.__track);
    await page.waitForTimeout((SEC + 1) * 1000);
    const heard = await onsets(page);
    await ctx.close();
    /*
      The stream between the two contexts adds a delay of its own, and in
      headless Chromium that delay steps by 20 to 45 ms now and then and
      stays stepped (2 runs in 8 here, for either ear): a buffer of the
      stream's dropped or doubled. So the delay at each moment is the median
      of the nearest kick onsets within two seconds of it (nine kicks), and
      each hit is matched and dated against that. The spread is then the
      ear's own scatter and not the rig's steps; the clock offset the page
      learns is the node half's to measure (the page's side, above).
    */
    const near = track.kicks.map((t) => [t, heard.kick.reduce((b, h) => (Math.abs(h - t) < Math.abs(b - t) ? h : b), Infinity) - t])
      .filter(([, d]) => Math.abs(d) < 0.3);
    const median = (xs) => { const v = xs.slice().sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; };
    const delay = (t) => median(near.filter(([x]) => Math.abs(x - t) <= 2).map(([, d]) => d));
    const bias = median(near.map(([, d]) => d));
    const lo = -0.04, hi = 0.06;
    // Each kick's error in track order, printed when a line fails: a step that stays is the rig's.
    const trail = near.map(([t, d]) => Math.round((d - delay(t)) * 1000)).join(' ');
    const inTrack = (h) => h > track.kicks[0] - 0.5 && h < track.ends + 0.5;
    return {
      kick: score(track.kicks, heard.kick.filter(inTrack), null, lo, hi, delay),
      hats: score(track.hats, heard.hats.filter(inTrack), track.kicks, lo, hi, delay),
      clocked: heard.clocked, frames: heard.frames, worklet: heard.worklet, hops: heard.hops, bias: bias * 1000, trail,
    };
  };
  try {
    console.log('\nThe app: the click track through the stand-in microphone\n');
    const before = await run({ frames: true });
    console.log(`   frame ear: kicks ${fmt(before.kick)}`);
    console.log(`   frame ear: hats  ${fmt(before.hats)}`);
    check('the control: the frame ear (?earframes) reads the analyser on frames and hears the click track',
      !before.worklet && before.clocked === 0 && before.kick.heard >= before.kick.n * 0.9,
      `${before.kick.heard}/${before.kick.n} kicks; ${before.frames} readings from the analyser, ${before.clocked} from a worklet`);
    const after = await run({});
    console.log(`   clock ear: kicks ${fmt(after.kick)}`);
    console.log(`   clock ear: hats  ${fmt(after.hats)}`);
    check('the clock ear is what hears: the worklet runs and the readings are its own',
      after.worklet && after.hops > 1000 && after.clocked > 0.95 * (after.clocked + after.frames),
      `${after.hops} hops; ${after.clocked} readings from the worklet, ${after.frames} from the analyser`);
    check('on the audio clock every kick and hat of the track is heard, and nothing that was not played',
      after.kick.heard === after.kick.n && after.hats.heard === after.hats.n && after.kick.extra === 0 && after.hats.extra === 0,
      `kicks ${after.kick.heard}/${after.kick.n}, hats ${after.hats.heard}/${after.hats.n}, ${after.kick.extra + after.hats.extra} extra; each kick's error, ms: ${after.trail}`);
    for (const src of ['kick', 'hats']) {
      const a = after[src], b = before[src];
      /*
        Two hops: the hop the hit was heard in, and the page's estimate of
        the clock offset from messages a busy page receives late. The
        stream between the contexts has a jitter of its own, which both
        ears hear, so the frame ear's spread is the other bar, halved.
        Not the median: each page's stand-in dates its hits by its own
        context's output timestamp, whose offset from the stream's real
        delay moved by 10 ms from one page to the next in five runs here,
        more than the medians differ. The node half measures the median.
      */
      check(`${src}: dated more tightly on the audio clock than on frames (under two hops, and half the frame ear's spread)`,
        a.spread < 2 * HOP_MS && a.spread < b.spread / 2,
        `spread ${b.spread.toFixed(1)} → ${a.spread.toFixed(1)} ms; the stream's own delay ${before.bias.toFixed(0)} and ${after.bias.toFixed(0)} ms`);
    }
    const phone = await run({ touch: true });
    check('the phone: its own layout hears the track on the audio clock too',
      phone.worklet && phone.kick.heard === phone.kick.n && phone.hats.heard === phone.hats.n && phone.kick.extra === 0 && phone.hats.extra === 0
        && phone.kick.spread < 2 * HOP_MS && phone.hats.spread < 2 * HOP_MS,
      `kicks ${fmt(phone.kick)}; hats ${fmt(phone.hats)}; ${phone.clocked} worklet readings, ${phone.frames} analyser`);
    {
      // Four on the floor at 122 bpm: 12.2 kicks in 6 s, counted after 3 s in.
      const { ctx, page } = await open({ source: 'simulated' });
      await page.waitForTimeout(3000);
      const h0 = await onsets(page);
      await page.waitForTimeout(6000);
      const h = await onsets(page);
      await ctx.close();
      const n = h.kick.length - h0.kick.length;
      check('the band: the simulated band is heard on the audio clock, its kicks at its tempo (12 in 6 s, ±2)',
        h.worklet && h.clocked > 0.95 * (h.clocked + h.frames) && n >= 10 && n <= 14,
        `${n} kicks in 6 s; ${h.clocked} worklet readings, ${h.frames} analyser`);
    }
  } catch (err) {
    check('the run completed', false, String(err?.message ?? err));
  } finally {
    await browser.close();
    stop();
  }
}

if (APP) await app(); else arithmetic();
console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed ? 1 : 0);
