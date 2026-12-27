#!/usr/bin/env node
/**
 * The governor and a carry at the substeps' cap (PLAN 53-2), replayed.
 *
 *   npm run carrycap
 *
 * What was reported. The thin gap's carries take as many substeps of 0.4 of a
 * cell as the step's fastest face needs, up to 33 (13.2 cells a step); past
 * that each substep carries more than its share, and past 0.45 of a cell the
 * flux step clamps, so the colour stays behind its liquid. Since the
 * whole-glass press (38w-28), Lava Pop's press asks the cap at 768², where the
 * colour went 30 to 90% as far as its liquid (PLAN 53, stage A). The governor
 * read only frame times. It would climb into 768² on a quiet plate, and the
 * first thing it gives up when frames run slow is half the step rate, which
 * makes each step twice as long and so asks the carries twice the cells.
 *
 * What is held here, on the real governor (src/lib/governor.ts) and its
 * carry watch (src/lib/carryWatch.ts), fed frames as LiquidVisualizer feeds
 * them and readings as the renderer's `carry` hands them (the solver's
 * readback, carryHeard in src/gpu/fluid/reads.ts, which `npm run substeps`
 * holds on the GPU):
 *
 * 1. A capped step at 768² steps the grid down to 512², at once, with the
 *    frames on time, and the step rate stays sixty. Main's governor, fed the
 *    same frames with nothing to hear, stays at 768² (printed, the before).
 * 2. Slow frames at 512² with a press that fits at sixty and would cap at
 *    thirty: the rung goes, not the rate. With no press heard, the same
 *    frames halve the rate first, as before (the control).
 * 3. Frames missing their step with the GPU over budget (the share's verdict,
 *    which only ever gives up the rate): with a press that would cap at
 *    thirty, the grid goes instead.
 * 4. A climb from 512² to 768² is refused while a press heard every half
 *    second would cap there; after the presses stop the peak fades and the
 *    climb comes, within the fade and the climb clock.
 * 5. Off a thin gap (WebGL, or nothing heard) every move is main's: a long
 *    replay of slow, missing and fast stretches fed `hearCarry(null)` makes
 *    the same moves at the same times as one never fed it.
 * 6. The watch's counts: a reading whose sum falls (a layer gone, its Thin
 *    Gap off) is a new baseline, not capped steps; counts that do not rise
 *    move nothing. And a look without Thin Gap after a pressed one (5b) is
 *    governed as main governs it.
 * 7. The wiring: the visualizer hears the renderer's reading before it
 *    samples, the renderer hands every layer's carries, and the kernel
 *    counts both (read from the source, so a line goes red the day one is
 *    cut).
 * 8. The cap is a distance on the plate (PLAN 47p-7c-2w-d). The solver's
 *    most substeps grow with its grid above 384² (`carrySubstepsAt`: 33 up
 *    to 384², 45 on 512², 67 on 768², odd), and the watch's cap on a grid
 *    (`capAt`) is at or under what that many substeps carry, never over
 *    it. And Classic's press, 8 cells a step on 384² at sixty (the
 *    constants' own measure, `npm run presslift`), heard every half second
 *    for a minute from 512² with frames to spare: the governor climbs to
 *    768² and holds it. With the old cap, the same count of cells on every
 *    grid (the reading without `capGrid`), the same presses hold it at
 *    512²: the before, as the owner's MacBook Pro showed it.
 *
 * 9. And the cap is a length of time (PLAN 46e-7e-3). A step at thirty is two
 *    sixtieths, so the same liquid needs twice the substeps; the solver's
 *    most is a sixtieth's times the step's share of one (`carrySubstepsAt(n,
 *    share)`: 67 on 384² at thirty, 89 on 512², odd, sixty's at 120), and
 *    the watch's cap at a rate (`capAt(grid, rate)`, with the reading's
 *    `capRate`) is at or under what that many carry. Then line 2's frames
 *    and press (11 cells a step on 512² at sixty, 22 at thirty) heard with
 *    the cap a length of time: thirty fits it, so the slow frames halve the
 *    rate, as the control does, and the grid is kept. A press that does not
 *    fit a second at sixty's cap (18 cells on 512²) still gives up the rung,
 *    not the rate. And the wiring: the renderer hands `capRate`, the step
 *    takes its cap from its seconds before it chooses its pairs, and the
 *    buffers are made for thirty's most.
 *
 * 11. And the oil's edge (PLAN 53-16r, 38h-16cy-6d). The thin gap's
 *    capillary pull is one semi-implicit step whose curvature is spread for
 *    a sixtieth of a second, so over a thirtieth it overshoots: on the
 *    owner's MacBook Air (Metal, 512², Oil and Water under music, 30 s) the
 *    plate at thirty read 6.67% of itself as mist, held at sixty 1.07%. The
 *    solver says each step whether that pull ran on poured oil
 *    (`carryHeard.edge`, the rate it holds at), the renderer hands it
 *    (`edgeRate`), and the governor does not halve the rate under it
 *    (`CarryWatch.holds`). Held here: missing steps at 512² give up the grid
 *    and keep sixty, where the same frames with no edge heard go to thirty
 *    (the control, and main's answer to both); slow frames give up the rung
 *    and not the rate, by either of the governor's two ways to thirty; a plate already at thirty when the edge is first
 *    heard is back at sixty on the next frame, a grid down; at the last
 *    rung sixty is held with nothing left to give; an edge that dips out
 *    for part of a beat (a cord from the bass to Oil Tension) still holds,
 *    and one gone for longer than `EDGE_HOLD_S` lets the rate go; ambient
 *    mode, which stands at the floor rate by its own rule, makes no move on
 *    the edge; and the wiring, read from the source.
 *
 * Lines 1 to 8 hear the cap as it was before 46e-7e-3, the same a step at
 * every rate (the reading without `capRate`): the rule they hold, the rung
 * goes and not the rate where half the rate would cap, is the governor's
 * for any cap that does not grow with the step's length, and they read as
 * they always did. With the reading the renderer now hands, line 2's and
 * 3's presses fit at thirty, so neither applies to them (line 9).
 *
 * The readings below carry `capGrid` as the renderer hands it, so lines 1
 * to 4 hear the cap that grows with the grid: their presses are the same
 * multiples of the cap on the grids they are judged on as before it grew
 * (1: 30 cells a step on 768², 1.26 of its fit, where it was 20, 1.68 of a
 * flat 13.2's; 2 and 3: 11 on 512², 22 at thirty against 512²'s 15.84; 4:
 * 17 on 512², 25.5 on 768² against its 23.76).
 *
 * Node only (the governor is plain TypeScript), run in the logic shard.
 */
