#!/usr/bin/env node
/**
 * Two drops join at the same pace in seconds at 120, 60 and 30 steps a
 * second, within 5% (PLAN 53-3k, held there by 53-3k-1).
 *
 *   npm run joinpace
 *
 * What was reported (19ak-63 b, 2026-12-17): two discs of Classic's oil 4
 * cells apart on a thin gap join in 0.93 s at 256²/60 and 1.11 s at
 * 256²/30. The governor drops the Air to 30 steps a second in Classic and
 * Chemical Clock (53-5b-3), so the plate's drops merged a fifth slower there
 * than on the Pro, though real tension's time is seconds, not steps.
 *
 * Which pass is paced by steps. Measured 2026-12-17 on SwiftShader
 * (this script's plate, the join read every step as the centre's oil past
 * one half): 0.642 s at 120, 0.767 s at 60, 0.933 s at 30. Ruled out, each
 * by changing only that piece at 30 steps a second:
 * - the carry's substeps: forced from 1 to 7 a step (carryPlan's Courant
 *   0.4 → 0.3, then lower): 0.933 s, the trace identical to the cell;
 * - the thread's pull (THREAD_PULL doubled at 30): 0.933 s;
 * - the pull's leak (CAP_LEAK 0 at both rates): 0.650 s against 0.833 s,
 *   the same 28% gap.
 * What closes it is the tension's spread. The capillary pull is one
 * semi-implicit step a solver step (capFace.ts, Hysing's P = P' + G(2K − K'
 * − P')), stable only because its curvature is first spread by a Gaussian
 * whose width grows with S = MσΔt (capSpreadFor, about S^⅓: 2.24 cells at
 * sixty's S, 2.91 at thirty's). Handing thirty sixty's width (S·½ into
 * spreadOf, by hand) joins at 0.800 s: most of the gap. That width breaks
 * the step's stability bound (Jury's, g(3μ+2) ≤ 4) at 30, so it is a
 * diagnosis, not a fix. The roots of the step's history filter say the same
 * in seconds: the neck's short waves (k 0.6 to 0.8 a cell) decay 43 and 12
 * a second at 30 against 49 and 84 at 60, and even an ideal semi-implicit
 * step 1/(1+μ) is paced by its step (about 18% at k 0.4). Holding it to
 * seconds was planned as the tension implicit in the thin gap's pressure
 * solve, or the tension stepped at sixty's Δt whatever the frame rate.
 *
 * What 53-3k-1 did instead, and why (capFace.ts's pace account, capPaceOf).
 * The bound the diagnosis broke is the linear model's, and it is
 * conservative by more than twice: at 8/60 s a step, capwave's plate, half
 * the step's own S's width keeps the edge's waves as today's width does,
 * and Classic's dish at thirty on sixty's width keeps filmrate's fastest
 * face within its bar (2.25 times sixty's, 2.4 the bar). And any one step a
 * frame inside that bound damps the neck's waves harder a second at thirty,
 * whatever its shape (backward Euler's, the bound caps the gain at about
 * 0.16 at k 0.7 against sixty's 0.29): only a narrower spread or more steps
 * move the pace. So every step's edge is spread at sixty's width, S·(1/60)/Δt
 * into capSpreadFor, half the step's own S past 1/30 s: sixty is today's
 * to the bit, 120 joins at sixty's pace (0.641 → 0.756 s), and thirty at
 * 0.790 s (0.918 before), one flow solve a frame as before.
 *
 * What is held:
 *
 * 1. The plate is the one measured: a thin gap with the oil's mix live in
 *    every arm, the discs laid whole and apart (oil past CENTRE_LEAST at
 *    both centres, under one tenth between them after the laying step),
 *    nothing wrong on the GPU, Σc kept within DRIFT_MOST.
 * 2. At 60 steps a second the discs join in JOIN_LEAST to JOIN_MOST
 *    seconds: the tension pulls them together, at about today's pace. The
 *    join is read where the centre's oil crosses one half, interpolated
 *    between the two steps either side, so thirty's longer step does not
 *    add up to 33 ms of its own.
 * 3. At 30 and at 120 steps a second the join takes within a factor
 *    PACE_MOST of the next rate's seconds, either way (a log band: a pull
 *    that grew with Δt would join faster at 30 and is as wrong). 1.3 until
 *    53-3k-1 (1.200 and 1.193 then); 1.05 since (1.032 and 1.013).
 * 4. The lines can fail:
 *    - with the oil's tension off (Oil Tension 0) nothing pulls: the laying
 *      alone never joins them in LONGEST seconds, so a join is the
 *      tension's;
 *    - thirty's plate with the seconds its paced passes read (magnetSeconds:
 *      the Cahn-Hilliard plan, the film) handed as sixty's, so those passes
 *      run by steps, as oilpace's control does: it joins, and outside line
 *      3's band.
 * 5. The pace law is what holds line 3 (PLAN 53-3k-3). Line 4's stepped arm
 *    hands the capillary pull sixty's S along with the other paced passes,
 *    so capPaceOf is 1 there and that arm can never go red because of the
 *    law: until this line only the 1.200 read before 53-3k-1 showed the band
 *    failing without it. So a second lab is built with capPaceOf answering 1
 *    at every step (LAW_OFF, an esbuild plugin on capFace.ts in this script
 *    alone: the shipped source and settings never carry the switch), and
 *    thirty is run on it with its own seconds, everything else as line 3's
 *    arm. It must join, and fall outside line 3's band against the plain
 *    lab's sixty. Its sixty must join within a hundredth of the plain lab's
 *    (capPaceOf is 1 at sixty already), so the switch moves nothing but the
 *    law, and its bundle must differ from the plain lab's (a plugin whose
 *    filter matched nothing would hand back the plain lab, which would join
 *    in band and fail this line, but say why).
 *
 * The oil is the light mineral oil every number here was read with (50 mm²/s,
 * OIL below), and not the look's own since 2026-12-27: Lava Pop's was thinned
 * to 9 so that its drops run into one faster (PLAN 38h-16av, `npm run
 * joinround`), and the owner chose to keep this plate on the old oil. With the
 * thin one the discs join in 0.444 s at sixty, under JOIN_LEAST because they
 * are faster and not because they were laid touching, and the rates part by
 * more: 0.428, 0.444 and 0.470 s at 120, 60 and 30, 1.097 from end to end. That
 * is a real gap in the pace law for a quick liquid, and it is 38h-16dr in the
 * plan, not something this check says is well.
 *
 * Measured 2026-12-17 on SwiftShader: see the plan log
 * docs/plan/log/2026-12/17-53-3k-joinpace.md and 17-53-3k-1-sixtys-spread.md
 * for this script's own runs.
 * Lab (software WebGPU, or Metal on the Mac); about five minutes on
 * SwiftShader.
 */
