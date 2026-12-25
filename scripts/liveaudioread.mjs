#!/usr/bin/env node
/**
 * The worklet reader of the stream's sound, in node (PLAN.md 13-native-9c-sound).
 *
 *   npm run liveaudioread
 *
 * What was found (2026-12-23): the native Mac app's stream carried an audio
 * track of zeros, because the encoder read its sound with
 * `MediaStreamTrackProcessor`, which WebKit has only for video, and fell back
 * to silence without a word. lib/liveAudioRead.ts reads the track through an
 * AudioWorklet instead where there is no processor. The end-to-end proof is
 * `npm run live -- --no-processor` (the lab streams its tone with the
 * processor taken away, and the existing lines hear the tone and time the
 * click against the flash); this check holds the two pieces of that reader
 * that a browser run cannot pin to exact numbers:
 *
 *   the tap      the worklet's processor, run here against a stand-in for
 *                AudioWorkletGlobalScope, given made quanta whose samples are
 *                their own frame numbers: nothing is posted before the first
 *                sample, every chunk is TAP_FRAMES long and starts at the
 *                context frame of its first sample, the channels are laid
 *                planar one after the other, a quantum with no channels (the
 *                source dropped out) is written as zeros in its place so no
 *                frame is skipped, and 'stop' ends the processor
 *   the clock    TapClock, given a made mapping: the first stamp is the
 *                mapping's, a mapping that jitters by ±3 ms leaves the
 *                stamps exactly counted (no jitter passed on), a sound card
 *                100 ppm fast over an hour is followed to within the deadband
 *                and a step, an arrival anchor 40 ms off is walked in within
 *                ten seconds, and a mapping that jumps back half a second
 *                never stamps a chunk at or before the one before it
 *
 *   the fit      fitChunk, the resampler between the reader's rate and the
 *                encoder's. What was found (2026-12-24, PLAN 13-native-9c-sound-d):
 *                the native soak's stream still read -200 dBFS with the worklet
 *                reader in, because about one resampled chunk in 130 began with
 *                a NaN. The next chunk's start was worked out as
 *                `pos + count * step - n`, which floating point now and then put
 *                at 0.9999999999993, and the cubic read one sample before its
 *                history; Apple's AAC encoder goes silent from the first NaN on.
 *                Here: twenty thousand chunks at four rate pairs, made chunk
 *                lengths and skips, never a sample that is not a finite number
 *                and never a start before 1; a 1 kHz sine fitted from 44.1 kHz
 *                to 48 kHz in 1024-frame chunks lands on the true
 *                sine within 0.0005 at every output time, so the fit is not only finite but
 *                right; and the same sound cut into 128-frame chunks gives the
 *                same samples to within 1e-5, so the edge between chunks is
 *                seamless
 *
 * A control for each: the tap with its zero-fill taken out fails the dropout
 * line, the clock fed jitter past its deadband does move, and the fit with the
 * old start rule put back does make NaN, so a check that reads nothing fails.
 */
