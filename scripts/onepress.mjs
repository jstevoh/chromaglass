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
 * Off the whole-glass looks (no kickGlass, Frame Sway at 0) the same kick
 * is one radius, the rhythm sheet's dent (kickPress's share of three, laid
 * by pressSheetKick), and the dish is still handed it as a pressure head
 * over that radius (layKick, sloshStep). The sheet is a lid over the same
 * thin film: no free surface, no inertia worth the name, so the gap's
 * squeeze solve already moves the liquid at continuity's law, inside the
 * dent and past it, and the dish's head is a second push (lib/slosh.ts
 * shortcut (h)). The same press read round the dent (PLAN 18a-13h-2), the
 * sheet's case and control set up as the glass's:
 *   4. The dent's case is set: the sheet laid, closed the middle by at least
 *      CLOSED and within DENT_DEEP of the depth it was pressed, the dish
 *      stepped wherever the app handed it a drive and never in the control,
 *      the law at least FAST at the dent's middle ring.
 *   5. The control reads the law round the dent: inside it, the down
 *      stroke's travel and the whole run within CONTROL at every ring; past
 *      it, the flow's distance from the law within CONTROL of the dent's own
 *      push. Measured: 1.8%, 1.7% and 0.2% at the worst ring.
 *   6. [dent] Inside the dent the app's press is the squeeze film's: the
 *      down stroke's travel and the whole run within ONE at every ring.
 *      Main: 1.71 to 2.70 times the law on the down stroke (the dish's head
 *      pushes on the steps the sheet holds, and keeps pushing for twenty
 *      steps after the sheet lifts at its ninth: glassHeld's hold and
 *      release, not the sheet's), 0.83 to 1.78 off over the run (the dish's
 *      flow runs back in at five to ten times the law as its press fades).
 *   7. [ring] Past the dent, read apart from inside it: the flow's distance
 *      from the law over the whole run within ONE of the dent's push. The
 *      gap makes only the small flow its own rim's rise and fall asks; the
 *      dish's wave carries out past the dent, runs back in after the sheet
 *      is up and rings on (its sign turns at the outer ring thirty steps
 *      after the sheet lifts). Main: 0.74 to 1.12 of the dent's push.
 *
 * Owed lines print as owed while the app reads in main's own way, the
 * control at the law: 2, every ring OVER_MAIN to OVER_MAIN_TOP times it; 3,
 * every ring CYCLE_MAIN off; 6, every ring inside the dent DENT_MAIN times
 * it and DENT_OFF_MAIN off; 7, every ring past it RING_MAIN. Any other way
 * of failing is red, not owed. 53-1b (#1639) stopped handing the whole-glass
 * kick to the dish, and 2 and 3 pass; the PR that does the same for the dent
 * takes "dent" and "ring" out of --owed in scripts/checks.json and never
 * edits a line or a bar. Lines 0 and 4 ask only that the dish stepped
 * wherever the app handed it a drive, so a fix that hands it nothing needs
 * no change to them. What this does not guard: the dish's own kernel and
 * its ring on a deep tray, where it is the right physics, which `npm run
 * sloshgpu` and `npm run slosh` hold. About a minute and a half on
 * SwiftShader at 192².
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const IDS = ['press', 'cycle', 'dent', 'ring'];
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
/*
  The dent's owed bands, main's way of failing with about a fifth either side
  for another adapter (SwiftShader, 192², 2026-12-17): inside it the down
  stroke read 1.71 to 2.70 times the law and the whole run 0.83 to 1.78 off,
  past it 0.74 to 1.12 of the dent's push. A dish that stops pushing on the
  down stroke but still rings past the dent reads below them and is red.
*/
const DENT_MAIN = [1.4, 3.2], DENT_OFF_MAIN = [0.65, 2.1], RING_MAIN = [0.55, 1.35];
/*
  Those bands were measured on a flat dish, and they are bands on the dish's
  push in units of the squeeze film's: the law's flow out through a ring is
  the gap's loss inside it over the ring's depth, so the same press made in a
  deeper gap drives a slower law. PR 1872 (PLAN 42a-1) curved the default
  dish, and the dent's middle now rests 1.50 times as deep (0.0450 against
  0.03). The sheet presses the same depth in it (63.9% of the flat rest and
  42.5% of the dome's, 0.0192 and 0.0191 deep), the law's fastest outward
  speed fell from 0.338 to 0.220 plate widths a second (1/1.54), and the
  dish's push did not move: what the app adds over the law went from 1.71 to
  2.57 of the law at 0.0938, from 178.7% to 271.4% off over the run, and past
  the dent from 112.9% to 171.4%, each about 1.5 times (main with and without
  PR 1872, SwiftShader, 192², 2026-12-22). So the bands are scaled by the
  dent's own rest over REST, the excess over the law for line 6's ratio and
  the whole of the off and ring readings, which are excess already. On a
  flat dish the scale is 1 and the bands are the ones above; a dish that
  pushes twice as hard as main's still reads outside them.
*/
/*
  The floors of the dent's two bands take a steeper scale than their tops.
  Main's lowest readings moved by more than the rest did, 1.80 times for the
  dent's excess (0.71 to 1.28) and 1.76 for its off reading (0.83 to 1.46)
  against k = 1.50, so a floor scaled by k alone would sit further under
  them than the flat dish's floor sits under its own (a margin of 0.47 of
  the reading against 0.56, and 0.67 against 0.78): a band wider in effect,
  which a check here must not be. LOW_LEAN brings the floor's scale to 1.80
  at k = 1.5 (1 + 0.5 * 1.6), keeping the flat dish's margin; at k = 1 both
  scales are 1. The tops and the ring band keep their margins at k (1.28
  against 1.29, 1.16 against 1.18, 0.73/1.18 against 0.74/1.21).
*/
const LOW_LEAN = 1.6;
const domeBands = (k) => {
  const low = 1 + (k - 1) * LOW_LEAN;
  return {
    dent: [1 + (DENT_MAIN[0] - 1) * low, 1 + (DENT_MAIN[1] - 1) * k],
    off: [DENT_OFF_MAIN[0] * low, DENT_OFF_MAIN[1] * k],
    ring: RING_MAIN.map((x) => x * k),
  };
};
/*
  The sheet closed its middle 1.2% short of the depth sheetPress reports
  (64.2% of the rest gap against 65.0%, measured; the glass reads its own
  depth exactly). Likely why: the middle was still closing about 0.0008 of
  the gap a step at step 8 (0.0115 to 0.0107) when the sheet lifted at step
  9, so the film let it go before it got there, and the shortfall rides on
  the hold and the liquid's viscosity. 5% leaves room for that and another
  adapter's rounding; a press of the wrong depth (half, or twice) is tens of
  percent off.
*/
const DENT_DEEP = 0.05;
const CLOSED = 0.1;
const FAST = 0.1;
const REST = 0.03;
/*
  The rest gap the press starts from, read at the press's own middle cell.
  Lines 0 and 4 held it to REST, the flat 2 mm every look rested at, as a
  guard that the lab laid the dish it meant to and not a dish already
  pressed or already drained. PR 1872 (PLAN 42a-1) curved every dish a
  little: the default Plate Shape 0.5 rests 3 mm deep in the middle and
  1 mm at the rim, so the middle cell rests at 0.0450 and both lines went red
  on the owner's Mac (deploy 2037) and here with a press that was otherwise
  right in every number. The guard keeps its job against the dish the app
  now ships: the rest the solver laid must be the dome's own at that cell,
  lib/sheet.ts plateRest, the CPU's copy of the line wgsl/fluid/gap.ts
  squeezeUpdate runs, to the same 1e-4. A dish laid flat by mistake (0.03 against
  0.0450 at the middle) or pressed before the read still fails it. The law
  each ring is held to was always the ring's own mean gap (hs/hn below), so
  nothing else here read the flat number.
*/
const restOf = (cx, n, curve) => {
  const u = (Math.floor(cx * n) + 0.5) / n;
  return app.plateRest(u, u, curve);
};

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
      "export { layKick } from './src/sim/kickLay.ts';",
      "export { SloshClock, SloshSpin } from './src/lib/slosh.ts';",
      "export { velocityPerPlateSecond } from './src/lib/vortexPair.ts';",
      "export { plateRest } from './src/lib/sheet.ts';",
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
// The solver's step must carry the dish's curve: without it the check's rest and the solver's would both fall back to flat and pass on a dish the app does not ship (PLAN 42a-4).
if (!Number.isFinite(P.plateCurve) || P.plateCurve !== settings.plateCurve) throw new Error(`onepress: the solver's step carries Plate Shape ${P.plateCurve}, the settings ${settings.plateCurve}`);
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

/*
  The rhythm sheet's dent (PLAN 18a-13h-2): the same kick off the
  whole-glass looks, where kickPress gives the sheet's one radius and the
  app presses the solved sheet (sim/stepping.ts pressSheetKick, laid by
  liftStep) and still hands the dish the dent as a pressure head
  (layKick's dishKicks, sloshStep's presses). Classic's own step and liquid,
  its Press the Whole Glass off: the one thing changed is which lid closes.
  Pressed where layKick presses it (the cell's middle), and the rings read
  round that point.
*/
const nu = app.thinGapViscosity(settings.gapThickness);
const kd = app.kickPress(nu, 0, undefined, false);
const ad = app.kickDepth(1, 0.8, 1) * kd.share;
const dentR = kd.radii[0] / 128;
const centre = (Math.round(0.5 * GRID) + 0.5) / GRID;
const DENT_STEPS = Number(process.env.DENT_STEPS) || 60;
const DENT_IN = [0.25, 0.5, 0.75].map((f) => +(f * dentR).toFixed(4));
const DENT_OUT = [1.25, 1.5, 2].map((f) => +(f * dentR).toFixed(4));
const DENT_RINGS = [...DENT_IN, ...DENT_OUT];
/*
  What the dish is handed comes from the app's own layKick, not a copy of
  it: the obvious fix for 18a-13h-3 is to drop layKick's push of the dent,
  as 53-1b dropped the whole glass's, and a hand-built kick here would go on
  pressing the dish after that fix, leaving lines 6 and 7 owed for good.
  The plate is a stand-in that takes the solved sheet's branch (a gpu, a
  thin gap, one radius) and records the sheet's press; whatever dishKicks
  it is left holding is what stepPlateSlosh steps.
*/
const sheetPresses = [];
const dentPlate = {
  size: GRID, gpu: { coverMetres: undefined }, thinGap: true,
  pressLift: { press() {} },
  sheet: { h0: 0, setLiquid() {}, pressVolume(...a) { sheetPresses.push(a); } },
  glassPress: { press() { return { cells: 0, depth: 0 }; } },
  kickRelease: { kick() {} },
  pressedCells: { kick: 0 }, pressedDepth: { kick: 0 },
  dishKicks: [],
  applySquish() {},
};
app.layKick(dentPlate, Math.round(0.5 * GRID), Math.round(0.5 * GRID), ad, 0, kd.radii, nu, 0);
const dentKicks = dentPlate.dishKicks;
const dentPushed = dentKicks.length;
const dentAt = dentKicks.every((k) => Math.abs(k.x - centre) < 1e-9 && Math.abs(k.y - centre) < 1e-9);
const dentClock = new app.SloshClock(), dentSpin = new app.SloshSpin();
const dentDrive = { ax: 0, ay: 0, nu: 0, presses: [], level: true, spin: 0, spinRate: 0 };
const dentDrives = [];
for (let s = 0; s < DENT_STEPS; s++) {
  let got = null;
  app.stepPlateSlosh({ setSlosh: (d) => { got = d ? JSON.parse(JSON.stringify(d)) : null; } }, true, 0, 0, 0, 0, 0, 0, 0, P, dentClock, dentSpin, dentKicks, [], dentDrive);
  dentDrives.push(got);
}

/*
  One press, one arm: 'glass' presses the clock glass whole at the middle
  (glassPress, glassStep), 'dent' the rhythm sheet at `cx` (sheetPress,
  sheetStep); the app's arm replays the dish's drives, the control hands it
  none. Every step reads the gap and the flow round each ring centred on `cx`.
*/
async function pressArm(page, o) {
  return page.evaluate(async ({ N, P, a, radii, drives, arm, perSecond, steps: STEPS, rings: RINGS, SEC, kind, cx, nu }) => {
    await lab.create(N, N);
    await lab.step(1, { ...P, dt: 1e-6 });
    const prep = await pressLab.prepareDish();
    let was = (await lab.squeeze()).gap;
    const at = (g, n) => g[Math.floor(cx * n) * (n + 1)];
    const restN = Math.sqrt(was.length);
    const rest = at(was, restN);
    const curve = P.plateCurve;
    const depth = kind === 'glass' ? lab.glassPress(0.5, 0.5, a, radii) : lab.sheetPress(cx, cx, a, nu, undefined, curve);
    const steps = [];
    for (let s = 0; s < STEPS; s++) {
      if (kind === 'glass') lab.glassStep(SEC, P.gapSpring, curve);
      else lab.sheetStep(SEC, P.gapSpring, curve);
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
          const r = Math.hypot((i + 0.5) / n - cx, (j + 0.5) / n - cx), k = i + j * n;
          if (r < R) lost -= (q.gap[k] - was[k]) / SEC / (n * n);
          if (Math.abs(r - R) < 1 / n) { hs += q.gap[k]; hn++; }
        }
        // The flow's outward part round the same ring, in plate widths a second.
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N - cx, y = (j + 0.5) / N - cx, r = Math.hypot(x, y);
          if (Math.abs(r - R) < 1 / N) { const o = (i + j * N) * 4; us += (v[o] * x + v[o + 1] * y) / r * perSecond; un++; }
        }
        return { law: lost / (2 * Math.PI * R * (hs / hn)), u: us / un };
      });
      const mid = at(q.gap, n);
      steps.push({ dish, mid, rings, live: kind === 'glass' ? !!lab.glassState()?.live : !!lab.sheetState()?.live });
      was = q.gap;
    }
    return { prep, rest, restN, depth, steps };
  }, o);
}