import { readFileSync } from 'node:fs';
import { QualityGovernor, STEP_RATES } from '../src/lib/governor';
import { CarryWatch, CARRY_FIT, PEAK_HALF_S, EDGE_HOLD_S } from '../src/lib/carryWatch';
import { CAP_PACE_RATE } from '../src/gpu/wgsl/fluid/capFace';
import { magnetPeakGrad } from '../src/gpu/fluid/phase';
import { MAGNET_RADIUS, discFieldVec, discGap } from '../src/gpu/wgsl/magnetDisc';
import { MAGNET_BS, MAGNET_E, SPIKE_B_REF } from '../src/gpu/wgsl/spikes';
import { CARRY_COURANT, CARRY_SUBSTEPS, CARRY_PAIRS, CARRY_GRID, CARRY_RATE, carrySubstepsAt, carryPairsFor, carryShareOf } from '../src/gpu/fluid/constants';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const CAP = CARRY_COURANT * CARRY_SUBSTEPS;
// A Mac's laptop ladder (lib/platform.ts, a Retina screen): 768² at two pixels, then 512² at two and at one.
const LADDER = [{ grid: 768, dpr: 2 }, { grid: 512, dpr: 2 }, { grid: 512, dpr: 1 }, { grid: 384, dpr: 1 }, { grid: 256, dpr: 1 }];
const HZ = 60;

/** The speed, in grids a second, at which a face moves `cells` a step on `grid` at `rate` (the solver's `speed`: Courant over N and the step's seconds). */
const speedFor = (cells, grid, rate) => (cells * rate) / grid;

/**
 * Feed `g` frames for `seconds` from `t0`, one a 60 Hz refresh. `frame(t)`
 * gives that frame's interval (s), GPU ms and whether it drew two steps;
 * `reading(t)` the carries' reading or undefined to hear nothing at all.
 */
function run(g, t0, seconds, frame, reading) {
  let t = t0;
  const end = t0 + seconds;
  while (t < end - 1e-9) {
    const f = frame(t);
    t += f.s;
    const r = reading ? reading(t) : undefined;
    if (r !== undefined) g.hearCarry(r);
    g.sample(f.s, 0.5, t, false, f.gpu, f.step ?? f.gpu * 0.7, f.steps ?? 1, false);
  }
  return t;
}
const onTime = () => ({ s: 1 / HZ, gpu: 5 });
// A light plate, whose 768² the climb's cost model allows (workAt): the climb is the carries' to refuse.
const light = () => ({ s: 1 / HZ, gpu: 2 });
const slow = () => ({ s: 0.028, gpu: 14 });
// One frame in five drawn late with the GPU over budget: the share's verdict (governor.ts, MISS_SHARE).
let k = 0;
const missing = () => (++k % 5 === 0 ? { s: 2 / HZ, gpu: 12, steps: 2 } : { s: 1 / HZ, gpu: 12 });

/**
 * A reading as the renderer handed it before 46e-7e-3: counts that only rise,
 * the fastest face's speed, the cap a step at every rate. `perSecond` adds
 * the step rate the cap is a step at, as the renderer hands it now (line 9).
 */
function reader(perSecond = false) {
  const r = { speed: 0, capped: 0, clamped: 0, cap: CAP, capGrid: CARRY_GRID, ...(perSecond ? { capRate: CARRY_RATE } : {}) };
  return r;
}

// 1. A capped step at 768².
{
  const g = new QualityGovernor(LADDER, 0, 0);
  const r = reader();
  let t = run(g, 0, 4, onTime, () => r);
  // A press: six steps at 30 cells a step on 768² (over its cap, 26.4), each counted.
  t = run(g, t, 0.1, onTime, () => { r.speed = speedFor(30, 768, 60); r.capped += 1; r.clamped += 1; return r; });
  const m = g.moveLog.find((x) => x.why === 'carry');
  const main = new QualityGovernor(LADDER, 0, 0);
  run(main, 0, 4.1, onTime);
  check('a capped step at 768² steps the grid down to 512² at once, the step rate kept at sixty (PLAN 53-2)',
    m && g.rung.grid === 512 && g.stepRate === 60 && m.at - 4 < 0.1,
    m ? `moved at ${m.at.toFixed(2)} s to ${g.rung.grid}² at ${g.stepRate} steps a second; main's governor, fed the same frames, stays at ${main.rung.grid}² (moves: ${main.moveLog.length})` : `no move: ${g.rung.grid}² at ${g.stepRate}`);
  // And it does not climb back while the same press keeps coming (every half second at 512²: 30 cells at 768²).
  t = run(g, t, 40, onTime, (u) => { r.speed = (u % 0.5) < 0.05 ? speedFor(30, 768, 60) : 0; return r; });
  check('and stays at 512² for forty seconds of the same press every half second, the frames on time throughout',
    g.rung.grid === 512 && g.stepRate === 60, `${g.rung.grid}² at ${g.stepRate}; peak ${g.carries.peak.toFixed(2)} grids a second, ${g.carries.cellsAt(768, 60).toFixed(1)} cells a step at 768² against ${(CARRY_FIT * g.carries.capAt(768)).toFixed(2)}`);
}