import { TAP_FRAMES, TAP_SOURCE, TapClock } from '../src/lib/liveAudioRead.ts';
import { fitChunk, makeAudioFit } from '../src/lib/liveAudioSwitch.ts';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// --- the tap ---------------------------------------------------------------------------
/** The processor class TAP_SOURCE registers, and what it posted, run in a made worklet scope. */
function loadTap(source) {
  const posted = [];
  let Registered = null;
  class AudioWorkletProcessor {
    constructor() { this.port = { onmessage: null, postMessage: (m) => posted.push(m) }; }
  }
  const scope = { currentFrame: 0 };
  // The source reads `currentFrame` as a global of the worklet scope: `with` hands it the made scope's.
  const run = new Function('AudioWorkletProcessor', 'registerProcessor', 'scope', `with (scope) { ${source} }`);
  run(AudioWorkletProcessor, (name, cls) => { Registered = { name, cls }; }, scope);
  return { posted, Registered, scope };
}
{
  const { posted, Registered, scope } = loadTap(TAP_SOURCE);
  check('the tap registers as cg-live-tap', Registered?.name === 'cg-live-tap');
  const p = new Registered.cls({ processorOptions: { size: TAP_FRAMES } });
  const Q = 128;
  const quantum = (start, ch) => Array.from({ length: ch }, (_, c) => Float32Array.from({ length: Q }, (_, k) => (c === 0 ? 1 : -1) * (start + k)));
  let frame = 0;
  const feed = (ch) => { scope.currentFrame = frame; const ok = p.process([ch ? quantum(frame, ch) : []], [[new Float32Array(Q)]]); frame += Q; return ok; };
  // Two quanta before the source plays: nothing to post.
  feed(0); feed(0);
  check('nothing is posted before the first sample', posted.length === 0, `${posted.length} posted`);
  const firstFrame = frame;
  // Then 24 quanta of stereo with one dropout (no channels) as the 12th: three chunks of 1024.
  for (let i = 0; i < 24; i++) feed(i === 11 ? 0 : 2);
  check('every chunk is TAP_FRAMES long', posted.length === 3 && posted.every((m) => m.frames === TAP_FRAMES && m.data.length === 2 * TAP_FRAMES), `${posted.length} chunks, frames ${posted.map((m) => m.frames).join(', ')}`);
  check('each chunk starts at its first sample\'s context frame', posted.every((m, i) => m.frame === firstFrame + i * TAP_FRAMES), posted.map((m) => m.frame).join(', '));
  const c0 = posted[0];
  const planarOk = c0 && c0.channels === 2 && c0.data[0] === firstFrame && c0.data[TAP_FRAMES - 1] === firstFrame + TAP_FRAMES - 1 && c0.data[TAP_FRAMES] === -firstFrame && c0.data[2 * TAP_FRAMES - 1] === -(firstFrame + TAP_FRAMES - 1);
  check('the channels are laid planar, the first then the second', planarOk, c0 ? `ch0 ${c0.data[0]}..${c0.data[TAP_FRAMES - 1]}, ch1 ${c0.data[TAP_FRAMES]}..${c0.data[2 * TAP_FRAMES - 1]}` : 'none');
  // The dropout: quantum 11 of the run is frames 1408..1535 of it, in the second chunk at 384..511.
  const at = 11 * Q - TAP_FRAMES;
  /** The dropout line, as a function so the control below can run the same predicate on a broken tap. */
  const dropoutKept = (list, first) => {
    const c1 = list[1];
    if (list.length !== 3 || !c1) return { ok: false, detail: `${list.length} chunks from 24 quanta` };
    const zeros = c1.data.subarray(at, at + Q).every((v) => v === 0) && c1.data.subarray(TAP_FRAMES + at, TAP_FRAMES + at + Q).every((v) => v === 0);
    const around = c1.data[at - 1] === first + 11 * Q - 1 && c1.data[at + Q] === first + 12 * Q;
    return { ok: zeros && around, detail: `before ${c1.data[at - 1]}, in ${c1.data[at]}, after ${c1.data[at + Q]}` };
  };
  const kept = dropoutKept(posted, firstFrame);
  check('a quantum with no channels is zeros in its place, no frame skipped', kept.ok, kept.detail);
  p.port.onmessage({ data: 'stop' });
  check('"stop" ends the processor', feed(2) === false);

  // Control: the same run with the zero-fill taken out of the source posts the dropout as a hole, which the line above would see.
  const broken = TAP_SOURCE.replace('if (inp.length === 0 && this.ch === 0) return true;', 'if (inp.length === 0) return true;');
  const b = loadTap(broken);
  const bp = new b.Registered.cls({ processorOptions: { size: TAP_FRAMES } });
  frame = 0;
  const bfeed = (ch) => { b.scope.currentFrame = frame; bp.process([ch ? quantum(frame, ch) : []], [[new Float32Array(Q)]]); frame += Q; };
  for (let i = 0; i < 24; i++) bfeed(i === 11 ? 0 : 2);
  const bk = dropoutKept(b.posted, 0);
  check('control: a tap that skips the dropout fails the dropout line', broken !== TAP_SOURCE && !bk.ok, bk.detail);
}

