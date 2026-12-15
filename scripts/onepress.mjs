#!/usr/bin/env node
/**
 * `npm run onepress`: one press of the clock glass pushes the liquid out
 * once, at the squeeze film's own speed (PLAN 53-2e, 18a-13h; the fix it
 * waits for is 53-1b).
 *
 *   npm run onepress -- --owed=press,cycle    (as checks.json runs it until 53-1b)
 *   N=256 node scripts/onepress.mjs
 *
 * What was suspected (PLAN 53-1, "is the liquid pushed twice for one
 * press?"): a kick on a look that presses the whole glass (Classic, Lava
 * Pop: Press the Whole Glass, 38w-28) closes the thin gap (lib/glassPress.ts,
 * laid by liftStep), and the gap's squeeze solve drives the liquid out from
 * under it. The same kick is handed to the slosh dish as a pressure head over
 * the same discs (sim/kickLay.ts's dishKicks, sim/sloshStep.ts), and the
 * dish's flow is laid over the gap's (`addSlosh`). lib/slosh.ts names that as
 * its shortcut (h): near the glass the liquid is pushed out twice. Since
 * 38w-28 the dish's flow is about twelve times faster and the 768² carries
 * went from 3 passes to 13 to 33; whether some of that is a second push of
 * the same liquid was never measured.
 *
 * The phenomenon. A glass closing on a film squeezes the liquid out sideways.
 * Nothing piles up under a lid, so the volume the gap loses inside a circle
 * of radius R in a second leaves through that circle's edge, which is the
 * film's thickness h deep: 2πR·h·u(R) = −∫₀ᴿ ∂h/∂t 2πr dr. For a gap closing
 * evenly that is Stefan's squeeze film, u = r·|dh/dt| / 2h, outward, faster
 * further out and the faster the gap closes; for the glass's real bowl the
 * integral is taken over the gap as it closed, cell by cell. That is
 * continuity alone, not the solver's formula (the squeeze solve is a Poisson
 * equation in h³; this never reads it), so it holds whatever the code does
 * to get there.
 *
 * What is measured, in the lab (scripts/lab.mjs, the GPU solver on any
 * adapter that computes), on Classic's own step (the step FluidSimulation
 * hands the solver for Classic, as oilkept takes it): one kick of Classic's
 * own, Beat Squeeze 1, bass 0.8 (kickDepth, kickPress's three nested discs,
 * the whole glass), pressed at the middle, then the glass's own hold and
 * release (KICK_HOLD, KICK_RELEASE) and a quarter-second after, STEPS steps
 * at 60 a second. Every step reads the gap (the squeeze's field) and the flow
 * the dye rides (`vel`, velForced: the gap's flow with the dish's laid over
 * it), and at each ring R of RINGS (plate widths from the middle; inside the
 * glass, clear of the middle's few cells and of the open rim) compares the
 * flow's outward part, averaged round the ring and turned into plate widths
 * a second (velocityPerPlateSecond, the dye's own travel per step), with the
 * law's u(R) from the gap's change that step. Two arms, the same in all else:
 *
 *   - the gap's push alone (the dish not handed the kick): the control,
 *     which says the measure reads the law where one thing pushes.
 *   - the app's press, the dish handed the kick as the app hands it (the
 *     app's own stepPlateSlosh, its drive replayed into the lab's solver
 *     step by step), its kernels built first (scripts/onepress-entry.ts: a
 *     dish whose kernels are not built is not stepped, and an arm without it
 *     would read the control's numbers and pass).
 *
 * The lines:
 *   0. The case is set: the dish's kernels built and the dish stepped on
 *      every step of the press in the app's arm and on none in the control's,
 *      the glass closed the middle by at least CLOSED of the rest gap, and
 *      the law's outward speed at the middle ring at least FAST plate widths
 *      a second at its peak (a press too gentle to move anything would pass
 *      both arms on rounding).
 *   1. The control reads the law: over the press's down stroke (the steps
 *      the law pushes outward) the liquid's outward travel at every ring
 *      within CONTROL of the law's, and over the whole press and release the
 *      flow's distance from the law, Σ|u − u_law| / Σ|u_law|, within CONTROL
 *      at every ring. Measured on SwiftShader at 192²: 0.2% and 0.1% at the
 *      worst ring.
 *   2. [press] The app's press pushes once: over the down stroke the outward
 *      travel at every ring within ONE (20%) of the squeeze film's. Main:
 *      1.28 to 1.47 times it (the dish's head adds its own push on top).
 *   3. [cycle] And over the whole press and release, the flow's distance
 *      from the law within ONE at every ring: a lid on a film moves the
 *      liquid only while it moves. The dish's push lags the glass (still
 *      outward for three steps after the glass starts back up), then runs
 *      back in and rings on after the glass is at rest. Main: 0.65 to 0.91 of
 *      the law's whole travel, about a fifth of it the down stroke's second
 *      push (line 2's), a third the release, a fifth to a third after the
 *      glass is up (printed as a split, so the fix can see which it moved).
 *
 * Owed lines print as owed while the app's press is measured over the law
 * in main's own way, the control at the law: 2, every ring OVER_MAIN to
 * OVER_MAIN_TOP times it; 3, every ring CYCLE_MAIN off. Any other way of
 * failing is red, not owed. The PR that builds 53-1b takes the ids out of
 * --owed in scripts/checks.json and never edits a line or a bar. Line 0
 * asks only that the dish stepped wherever the app handed it a drive, so a
 * 53-1b that hands the dish the gap's squeeze instead of the kick, or
 * nothing on a whole-glass look, needs no change to it. What this does not
 * guard: the dish's ring past a small dent (the rhythm sheet's kick, off the
 * whole-glass looks), which `npm run sloshgpu` and `npm run slosh` hold. About a minute on
 * SwiftShader at 192².
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const IDS = ['press', 'cycle'];
const N = Number(process.env.N) || 192, GRID = 192;
// The glass's hold (0.15 s) and release (1/3 s) is 29 steps at sixty; a quarter-second after, for the dish's ring.
const STEPS = 45;
// Inside the glass (its widest disc reaches 0.5), clear of the middle's few cells and of the open rim's beads (OPEN_RIM 0.5).
const RINGS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4];
const ONE = 0.2;
const CONTROL = 0.05;
/*
  The owed bands, main's own way of failing at every ring with room for
  another adapter's rounding and not much more: line 2 read 1.28 to 1.47,
  line 3 0.65 to 0.91 (SwiftShader, 192², 2026-12-15). A dish twice as
  strong, or its flow turned round after the glass is up, reads outside them
  and is red, not owed.
*/
const OVER_MAIN = 1.2, OVER_MAIN_TOP = 1.7;
const CYCLE_MAIN = [0.5, 1.1];
const CLOSED = 0.1;
const FAST = 0.1;
const REST = 0.03;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const owedCheck = (id, absent, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but not in main's way (the dish's push on top of the gap's): red`);
  checks.push(true);
  console.log(` owed  ${name} — ${detail}`);
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'onepress', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { FluidSimulation } from './src/sim/fluidSimulation.ts';",
      "export { PRESETS } from './src/presets.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { setShowSeed } from './src/lib/rng.ts';",
      "export { kickDepth, kickPress } from './src/lib/squish.ts';",
      "export { thinGapViscosity } from './src/gpu/fluid/constants.ts';",
      "export { stepPlateSlosh } from './src/sim/sloshStep.ts';",
      "export { SloshClock, SloshSpin } from './src/lib/slosh.ts';",
      "export { velocityPerPlateSecond } from './src/lib/vortexPair.ts';",
    ].join('\n'),
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const settings = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings, beatSqueeze: 1 };