// 2. Slow frames at 512²: the rung, not the rate.
{
  const press = speedFor(11, 512, 60);   // 11 cells a step at 512² and sixty: 22 at thirty, past 512²'s cap (17.6)
  const g = new QualityGovernor(LADDER, 1, 0);
  const r = reader();
  run(g, 0, 3, onTime, () => { r.speed = press; return r; });
  run(g, 3, 3, slow, () => { r.speed = press; return r; });
  const first = g.moveLog[0];
  const ctl = new QualityGovernor(LADDER, 1, 0);
  run(ctl, 0, 3, onTime);
  run(ctl, 3, 3, slow);
  const cFirst = ctl.moveLog[0];
  check('slow frames at 512² with a press that would cap at thirty steps a second give up the rung, not the rate',
    first && first.stepRate === 60 && first.rung > 1,
    first ? `first move ${first.why} to rung ${first.rung} (${LADDER[first.rung].grid}² at ${LADDER[first.rung].dpr}x) at ${first.stepRate} steps` : 'no move');
  check('and with nothing heard the same frames halve the rate first, as main does (the control)',
    cFirst && cFirst.stepRate === 30 && cFirst.rung === 1, cFirst ? `first move ${cFirst.why}: rung ${cFirst.rung} at ${cFirst.stepRate}` : 'no move');
}

// 3. Missing steps with the GPU over budget: the grid, not the rate.
{
  const press = speedFor(11, 512, 60);
  k = 0;
  const g = new QualityGovernor(LADDER, 1, 0);
  const r = reader();
  run(g, 0, 3, onTime, () => { r.speed = press; return r; });
  run(g, 3, 4, missing, () => { r.speed = press; return r; });
  const first = g.moveLog[0];
  k = 0;
  const ctl = new QualityGovernor(LADDER, 1, 0);
  run(ctl, 0, 3, onTime);
  run(ctl, 3, 4, missing);
  const cFirst = ctl.moveLog[0];
  check('frames missing their step at 512², with a press that would cap at thirty, step the grid down and keep sixty',
    first && first.why === 'carry' && first.stepRate === 60 && first.rung > 1 && cFirst && cFirst.why === 'dropping' && cFirst.stepRate === 30,
    `${first ? `${first.why} to rung ${first.rung} at ${first.stepRate}` : 'no move'}; nothing heard: ${cFirst ? `${cFirst.why} to ${cFirst.stepRate} steps` : 'no move'}`);
}

// 4. The climb.
{
  const press = speedFor(17, 512, 60);   // 17 cells at 512²: 25.5 at 768², past its fit (23.76)
  const g = new QualityGovernor(LADDER, 1, 0);
  const r = reader();
  let t = run(g, 0, 60, light, (u) => { r.speed = (u % 0.5) < 0.05 ? press : 0; return r; });
  const held = g.rung.grid === 512;
  const ctl = new QualityGovernor(LADDER, 1, 0);
  run(ctl, 0, 60, light);
  const stoppedAt = t;
  t = run(g, t, 120, light, () => { r.speed = 0; return r; });
  const climb = g.moveLog.find((x) => x.why === 'fast' && LADDER[x.rung].grid === 768);
  // The peak fades by half every PEAK_HALF_S: from 25.5 to the fit's 23.76 takes log2(25.5 / 23.76) halvings, then the climb clock.
  const fade = PEAK_HALF_S * Math.log2((17 * 768 / 512) / (CARRY_FIT * CAP * 768 / CARRY_GRID));
  check('a climb to 768² is refused for a minute of presses that would cap there, and comes once they stop and the peak fades',
    held && climb && climb.at - stoppedAt >= fade - 0.5 && climb.at - stoppedAt <= fade + 8 + 2.5 + 1,
    `${held ? 'held 512²' : `at ${g.rung.grid}²`} through the presses (main's governor climbed to ${ctl.rung.grid}² at ${ctl.moveLog[0]?.at.toFixed(1) ?? '-'} s); climbed ${climb ? `${(climb.at - stoppedAt).toFixed(1)} s after the last press (the fade ${fade.toFixed(1)} s, then the climb clock)` : 'never'}`);
}

// 5. Off a thin gap, every move is main's.
{
  const script = (t) => (t < 10 ? onTime() : t < 20 ? slow() : t < 30 ? missing() : onTime());
  k = 0;
  const a = new QualityGovernor(LADDER, 1, 0);
  run(a, 0, 120, script, () => null);
  k = 0;
  const b = new QualityGovernor(LADDER, 1, 0);
  run(b, 0, 120, script);
  const same = JSON.stringify(a.moveLog) === JSON.stringify(b.moveLog);
  check('off a thin gap (nothing heard, or null) the governor makes main\'s moves: the same rungs, rates and times over two minutes',
    same && a.moveLog.length > 1, `${a.moveLog.length} moves: ${a.moveLog.map((m) => `${m.why}@${m.at.toFixed(1)}`).join(', ')}`);
}

