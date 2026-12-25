/**
 * Whether the plate takes its steps evenly, frame to frame, and keeps time
 * (PLAN.md 14aa).
 *
 *   npm run cadence
 *
 * The owner reported the show "a little jittery sometimes". The loop turns
 * time into solver steps with an accumulator, and it read the time from
 * `Date.now()` part way into the frame: whole milliseconds, after a varying
 * amount of work. `src/lib/stepClock.ts` says at length why that stutters on
 * a display whose refresh matches the step: where the remainder sits near a
 * step's edge, the scatter carries it back and forth, a frame with no step
 * and then one with two. This models both loops on the same displays and
 * counts the frames where the liquid stops or doubles.
 *
 * A display here is its refresh, the timestamp a browser hands the frame (a
 * few microseconds either side of the refresh, rounded to the 0.1 ms Chrome
 * coarsens its clocks to), and the frame's work before the old loop read its
 * clock (3.5 ± 1.5 ms, with a long frame now and then that misses a refresh).
 * The old loop reads `floor(refresh time + work)` in milliseconds; the new
 * one is given the refresh's stamp, as the visualizer now gives it
 * (`drawGate.lastDraw`). Seeded, so a run is the same run every time. Where
 * the old loop's remainder sits is a matter of the seed (at exactly 60 Hz it
 * is fixed by where the clock's milliseconds fall: the check-skeptic found 1.4
 * to 48 % over sixty seeds), so its numbers are the median of nine.
 *
 * "Uneven" is the feature, said without reference to either loop: on a display
 * whose refresh is a whole ratio of the step, every on-time run of refreshes
 * one step long (one at 60 Hz, two at 120 Hz with sixty steps) holds exactly
 * one step, and at a multiple each refresh exactly its share. A refresh the
 * page missed is not counted against either loop: nothing can draw a refresh
 * that was not drawn.
 *
 * With the wall up the frames are a mix of two clocks, the laptop's and the
 * projector's, let through one a refresh by the real `DrawGate`
 * (`src/lib/drawGate.ts`); those are drawn here through that gate, at 60 Hz
 * beside a 50, 48, 60, 75 and 120 Hz wall. The first version of the clock
 * reset its time whenever an interval fitted no refresh, and beside a 50 Hz
 * wall the plate ran at 50 steps a second; the check-skeptic found it, and the
 * keeps-time bar on those lines is the reason they are here.
 *
 * Bars:
 *   - the model shows the fault: the old loop's median is uneven on more
 *     than 1 % of the 60 Hz display's runs (the control; a model that could
 *     not make the old loop stutter could not say the new one does not);
 *   - the new clock: no uneven run on any whole-ratio display, missed
 *     refreshes and all;
 *   - it keeps time against the wall clock: steps a second within 0.5 % of the
 *     step rate on every display and every pair of clocks (a 59.94 Hz panel
 *     runs 0.1 % slow by design), missed refreshes caught up;
 *   - a display that is not a whole ratio is never snapped to one;
 *   - the governor changing the step rate, at either parity of the refresh,
 *     costs no frame of two steps;
 *   - at thirty steps on a 60 Hz screen, a GPU that cannot step and redraw
 *     inside one refresh is given the two in two refreshes (47p-7c-2g-4): the
 *     GPU's queue is drawn with a step and a drawing at the Air's measured
 *     cost, and every picture is finished inside the refresh it was asked
 *     for. The control is the order before, where every stepped picture is
 *     late in the same model. The step keeps its place where the two fit,
 *     where there is no second refresh to use, and where nothing is timed.
 *     The rule is handed the cost as the page reads it, low by half a drawing,
 *     and not the model's own sum;
 *   - and the frame loop does what the rule says: the real `makeLoop` with
 *     every part it calls stubbed, so the steps and the drawings are written
 *     down in the order they are sent. One stepping call a frame, every step
 *     owed taken, and the step in front of its drawing for a render and for a
 *     film stepped by the fixed clock, where each frame is its own picture.
 */
import { StepClock } from '../src/lib/stepClock';
import { DrawGate } from '../src/lib/drawGate';
import { stepAfterDraw } from '../src/engine/frame/stepsOwed';
import { stepAfterAsked } from '../src/lib/pinnedSteps';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// A small seeded generator (mulberry32) and a normal from it.
const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** A browser's timestamp: the time, a few microseconds of scatter, rounded to 0.1 ms. */
const stampOf = (t, r) => Math.round((t + normal(r) * 0.004) * 10) / 10;

/**
 * One display for `seconds`: the frames it drew, each with its refresh's stamp
 * (ms), the Date.now() the old loop would have read, and how many refreshes
 * since the frame before (more than one: refreshes the page missed).
 */