const { page, close } = await openLab({ entry: 'scripts/onepress-entry.ts' });
const arms = {}, dentArms = {};
let prep = null;
try {
  for (const arm of ['gap', 'app']) {
    arms[arm] = await pressArm(page, { N, P, a, radii: kp.radii, drives, arm, perSecond, steps: STEPS, rings: RINGS, SEC, kind: 'glass', cx: 0.5, nu });
    prep = arms[arm].prep;
  }
  for (const arm of ['gap', 'app']) {
    dentArms[arm] = await pressArm(page, { N, P, a: ad, radii: kd.radii, drives: dentDrives, arm, perSecond, steps: DENT_STEPS, rings: DENT_RINGS, SEC, kind: 'dent', cx: centre, nu });
  }
} finally { await close(); }

/** Per ring: the down stroke's outward travel over the law's, and the whole run's Σ|u − law| / Σ|law|. */
function read(steps, rings = RINGS, mid = Math.floor(RINGS.length / 2)) {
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
  return rings.map((R, k) => {
    let travel = 0, lawTravel = 0, off = 0, lawAll = 0;
    const part = [0, 0, 0];
    steps.forEach((s, i) => {
      const { u, law } = s.rings[k];
      if (down[i]) { travel += u * SEC; lawTravel += law * SEC; }
      off += Math.abs(u - law) * SEC; lawAll += Math.abs(law) * SEC;
      part[down[i] ? 0 : up >= 0 && i >= up ? 2 : 1] += Math.abs(u - law) * SEC;
    });
    return { R, ratio: travel / lawTravel, off: off / lawAll, lawTravel, lawAll, miss: off, part: part.map((x) => x / lawAll) };
  });
}
const gap = read(arms.gap.steps), appRead = read(arms.app.steps);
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
const restWant = restOf(0.5, arms.gap.restN, P.plateCurve);
const closed = Math.max(...arms.gap.steps.map((s) => (rest - s.mid) / rest));
const midRing = Math.floor(RINGS.length / 2);
const fastest = Math.max(...arms.gap.steps.map((s) => s.rings[midRing].law));
// The glass went as deep as it was pressed (glassPress's depth at the middle, all of it by the hold's end): a press of the wrong depth moves the law and the flow together, and the control would not see it.
const deep = arms.gap.depth / rest;
check(`0. the case is set: the middle rests at ${rest.toFixed(4)} (the dish's own ${restWant.toFixed(4)} at Plate Shape ${P.plateCurve}), the dish's kernels built (${prep ? `${prep.built} of ${prep.asked}` : 'none'}) and the dish stepped on every step the app handed it a drive (${driven}, ${pressSteps.filter(Boolean).length} of them pressing; ${dishRan ? 'all stepped' : 'NOT all stepped'}) and on none of the control's, the glass closed the middle ${(100 * closed).toFixed(1)}% of the rest gap (at least ${100 * CLOSED}%, and within 2% of the ${(100 * deep).toFixed(1)}% it was pressed), the law's outward speed at ${RINGS[midRing]} up to ${fastest.toFixed(3)} plate widths a second (at least ${FAST})`,
  !!prep && prep.built === prep.asked && prep.asked >= 5 && dishRan && controlQuiet && closed >= CLOSED && Math.abs(closed / deep - 1) <= 0.02 && fastest >= FAST && Math.abs(rest - restWant) < 1e-4);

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