// 5b. A thin gap left after a press: from then on, main's moves.
{
  const press = speedFor(8, 512, 60);
  const script = (t) => (t < 5 ? onTime() : t < 20 ? slow() : onTime());
  k = 0;
  const a = new QualityGovernor(LADDER, 1, 0);
  run(a, 0, 60, script, (t) => (t < 5 ? { speed: press, capped: 0, clamped: 0, cap: CAP } : null));
  k = 0;
  const b = new QualityGovernor(LADDER, 1, 0);
  run(b, 0, 60, script);
  check('a look without Thin Gap after a pressed one is governed as main governs it: the peak goes with the thin gap',
    JSON.stringify(a.moveLog) === JSON.stringify(b.moveLog) && a.moveLog.length > 0 && a.carries.peak === 0,
    `${a.moveLog.map((m) => `${m.why}@${m.at.toFixed(1)}→${m.stepRate}`).join(', ')}; main ${b.moveLog.map((m) => `${m.why}@${m.at.toFixed(1)}→${m.stepRate}`).join(', ')}`);
}

// 6. The watch's counts.
{
  const w = new CarryWatch();
  w.hear({ speed: 1, capped: 5, clamped: 2, cap: CAP }, 0);
  const a = w.takeCapped();
  w.hear({ speed: 1, capped: 5, clamped: 2, cap: CAP }, 0.1);
  const b = w.takeCapped();
  w.hear({ speed: 1, capped: 0, clamped: 0, cap: CAP }, 0.2);
  const c = w.takeCapped();
  w.hear({ speed: 1, capped: 2, clamped: 0, cap: CAP }, 0.3);
  const d = w.takeCapped();
  w.hear({ speed: 1, capped: 9, clamped: 0, cap: CAP }, 0.5);
  const e = w.takeCapped();
  check('the watch counts only what rose: a fall is a layer gone and the new baseline, a repeat is nothing, a rise is what rose',
    a === 5 && b === 0 && c === 0 && d === 2 && e === 7 && w.capped === 14 && w.clamped === 2, `took ${a}, ${b}, ${c}, ${d}, ${e}; ${w.capped} capped, ${w.clamped} clamped in all`);
  const p0 = w.peak;
  w.hear({ speed: 0, capped: 9, clamped: 0, cap: CAP }, 0.5 + PEAK_HALF_S);
  check(`the peak halves in ${PEAK_HALF_S} s with nothing as fast`, Math.abs(w.peak / p0 - 0.5) < 1e-9, `${p0} → ${w.peak}`);
}

// 6b. A governor rebuilt for a new ladder (a wall coming) keeps what it heard.
{
  const g = new QualityGovernor(LADDER, 1, 0);
  g.hearCarry({ speed: 0.3, capped: 12, clamped: 3, cap: CAP });
  g.sample(1 / HZ, 0.5, 1, false, 5, 3.5, 1, false);
  const n = QualityGovernor.carry(g, LADDER, 1, 2);
  n.hearCarry({ speed: 0, capped: 12, clamped: 3, cap: CAP });
  n.sample(1 / HZ, 0.5, 2, false, 5, 3.5, 1, false);
  check('a governor rebuilt for a new ladder keeps the carries\' peak and counts, and hears no old capped step as new',
    n.carries.capped === 12 && n.carries.clamped === 3 && n.carries.peak > 0.29 && n.carries.takeCapped() === 0, `capped ${n.carries.capped}, clamped ${n.carries.clamped}, peak ${n.carries.peak.toFixed(3)}`);
}