// Classic's step as the app hands it to the solver (oilkept's way).
app.setShowSeed(1);
const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
let t = 0;
for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
const P = {};
for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
const SEC = P.magnetSeconds ?? 1 / 60;

// Classic's own kick, the whole glass at the middle.
const kp = app.kickPress(app.thinGapViscosity(settings.gapThickness), settings.frameSway ?? 0, undefined, settings.kickGlass);
const a = app.kickDepth(1, 0.8, 1) * kp.share;
/*
  The dish's drive for each step, from the app's own stepPlateSlosh, handed
  the kick as layKick hands it (dishKicks: its centre at the cell's middle,
  the kick's amount, its radii, its age from 0). Captured through a stand-in
  for the solver's setSlosh and replayed into the lab's.
*/
const dishKicks = [{ x: (Math.round(0.5 * GRID) + 0.5) / GRID, y: (Math.round(0.5 * GRID) + 0.5) / GRID, amount: a, radii: [...kp.radii], t: 0 }];
const clock = new app.SloshClock(), spin = new app.SloshSpin();
const drive = { ax: 0, ay: 0, nu: 0, presses: [], level: true, spin: 0, spinRate: 0 };
const drives = [];
for (let s = 0; s < STEPS; s++) {
  let got = null;
  app.stepPlateSlosh({ setSlosh: (d) => { got = d ? JSON.parse(JSON.stringify(d)) : null; } }, true, 0, 0, 0, 0, 0, 0, 0, P, clock, spin, dishKicks, [], drive);
  drives.push(got);
}
// A unit of the solver's velocity, in plate widths a second: the dye's travel a step (stepDisplacement) over the step's seconds.
const perSecond = app.velocityPerPlateSecond(P.dt, P.advection, N, SEC);