function display({ hz, seconds = 120, drop = 0.004, seed = 1 }) {
  const r = rng(seed);
  const P = 1000 / hz;
  const epoch = 1.7e12 + r() * 1000;           // a Date.now() origin with its own fraction of a millisecond
  const frames = [];
  let k = 0;
  const end = Math.floor(seconds * hz);
  while (k < end) {
    const missed = r() < drop ? 1 + Math.floor(r() * 2) : 0;
    k += 1 + missed;
    const work = Math.min(12, Math.max(0.3, 3.5 + normal(r) * 1.5));
    frames.push({ stamp: stampOf(k * P, r), date: Math.floor(epoch + k * P + work), beats: 1 + missed });
  }
  return frames;
}

/** The loop before: Date.now() in seconds, the accumulator, the cap of four. */
function oldLoop(frames, stepS) {
  let acc = 0;
  const out = [];
  for (let i = 1; i < frames.length; i++) {
    const dt = (frames[i].date - frames[i - 1].date) / 1000;
    acc = Math.min(acc + dt, stepS * 4);
    const n = Math.floor(acc / stepS);
    acc -= n * stepS;
    out.push(n);
  }
  return out;
}

/** The loop now: the refresh's stamp, the step clock. */
function newLoop(frames, stepS) {
  const clock = new StepClock();
  const out = [];
  for (let i = 1; i < frames.length; i++) out.push(clock.steps((frames[i].stamp - frames[i - 1].stamp) / 1000, stepS, 4));
  return { out, clock };
}

/**
 * Uneven runs, by the definition above, after the first two seconds (the new
 * clock's warm-up is a dozen frames; the old loop has none, which only
 * flatters it).
 */
function uneven(frames, steps, hz, rate) {
  const per = hz / rate;
  const skip = Math.round(2 * hz);
  let bad = 0, judged = 0;
  if (per >= 0.99) {
    const n = Math.round(per);
    for (let i = skip; i + n <= steps.length; i++) {
      let ok = true, sum = 0;
      for (let j = i; j < i + n; j++) { if (frames[j + 1].beats !== 1) ok = false; sum += steps[j]; }
      if (!ok) continue;
      judged++;
      if (sum !== 1) bad++;
    }
  } else {
    const each = Math.round(1 / per);
    for (let i = skip; i < steps.length; i++) {
      if (frames[i + 1].beats !== 1) continue;
      judged++;
      if (steps[i] !== each) bad++;
    }
  }
  return { bad, judged, share: bad / Math.max(1, judged) };
}

const pct = (v) => `${(100 * v).toFixed(2)} %`;
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const displays = [
  { name: '60 Hz, sixty steps', hz: 60, rate: 60, whole: true },
  { name: '59.94 Hz, sixty steps', hz: 59.94, rate: 60, whole: true },
  { name: '120 Hz (ProMotion), sixty steps', hz: 120, rate: 60, whole: true },
  { name: '119.88 Hz, sixty steps', hz: 119.88, rate: 60, whole: true },
  { name: '60 Hz, thirty steps (the governor halved them)', hz: 60, rate: 30, whole: true },
  { name: '120 Hz, thirty steps', hz: 120, rate: 30, whole: true },
  { name: '30 Hz (a slow wall), sixty steps', hz: 30, rate: 60, whole: true },
  { name: '144 Hz, sixty steps', hz: 144, rate: 60, whole: false },
  { name: '90 Hz, sixty steps', hz: 90, rate: 60, whole: false },
  { name: '61 Hz, sixty steps', hz: 61, rate: 60, whole: false },
  { name: '58.8 Hz, sixty steps', hz: 58.8, rate: 60, whole: false },
];