// 7. The wiring, from the source. The governor's sample moved with the frame loop to
// src/engine/frame/loop.ts (PLAN 50c-7d-9), comments and all, so the distance below is
// measured on the same lines it always was.
{
  const viz = readFileSync('src/engine/frame/loop.ts', 'utf8');
  const hear = viz.indexOf('governorRef.current.hearCarry(gpu.renderer?.carry?.());');
  const sample = viz.indexOf('governorRef.current.sample(', hear);
  const start = readFileSync('src/engine/start.ts', 'utf8');
  const carryTs = readFileSync('src/gpu/wgsl/fluid/carry.ts', 'utf8');
  const step = readFileSync('src/gpu/fluid.ts', 'utf8');
  const passes = readFileSync('src/gpu/fluid/passes.ts', 'utf8');
  const fields = readFileSync('src/gpu/fluid/fields.ts', 'utf8');
  check('the visualizer hears the carries before it samples, the renderer hands every layer\'s, the step asks and hears the readback, and carryPlan counts both',
    hear > 0 && sample > hear && sample - hear < 1200 && /carry: \(\) => carryOf\(fluidsRef\.current\)/.test(start)
      && /this\.askCarry\(enc, p\.magnetSeconds\);[^]{0,200}this\.submit\(enc\);[^]{0,80}this\.hearCarry\(\);/.test(step)
      && carryTs.includes('sub[3] += select(0.0, 1.0, ceil(c / A.a.x) > A.b.y);') && carryTs.includes('sub[4] += select(0.0, 1.0, c > A.b.x * A.b.y);'),
    `hear at ${hear}, sample ${sample - hear} characters after`);
  /*
    And the grid's cap reaches the GPU and the governor (PLAN 47p-7c-2w-d):
    the reading hands the floor's cap with the grid it grows from, the plan
    is told this solver's most substeps and pairs, and the pairs' indirect
    buffer is sized for them (a buffer sized for 33 with a plan of 67 would
    write past its end; one plan of 33 on 768² would cap the press again).
  */
  check('the renderer\'s reading carries the grid the cap grows from, the carry plan takes this solver\'s substeps and pairs, and its buffer is sized for them',
    /cap: CARRY_COURANT \* CARRY_SUBSTEPS, capGrid: CARRY_GRID/.test(start)
      // The plan's dispatch is fields.ts's runCarryPlan since PLAN 47p-7c-2w-d-3, its last number the rest gap it reads the fastest face's gap against.
      // A.b.y the step's own most since PLAN 46e-7e-3 (capNow, a sixtieth's times the step's share; line 9), A.b.z the pairs the buffers hold.
      && fields.includes("[CARRY_COURANT, this.substepsNow, Math.ceil(this.N / 8), this.pairsNow, CARRY_CLAMP, this.capNow, this.substepPairs, REST_GAP]")
      && passes.includes('this.runCarryPlan(pass);')
      && carryTs.includes('let at = 3u * u32(A.b.z);') && carryTs.includes('sub[5] += select(0.0, 1.0, ceil(c / A.a.x) > A.a.y);')
      && /this\.choosePairs\(\);/.test(step)
      && fields.includes("label: 'carry pairs', size: 12 * (this.substepPairs + 1)")
      && !/CARRY_PAIRS|CARRY_SUBSTEPS/.test(passes + fields),
    'a solver that still plans 33 substeps on every grid, or a reading that hands no capGrid');
}

// 8. The cap as a distance on the plate (PLAN 47p-7c-2w-d).
{
  const w = new CarryWatch();
  w.hear({ speed: 0, capped: 0, clamped: 0, cap: CAP, capGrid: CARRY_GRID }, 0);
  const rows = [];
  let ok = true;
  for (let g = 64; g <= 1536; g += 32) {
    const n = carrySubstepsAt(g);
    const carried = CARRY_COURANT * n;
    // Odd, never under 33, at or over the watch's cap and within one pair of it, the same cells a grid above 384².
    if (n % 2 !== 1 || n < CARRY_SUBSTEPS || carried + 1e-9 < w.capAt(g) || carried - w.capAt(g) > 2 * CARRY_COURANT + 1e-9 || (g <= CARRY_GRID && n !== CARRY_SUBSTEPS)) ok = false;
    if ([256, 384, 512, 768, 1024].includes(g)) rows.push(`${g}² ${n} (${carried.toFixed(1)} cells, watch ${w.capAt(g).toFixed(1)})`);
  }
  /*
    And what a step encodes of them (carryPairsFor): main's 16 pairs while
    the carries ask no more than three quarters of them, so a quiet step's
    dispatches are main's (`npm run encode`); twice the need above that, up
    to the grid's most; and never more than 16 on 384² and below.
  */
  const P = (pk, g) => carryPairsFor(pk, (carrySubstepsAt(g) - 1) / 2);
  const enc = [[0, 768, CARRY_PAIRS], [12, 768, CARRY_PAIRS], [13, 768, 26], [20, 768, 33], [40, 768, 33], [13, 512, 22], [20, 384, CARRY_PAIRS], [40, 256, CARRY_PAIRS]];
  const encBad = enc.filter(([pk, g, want]) => P(pk, g) !== want);
  check('a step encodes main\'s 16 pairs until the carries ask over 12, then twice what they ask, up to the grid\'s most (16 on 384² and below)',
    !encBad.length, encBad.length ? encBad.map(([pk, g, want]) => `peak ${pk} on ${g}²: ${P(pk, g)}, want ${want}`).join('; ') : enc.map(([pk, g]) => `${pk}@${g}²→${P(pk, g)}`).join(', '));
  check('the most substeps grow with the grid above 384², odd, and the watch\'s cap is at or under what they carry, within a pair',
    ok && carrySubstepsAt(768) === 67 && carrySubstepsAt(512) === 45, rows.join('; '));

  // Classic's press, 8 cells a step on 384² at sixty, every half second for a minute, from 512² with frames to spare.
  const classic = speedFor(8, 384, 60);
  const pressing = (g, flat) => {
    const r = { speed: 0, capped: 0, clamped: 0, cap: CAP, ...(flat ? {} : { capGrid: CARRY_GRID }) };
    return run(g, 0, 60, light, (u) => { r.speed = (u % 0.5) < 0.05 ? classic : 0; return r; });
  };
  const g = new QualityGovernor(LADDER, 1, 0);
  pressing(g, false);
  const up = g.moveLog.find((x) => LADDER[x.rung].grid === 768);
  const flat = new QualityGovernor(LADDER, 1, 0);
  pressing(flat, true);
  check('Classic\'s press (8 cells a step on 384²) heard for a minute: the governor climbs to 768² and holds it; with the flat cap it is held at 512² (the before)',
    up && g.rung.grid === 768 && !g.moveLog.some((x) => x.why === 'carry') && flat.rung.grid === 512,
    `climbed ${up ? `at ${up.at.toFixed(1)} s` : 'never'}, ends ${g.rung.grid}²; ${g.carries.cellsAt(768, 60).toFixed(1)} cells a step on 768² against ${(CARRY_FIT * g.carries.capAt(768)).toFixed(2)}; flat cap ends ${flat.rung.grid}² (${(CARRY_FIT * CAP).toFixed(2)})`);
}