const { page, close } = await openLab({ entry: 'scripts/onepress-entry.ts' });
const arms = {};
let prep = null;
try {
  for (const arm of ['gap', 'app']) {
    arms[arm] = await page.evaluate(async ({ N, P, a, radii, drives, arm, perSecond, STEPS, RINGS, SEC }) => {
      await lab.create(N, N);
      await lab.step(1, { ...P, dt: 1e-6 });
      const prep = await pressLab.prepareDish();
      let was = (await lab.squeeze()).gap;
      const rest = was[Math.floor(N / 2) * (N + 1)];
      const depth = lab.glassPress(0.5, 0.5, a, radii);
      const steps = [];
      for (let s = 0; s < STEPS; s++) {
        lab.glassStep(SEC, P.gapSpring, P.plateCurve ?? 0);
        lab.flush();
        lab.solver().setSlosh(arm === 'app' ? drives[s] : null);
        await lab.step(1, P, true);
        const dish = !!lab.solver()['sloshTex'];
        const q = await lab.squeeze();
        const v = await lab.field('vel');
        const n = q.n;
        const rings = RINGS.map((R) => {
          // The law: the gap's loss inside R this step, out through R's edge, h(R) deep (a cell's area 1/n² of the plate's).
          let lost = 0, hs = 0, hn = 0, us = 0, un = 0;
          for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const r = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5), k = i + j * n;
            if (r < R) lost -= (q.gap[k] - was[k]) / SEC / (n * n);
            if (Math.abs(r - R) < 1 / n) { hs += q.gap[k]; hn++; }
          }
          // The flow's outward part round the same ring, in plate widths a second.
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5, r = Math.hypot(x, y);
            if (Math.abs(r - R) < 1 / N) { const o = (i + j * N) * 4; us += (v[o] * x + v[o + 1] * y) / r * perSecond; un++; }
          }
          return { law: lost / (2 * Math.PI * R * (hs / hn)), u: us / un };
        });
        const mid = q.gap[Math.floor(n / 2) * (n + 1)];
        steps.push({ dish, mid, rings });
        was = q.gap;
      }
      return { prep, rest, depth, steps };
    }, { N, P, a, radii: kp.radii, drives, arm, perSecond, STEPS, RINGS, SEC });
    prep = arms[arm].prep;
  }
} finally { await close(); }