/*
  The rhythm sheet's dent (18a-13h-2): Classic's kick off the whole-glass
  looks, one radius at the middle, the gap's sheet pressed as the app lays it
  and the dish handed the dent as the app hands it. Inside the dent, each
  ring as the glass's are read (the down stroke's travel, the whole run's
  distance from the law). Outside it the gap barely changes (the sheet's
  volume goes to its own rim, kickRoom), so the law there is small and a
  ring's own Σ|u_law| would turn a rounding into a ratio: the flow's
  distance from the law past the dent is read over the dent's own push, the
  law's whole travel at its outermost inside ring.
*/
const dGap = read(dentArms.gap.steps, DENT_RINGS, 1), dApp = read(dentArms.app.steps, DENT_RINGS, 1);
const inside = (rows) => rows.slice(0, DENT_IN.length);
const scale = (rows) => rows[DENT_IN.length - 1].lawAll;
const outside = (rows) => rows.slice(DENT_IN.length).map((r) => ({ R: r.R, ring: r.miss / scale(rows) }));
const fmtRing = (rows) => outside(rows).map((r) => `${r.R}: ${r.ring.toFixed(3)}`).join(', ');
console.log(`The rhythm sheet's dent, radius ${dentR} (${kd.radii[0]} cells) at the middle, ${DENT_STEPS} steps; inside it, the down stroke's outward travel over the law's:`);
console.log(`  the gap alone  ${fmt(inside(dGap))}`);
console.log(`  the app's      ${fmt(inside(dApp))}`);
console.log(`  inside it over the whole press and release, Σ|u − u_law| / Σ|u_law|:`);
console.log(`  the gap alone  ${fmtOff(inside(dGap))}`);
console.log(`  the app's      ${fmtOff(inside(dApp))}`);
console.log(`  past it, Σ|u − u_law| over the law's whole travel at ${DENT_IN[DENT_IN.length - 1]} (the dent's own push):`);
console.log(`  the gap alone  ${fmtRing(dGap)}`);
console.log(`  the app's      ${fmtRing(dApp)}`);