// 9. The cap as a length of time (PLAN 46e-7e-3).
{
  const w = new CarryWatch();
  w.hear({ speed: 0, capped: 0, clamped: 0, cap: CAP, capGrid: CARRY_GRID, capRate: CARRY_RATE }, 0);
  const rows = [];
  let ok = true;
  for (let g = 64; g <= 1536; g += 32) {
    const n60 = carrySubstepsAt(g), n30 = carrySubstepsAt(g, carryShareOf(1 / 30)), n120 = carrySubstepsAt(g, carryShareOf(1 / 120));
    // Thirty's odd, never more than twice sixty's and one (each rounds up to odd on its own: thirty's can be up to three under twice sixty's, or one over), at or over the watch's cap at thirty and within a pair of it; 120's sixty's.
    const c30 = CARRY_COURANT * n30;
    if (n30 % 2 !== 1 || n30 > 2 * n60 + 1 || c30 + 1e-9 < w.capAt(g, 30) || c30 - w.capAt(g, 30) > 2 * CARRY_COURANT + 1e-9 || n120 !== n60
      || Math.abs(w.capAt(g, 30) - 2 * w.capAt(g, 60)) > 1e-9 || w.capAt(g, 120) !== w.capAt(g, 60) || w.capAt(g, 20) !== w.capAt(g, 30)) ok = false;
    if ([256, 384, 512, 768, 1024].includes(g)) rows.push(`${g}² ${n60}/${n30} (watch ${w.capAt(g, 60).toFixed(1)}/${w.capAt(g, 30).toFixed(1)})`);
  }
  check('the most substeps are a sixtieth\'s times the step\'s share: twice at thirty (to an odd count), sixty\'s at 120, and the watch\'s cap at a rate at or under what they carry, within a pair',
    ok && carrySubstepsAt(384, 2) === 67 && carrySubstepsAt(512, 2) === 89 && carryShareOf(undefined) === 1 && carryShareOf(1 / 20) === 2, `sixty/thirty: ${rows.join('; ')}`);

  // Line 2's frames and press, the cap a length of time: thirty fits it, so the rate goes first, as the control's.
  const slowAt = (cells, perSecond) => {
    const g = new QualityGovernor(LADDER, 1, 0);
    const r = reader(perSecond);
    run(g, 0, 3, onTime, () => { r.speed = speedFor(cells, 512, 60); return r; });
    run(g, 3, 3, slow, () => { r.speed = speedFor(cells, 512, 60); return r; });
    return g.moveLog[0];
  };
  const fit = slowAt(11, true), over = slowAt(18, true), before = slowAt(11, false);
  const say = (m) => m ? `${m.why} to rung ${m.rung} (${LADDER[m.rung].grid}²) at ${m.stepRate}` : 'no move';
  check('slow frames at 512² with a press that fits a second at sixty\'s cap (11 cells a step, 22 at thirty) halve the rate and keep the grid; one that does not (18) gives up the rung, not the rate',
    fit && fit.stepRate === 30 && fit.rung === 1 && over && over.stepRate === 60 && over.rung > 1 && before && before.stepRate === 60 && before.rung > 1,
    `11 cells: ${say(fit)}; 18 cells: ${say(over)}; 11 with the cap a step (before 46e-7e-3): ${say(before)}`);

  const start = readFileSync('src/engine/start.ts', 'utf8');
  const step = readFileSync('src/gpu/fluid.ts', 'utf8');
  const core = readFileSync('src/gpu/fluid/core.ts', 'utf8');
  const reads = readFileSync('src/gpu/fluid/reads.ts', 'utf8');
  const fields = readFileSync('src/gpu/fluid/fields.ts', 'utf8');
  check('the renderer hands the cap\'s rate, the step takes its cap from its seconds before it chooses its pairs, and the buffers are made for thirty\'s most',
    /capGrid: CARRY_GRID, capRate: CARRY_RATE/.test(start)
      && /this\.stepCap\(p\.magnetSeconds\);\s*this\.choosePairs\(\);/.test(step)
      && core.includes('this.capNow = carrySubstepsAt(this.N, carryShareOf(seconds));')
      && core.includes('this.substepMost = carrySubstepsAt(physicalSize, CARRY_SHARE_MOST);') && core.includes('this.substepPairs = (this.substepMost - 1) / 2;')
      && reads.includes('carryPairsFor(this.pairsPeak, (this.capNow - 1) / 2)')
      && fields.includes("label: 'phase substeps', size: 12 * this.substepMost"),
    'a reading with no capRate, a step that plans against a sixtieth\'s cap at thirty, or a buffer sized for sixty');
  // 10. The magnet's own speed (PLAN 29c-5): the peak slope `phaseForce` can ask of a magnet, found by the
  // solver's coarse scan and three halvings, against a scan ten times finer (a step of 0.0001 of the plate,
  // the same central difference over one cell). It was first measured in a scratch script that was removed
  // after the run; this is that measure kept, so the cap that sets `handSubs` can be checked again. The
  // slope has to agree to a twentieth of a percent, since a peak missed low lets a fast magnet ask more
  // cells a step than the substeps carry, and several magnets must bound each of their own peaks.
  const peakDense = (strength, height, r, n) => {
    const eps = 1 / Math.max(1, n);
    const bAt = (rho) => { const v = discFieldVec(rho, height, r); return (strength * Math.hypot(v[0], v[1])) / SPIKE_B_REF; };
    const psi = (b) => (MAGNET_E * b * b) / (1 + b / MAGNET_BS);
    let best = 0;
    for (let rho = 0; rho <= Math.min(0.5, r + 5 * discGap(height)); rho += 0.0001) {
      const rp = rho + eps, rm = Math.max(0, rho - eps);
      best = Math.max(best, Math.abs(psi(bAt(rp)) - psi(bAt(rm))) / (rp - rm));
    }
    return best;
  };
  const cases = [[1, 0.5, 384], [2, 0.3, 768], [0.6, 0.8, 512]];
  const errs = cases.map(([st, ht, n]) => {
    const asked = magnetPeakGrad([{ strength: st, height: ht }], MAGNET_RADIUS, n);
    const dense = peakDense(st, ht, MAGNET_RADIUS, n);
    return Math.abs(asked - dense) / dense;
  });
  const one = magnetPeakGrad([{ strength: 1, height: 0.5 }], MAGNET_RADIUS, 384);
  const two = magnetPeakGrad([{ strength: 1, height: 0.5 }, { strength: 2, height: 0.3 }], MAGNET_RADIUS, 384);
  const solo2 = magnetPeakGrad([{ strength: 2, height: 0.3 }], MAGNET_RADIUS, 384);
  check('the magnet\'s peak slope agrees with a dense scan to a twentieth of a percent on three magnets, and two magnets together bound either alone',
    errs.every((e) => e < 5e-4) && two >= one && two >= solo2 && magnetPeakGrad([], MAGNET_RADIUS, 384) === 0,
    `error ${errs.map((e) => (e * 100).toFixed(4) + '%').join(', ')}; two ${two.toFixed(3)} against ${one.toFixed(3)} and ${solo2.toFixed(3)}`);

}