import { openLab } from './lab.mjs';

/*
  LAW_OFF: capFace.ts with capPaceOf answering 1, so every rate's edge is
  spread at its own step's S again, as before 53-3k-1. The switch renames the
  law rather than editing its body, so a change to how the law is worked out
  still leaves one line to find; found other than once, the build throws.
*/
const LAW_LINE = 'export function capPaceOf(';
const LAW_OFF = {
  name: 'pace-law-off',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]capFace\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(LAW_LINE).length - 1;
      if (found !== 1) throw new Error(`joinpace: found ${found} of 1 "${LAW_LINE}" in wgsl/fluid/capFace.ts`);
      return { contents: s.replace(LAW_LINE, 'export function capPaceOf(_seconds: number | undefined): number { return 1; }\nexport function capPaceLaw('), loader: 'ts' };
    });
  },
};
const DOUBLE_LINE = 'export function oilDoubleOn(';
const DOUBLE_OFF = { name: 'double-off', setup(b) { b.onLoad({ filter: /src[\\/]gpu[\\/]fluid[\\/]halfStep\.ts$/ }, async (a) => {
  const { readFileSync } = await import('node:fs'); const s = readFileSync(a.path, 'utf8');
  const found = s.split(DOUBLE_LINE).length - 1;
  if (found !== 1) throw new Error(`joinpace: found ${found} of 1 "${DOUBLE_LINE}" in fluid/halfStep.ts`);
  return { contents: s.replace(DOUBLE_LINE, 'export function oilDoubleOn(..._a: unknown[]): boolean { return false; }\nexport function oilDoubleLaw('), loader: 'ts' }; }); } };
