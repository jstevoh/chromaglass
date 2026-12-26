#!/usr/bin/env node
/**
 * `npm run glassfast`: the clock glass's step, made cheap, lays what it laid
 * (PLAN 47p-7c-2, lib/glassPress.ts).
 *
 * What was reported: Classic and Chemical Clock miss refreshes. On the Air,
 * at a pinned 384² grid and 30 steps a second, Classic with Beat Squeeze
 * missed 625 and 710 refreshes a minute in two runs, and none and 108 with
 * the squeeze off (`npm run framecost`, the runs in PLAN 47p-7c-2); the CPU's
 * step went from 1.0 to 4.4 ms with it on. Classic's squeeze is the clock
 * glass pressed whole (kickGlass), and its step visited every cell of the
 * 192² grid (the glass reaches 96 cells about its kick), working at each one,
 * for each live kick, the kick's depth share (a cosine, the same for every
 * cell) and its bowl (three clamped quadratics, the same for the kick's whole
 * life). Now the share is worked once a step and the bowl once for each set
 * of radii. (The misses turned out not to be this: alternated Air runs
 * afterwards missed none with the squeeze on, before and after, and 556 a
 * minute with it off, PLAN 47p-7c-2f. The step stays cheaper all the same.)
 *
 * Asked here, in node, against the step as it was, written out below from
 * the code before the change (the reference: the same loop, the share and the
 * bowl worked per cell). One line of that reference has changed since, and
 * the reference follows it (PLAN 59-57m): the step used to work out, cell by
 * cell, how much of its dent the plate's spring would take back, and now it
 * lays the dent alone and the solver keeps the spring, because only the
 * solver knows the gap the spring is really pushing on. So a step that is
 * given a spring must lay exactly what it lays without one, and the runs
 * below with a spring ask that it is ignored, not how it is shared out.
 *
 *   1. Bit for bit. Over 900 steps at 30 a second, kicks twice a second at
 *      shifting centres (some hanging off the grid's edge, some overlapping
 *      the last one's release, once with other discs of the same reach, so
 *      the kept bowls cannot be mixed up), on a flat plate and a bowed one, with the
 *      spring off and given, and with one disc as well as three: every cell of
 *      the gap laid, each step, equal to the reference's, and the counts
 *      (laid, closed, opened, deepest, cells) equal.
 *   2. Cheaper. The mean step over the same run against the reference's,
 *      the two alternated five times in this process so the machine's own
 *      drift falls on both: at most 0.8 of it (measured 0.45-0.6 in the cloud,
 *      1.8 ms down to 0.85 a step).
 *
 * Where kicks overlap, both steps combine them by the same rule, the film's
 * 1/h² (filmPress, filmDepth: PLAN 47p-7c-2w-d-3c), so what is asked here is
 * still only that the kept share and bowl lay what working them at every cell
 * lays; that rule itself is `npm run glassfilm`'s.
 *
 * The physics is not asked again here. What the glass does to a plate is
 * `npm run clockglass`'s and `npm run sheet`'s, and what the plate's spring
 * does to the glass is `npm run glassload`'s.
 */
import { GlassPress, filmDepth, filmPress, glassDepth, glassDepthShare } from '../src/lib/glassPress.ts';
import { GAP_FLOOR, plateRest } from '../src/lib/sheet.ts';
import { KICK_HOLD, KICK_RELEASE } from '../src/lib/squish.ts';

/** The clock glass's step before PLAN 47p-7c-2, kept here as the reference: the share and the bowl worked at every cell. */
class Reference {
  kicks = []; held = null; heldL = 0; bi0 = 1; bi1 = 0; bj0 = 1; bj1 = 0;
  rest = null; restKey = '';
  laid = 0; closed = 0; opened = 0; deepest = 0;
  get live() { return this.kicks.length > 0 || this.bi0 <= this.bi1; }
  press(L, x, y, radii, depth, down = KICK_HOLD) {
    const rs = radii.map((r) => Math.max(1, Math.round(r)));
    this.kicks.push({ x: Math.round(x), y: Math.round(y), radii: rs, reach: Math.max(...rs), depth, down, age: 0 });
  }
  restFor(L, curve) {
    const key = `${L} ${curve}`;
    if (key === this.restKey) return;
    this.restKey = key; this.rest = new Float32Array(L * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const r = plateRest((i + 0.5) / L, (j + 0.5) / L, curve);
      this.rest[i + j * L] = r;
    }
  }
  step(L, dt, spring, out, curve) {
    if (!this.live) return 0;
    if (!this.held || this.heldL !== L) { this.held = new Float32Array(L * L); this.heldL = L; this.bi0 = 1; this.bi1 = 0; this.bj0 = 1; this.bj1 = 0; }
    this.restFor(L, curve);
    const held = this.held, rest = this.rest;
    let i0 = this.bi0, i1 = this.bi1, j0 = this.bj0, j1 = this.bj1;
    for (const k of this.kicks) {
      k.age += dt;
      const R = k.reach;
      i0 = Math.min(i0 > i1 ? L : i0, Math.max(0, k.x - R)); i1 = Math.max(i1, Math.min(L - 1, k.x + R));
      j0 = Math.min(j0 > j1 ? L : j0, Math.max(0, k.y - R)); j1 = Math.max(j1, Math.min(L - 1, k.y + R));
    }
    let cells = 0, laid = 0, closed = 0, opened = 0, n0 = L, n1 = -1, m0 = L, m1 = -1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const idx = i + j * L;
      let t = 0, pressing = 0, film = 0;
      for (const k of this.kicks) {
        const share = glassDepthShare(k.age, k.down);
        if (share <= 0) continue;
        const dx = i - k.x, dy = j - k.y, d2 = dx * dx + dy * dy;
        let s = 0;
        for (const r of k.radii) { const q = 1 - d2 / (r * r); if (q > 0) s += q * q; }
        const tk = k.depth * share * s / k.radii.length;
        if (!(tk > 0)) continue;
        // Overlapping kicks meet in the film's 1/h² (PLAN 47p-7c-2w-d-3c), the rule both steps share.
        if (pressing === 0) t = tk;
        else { if (pressing === 1) film = filmPress(rest[idx], t); film += filmPress(rest[idx], tk); }
        pressing++;
      }
      if (pressing > 1) t = filmDepth(rest[idx], film);
      const room = rest[idx] - GAP_FLOOR;
      if (t > room) t = room;
      const change = t - held[idx];
      if (change !== 0) { out[idx] -= change; laid -= change; if (change > 0) closed += change; else opened -= change; cells++; }
      held[idx] = t; // the plate's own spring keeps the dent since PLAN 59-57m; the step has no share of it to work out
      if (held[idx] !== 0) { if (i < n0) n0 = i; if (i > n1) n1 = i; if (j < m0) m0 = j; if (j > m1) m1 = j; }
      if (t > this.deepest) this.deepest = t;
    }
    this.bi0 = n0; this.bi1 = n1; this.bj0 = m0; this.bj1 = m1;
    this.kicks = this.kicks.filter((k) => k.age < KICK_HOLD + KICK_RELEASE);
    this.laid += laid; this.closed += closed; this.opened += opened;
    return cells;
  }
}

