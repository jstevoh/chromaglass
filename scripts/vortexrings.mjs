/**
 * Two smoke rings head on, in three dimensions (PLAN 56-1b): `npm run vortexrings`.
 *
 * Holds the Vortex Rings look's ring model (src/lib/vortexFilaments.ts) to
 * the known answers, and its layer (src/sim/vortexRingsLayer.ts) to what the
 * look promises the performer. Node only, the same code the app runs, about
 * a minute.
 *
 *  (a) A lone ring travels at Saffman's speed for a Gaussian core,
 *      U = Γ/(4πR)(ln(8R/a) − 0.558), within 5% at the look's starting
 *      resolution (120 points, a = 0.12 R): the preview measured −3.2%.
 *  (b) A thin core is the model's weak end: at a = R/22.5 the straight
 *      segments read the ring's own flow short, and more points bring it
 *      nearer. Held as convergence (220 points nearer the law than 120,
 *      and within 12%), not hidden: PLAN 56-1b-2 is a curved-segment kernel.
 *  (c) Head on at Re 50,000 the cores are drawn thin and the spin in them
 *      rises at least 2.4× by the time they touch (gap under two core
 *      radii), the two rings alike within 2%. The preview measured ×2.65.
 *  (d) At Re 316 viscosity wins the race and the spin falls under 0.4×
 *      (the preview: ×0.18), but stretching still lifts it over what
 *      viscosity alone would leave (×0.13), so the line measures the race.
 *  (e) Between the two the race is monotone: Re 316 < 3,162 < 50,000.
 *  (f) The look's step (Γ·dt 0.04) spins the cores up as the preview's
 *      0.02 does, within 3%; 0.06 does not, which is why MAX_G_DT is 0.04.
 *  (g) Dye rolled round a lone ring's core turns round it (at least once,
 *      the median grain) and stays there under the fourth-order step: nine
 *      in ten grains still within 3a of the line after the ring has run two
 *      of its own diameters' time.
 *  (h)–(m) The layer: Edge's ends are Re 316 and 100,000; an idle layer fires
 *      on its own after its quiet spell and not before, a held one does
 *      not; the kick fires only when no collision runs, Fire always; the
 *      bass reaches the next ring's speed and never the running one's;
 *      through the layer at 60 frames a second the cores touch spun up over
 *      2× at the look's Edge and under 0.4× at Edge 0, and the rings fade
 *      out in 3 to 7 s; and it paints the slice on the plate (none piled
 *      at its edge, which rings ten times too big for it must show), and
 *      stops painting as the rings fade.
 */
import { makeRings, stepRings, ringsGap, ringRadius, ringCentreZ, ringSpin, seedRingDye, saffmanSpeed } from '../src/lib/vortexFilaments.ts';
import { VortexRingsLayer, nuOfEdge, MAX_G_DT } from '../src/sim/vortexRingsLayer.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const note = (text) => console.log(`      ${text}`);
const pct = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;

// ── (a), (b) A lone ring ───────────────────────────────────────────────
function lone(N, a0, T = 2, dt = 0.02) {
  const st = makeRings({ N, G: 1, a0, d: 0, tilt: 0, count: 1 });
  const z0 = ringCentreZ(st.rings[0]), R0 = ringRadius(st.rings[0]);
  while (st.t < T - 1e-9) stepRings(st, dt, 0, null);
  const U = (ringCentreZ(st.rings[0]) - z0) / st.t;
  const law = saffmanSpeed(1, (R0 + ringRadius(st.rings[0])) / 2, a0);
  return U / law - 1;
}
const errA = lone(120, 0.12);
check('(a) a lone ring travels at Saffman\'s speed within 5%', Math.abs(errA) < 0.05, `${pct(errA)} at 120 points, a = 0.12 R`);
const thin120 = lone(120, 0.12 / 2.7), thin220 = lone(220, 0.12 / 2.7);
check('(b) a thin core comes nearer the law with more points', Math.abs(thin220) < Math.abs(thin120) && Math.abs(thin220) < 0.12, `a = R/22.5: ${pct(thin120)} at 120 points, ${pct(thin220)} at 220`);

// ── (c)–(f) Head on ────────────────────────────────────────────────────
function headOn(Re, Gdt = 0.02) {
  const st = makeRings({ N: 120, G: 1, a0: 0.12, d: 1.5, tilt: 0 });
  const nu = 1 / Re;
  while (st.t < 40) {
    stepRings(st, Gdt, nu, null);
    if (ringsGap(st) < 2 * Math.sqrt(st.rings[0].a2)) return { touched: true, t: st.t, a: ringSpin(st, st.rings[0]), b: ringSpin(st, st.rings[1]), R: ringRadius(st.rings[0]) };
  }
  return { touched: false, t: st.t, a: ringSpin(st, st.rings[0]), b: ringSpin(st, st.rings[1]), R: ringRadius(st.rings[0]) };
}
const hi = headOn(5e4), lo = headOn(316), mid = headOn(3162);
check('(c) head on at Re 50,000 the core spin rises 2.4× or more before the cores touch', hi.touched && hi.a >= 2.4 && Math.abs(hi.a / hi.b - 1) < 0.02,
  `×${hi.a.toFixed(2)} and ×${hi.b.toFixed(2)} at t ${hi.t.toFixed(2)}, ring radius ${hi.R.toFixed(2)}`);
