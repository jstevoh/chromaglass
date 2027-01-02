/*
  The desk check's two loops over every ordered pair of looks (`npm run desk`,
  scripts/desk.mjs), on the machine's cores.

  A look more is two hundred pairs more: 97 looks are 9312 pairs, each faded in
  120 steps for the sag and some 130 for the jumps, and a step blends every
  setting there is. On one core of GitHub's machines that had grown to eleven
  minutes of a run that is allowed thirty-five, and a pull request about the
  sound (which runs this check, because the fade reads the music's cords) was
  cut off nine checks short of its end with nothing red (14z-17, 2027-01-02).

  Nothing measured is less for it: the same pairs, steps, controls and bars.
  Each departing look is one piece of work, a worker takes every fourth, and
  the pieces are added up in the looks' own order, so the first worst pair is
  the same pair and every printed figure the same figure as in one long loop.
  A worker is this same bundle started again: it does its looks and leaves
  here, before desk.mjs's own lines, which import this file first.
*/
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { blendLooks, targetLook, ease, lookFadeStep } from '../src/lib/lookFade.ts';
import { biggestStep, roleCrossingMeasure } from './deskRoleFade.mjs';

/**
 * What the wall shows, roughly: how much dye is on the plate and how hard it
 * is lit. Not the renderer — a stand-in that moves with the things a fade
 * actually changes, so a settings path that dims can be caught without one.
 *
 * Deliberately only the three things that govern how bright the wall is. An
 * earlier version folded in the closeup, on the reasoning that a macro frame
 * shows less plate; that made every fade into a closeup preset look like a
 * 44% dip, when what had actually changed was the framing. A measure that
 * calls a change of subject a loss of light is measuring the wrong thing.
 */
const brightness = (s, dye) => dye * (s.dimmer ?? 1) * (s.saturationBoost ?? 1);

/**
 * Drive a look change and report the stage's brightness each frame.
 *
 * `clearing` is the old path: the plate is wiped, so the dye on it collapses
 * and grows back as the automation re-seeds it. `fading` is the desk's: the
 * dye is never touched, so it stays where it was while the settings travel.
 */
export function drive({ from, to, seconds, clearing }) {
  const FPS = 60;
  const frames = Math.max(1, Math.round(seconds * FPS));
  // The first sample is the stage *before* the change is asked for. Both paths
  // need it or they are not comparable: the clearing path's wipe lands on the
  // very first frame after it, so measured from there it looks like a change
  // that merely starts dark and recovers.
  const out = [brightness(from, 1)];
  let dye = 1;                        // the plate as it stands, normalised
  for (let f = 0; f <= frames; f++) {
    const t = f / frames;
    if (clearing) {
      // Wiped at once, then re-seeded: the plate refills over a few seconds.
      dye = f === 0 ? 0.02 : Math.min(1, dye + 0.012);
      out.push(brightness(to, dye));
    } else {
      out.push(brightness(blendLooks(from, to, t), dye));
    }
  }
  return out;
}

/** The deepest sag below both ends of any fade out of one look. */
function sagFrom(a) {
  const worst = { ratio: Infinity, pair: null };
  const from = targetLook(DEFAULT_SETTINGS, a.settings);
  for (const b of PRESETS) {
    if (a.id === b.id) continue;
    const to = targetLook(from, b.settings);
    const trace = drive({ from, to, seconds: 2, clearing: false });
    // Against the *darker end*, not the start. Some looks are deliberately
    // dimmer than others and the closeup shows half a plate by design —
    // arriving somewhere darker is the operator's choice. What must not
    // happen is the fade dipping below both ends on the way, which is the
    // sag that reads as a flicker.
    const floor = Math.min(trace[0], trace[trace.length - 1]);
    const dip = Math.min(...trace) / floor;
    if (dip < worst.ratio) { worst.ratio = dip; worst.pair = `${a.id} → ${b.id}`; }
  }
  return worst;
}

/** The ticks in the shortest fade the desk offers, one second at 33 ms: the steepest ticks. */
export const N = 30;