// --- the clock -------------------------------------------------------------------------
const SR = 48000;
const CHUNK_MS = (TAP_FRAMES / SR) * 1000;
{
  const c = new TapClock(SR);
  // The context's frame 24000 (0.5 s) was played at performance 10000 ms.
  const map = (frame, jitterMs = 0, ppm = 0) => ({ contextTime: frame / SR, performanceTime: 10000 + ((frame - 24000) / SR) * 1000 * (1 + ppm * 1e-6) + jitterMs });
  const first = c.stamp(24000, TAP_FRAMES, map(24000), 9990);
  check('the first stamp is the mapping\'s', first === 10_000_000 && c.clock === 'mapped', `${first} µs, ${c.clock}`);
  let worst = 0;
  for (let i = 1; i <= 2000; i++) {
    const f = 24000 + i * TAP_FRAMES;
    const jitter = ((i * 7919) % 7) - 3; // −3..+3 ms, no pattern a chunk count shares
    const us = c.stamp(f, TAP_FRAMES, map(f, jitter), 0);
    worst = Math.max(worst, Math.abs(us - Math.round((10000 + i * CHUNK_MS) * 1000)));
  }
  check('a mapping jittering by ±3 ms leaves the stamps counted exactly', worst <= 1, `worst ${worst} µs off the count over 2000 chunks`);

  // Control: the deadband is the module's own constant, so rather than set it to zero
  // the same clock is fed jitter three times as wide, past the deadband. It must walk:
  // a clock that never moved would pass the line above while following nothing.
  const cz = new TapClock(SR);
  cz.stamp(24000, TAP_FRAMES, map(24000), 0);
  let moved = 0;
  for (let i = 1; i <= 2000; i++) {
    const f = 24000 + i * TAP_FRAMES;
    const jitter = (((i * 7919) % 7) - 3) * 3; // ±9 ms: past the deadband, so this clock walks
    const us = cz.stamp(f, TAP_FRAMES, map(f, jitter), 0);
    moved = Math.max(moved, Math.abs(us - Math.round((10000 + i * CHUNK_MS) * 1000)));
  }
  check('control: jitter past the deadband does move the stamps (the line can fail)', moved > 1, `moved up to ${moved} µs`);
}
{
  // A sound card 100 ppm fast against performance.now(), for an hour.
  const c = new TapClock(SR);
  const map = (frame) => ({ contextTime: frame / SR, performanceTime: 5000 + (frame / SR) * 1000 * (1 - 100e-6) });
  const n = Math.round((3600 * SR) / TAP_FRAMES);
  let end = 0, mappedEnd = 0;
  for (let i = 0; i <= n; i++) {
    const f = i * TAP_FRAMES;
    end = c.stamp(f, TAP_FRAMES, map(f), 0);
    mappedEnd = map(f).performanceTime * 1000;
  }
  const off = Math.abs(end - mappedEnd) / 1000;
  check('a sound card 100 ppm off is followed over an hour', off <= 5.2, `${off.toFixed(2)} ms from the mapping after an hour (uncorrected: 360 ms)`);
}
{
  // No mapping for the first chunk: anchored on arrival, 40 ms early; the mapping comes from the second.
  const c = new TapClock(SR);
  const truth = (frame) => 20000 + (frame / SR) * 1000;
  c.stamp(0, TAP_FRAMES, null, truth(0) + CHUNK_MS - 40);
  check('with no mapping the first chunk is anchored on its arrival', c.clock === 'arrival');
  let at10 = null;
  for (let i = 1; i <= Math.round((12 * SR) / TAP_FRAMES); i++) {
    const f = i * TAP_FRAMES;
    const us = c.stamp(f, TAP_FRAMES, { contextTime: f / SR, performanceTime: truth(f) }, 0);
    if (f / SR >= 10 && at10 === null) at10 = Math.abs(us / 1000 - truth(f));
  }
  check('an arrival anchor 40 ms off is walked in within ten seconds', at10 !== null && at10 <= 5.2, `${at10?.toFixed(2)} ms off at 10 s`);
}
{
  // A mapping that jumps back half a second: no stamp at or before the one before it.
  const c = new TapClock(SR);
  let prev = -Infinity, back = 0;
  for (let i = 0; i < 400; i++) {
    const f = i * TAP_FRAMES;
    const jump = i >= 200 ? -500 : 0;
    const us = c.stamp(f, TAP_FRAMES, { contextTime: f / SR, performanceTime: 1000 + (f / SR) * 1000 + jump }, 0);
    if (us <= prev) back++;
    prev = us;
  }
  check('a mapping that jumps back never stamps a chunk before the one before it', back === 0, `${back} stepped back`);
}