// 4. The dent's case is set.
const dDriven = dentDrives.filter(Boolean).length;
const dPressing = dentDrives.filter((d) => d && d.presses.some((p) => p.depth > 0)).length;
const dDishRan = dentArms.app.steps.every((s, i) => !dentDrives[i] || s.dish);
const dQuiet = dentArms.gap.steps.every((s) => !s.dish);
const dRest = dentArms.gap.rest;
const dRestWant = restOf(centre, dentArms.gap.restN, P.plateCurve);
const dClosed = Math.max(...dentArms.gap.steps.map((s) => (dRest - s.mid) / dRest));
const dDeep = dentArms.gap.depth / dRest;
const dFastest = Math.max(...dentArms.gap.steps.map((s) => s.rings[1].law));
const dLive = dentArms.gap.steps.some((s) => s.live);
const dPrep = dentArms.app.prep;
const dPrepOk = !!dPrep && dPrep.built === dPrep.asked && dPrep.asked >= 5;
// layKick pressed the sheet once, where the lab presses it; what it handed the dish, the dish must have pressed with.
const dSheetOk = sheetPresses.length === 1 && Math.abs(sheetPresses[0][0] - centre) < 1e-9 && Math.abs(sheetPresses[0][1] - centre) < 1e-9;
const dHanded = dentPushed > 0 ? dentAt && dPressing > 0 : dDriven === 0;
check(`4. the dent's case is set: the dent's middle rests at ${dRest.toFixed(4)} (the dish's own ${dRestWant.toFixed(4)}), the app's layKick pressed the sheet (${sheetPresses.length} press${dSheetOk ? ', at the lab\'s point' : ', NOT at the lab\'s point'}) and handed the dish ${dentPushed} kick${dentPushed === 1 ? '' : 's'}, the dish's kernels built in the app's arm (${dPrep ? `${dPrep.built} of ${dPrep.asked}` : 'none'}), the sheet laid (${dLive ? 'live' : 'NOT live'}) and closed the middle ${(100 * dClosed).toFixed(1)}% of the rest gap (at least ${100 * CLOSED}%, and within ${100 * DENT_DEEP}% of the ${(100 * dDeep).toFixed(1)}% it was pressed), the dish stepped on every step the app handed it a drive (${dDriven}, ${dPressing} of them pressing; ${dDishRan ? 'all stepped' : 'NOT all stepped'}) and on none of the control's, the law's outward speed at ${DENT_IN[1]} up to ${dFastest.toFixed(3)} plate widths a second (at least ${FAST})`,
  dSheetOk && dHanded && dPrepOk && dLive && dDishRan && dQuiet && dClosed >= CLOSED && Math.abs(dClosed / dDeep - 1) <= DENT_DEEP && dFastest >= FAST && Math.abs(dRest - dRestWant) < 1e-4);