/** The biggest single tick of every fade out of one look (desk.mjs, "A look change that does not jump"). */
function jumpsFrom(a) {
  const ticks = Array.from({ length: N + 1 }, (_, i) => i / N);
  const goStep = lookFadeStep(false, true);
  const backStep = lookFadeStep(true, true);     // a Back lays the ring through the same handoff
  const plainStep = lookFadeStep(false);
  /** A step's numbers must be numbers: a NaN compares false against every bar below and reads as a pass. */
  const finite = (v, what) => { if (!Number.isFinite(v)) throw new Error(`${what} read ${v}, not a number`); return v; };

  let patchWorst = 0, patchAt = '', patchShare = 0, shareAt = '', crossWorst = 0, crossAt = '', wholeWorst = 0, wholeAt = '', wholeCords = 0, switched = 0, ringNear = 0, ringAt = '', plainNear = 0, plainAt = '';
  const roleCrossing = roleCrossingMeasure();
  let pairs = 0, endsExact = true, evolveLinear = true, peak = 0;
  const from = targetLook(DEFAULT_SETTINGS, a.settings);
  for (const b of PRESETS) {
    if (a.id === b.id) continue;
    pairs++;
    const to = targetLook(from, b.settings);
    const go = ticks.map(t => goStep(from, to, t, from));
    for (const s of go) if (!Array.isArray(s.sceneMappings)) throw new Error(`${a.id} → ${b.id}: a step's patch list is ${typeof s.sceneMappings}, not a list`);
    for (const s of go) for (const m of s.sceneMappings) finite(m.depth, `a patch depth on ${a.id} → ${b.id}`);
    const w = biggestStep(go.map(s => s.sceneMappings));
    if (w.worst > patchWorst) { patchWorst = w.worst; patchAt = `${a.id} → ${b.id}`; }
    if (w.share > patchShare) { patchShare = w.share; shareAt = `${a.id} → ${b.id}`; }
    if (w.cross > crossWorst) { crossWorst = w.cross; crossAt = `${w.crossKey} on ${a.id} → ${b.id}`; }
    if (w.whole > wholeWorst) { wholeWorst = w.whole; wholeAt = `${w.wholeKey} on ${a.id} → ${b.id}`; }
    if (w.whole > 0.03) wholeCords++;
    roleCrossing.pair(`${a.id} → ${b.id}`, from, to, go, N);
    // What the fade did before: the whole list at the middle.
    const old = ticks.map(t => (ease(t) >= 0.5 ? to : from).sceneMappings);
    switched = Math.max(switched, biggestStep(old).worst);
    // The ring's drawn amount across the tick before the middle and the tick after
    // it. The fade's value is set on a 33 ms timer and holds to the next tick; the
    // handoff swaps on a render frame timed from a clock that started a moment
    // before the fade's, so the frame that swaps draws whichever tick came last,
    // up to a whole tick away from t = 0.5 either side, and the clock's head start
    // plus React's frame of lag can make that a second tick. Two ticks each way are
    // read, in quarter-tick steps. (Half a tick was tried first and passed a pointed
    // V that drew 0.090 at the swap, one tick out.) The Back is read as well as the Go.
    for (let q = -8; q <= 8; q++) {
      const t = 0.5 + q / (4 * N);
      const dip = Math.max(
        finite(Math.abs(goStep(from, to, t, from).phaseAmount), `the Go's amount on ${a.id} → ${b.id}`),
        finite(Math.abs(backStep(from, to, t, from).phaseAmount), `the Back's amount on ${a.id} → ${b.id}`));
      const line = finite(Math.abs(plainStep(from, to, t, from).phaseAmount), `the straight line on ${a.id} → ${b.id}`);
      if (dip > ringNear) { ringNear = dip; ringAt = `${a.id} → ${b.id}`; }
      if (line > plainNear) { plainNear = line; plainAt = `${a.id} → ${b.id}`; }
    }
    const back = ticks.map(t => backStep(from, to, t, from));
    for (const series of [go, back])
      for (let i = 1; i < series.length; i++) peak = Math.max(peak, Math.abs(series[i].phaseAmount - series[i - 1].phaseAmount));
    if (go[N].phaseAmount !== to.phaseAmount || go[N].sceneMappings !== to.sceneMappings) endsExact = false;
    if (go[0].sceneMappings !== from.sceneMappings && JSON.stringify(go[0].sceneMappings) !== JSON.stringify(from.sceneMappings)) endsExact = false;
    // An unattended change (no handoff) keeps its straight line.
    const mid = plainStep(from, to, 0.4, from).phaseAmount;
    if (mid !== blendLooks(from, to, 0.4).phaseAmount) evolveLinear = false;
  }
  return { patchWorst, patchAt, patchShare, shareAt, crossWorst, crossAt, wholeWorst, wholeAt, wholeCords, switched, ringNear, ringAt, plainNear, plainAt, pairs, endsExact, evolveLinear, peak, crossing: roleCrossing.tally() };
}

if (!isMainThread && workerData?.deskPairs) {
  const { w, workers } = workerData.deskPairs;
  PRESETS.forEach((a, i) => { if (i % workers === w) parentPort.postMessage({ i, sag: sagFrom(a), jumps: jumpsFrom(a) }); });
  process.exit(0);
}

/** Both loops over every pair, added up as one loop would have. A look no worker answered for is an error, not a pass. */
export async function overEveryPair() {
  const workers = Math.max(1, Math.min(4, cpus().length));
  const by = [];
  await Promise.all(Array.from({ length: workers }, (_, w) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { deskPairs: { w, workers } } });
    worker.on('message', (m) => { by[m.i] = m; });
    worker.on('error', reject);
    worker.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`worker ${w} exited ${code}`))));
  })));
  const missing = PRESETS.filter((_, i) => !by[i]);
  if (missing.length) throw new Error(`no answer for ${missing.length} looks, e.g. ${missing[0].id}`);

  const sag = { ratio: Infinity, pair: null };
  const all = { crossings: [], pairs: 0, wholeCords: 0, endsExact: true, evolveLinear: true, switched: 0, peak: 0 };
  // Each worst with the pair it was on.
  const worsts = [['patchWorst', 'patchAt'], ['patchShare', 'shareAt'], ['crossWorst', 'crossAt'], ['wholeWorst', 'wholeAt'], ['ringNear', 'ringAt'], ['plainNear', 'plainAt']];
  for (const [v, at] of worsts) { all[v] = 0; all[at] = ''; }
  for (const { sag: s, jumps: j } of by) {
    if (s.ratio < sag.ratio) Object.assign(sag, s);
    for (const [v, at] of worsts) if (j[v] > all[v]) { all[v] = j[v]; all[at] = j[at]; }
    for (const v of ['switched', 'peak']) all[v] = Math.max(all[v], j[v]);
    for (const v of ['pairs', 'wholeCords']) all[v] += j[v];
    for (const v of ['endsExact', 'evolveLinear']) all[v] &&= j[v];
    all.crossings.push(j.crossing);
  }
  return { sag, ...all };
}