// What viscosity alone would leave by then, with no stretching at all: a² grows by 4νt, so a₀²/(a₀² + 4νt).
const viscOnly = 0.12 ** 2 / (0.12 ** 2 + 4 * lo.t / 316);
check('(d) at Re 316 viscosity wins: the spin falls under 0.4×, yet stretching still adds to it', lo.touched && lo.a < 0.4 && lo.a > 1.1 * viscOnly,
  `×${lo.a.toFixed(2)} when the cores touch at t ${lo.t.toFixed(2)}; viscosity alone would leave ×${viscOnly.toFixed(2)}${lo.touched ? '' : ' (no touch by t 40)'}`);
check('(e) the race is monotone in the Reynolds number', lo.a < mid.a && mid.a < hi.a, `Re 316 ×${lo.a.toFixed(2)}, 3,162 ×${mid.a.toFixed(2)}, 50,000 ×${hi.a.toFixed(2)}`);
const at04 = headOn(5e4, MAX_G_DT), at06 = headOn(5e4, 0.06);
check('(f) the look\'s step spins the cores up as the fine step does; a coarser one does not', Math.abs(at04.a / hi.a - 1) < 0.03 && Math.abs(at06.a / hi.a - 1) > 0.03,
  `Γ·dt 0.02 ×${hi.a.toFixed(2)}, ${MAX_G_DT} ×${at04.a.toFixed(2)}, 0.06 ×${at06.a.toFixed(2)}`);

// ── (g) Dye stays in the core ──────────────────────────────────────────
{
  const st = makeRings({ N: 120, G: 1, a0: 0.12, d: 0, tilt: 0, count: 1 });
  const dye = seedRingDye(st, 120).pos, G = dye.length / 3;
  /*
    Each grain's angle round the core, in the ring's own half-plane (its
    distance from the axis against its height, from the core at the ring's
    radius and middle), unwrapped step by step: dye rolled up in a core
    turns round it many times, where dye merely carried along with the ring
    would not turn at all.
  */
  const angle = new Float64Array(G), turned = new Float64Array(G);
  const angles = () => {
    const r = st.rings[0], R = ringRadius(r), zc = ringCentreZ(r);
    for (let m = 0; m < G; m++) {
      const th = Math.atan2(dye[m * 3 + 2] - zc, Math.hypot(dye[m * 3], dye[m * 3 + 1]) - R);
      let d = th - angle[m];
      d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
      turned[m] += d;
      angle[m] = th;
    }
  };
  angles();
  turned.fill(0);
  // Two diameters at the ring's own speed (about 0.29): about 14 time units.
  while (st.t < 14 - 1e-9) { stepRings(st, 0.04, 0, dye); angles(); }
  const r = st.rings[0], a = Math.sqrt(r.a2);
  let near = 0;
  for (let m = 0; m < dye.length / 3; m++) {
    let best = Infinity;
    for (let j = 0; j < r.n; j++) best = Math.min(best, (dye[m * 3] - r.p[j * 3]) ** 2 + (dye[m * 3 + 1] - r.p[j * 3 + 1]) ** 2 + (dye[m * 3 + 2] - r.p[j * 3 + 2]) ** 2);
    if (Math.sqrt(best) < 3 * a) near++;
  }
  const share = near / G;
  const turns = [...turned].map(t => Math.abs(t) / (2 * Math.PI)).sort((x, y) => x - y);
  const median = turns[G >> 1];
  check('(g) dye rolled round the core turns round it and stays there', share >= 0.9 && median >= 1,
    `${(share * 100).toFixed(0)}% of 120 grains within 3a after 14 time units, turned round the core ${median.toFixed(1)} times (the median)`);
}