/** Per ring: the down stroke's outward travel over the law's, and the whole run's Σ|u − law| / Σ|law|. */
function read(arm) {
  const { steps } = arms[arm];
  const mid = Math.floor(RINGS.length / 2);
  /*
    The down stroke: the steps the law pushes outward at the middle ring
    (the glass closing), past a hundredth of its peak, so a gap that comes
    back to rest a rounding short on another adapter does not count the
    still steps after it (where the dish's flow runs back in) as pressing.
  */
  const peak = Math.max(...steps.map((s) => s.rings[mid].law));
  const down = steps.map((s) => s.rings[mid].law > 0.01 * peak);
  // Up: the first step after the press whose law is nothing at the middle ring (the glass back at rest).
  const lastDown = down.lastIndexOf(true);
  const up = steps.findIndex((s, i) => i > lastDown && Math.abs(s.rings[mid].law) <= 0.01 * peak);
  return RINGS.map((R, k) => {
    let travel = 0, lawTravel = 0, off = 0, lawAll = 0;
    const part = [0, 0, 0];
    steps.forEach((s, i) => {
      const { u, law } = s.rings[k];
      if (down[i]) { travel += u * SEC; lawTravel += law * SEC; }
      off += Math.abs(u - law) * SEC; lawAll += Math.abs(law) * SEC;
      part[down[i] ? 0 : up >= 0 && i >= up ? 2 : 1] += Math.abs(u - law) * SEC;
    });
    return { R, ratio: travel / lawTravel, off: off / lawAll, lawTravel, part: part.map((x) => x / lawAll) };
  });
}
const gap = read('gap'), appRead = read('app');
// The worst ring; a ring that read no number is the worst of all (a NaN would otherwise lose every comparison and hide).
const worst = (rows, f) => rows.reduce((w, r) => (!Number.isFinite(f(r)) || f(r) > f(w) ? r : w), rows[0]);
const finite = (rows) => rows.every((r) => Number.isFinite(r.ratio) && Number.isFinite(r.off) && r.part.every(Number.isFinite));
const fmt = (rows) => rows.map((r) => `${r.R}: ${r.ratio.toFixed(3)}`).join(', ');
const fmtOff = (rows) => rows.map((r) => `${r.R}: ${r.off.toFixed(3)}`).join(', ');

console.log(`Classic's kick, the whole glass at the middle, ${N}² at ${Math.round(1 / SEC)} steps a second, ${STEPS} steps; the outward travel over the press's down stroke against the squeeze film's, by ring (plate widths from the middle):`);
console.log(`  the gap alone  ${fmt(gap)}`);
console.log(`  the app's      ${fmt(appRead)}`);
console.log(`  and over the whole press and release, Σ|u − u_law| / Σ|u_law|:`);
console.log(`  the gap alone  ${fmtOff(gap)}`);
console.log(`  the app's      ${fmtOff(appRead)}`);
console.log(`  the app's split into the down stroke / the release / once the glass is up: ${appRead.map((r) => `${r.R}: ${r.part.map((x) => x.toFixed(2)).join(' / ')}`).join(', ')}`);