// --- the fit ---------------------------------------------------------------------------
/** A made AudioData: planar f32, its samples drawn by `sample(frame, channel)`. */
function madeChunk(rate, channels, frames, first, sample) {
  return {
    sampleRate: rate, numberOfChannels: channels, numberOfFrames: frames,
    copyTo(dst, { planeIndex }) { for (let i = 0; i < frames; i++) dst[i] = sample(first + i, planeIndex); },
  };
}
/** Run a sound through a fit in chunks of `lengths()`, optionally with the old start rule put back. */
function runFit({ inRate, outRate, channels = 2, outChannels = 2, chunks, lengths, skips = () => 0, oldRule = false, sample }) {
  const f = makeAudioFit(inRate, channels, outRate, outChannels);
  let frame = 0, nonFinite = 0, badStart = 0, lowest = Infinity;
  const out = Array.from({ length: outChannels }, () => []);
  for (let c = 0; c < chunks; c++) {
    const len = lengths(c), skip = Math.min(skips(c), len);
    const startPos = f.pos;
    lowest = Math.min(lowest, startPos);
    if (startPos < 1) badStart++;
    const planes = fitChunk(f, madeChunk(inRate, channels, len, frame, sample), skip);
    if (oldRule) f.pos = startPos + planes[0].length * f.step - (len - skip);
    for (let ch = 0; ch < planes.length; ch++) for (const v of planes[ch]) { if (!Number.isFinite(v)) nonFinite++; out[ch].push(v); }
    frame += len;
  }
  return { nonFinite, badStart, lowest, out };
}
{
  // Twenty thousand chunks at four rate pairs, ragged lengths and some skips: never a non-finite sample.
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const tone = (i, ch) => Math.sin(i * (0.031 + 0.007 * ch));
  let nonFinite = 0, badStart = 0, lowest = Infinity, chunks = 0;
  for (const [inRate, outRate] of [[44100, 48000], [48000, 44100], [22050, 48000], [96000, 48000]]) {
    for (const outChannels of [2, 1]) {
      const r = runFit({ inRate, outRate, outChannels, chunks: 2500, sample: tone,
        lengths: (c) => (c % 3 === 0 ? 1024 : c % 3 === 1 ? 128 + Math.floor(rnd() * 1500) : 1115),
        skips: (c) => (c % 97 === 5 ? Math.floor(rnd() * 200) : 0) });
      nonFinite += r.nonFinite; badStart += r.badStart; lowest = Math.min(lowest, r.lowest); chunks += 2500;
    }
  }
  check('the fit never hands the encoder a sample that is not a finite number', nonFinite === 0 && chunks === 20000, `${nonFinite} non-finite in ${chunks} chunks`);
  check('the fit never starts a chunk before its history', badStart === 0 && lowest >= 1, `${badStart} starts under 1, lowest ${lowest}`);
}
{
  // A 1 kHz sine from 44.1 kHz into 48 kHz: every output sample on the true sine at its own time.
  const IN = 44100, OUT = 48000, HZ = 1000;
  const r = runFit({ inRate: IN, outRate: OUT, chunks: 200, lengths: () => 1024, sample: (i) => Math.sin(2 * Math.PI * HZ * i / IN) });
  // Output sample k sits at input position k * step: the first chunk's start, HISTORY, is input frame 0
  // (the two-sample latency is in when a sample can be made, not where it sits).
  let worst = 0;
  const y = r.out[0];
  for (let k = 100; k < y.length; k++) worst = Math.max(worst, Math.abs(y[k] - Math.sin(2 * Math.PI * HZ * (k * IN / OUT) / IN)));
  check('a 1 kHz sine fitted to 48 kHz lands on the true sine', y.length > 200 * 1024 && worst < 5e-4, `${y.length} samples, worst ${worst.toExponential(2)}`);
  const small = runFit({ inRate: IN, outRate: OUT, chunks: 1600, lengths: () => 128, sample: (i) => Math.sin(2 * Math.PI * HZ * i / IN) }).out[0];
  let seam = 0;
  const n = Math.min(y.length, small.length);
  for (let k = 0; k < n; k++) seam = Math.max(seam, Math.abs(y[k] - small[k]));
  check('the same sound in 128-frame chunks gives the same samples (the chunk edge is seamless)', n > 200000 && seam < 1e-5, `${n} compared, worst ${seam.toExponential(2)}`);
}
{
  // Control: the old start rule, `pos + count * step - n`, does start a chunk under 1 and make NaN.
  const r = runFit({ inRate: 44100, outRate: 48000, chunks: 2000, lengths: () => 1024, oldRule: true, sample: (i, ch) => Math.sin(i * (0.01 + ch)) });
  check('control: the old start rule makes NaN, so the line above can see it', r.nonFinite > 0 && r.badStart > 0, `${r.nonFinite} non-finite, ${r.badStart} starts under 1`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