let oldAt60 = null;
for (const [i, d] of displays.entries()) {
  const stepS = 1 / d.rate;
  const olds = [];
  for (let k = 0; k < 9; k++) {
    const f = display({ hz: d.hz, seconds: 30, seed: 100 * i + k + 1 });
    olds.push(uneven(f, oldLoop(f, stepS), d.hz, d.rate).share);
  }
  const frames = display({ hz: d.hz, seed: 7 + i });
  const { out: after, clock } = newLoop(frames, stepS);
  const seconds = (frames[frames.length - 1].stamp - frames[0].stamp) / 1000;
  const total = after.reduce((s, n) => s + n, 0);
  const owed = seconds * d.rate;
  const ua = uneven(frames, after, d.hz, d.rate);
  const before = median(olds);
  console.log(`  ${d.name}: before ${pct(before)} uneven (median of 9; ${pct(Math.min(...olds))} to ${pct(Math.max(...olds))}), `
    + `after ${pct(ua.share)} (${ua.bad} of ${ua.judged}); ${(total / seconds).toFixed(2)} steps a second, ${clock.locked} frames snapped, ${clock.free} kept`);
  if (d.hz === 60 && d.rate === 60) oldAt60 = before;
  if (d.whole) check(`${d.name}: no uneven run`, ua.bad === 0, `${ua.bad} of ${ua.judged}`);
  check(`${d.name}: keeps time, missed refreshes caught up`, Math.abs(total - owed) <= 0.005 * owed,
    `${total} steps in ${seconds.toFixed(1)} s, ${owed.toFixed(0)} by the wall clock`);
  if (!d.whole) check(`${d.name}: not snapped to a ratio it is not`, clock.locked === 0, `${clock.locked} frames snapped`);
}
check('control: the old loop stutters on a 60 Hz display (median > 1 % uneven)', oldAt60 !== null && oldAt60 > 0.01, oldAt60 === null ? 'not run' : pct(oldAt60));

// The laptop and the wall, two clocks through the real draw gate.
for (const [i, [show, wall]] of [[60, 50], [60, 48], [60, 60], [120, 60], [60, 75]].entries()) {
  const r = rng(500 + i);
  const seconds = 60;
  const events = [];
  const wallPhase = r() * (1000 / wall);
  for (let k = 1; k * (1000 / show) < seconds * 1000; k++) events.push({ source: 'frame', t: k * (1000 / show) });
  for (let k = 1; wallPhase + k * (1000 / wall) < seconds * 1000; k++) events.push({ source: 'ask', t: wallPhase + k * (1000 / wall) });
  for (const e of events) e.stamp = stampOf(e.t, r);
  events.sort((a, b) => a.t - b.t);
  const gate = new DrawGate();
  const clock = new StepClock();
  let last = null, total = 0, drawn = 0, first = null;
  for (const e of events) {
    if (!gate.offer(e.source, e.stamp)) continue;
    drawn++;
    if (last !== null) total += clock.steps((gate.lastDraw - last) / 1000, 1 / 60, 4);
    else first = gate.lastDraw;
    last = gate.lastDraw;
  }
  const span = (last - first) / 1000;
  const owed = span * 60;
  check(`a ${show} Hz show with a ${wall} Hz wall keeps time through the draw gate`, Math.abs(total - owed) <= 0.005 * owed,
    `${(total / span).toFixed(2)} steps a second over ${drawn} frames drawn (${clock.locked} snapped, ${clock.free} kept)`);
}

// A change of step rate mid-show (the governor halving, then restoring) takes no frame of two steps, at either parity.
{
  const frames = display({ hz: 60, seconds: 60, drop: 0, seed: 99 });
  const clock = new StepClock();
  const switches = [400, 801, 1200, 1601, 2000, 2401, 2800, 3201];
  let doubled = 0, rate = 60;
  for (let i = 1; i < frames.length; i++) {
    if (switches.includes(i)) rate = rate === 60 ? 30 : 60;
    const n = clock.steps((frames[i].stamp - frames[i - 1].stamp) / 1000, 1 / rate, 4);
    if (n > 1) doubled++;
  }
  check('the governor changing the step rate costs no doubled frame, at either parity', doubled === 0, `${doubled} frames of two steps over ${switches.length} changes`);
}