// 11. The oil's edge (PLAN 53-16r): the rate is not halved under what it holds at.
{
  const say = (m) => m ? `${m.why} to ${LADDER[m.rung].grid}² at ${LADDER[m.rung].dpr}x, ${m.stepRate} steps, at ${m.at.toFixed(1)} s` : 'no move';
  // A still plate of poured oil: nothing fast, so the carries' own rule (lines 1 to 9) has nothing to say, only the edge.
  const oil = (on = true) => ({ ...reader(true), edgeRate: on ? CAP_PACE_RATE : 0 });

  // Missing steps at 512², the share's verdict, which with nothing heard only ever gives up the rate.
  k = 0;
  const g = new QualityGovernor(LADDER, 1, 0);
  run(g, 0, 3, onTime, () => oil());
  run(g, 3, 4, missing, () => oil());
  const first = g.moveLog[0];
  k = 0;
  const ctl = new QualityGovernor(LADDER, 1, 0);
  run(ctl, 0, 3, onTime, () => oil(false));
  run(ctl, 3, 4, missing, () => oil(false));
  const cFirst = ctl.moveLog[0];
  check('frames missing their step at 512² with an oil edge on the plate give up the grid and keep sixty; with no edge heard the same frames go to thirty (the control, and the plate before)',
    first && first.why === 'edge' && first.stepRate === 60 && LADDER[first.rung].grid === 384 && !g.moveLog.some((m) => m.stepRate < 60)
      && cFirst && cFirst.why === 'dropping' && cFirst.stepRate === 30 && cFirst.rung === 1,
    `edge: ${say(first)}; none: ${say(cFirst)}`);

  // Slow frames: the rate was the first thing given, as free; under an edge the rung goes.
  const s1 = new QualityGovernor(LADDER, 1, 0);
  run(s1, 0, 3, onTime, () => oil());
  run(s1, 3, 3, slow, () => oil());
  const s0 = new QualityGovernor(LADDER, 1, 0);
  run(s0, 0, 3, onTime, () => oil(false));
  run(s0, 3, 3, slow, () => oil(false));
  check('slow frames at 512² with an oil edge give up the rung, not the rate; with none they halve the rate first (the control)',
    s1.moveLog[0] && s1.moveLog[0].stepRate === 60 && s1.moveLog[0].rung > 1 && !s1.moveLog.some((m) => m.stepRate < 60)
      && s0.moveLog[0] && s0.moveLog[0].stepRate === 30 && s0.moveLog[0].rung === 1,
    `edge: ${say(s1.moveLog[0])}; none: ${say(s0.moveLog[0])}`);

  // And slow frames with the GPU under its budget, no step missed by its count (a fill-bound plate): the governor's other
  // way to thirty, "the step rate first, because it is free". Under an edge it is not, and the next rung goes.
  const idle = () => ({ s: 0.028, gpu: 5 });
  const f1 = new QualityGovernor(LADDER, 1, 0);
  run(f1, 0, 3, onTime, () => oil());
  run(f1, 3, 3, idle, () => oil());
  const f0 = new QualityGovernor(LADDER, 1, 0);
  run(f0, 0, 3, onTime, () => oil(false));
  run(f0, 3, 3, idle, () => oil(false));
  check('slow frames with the GPU under budget (the "rate first, it is free" rule) with an oil edge give up the next rung and keep sixty; with none they halve the rate (the control)',
    f1.moveLog[0] && f1.moveLog[0].why === 'slow' && f1.moveLog[0].stepRate === 60 && f1.moveLog[0].rung === 2 && !f1.moveLog.some((m) => m.stepRate < 60)
      && f0.moveLog[0] && f0.moveLog[0].why === 'slow' && f0.moveLog[0].stepRate === 30 && f0.moveLog[0].rung === 1,
    `edge: ${say(f1.moveLog[0])}; none: ${say(f0.moveLog[0])}`);

  // Oil poured on a plate that had already given the rate up.
  k = 0;
  const late = new QualityGovernor(LADDER, 1, 0);
  let t = run(late, 0, 3, onTime, () => oil(false));
  t = run(late, t, 4, missing, () => oil(false));
  const was = { rate: late.stepRate, grid: late.rung.grid, moves: late.moveLog.length };
  const poured = t;
  t = run(late, t, 2 / HZ, onTime, () => oil());
  const back = late.moveLog[was.moves];
  check('a plate at thirty when oil is poured is back at sixty within two frames, a grid down',
    was.rate === 30 && was.grid === 512 && back && back.why === 'edge' && back.stepRate === 60 && LADDER[back.rung].grid === 384 && back.at - poured < 2.5 / HZ,
    `was ${was.grid}² at ${was.rate}; ${say(back)}, ${back ? ((back.at - poured) * 1000).toFixed(0) : '?'} ms after the pour`);

  // The last rung: nothing smaller to give, and thirty is still refused.
  k = 0;
  const last = new QualityGovernor(LADDER, LADDER.length - 1, 0);
  run(last, 0, 3, onTime, () => oil());
  run(last, 3, 20, missing, () => oil());
  k = 0;
  const lastCtl = new QualityGovernor(LADDER, LADDER.length - 1, 0);
  run(lastCtl, 0, 3, onTime, () => oil(false));
  run(lastCtl, 3, 20, missing, () => oil(false));
  check('at the last rung, twenty seconds of missed steps with an oil edge hold sixty; with none the rate goes (the control)',
    last.stepRate === 60 && last.moveLog.length === 0 && lastCtl.stepRate === 30,
    `edge: ${last.rung.grid}² at ${last.stepRate}, ${last.moveLog.length} moves; none: ${lastCtl.rung.grid}² at ${lastCtl.stepRate}`);

  // An edge that dips out between beats, and one that is gone.
  const w = new CarryWatch();
  w.hear(oil(), 0);
  w.hear(oil(false), EDGE_HOLD_S - 0.1);
  const dipped = w.holds(30);
  w.hear(oil(false), EDGE_HOLD_S + 0.1);
  const gone = w.holds(30);
  const off = new CarryWatch();
  off.hear(oil(), 0);
  off.hear(null, 0.1);
  k = 0;
  const beat = new QualityGovernor(LADDER, LADDER.length - 1, 0);
  // Two seconds in every three with the pull at nothing: under the hold, so thirty stays refused throughout.
  run(beat, 0, 3, onTime, () => oil());
  run(beat, 3, 20, missing, (u) => oil(u % 3 < 1));
  check(`an edge last heard ${(EDGE_HOLD_S - 0.1).toFixed(1)} s ago still holds the rate and one ${(EDGE_HOLD_S + 0.1).toFixed(1)} s ago does not; off a thin gap (nothing to hear) nothing is held; a pull that is off two seconds in three never lets thirty in`,
    !dipped && gone && w.holds(60) && off.holds(30) && new CarryWatch().holds(30) && beat.stepRate === 60 && !beat.moveLog.some((m) => m.stepRate < 60),
    `holds thirty: ${dipped} then ${gone}; after a null reading ${off.holds(30)}; the dipping edge ended at ${beat.stepRate} steps`);

  // Ambient mode stands at the floor rate by its own rule; the edge must not walk its grid down, frame after frame, for that.
  const amb = new QualityGovernor(LADDER, 1, 0);
  amb.setAmbient(true);
  run(amb, 0, 10, onTime, () => oil());
  check('ambient mode with an oil edge makes no move on it (its thirty is its own rule, not a rate given up)',
    amb.moveLog.length === 0 && amb.rung.grid === 512 && amb.stepRate === 30, `${amb.moveLog.length} moves, ${amb.rung.grid}² at ${amb.stepRate}`);

  const passes = readFileSync('src/gpu/fluid/passes.ts', 'utf8');
  const reads = readFileSync('src/gpu/fluid/reads.ts', 'utf8');
  const start = readFileSync('src/engine/start.ts', 'utf8');
  check('the wiring: the pull says each step that it ran on poured oil, the reads hand it with the carries, the renderer hands every layer\'s, and it is a rate the governor has',
    passes.includes('this.edgeLaid = this.mixLive ? CAP_PACE_RATE : 0;')
      && /this\.carryHeard\.edge = this\.edgeLaid;\s*this\.edgeLaid = 0;/.test(reads)
      && start.includes('carryNow.edgeRate = Math.max(carryNow.edgeRate ?? 0, h.edge);') && /carryNow\.where = null; carryNow\.edgeRate = 0;/.test(start)
      && STEP_RATES.includes(CAP_PACE_RATE) && STEP_RATES[STEP_RATES.length - 1] < CAP_PACE_RATE,
    `the edge holds at ${CAP_PACE_RATE}, the floor is ${STEP_RATES[STEP_RATES.length - 1]}`);
}

console.log(`  the cap ${CAP.toFixed(1)} cells a step up to ${CARRY_GRID}², in proportion above it, a move taken under ${CARRY_FIT} of it; rates ${STEP_RATES.join('/')}`);
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