/*
  KICK_TWICE: control for the doubled-step kick momentum check (PLAN 38h-16cy-6d).
  Re-applies deltaVelTex right before half 2's thin-gap snapshot when deltasApplied
  is true, simulating the fault of laying a once-per-step kick twice.
*/
const HALF2_LINE = 'if (doubled && half === 1) this.halves.beforeSecond(enc, this as unknown as HalfBuffers);';
const KICK_TWICE = {
  name: 'kick-twice',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]fluid\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(HALF2_LINE).length - 1;
      if (found !== 1) throw new Error(`joinpace: found ${found} of 1 "${HALF2_LINE}" in gpu/fluid.ts`);
      return {
        contents: s.replace(HALF2_LINE, `${HALF2_LINE}\n      if (doubled && half === 1 && deltasApplied) { const kp = this.stage('thin gap keep'); this.run2(kp, 'deltaFold', this.scratchA, this.vel.write, list5(this.dye.read, this.vel.read, this.deltaDyeTex, this.deltaVelTex, this.deltaMulTex), this.arg8('kick twice ctl', 0, 0, 0, 0)); this.vel.swap(); }`),
        loader: 'ts',
      };
    });
  },
};

/** The oil of the plate this was measured on: 50 mm²/s, on the dial's own scale (log10 over 3). */
const OIL = Math.log10(50) / 3;
const N = 256, R_CELLS = 20, GAP = 4, LONGEST = 1.5, STEPPED_SECONDS = 2;
// JOIN_LEAST and JOIN_MOST bracket sixty's join (0.767 s measured 2026-12-17):
// under JOIN_LEAST the discs were laid touching, past JOIN_MOST the pull has
// weakened by a third. CENTRE_LEAST: the oil at each disc's centre after laying.
const JOIN_LEAST = 0.5, JOIN_MOST = 1.0, PACE_MOST = 1.05, STILL_MOST = 0.5, CENTRE_LEAST = 0.9, DRIFT_MOST = 1e-3;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const gpuErrors = [];
const watchErrors = (page) => {
  page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
};
// Every arm on one lab page: `which` names them, so the law-off lab runs only its two.
const run = (page, which) => page.evaluate(async ({ N, R_CELLS, GAP, LONGEST, STEPPED_SECONDS, OIL, which }) => {
    // rate: steps a second; stepRate: the rate the step's own seconds are
    // handed as (the stepped control hands sixty's at thirty).
    const arm = async (rate, { tension = 0.9, stepRate = rate, seconds = LONGEST } = {}) => {
      // Classic's liquid with the oil it was measured in (OIL), on a thin gap, no turbulence, Film Hold 0 (the 19ak-63 b plate).
      const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, filmHold: 0, oilThickness: OIL, oilTension: tension };
      await lab.create(N, N);
      const s = lab.solver();
      const cx1 = 0.5 - (R_CELLS + GAP / 2) / N, cx2 = 0.5 + (R_CELLS + GAP / 2) / N;
      s.layOil((x, y) => Math.max(0, Math.min(1, 0.5 - (Math.min(Math.hypot(x - cx1, y - 0.5), Math.hypot(x - cx2, y - 0.5)) * N - R_CELLS))));
      // One step to lay it, the same in every arm, so 0 s is the same plate.
      await lab.step(1, over);
      const mid = Math.floor(N / 2) * N + Math.floor(N / 2);
      const sum = (f) => { let a = 0; for (let k = 0; k < N * N; k++) a += f[k * 4]; return a; };
      const f0 = await s.readField('mix');
      const between = Math.max(f0[mid * 4], f0[(mid - 1) * 4]);
      const row = Math.floor(N / 2) * N;
      const centres = Math.min(f0[(row + Math.round(cx1 * N)) * 4], f0[(row + Math.round(cx2 * N)) * 4]);
      const all0 = sum(f0);
      // dt is the frame's own; magnetSeconds, the seconds the paced passes
      // read (the Cahn-Hilliard plan, the film), is stepRate's, as oilpace's
      // control does. The capillary pull reads magnetSeconds too: the step's
      // displacement cancels out of S = MσΔt (fluid.ts), so S is σ times
      // magnetSeconds times the grid's cube. The stepped arm below therefore
      // hands the pull sixty's S as well, and capPaceOf (1/60) is 1 there: that
      // arm is blind to 53-3k-1's law and fails line 3's band for its halved
      // seconds alone. That the band fails without the law is line 5's, on a
      // lab whose capPaceOf answers 1 (LAW_OFF).
      const per = { ...over, dt: 0.004 * 60 / rate, magnetSeconds: 1 / stepRate };
      let joined = -1, most = between, f = f0, prev = between;
      for (let k = 1; k <= Math.round(seconds * rate); k++) {
        await lab.step(1, per);
        f = await s.readField('mix');
        const c = Math.max(f[mid * 4], f[(mid - 1) * 4]);
        most = Math.max(most, c);
        // The crossing interpolated between the two steps that straddle one
        // half, so thirty's coarser steps do not add up to a step's 33 ms.
        if (c > 0.5) { joined = (k - 1 + (0.5 - prev) / Math.max(1e-6, c - prev)) / rate; break; }
        prev = c;
      }
      return { joined, between, centres, most, held: sum(f) / all0, thin: s.thinGapLive, mix: s.mixLive };
    };
    const kickMom = async (rate, steps) => {
      const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, filmHold: 0, oilThickness: OIL, oilTension: 0.9 };
      await lab.create(N, N);
      const s = lab.solver();
      const cx1 = 0.5 - (R_CELLS + GAP / 2) / N, cx2 = 0.5 + (R_CELLS + GAP / 2) / N;
      s.layOil((x, y) => Math.max(0, Math.min(1, 0.5 - (Math.min(Math.hypot(x - cx1, y - 0.5), Math.hypot(x - cx2, y - 0.5)) * N - R_CELLS))));
      await lab.step(1, over);
      const per = { ...over, dt: 0.004 * 60 / rate, magnetSeconds: 1 / rate };
      lab.vel(0.5, 0.5, 0.12, [0.5, 0, 0, 0]);
      lab.flush(per.dt, { add: true });
      await lab.step(1, per, true);
      if (steps > 1) await lab.step(steps - 1, per, false);
      const v = await s.readField('vel');
      let px = 0;
      for (let k = 0; k < N * N; k++) px += v[k * 4];
      return px;
    };
    const arms = {
      a60: () => arm(60), a30: () => arm(30), a120: () => arm(120), a20: () => arm(20),
      still: () => arm(60, { tension: 0 }), stepped: () => arm(30, { stepRate: 60, seconds: STEPPED_SECONDS }),
      kick60x2: () => kickMom(60, 2), kick30: () => kickMom(30, 1),
    };
    const out = {};
    for (const k of which) out[k] = await arms[k]();
    return out;
  }, { N, R_CELLS, GAP, LONGEST, STEPPED_SECONDS, OIL, which });