// Thirty steps on a 60 Hz screen: which refresh the step and the redraw land in (47p-7c-2g-4).
{
  /**
   * The GPU as one queue, a refresh at a time: `stepMs` a step, `drawMs` a
   * redraw of the plate (due on the first drawing after a step), `blitMs` the
   * kept picture laid again. The step clock says which frames step and `order`
   * whether that frame's step goes in after its drawing. `order` is told
   * what the page would read, the step and half the drawing
   * (`src/lib/gpuPasses.ts`: the drawing runs every other frame). Counts the
   * pictures not finished when the next refresh comes and the refreshes that
   * held both.
   */
  const queue = (order, { stepMs, drawMs, blitMs = 0.4, hz = 60, rate = 30, seconds = 20 }) => {
    const frames = display({ hz, seconds, drop: 0, seed: 7 });
    const clock = new StepClock();
    let free = 0, owed = false, was = false;
    const out = { late: 0, both: 0, drawn: 0 };
    for (let i = 1; i < frames.length; i++) {
      const at = frames[i].stamp;
      const n = clock.steps((at - frames[i - 1].stamp) / 1000, 1 / rate, 4);
      was = order(n, 1 / rate, clock.refreshS, stepMs + drawMs / 2, was);
      const judged = i > 2 * hz;
      free = Math.max(free, at);
      const step = () => { if (n > 0) { free += n * stepMs; owed = true; } };
      if (!was) step();
      const redrew = owed;
      free += owed ? drawMs : blitMs;
      owed = false;
      if (judged) { out.drawn++; if (free > at + 1000 / hz) out.late++; if (redrew && n > 0) out.both++; }
      if (was) step();
    }
    return out;
  };
  // The Air at 384² on Classic, as framecost read it on 2026-12-09 (PLAN 47p-7c-2g-3): 14 ms a step, 8.5 ms a drawing.
  const air = { stepMs: 14, drawMs: 8.5 };
  const before = queue(() => false, air), after = queue(stepAfterDraw, air);
  check('the model shows the fault: stepped then drawn, a step and a redraw past the refresh finish every other picture late',
    before.late > 0.45 * before.drawn, `${before.late} of ${before.drawn} pictures late, ${before.both} refreshes holding both`);
  check('given the two in two refreshes, every picture is finished inside its own', after.late === 0 && after.both === 0,
    `${after.late} of ${after.drawn} late, ${after.both} refreshes holding both`);
  // Only just past the refresh, which is where a rule fed a cost that reads low would miss it.
  for (const [stepMs, drawMs] of [[9, 8.5], [8, 10], [6, 12]]) {
    const was = queue(() => false, { stepMs, drawMs }), now = queue(stepAfterDraw, { stepMs, drawMs });
    check(`a ${stepMs} ms step and a ${drawMs} ms drawing, just past the refresh, are parted too`,
      was.late > 0.45 * was.drawn && now.late === 0 && now.both === 0, `${was.late} late before, ${now.late} after, read as ${stepMs + drawMs / 2} ms`);
  }
  {
    const fast = { stepMs: 5, drawMs: 5, hz: 120, rate: 60 };
    const was = queue(() => false, fast), now = queue(stepAfterDraw, fast);
    check('sixty steps on a 120 Hz screen are the same case, and answered the same way', was.late > 0.45 * was.drawn && now.late === 0 && now.both === 0,
      `5 ms and 5 ms in 8.3: ${was.late} late before, ${now.late} after`);
  }

  const R = 1 / 60, S = 1 / 30;
  check('the step keeps its place where both fit the refresh (the picture would come a refresh later for nothing)',
    !stepAfterDraw(1, S, R, 9, false), '9 ms of a 16.7 ms refresh');
  // The two lines, from both sides, at 60 Hz: over 11.67 ms it parts them, under 10 it puts them back.
  check('the lines sit where they are said to: parted past 11.67 ms, back under 10, and between them as it was',
    !stepAfterDraw(1, S, R, 11.6, false) && stepAfterDraw(1, S, R, 11.7, false) && stepAfterDraw(1, S, R, 10.1, true) && !stepAfterDraw(1, S, R, 9.9, true),
    '11.6 no, 11.7 yes, 10.1 still, 9.9 no');
  check('a second refresh to use is a step at least a refresh and a half long', !stepAfterDraw(1, 1.4 * R, R, 30, false) && stepAfterDraw(1, 1.6 * R, R, 30, false), '1.4 no, 1.6 yes');
  check('at one step a refresh there is no other refresh to use', !stepAfterDraw(1, R, R, 30, false) && !stepAfterDraw(1, 1 / 60, 1 / 30, 30, false), 'sixty on 60 Hz, sixty on 30 Hz');
  check('a frame catching up two steps takes them before it draws', !stepAfterDraw(2, S, R, 30, true), 'two owed');
  check('an unjudged screen, or a GPU nothing times, is left as it was',
    !stepAfterDraw(1, S, 0, 30, false) && !stepAfterDraw(1, S, R, 0, true) && !stepAfterDraw(1, S, R, Number.NaN, true), 'no refresh yet, no timings');
  // The cost reads a few percent either way from frame to frame, and each turn moves one picture by a refresh.
  {
    let was = false, turns = 0;
    for (let i = 0; i < 600; i++) {
      const now = stepAfterDraw(1, S, R, 11.5 * (i % 2 ? 1.06 : 0.94), was);
      if (now !== was) turns++;
      was = now;
    }
    check('a cost that wavers across the line turns the order once, not every frame', turns === 1, `${turns} turns in 600 stepped frames`);
    check('and a look light again gets its step back before the drawing', was && !stepAfterDraw(1, S, R, 9, was), '9 ms after 11.5');
  }
  check('?stepafter= answers for the cost and for nothing else',
    stepAfterDraw(1, S, R, 0, false, true) && !stepAfterDraw(1, S, R, 30, true, false)
      && !stepAfterDraw(1, R, R, 30, true, true) && !stepAfterDraw(2, S, R, 30, true, true), 'untimed 1, over 0, sixty on 60 Hz, two owed');
  check('and it is read off the address only where it is asked',
    stepAfterAsked('') === null && stepAfterAsked('?stepafter=1') === true && stepAfterAsked('?stepafter=0') === false && stepAfterAsked('?stepafter=x') === null,
    'absent null, 1 true, 0 false, x null');
  // A frame with no step has nothing to move, and it must not forget the order the steps are in.
  check('a frame that owes no step keeps the order', stepAfterDraw(0, S, R, 22, true) && !stepAfterDraw(0, S, R, 22, false), 'held true, held false');
}