// 5. The dent's control reads the law, inside and past it.
const dIn = inside(dGap), dOut = outside(dGap);
const dControlRight = finite(dGap) && dIn.every((r) => r.lawTravel > 0 && Math.abs(r.ratio - 1) <= CONTROL && r.off <= CONTROL) && dOut.every((r) => Number.isFinite(r.ring) && r.ring <= CONTROL);
const dgWorst = worst(dIn, (r) => Math.abs(r.ratio - 1)), dgOff = worst(dIn, (r) => r.off), dgRing = worst(dOut, (r) => r.ring);
check(`5. the sheet's push alone reads the squeeze film round the dent: inside it the down stroke's travel within ${100 * CONTROL}% of the law's (worst ${(100 * Math.abs(dgWorst.ratio - 1)).toFixed(1)}% at ${dgWorst.R}) and the whole run within ${100 * CONTROL}% (worst ${(100 * dgOff.off).toFixed(1)}% at ${dgOff.R}), past it the flow's distance from the law within ${100 * CONTROL}% of the dent's push (worst ${(100 * dgRing.ring).toFixed(1)}% at ${dgRing.R})`,
  dControlRight);

// 6. [dent] Inside the dent, the app's press is the squeeze film's.
const bands = domeBands(dRestWant / REST);
const band = (b) => `${b[0].toFixed(2)} to ${b[1].toFixed(2)}`;
const daIn = inside(dApp), daWorst = worst(daIn, (r) => Math.abs(r.ratio - 1)), daOff = worst(daIn, (r) => r.off);
owedCheck('dent', dControlRight && finite(dApp) && daIn.every((r) => r.ratio >= bands.dent[0] && r.ratio <= bands.dent[1] && r.off >= bands.off[0] && r.off <= bands.off[1]),
  `6. inside the dent, the app's press (the sheet and the dish handed the dent) is the squeeze film's: the down stroke's outward travel within ${100 * ONE}% of the law's and the whole press and release within ${100 * ONE}% of it, at every ring`,
  finite(dApp) && daIn.every((r) => Math.abs(r.ratio - 1) <= ONE && r.off <= ONE),
  `worst ${daWorst.ratio.toFixed(3)} of the law at ${daWorst.R}, ${(100 * daOff.off).toFixed(1)}% off over the run at ${daOff.R} (owed while every ring reads ${band(bands.dent)} times it and ${band(bands.off)} off, the flat dish's bands scaled by the dent's rest, ${(dRestWant / REST).toFixed(2)} of REST; main's 2.28 to 3.57 and 1.46 to 2.71 on the 0.5 dish, 1.71 to 2.70 and 0.83 to 1.78 flat: the dish's head pushing on top of the sheet's)`);

// 7. [ring] Past the dent, no ring the gap cannot make.
const daRing = worst(outside(dApp), (r) => r.ring);
owedCheck('ring', dControlRight && finite(dApp) && outside(dApp).every((r) => r.ring >= bands.ring[0] && r.ring <= bands.ring[1]),
  `7. past the dent, the app's flow within ${100 * ONE}% of the dent's push from the squeeze film's, over the whole press and release: a lid on a film makes no ring beyond the liquid it moves`,
  finite(dApp) && outside(dApp).every((r) => r.ring <= ONE),
  `worst ${(100 * daRing.ring).toFixed(1)}% at ${daRing.R} (owed while every ring past it reads ${band(bands.ring)}, main's 1.13 to 1.71 on the 0.5 dish, 0.74 to 1.12 flat: the dish's wave)`);

const failed = checks.filter((c) => !c).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