// 0. The case is set.
const pressSteps = arms.app.steps.map((s, i) => drives[i] && drives[i].presses.some((p) => p.depth > 0));
/*
  Wherever the app's stepPlateSlosh handed the dish a drive, the dish
  stepped (a dish whose kernels are not built is handed one and steps
  nothing, and the app's arm would read the control's numbers). Not that it
  is handed the kick: 53-1b may hand it the gap's squeeze instead, or none.
*/
const driven = drives.filter(Boolean).length;
const dishRan = arms.app.steps.every((s, i) => !drives[i] || s.dish);
const controlQuiet = arms.gap.steps.every((s) => !s.dish);
const rest = arms.gap.rest;
const closed = Math.max(...arms.gap.steps.map((s) => (rest - s.mid) / rest));
const midRing = Math.floor(RINGS.length / 2);
const fastest = Math.max(...arms.gap.steps.map((s) => s.rings[midRing].law));
// The glass went as deep as it was pressed (glassPress's depth at the middle, all of it by the hold's end): a press of the wrong depth moves the law and the flow together, and the control would not see it.
const deep = arms.gap.depth / rest;
check(`0. the case is set: the dish's kernels built (${prep ? `${prep.built} of ${prep.asked}` : 'none'}) and the dish stepped on every step the app handed it a drive (${driven}, ${pressSteps.filter(Boolean).length} of them pressing; ${dishRan ? 'all stepped' : 'NOT all stepped'}) and on none of the control's, the glass closed the middle ${(100 * closed).toFixed(1)}% of the rest gap (at least ${100 * CLOSED}%, and within 2% of the ${(100 * deep).toFixed(1)}% it was pressed), the law's outward speed at ${RINGS[midRing]} up to ${fastest.toFixed(3)} plate widths a second (at least ${FAST})`,
  !!prep && prep.built === prep.asked && prep.asked >= 5 && dishRan && controlQuiet && closed >= CLOSED && Math.abs(closed / deep - 1) <= 0.02 && fastest >= FAST && Math.abs(rest - REST) < 1e-4);

// 1. The control reads the law.
const gWorst = worst(gap, (r) => Math.abs(r.ratio - 1)), gOff = worst(gap, (r) => r.off);
check(`1. the gap's push alone reads the squeeze film: the down stroke's outward travel within ${100 * CONTROL}% of the law's at every ring (worst ${(100 * Math.abs(gWorst.ratio - 1)).toFixed(1)}% at ${gWorst.R}), and over the whole press and release within ${100 * CONTROL}% of it (worst ${(100 * gOff.off).toFixed(1)}% at ${gOff.R})`,
  finite(gap) && gap.every((r) => r.lawTravel > 0 && Math.abs(r.ratio - 1) <= CONTROL && r.off <= CONTROL));

// 2. [press] The app's press pushes once.
const aWorst = worst(appRead, (r) => Math.abs(r.ratio - 1));
const controlRight = finite(gap) && gap.every((r) => Math.abs(r.ratio - 1) <= CONTROL && r.off <= CONTROL);
owedCheck('press', controlRight && finite(appRead) && appRead.every((r) => r.ratio >= OVER_MAIN && r.ratio <= OVER_MAIN_TOP),
  `2. the app's press (the gap and the dish handed the kick) pushes the liquid out once: the down stroke's outward travel within ${100 * ONE}% of the squeeze film's at every ring`,
  appRead.every((r) => Number.isFinite(r.ratio) && Math.abs(r.ratio - 1) <= ONE),
  `worst ${aWorst.ratio.toFixed(3)} of the law at ${aWorst.R} (owed while every ring reads ${OVER_MAIN} to ${OVER_MAIN_TOP} times it, main's 1.28 to 1.47: the dish's push on top of the gap's)`);

// 3. [cycle] And over the whole press and release.
const aOff = worst(appRead, (r) => r.off);
owedCheck('cycle', controlRight && finite(appRead) && appRead.every((r) => r.off >= CYCLE_MAIN[0] && r.off <= CYCLE_MAIN[1]),
  `3. and over the whole press and release, the flow within ${100 * ONE}% of the squeeze film's at every ring (Σ|u − u_law| over Σ|u_law|): a lid on a film moves the liquid only while it moves`,
  finite(appRead) && appRead.every((r) => r.off <= ONE),
  `worst ${(100 * aOff.off).toFixed(1)}% at ${aOff.R} (owed while every ring reads ${CYCLE_MAIN[0]} to ${CYCLE_MAIN[1]}, main's 0.65 to 0.91)`);

const failed = checks.filter((c) => !c).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