// The frame loop itself, with every part it calls stubbed (47p-7c-2g-4): what goes to the GPU, in order.
{
  // The solver's modules name WebGPU's flags as they load, and the loop reads the address; Node has neither.
  for (const n of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[n] ??= new Proxy({}, { get: () => 1 });
  globalThis.window ??= { location: { search: '' } };
  const { makeLoop } = await import('../src/engine/frame/loop');
  const { beginFixedClock, endFixedClock } = await import('../src/lib/showClock');
  const no = () => {}, box = (current) => ({ current });
  /** `frames` frames of the loop, owed `steps` in turn, on a GPU that reads `gpuMs` for a frame with a step. */
  const sent = ({ gpuMs, steps = [1, 0], frames = 24, rendering = null, search = '' }) => {
    let log = '', i = 0, owed = 0, taken = 0, twice = 0, calls = 0;
    window.location.search = search;
    const loop = makeLoop({
      framesDrawnRef: box(0), glLostRef: box(false), isDraftRef: box(true), isMouseDownRef: box(false),
      governorRef: box({ stepRate: 30, sample: no, hearCarry: no }), fluidsRef: box([{ syncFromGpu: no, gpu: null }]), renderingRef: box(rendering),
      stepClockRef: box({ refreshS: 1 / 60, late: false }), liquidRingRef: box({ every: 0, lastAt: 0, kept: [], spare: [], busy: [] }),
      canvas: { width: 8, height: 8 }, gpu: { renderer: { gpuFrameMs: (n) => (n === 1 ? gpuMs : 8.5) } },
      faults: { throwFrames: 0, stepDownFrames: 0, stormFrames: 0 }, rearm: no, syncLook: no, releaseHeld: no, magnetFor: no,
      foldFrame: () => ({ currentAudioData: null, patch: {}, patchCtx: {}, patchNow: 0, currentSettings: {} }),
      tickFrame: () => { const n = steps[i++ % steps.length]; owed += n; return { now: i, realDt: 1 / 60, time: i, simSteps: n, sixtieths: n }; },
      drainFrame: no, gridFrame: () => null, chemFrame: no, roomFrame: () => ({}), houseFrame: () => false, macroFrame: () => ({}),
      stepPlate: (n) => { calls++; taken += n; log += n || ''; }, presentFrame: () => { log += 'P'; },
    });
    for (let k = 0; k < frames; k++) { calls = 0; loop(); if (calls !== 1) twice++; log += ' '; }
    return { log: log.trim(), kept: twice === 0 && taken === owed && owed > 0, says: `${taken} of ${owed} steps, ${twice} frames without exactly one stepping call` };
  };
  const is = (name, of, cycle) => {
    const r = sent(of), n = r.log.split(' ').length / cycle.split(' ').length;
    check(name, r.kept && r.log === Array(n).fill(cycle).join(' '), `${r.log.slice(0, 23)}…, ${r.says}`);
  };
  is('the loop sends a step that does not fit after the drawing, and the next frame draws it', { gpuMs: 18.25 }, 'P1 P');
  is('one that fits goes in front of it, as it did', { gpuMs: 9 }, '1P P');
  is('a frame owed two takes both in front, and the frames after it carry on', { gpuMs: 18.25, steps: [1, 0, 1, 0, 2, 0] }, 'P1 P P1 P 2P P');
  is('a render keeps the step in front: each of its frames is a picture', { gpuMs: 18.25, rendering: { stepRate: 30, fps: 60 } }, '1P P');
  is('?stepafter=0 holds the old order on the page, whatever it costs', { gpuMs: 18.25, search: '?stepafter=0' }, '1P P');
  is('and ?stepafter=1 the new one', { gpuMs: 0, search: '?stepafter=1' }, 'P1 P');
  beginFixedClock(60);
  is('a film stepped by the fixed clock keeps it in front, like a render', { gpuMs: 18.25 }, '1P P');
  endFixedClock();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