// ── (h)–(l) The layer ──────────────────────────────────────────────────
const LOOK = { vortexRings: 1, vortexEdge: 0.88, vortexSpeed: 1, vortexAngle: 0, vortexLight: 1, vortexHold: 0, vortexHueA: 325, vortexHueB: 190 };
check('(h) Edge runs the Reynolds number from about 316 to 100,000', Math.abs(1 / nuOfEdge(0) - 316.2) < 1 && Math.abs(1 / nuOfEdge(1) - 1e5) < 1, `Re ${(1 / nuOfEdge(0)).toFixed(0)} at 0, ${(1 / nuOfEdge(1)).toFixed(0)} at 1, ${(1 / nuOfEdge(LOOK.vortexEdge)).toFixed(0)} at the look's 0.88`);
{
  const F = 1 / 60;
  const idle = new VortexRingsLayer(), held = new VortexRingsLayer();
  let at15 = '';
  for (let f = 0; f < 120; f++) {
    idle.step(F, LOOK, false, false, 0); held.step(F, { ...LOOK, vortexHold: 1 }, false, false, 0);
    if (f === 89) at15 = idle.phase;
  }
  check('(i) an idle layer fires on its own after its quiet spell, not before; a held one does not', at15 === 'idle' && idle.phase === 'run' && held.phase === 'idle', `at 1.5 s: ${at15}; at 2 s: ${idle.phase}, held ${held.phase}`);

  const k = new VortexRingsLayer();
  k.step(F, { ...LOOK, vortexHold: 1 }, false, true, 0);
  const firstFired = k.fired;
  k.step(F, LOOK, false, true, 0);
  const kickWhileRunning = k.fired;
  k.step(F, LOOK, true, false, 0);
  check('(j) the kick fires only when no collision runs; Fire always', firstFired === 1 && kickWhileRunning === 1 && k.fired === 2, `fired ${firstFired}, then ${kickWhileRunning} on a kick mid-collision, then ${k.fired} on Fire`);

  const b = new VortexRingsLayer();
  b.step(F, LOOK, true, false, 0);
  const G0 = b.st.G;
  for (let f = 0; f < 30; f++) b.step(F, LOOK, false, false, 1);
  const Grun = b.st.G;
  b.step(F, LOOK, true, false, 1);
  check('(k) the bass reaches the next ring\'s speed, never the running one\'s', G0 === 1 && Grun === 1 && Math.abs(b.st.G - 1.6) < 1e-9, `Γ ${G0} fired quiet, ${Grun} after half a second of full bass, ${b.st.G.toFixed(2)} for the next ring`);

  /*
    Through the layer at 60 frames a second, painting into a counting sink.
    A disc is clamped to the plate's cells 1..N−2, so paint that ran off the
    plate would pile on that border: the border's share is what is counted,
    and rings laid ten times too big for the plate must show it, or the
    count could not see it.
  */
  class TooBig extends VortexRingsLayer {
    toPlate(x, y, z) { const at = super.toPlate(x, y, z); at[0] = 0.5 + (at[0] - 0.5) * 10; at[1] = 0.5 + (at[1] - 0.5) * 10; return at; }
  }
  const run = (s, N, big = false) => {
    const L = big ? new TooBig() : new VortexRingsLayer();
    let laid = 0, edge = 0, peak = 0, last = 0;
    const sink = { size: N, addDensity: (x, y, amt) => { laid += amt; if (x <= 1 || y <= 1 || x >= N - 2 || y >= N - 2) edge += amt; } };
    L.step(F, s, true, false, 0);
    let frames = 0, wentIdle = -1, drawn = 0;
    const segs = new Float32Array(2 * 220 * 8);
    while (frames < 60 * 30) {
      L.step(F, s, false, false, 0);
      const before = laid;
      L.paint(sink, F, s);
      last = laid - before;
      peak = Math.max(peak, last);
      drawn = Math.max(drawn, L.segments(segs, s));
      frames++;
      if (L.phase === 'idle') { wentIdle = frames; break; }
    }
    return { L, laid, edge, peak, last, wentIdle, drawn };
  };
  const d = run(LOOK, 192), soft = run({ ...LOOK, vortexEdge: 0 }, 192), small = run(LOOK, 192, true);
  const idleS = d.wentIdle / 60;
  check('(l) at the look\'s defaults the cores touch spun up over 2×, at Edge 0 under 0.4×, and the rings fade out in 3 to 7 s', d.L.touched && d.L.touchSpin > 2 && soft.L.touched && soft.L.touchSpin < 0.4 && idleS > 3 && idleS < 7,
    `×${d.L.touchSpin.toFixed(2)} at Edge 0.88, ×${soft.L.touchSpin.toFixed(2)} at Edge 0; idle after ${idleS.toFixed(1)} s; up to ${d.drawn} segments drawn`);
  check('(m) it paints the slice on the plate, none of it piled at the edge, and stops as it fades', d.laid > 1 && d.edge === 0 && small.edge > 0 && d.last < 0.05 * d.peak,
    `${d.laid.toFixed(1)} dye laid, ${d.edge.toFixed(2)} at the edge (rings ten times too big: ${small.edge.toFixed(1)}); the last frame laid ${d.last.toFixed(3)} against a peak of ${d.peak.toFixed(3)}`);

  // What a frame costs, for the record (not a bar: runners differ).
  const c = new VortexRingsLayer();
  c.step(F, LOOK, true, false, 0);
  let worst = 0;
  while (c.phase === 'run') { const t0 = performance.now(); c.step(F, LOOK, false, false, 0); worst = Math.max(worst, performance.now() - t0); }
  note(`the dearest frame of a collision took ${worst.toFixed(1)} ms here (${c.st ? c.st.rings[0].n : 0} points a ring at contact)`);
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