const L = 192, STEPS = 900, DT = 1 / 30;
/** One run: kicks every 15 steps (twice a second), centres walking, some off the edge; returns the per-step laid grids' hash and the time. */
function run(G, { spring, curve, radii }, compare) {
  const g = new G(), out = new Float32Array(L * L);
  let ms = 0, n = 0, cellsSum = 0;
  for (let s = 0; s < STEPS; s++) {
    if (s % 15 === 0) {
      const x = 20 + ((s * 37) % 160), y = 10 + ((s * 23) % 175);
      g.press(L, x, y, radii, glassDepth(0.004 + 0.002 * ((s / 15) % 3), radii.length));
    }
    if (s % 15 === 7 && s % 45 === 7) g.press(L, 180, 100, radii, glassDepth(0.003, radii.length)); // one landing in the last one's release, off the right edge
    const a = performance.now();
    cellsSum += g.step(L, DT, spring, out, curve);
    const d = performance.now() - a;
    if (s >= 60) { ms += d; n++; }
    compare?.(s, out);
  }
  return { out, mean: ms / n, cells: cellsSum, laid: g.laid, closed: g.closed, opened: g.opened, deepest: g.deepest };
}

let fails = 0;
const ok = (good, line) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${line}`); if (!good) fails++; };

const CASES = [
  { name: 'three discs, spring on, flat (a two-disc glass of the same reach between)', spring: 0.02, curve: 0, radii: [96, 66, 36], alt: [96, 50] },
  { name: 'three discs, spring on, bowed', spring: 0.02, curve: 0.4, radii: [96, 66, 36] },
  { name: 'three discs, spring off', spring: 0, curve: -0.3, radii: [96, 66, 36] },
  { name: 'one disc, spring on', spring: 0.05, curve: 0, radii: [30] },
];
for (const c of CASES) {
  // Both stepped side by side, each step's laid grid compared whole.
  const ref = new Reference(), refOut = new Float32Array(L * L);
  let firstBad = -1, badCells = 0;
  const g = new GlassPress(), out = new Float32Array(L * L);
  let refCells = 0, cells = 0;
  for (let s = 0; s < STEPS; s++) {
    if (s % 15 === 0) {
      const x = 20 + ((s * 37) % 160), y = 10 + ((s * 23) % 175), d = glassDepth(0.004 + 0.002 * ((s / 15) % 3), c.radii.length);
      ref.press(L, x, y, c.radii, d); g.press(L, x, y, c.radii, d);
    }
    if (s % 45 === 7) { const r = c.alt ?? c.radii, d = glassDepth(0.003, r.length); ref.press(L, 180, 100, r, d); g.press(L, 180, 100, r, d); }
    refCells += ref.step(L, DT, c.spring, refOut, c.curve);
    cells += g.step(L, DT, c.spring, out, c.curve);
    let bad = 0;
    for (let i = 0; i < out.length; i++) if (!Object.is(out[i], refOut[i])) bad++;
    if (bad && firstBad < 0) { firstBad = s; badCells = bad; }
  }
  const counts = refCells === cells && ref.laid === g.laid && ref.closed === g.closed && ref.opened === g.opened && ref.deepest === g.deepest;
  ok(firstBad < 0 && counts && ref.deepest > 0,
    `${c.name}: ${STEPS} steps laid bit for bit${firstBad >= 0 ? ` (step ${firstBad}: ${badCells} cells differ)` : ''}; counts ${counts ? 'equal' : 'differ'} (cells ${cells}/${refCells}, deepest ${g.deepest.toFixed(5)})`);
}

// Cheaper: alternated five times so drift lands on both.
const c = CASES[0];
const refT = [], newT = [];
for (let r = 0; r < 5; r++) { refT.push(run(Reference, c).mean); newT.push(run(GlassPress, c).mean); }
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const ratio = med(newT) / med(refT);
ok(ratio <= 0.8, `step ${med(refT).toFixed(2)} → ${med(newT).toFixed(2)} ms at 192² (median of 5 alternated runs), ${ratio.toFixed(2)} of before (bar 0.8)`);

if (fails) { console.log(`\nglassfast: ${fails} FAIL`); process.exit(1); }
console.log('\nglassfast: all ok');