const plain = await openLab();
watchErrors(plain.page);
let off, noDouble, bothOffLab, twice, plainOpen = true, offOpen = false, noDoubleOpen = false, bothOffOpen = false;
try {
  const r = await run(plain.page, ['a60', 'a30', 'a120', 'a20', 'still', 'stepped', 'kick60x2', 'kick30']);
  // One browser at a time: each lab is shut before the next opens.
  await plain.close();
  plainOpen = false;
  off = await openLab({ plugins: [LAW_OFF], tag: LAW_OFF.name });
  offOpen = true;
  watchErrors(off.page);
  const lawOff = await run(off.page, ['a60', 'a120']);
  await off.close();
  offOpen = false;
  noDouble = await openLab({ plugins: [DOUBLE_OFF], tag: DOUBLE_OFF.name });
  noDoubleOpen = true;
  watchErrors(noDouble.page);
  const doubleOff = await run(noDouble.page, ['a20']);
  await noDouble.close();
  noDoubleOpen = false;
  bothOffLab = await openLab({ plugins: [LAW_OFF, DOUBLE_OFF], tag: 'law-double-off' });
  bothOffOpen = true;
  watchErrors(bothOffLab.page);
  const bothOff = await run(bothOffLab.page, ['a30']);
  await bothOffLab.close();
  bothOffOpen = false;
  twice = await openLab({ plugins: [KICK_TWICE], tag: KICK_TWICE.name });
  watchErrors(twice.page);
  const kickCtl = await run(twice.page, ['kick30']);
  const arms = [r.a60, r.a30, r.a120, r.a20, r.still, r.stepped, lawOff.a60, lawOff.a120, doubleOff.a20, bothOff.a30];
  const drift = Math.max(...arms.map((a) => Math.abs(a.held - 1)));
  check(`the plate is the one measured: a thin gap with the oil's mix live in every arm, oil past ${CENTRE_LEAST} at both discs' centres and under 0.1 between them, nothing wrong on the GPU, Σc within ${DRIFT_MOST * 100}%`,
    arms.every((a) => a.thin && a.mix && a.between < 0.1 && a.centres > CENTRE_LEAST) && !gpuErrors.length && drift < DRIFT_MOST,
    gpuErrors[0] ?? `centres ${r.a60.centres.toFixed(3)}, between ${r.a60.between.toFixed(3)} laid; largest Σc drift ${(drift * 100).toFixed(3)}%`);
  check(`at 60 steps a second the discs join in ${JOIN_LEAST} to ${JOIN_MOST} s`, r.a60.joined >= JOIN_LEAST && r.a60.joined <= JOIN_MOST,
    `${r.a60.joined.toFixed(3)} s`);
  // Two-sided, in log: a rate that joins much faster is as wrong as one that
  // joins slower (a pull that grows with Δt would pass a one-sided bar).
  // And every pair across 20, 30, 60 and 120: neighbouring bands alone would
  // let the ends drift apart by the band multiplied.
  const slow20 = r.a20.joined / r.a60.joined, slow30 = r.a30.joined / r.a60.joined, slow60 = r.a60.joined / r.a120.joined;
  const wide = r.a30.joined / r.a120.joined, step20 = r.a20.joined / r.a30.joined, wide20 = r.a20.joined / r.a120.joined;
  const band = (x) => x > 0 && Math.abs(Math.log(x)) <= Math.log(PACE_MOST);
  check(`at 20, 30, 60 and 120 steps a second the join keeps within a factor ${PACE_MOST} of every other rate's seconds, either way (PLAN 53-3k, 53-3k-1, 38h-16cy-6d)`,
    r.a20.joined > 0 && r.a30.joined > 0 && r.a120.joined > 0 && band(slow20) && band(slow30) && band(slow60) && band(wide) && band(step20) && band(wide20),
    `120: ${r.a120.joined.toFixed(3)} s, 60: ${r.a60.joined.toFixed(3)} s, 30: ${r.a30.joined.toFixed(3)} s, 20: ${r.a20.joined.toFixed(3)} s; 20 takes ${slow20.toFixed(3)} of 60's, 30 ${slow30.toFixed(3)} of 60's, 60 ${slow60.toFixed(3)} of 120's, 30 ${wide.toFixed(3)} of 120's, 20 ${step20.toFixed(3)} of 30's, 20 ${wide20.toFixed(3)} of 120's`);
  const stepped = r.stepped.joined / r.a60.joined;
  check(`the lines can fail: with the oil's tension off nothing pulls (the laying alone never joins them in ${LONGEST} s; the oil between them stays under ${STILL_MOST}), and thirty's plate with its paced passes handed sixty's seconds joins and falls outside line 3's band`,
    r.still.joined < 0 && r.still.most < STILL_MOST && r.stepped.joined > 0 && !band(stepped),
    `tension off: most oil between them ${r.still.most.toFixed(3)}; paced by steps ${r.stepped.joined.toFixed(3)} s, ${stepped.toFixed(3)} of 60's`);
  const offFast = lawOff.a120.joined / r.a60.joined, offSixty = lawOff.a60.joined / r.a60.joined;
  check(`the pace law still holds the rates doubling does not reach (PLAN 53-3k-3, 38h-16cy-6d): with capPaceOf answering 1, sixty matches the plain lab (within 1%) and 120 falls outside line 3's band`,
    off.js !== plain.js && lawOff.a60.joined > 0 && Math.abs(offSixty - 1) <= 0.01 && lawOff.a120.joined > 0 && !band(offFast),
    off.js === plain.js ? 'the law-off bundle is the plain lab (the switch found nothing)'
      : `law off: 60 ${lawOff.a60.joined.toFixed(3)} s (${offSixty.toFixed(4)} of the plain lab's), 120 ${lawOff.a120.joined.toFixed(3)} s, ${offFast.toFixed(3)} of 60's`);
  const noDouble20 = doubleOff.a20.joined / r.a60.joined;
  check(`the second half step holds the slow rates (PLAN 38h-16cy-6d): at 20 steps a second the plain lab stays inside line 3's band and a lab with oilDoubleOn answering false falls outside it`,
    noDouble.js !== plain.js && r.a20.joined > 0 && band(slow20) && doubleOff.a20.joined > 0 && !band(noDouble20),
    noDouble.js === plain.js ? 'the double-off bundle is the plain lab (the switch found nothing)'
      : `20: plain ${r.a20.joined.toFixed(3)} s (${slow20.toFixed(3)} of 60's), second half off ${doubleOff.a20.joined.toFixed(3)} s (${noDouble20.toFixed(3)} of 60's)`);
  const bothOff30 = bothOff.a30.joined / r.a60.joined;
  check(`with both the pace law and the second half step off, thirty falls outside line 3's band (PLAN 53-3k-3, 38h-16cy-6d)`,
    bothOffLab.js !== plain.js && bothOff.a30.joined > 0 && !band(bothOff30),
    bothOffLab.js === plain.js ? 'the law+double-off bundle is the plain lab (the switch found nothing)'
      : `both off: 30 ${bothOff.a30.joined.toFixed(3)} s, ${bothOff30.toFixed(3)} of 60's against ${slow30.toFixed(3)} with both`);
  const kickRatio = r.kick30 / r.kick60x2, twiceRatio = kickCtl.kick30 / r.kick60x2;
  check('a kick laid in a doubled step gives the liquid the momentum of one kick, and a build that lays it twice fails (PLAN 38h-16cy-6d)',
    twice.js !== plain.js && r.kick60x2 > 0 && Math.abs(kickRatio - 1) <= 0.10 && twiceRatio > 1.10,
    twice.js === plain.js ? 'the kick-twice bundle is the plain lab (the switch found nothing)'
      : `60×2: ${r.kick60x2.toFixed(2)}, doubled 30: ${r.kick30.toFixed(2)} (${kickRatio.toFixed(3)}×), control twice: ${kickCtl.kick30.toFixed(2)} (${twiceRatio.toFixed(3)}×)`);
} finally {
  if (plainOpen) await plain.close();
  if (offOpen) await off.close();
  if (noDoubleOpen) await noDouble.close();
  if (bothOffOpen) await bothOffLab.close();
  if (twice) await twice.close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
