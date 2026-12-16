/**
 * The glass's slide asks the carries the same a second at thirty as at
 * sixty (PLAN 46e-7e-7).
 *
 * When the cover glass slides (Glass Smear, Plate Rock's cover) the film
 * rides with it, and the solver takes the whole cells of that drift out of
 * the carries by a shift (driftCells, driftShift): up to DRIFT_MOST of them,
 * past which the rest rides in the carries' substeps. That most was eight
 * cells a step at every step rate, so on a plate whose glass slid more than
 * four cells a sixtieth a step at thirty (two sixtieths, twice the slide)
 * left its excess over eight in the carries: on the lab's rocked, pressed
 * Classic plate (`npm run substeps`' plate) at Speed 0.3 the fastest face
 * asked 3.1 times sixty's at 256² and 3.3 at 384² (46e-7e-3's probe), not
 * the twice a flow the same a second asks, and the governor gave up a rung
 * for it. Now DRIFT_MOST is a sixtieth's and a step takes its share
 * (`driftMostOf`). And the app sized the slide itself by the step's whole
 * dt, a speed twice as fast at thirty; it is a sixtieth's share of it now
 * (glassSlide.ts).
 *
 *   1. driftMostOf: eight a sixtieth, sixteen at thirty, eight at 120 (the
 *      carries' own share rule), and thinProject clamps the drift by it.
 *   2. The app's slide is a speed held at every rate: glassSmearVec as
 *      FluidSimulation sizes it gives thirty's step sixty's flow, so the
 *      glass goes as far a second.
 *   3. The lab (128², one second, the rocked, pressed Classic plate at Speed
 *      0.3 with the glass sliding 5.7 cells a sixtieth): the carries'
 *      fastest face over the second, its mean a step, is twice sixty's at
 *      thirty within 10 %, the whole drift taken out at both. Control: the
 *      same lab built with DRIFT_MOST a step at every rate (main before this),
 *      which must read past 2.5 (it read 3.55, SwiftShader, 2026-12-15).
 *   4. And the most is a distance on the plate, not a count of cells (PLAN
 *      46e-7e-8): eight cells of 128² a sixtieth, a sixteenth of the plate,
 *      so 16 on 256², 24 on 384², 64 on 1024². The lab at 256², sixty, the
 *      same plate with the glass at 11.4 cells a sixtieth: the whole drift
 *      is taken out, and the carries' fastest face asks less than the
 *      control's, the same lab with the most eight cells on every grid (main
 *      before this, which takes out eight and a half and leaves the rest in
 *      the carries), by at least half that excess (it read 5.67 against 3.55,
 *      2.12 of an excess of 2.93, SwiftShader, 2026-12-16). Half, not all:
 *      the fastest face is the slide's excess plus the plate's own flow, and
 *      where that flow runs against the slide the two partly cancel.
 *
 * No canvas, so it runs on any adapter that computes.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

const out = 'node_modules/.cache/driftrate-node.mjs';
await build({
  stdin: { contents: "export { driftMostOf, DRIFT_MOST, DRIFT_GRID } from './src/gpu/fluid/constants'; export { glassSmearVec } from './src/lib/glassSlide'; export { stepShare, dtCeiling } from './src/sim/stepping';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
const { driftMostOf, DRIFT_MOST, DRIFT_GRID, glassSmearVec, stepShare, dtCeiling } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);

// 1. The most, and where it is read.
const passes = readFileSync('src/gpu/fluid/passes.ts', 'utf8');
const most = [driftMostOf(1 / 60), driftMostOf(1 / 30), driftMostOf(1 / 120), driftMostOf(undefined)];
const grids = [64, 128, 256, 384, 512, 768, 1024].map((n) => driftMostOf(1 / 60, n));
check('the glass\'s drift taken out of the carries is DRIFT_MOST cells of DRIFT_GRID² a sixtieth, in proportion on finer grids, times the step\'s share, and thinProject clamps by it on its own grid',
  DRIFT_MOST === 8 && DRIFT_GRID === 128 && most.join() === '8,16,8,8' && grids.join() === '8,8,16,24,32,48,64' && driftMostOf(1 / 30, 1024) === 128
    && /const most = driftMostOf\(seconds, this\.N\);\s*\n\s*const whole = \(c: number\) => Math\.max\(-most, Math\.min\(most, Math\.round\(c\)\)\);/.test(passes),
  `${most[0]} at sixty, ${most[1]} at thirty, ${most[2]} at 120, ${most[3]} for a step of no known length; a sixtieth on 64² to 1024²: ${grids.join(', ')}`);

// 2. The slide as FluidSimulation sizes it.
const sim = readFileSync('src/sim/fluidSimulation.ts', 'utf8');
const slideAt = (rate) => {
  const seconds = 1 / rate, dt = Math.min(0.3 * 0.2 * (seconds * 60), dtCeiling(seconds));
  const [x] = glassSmearVec(1, 0, dt / stepShare(seconds));
  return { perStep: x * dt, perSecond: x * dt * rate };
};
const s60 = slideAt(60), s30 = slideAt(30), s120 = slideAt(120);
check('the app sizes the glass\'s slide by a sixtieth\'s share of the step\'s dt, so it goes as far a second at thirty and 120 as at sixty',
  /glassSmearVec\(settings\.glassSmear, settings\.glassSmearAngle \?\? 0, dt \/ stepShare\(this\.dtSeconds\), SMEAR_SCRATCH\)/.test(sim)
    && Math.abs(s30.perSecond / s60.perSecond - 1) < 1e-9 && Math.abs(s120.perSecond / s60.perSecond - 1) < 1e-9,
  `Glass Smear 1 at Speed 0.3: thirty/sixty ${(s30.perSecond / s60.perSecond).toFixed(3)} a second, 120/sixty ${(s120.perSecond / s60.perSecond).toFixed(3)}`);

// 3. The lab's plate, then the control.
const N = 128;
const face = (page, rate, N = 128, steps = rate) => page.evaluate(async ({ N, rate, steps }) => {
  const share = 60 / rate, secs = 1 / rate;
  const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, dt: 0.05 * share, magnetSeconds: secs };
  await lab.create(N, N);
  const s = lab.solver();
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 10; k++) s.addMix(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.04 + 0.04 * rnd(), { oil: 1 });
  await lab.step(1, { ...over, dt: 0.05, magnetSeconds: 1 / 60 });
  const d = new Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = (i % N) / N; d[i * 4 + 1] = ((i / N) | 0) / N; d[i * 4 + 2] = 0.5; d[i * 4 + 3] = 1; }
  lab.addDye(d); lab.flush();
  let seedA = 3; const rndA = () => (seedA = seedA * 16807 % 2147483647) / 2147483647;
  let sum = 0, glass = 0, drift = 0;
  for (let k = 0; k < steps; k++) {
    const t = k / rate;
    // A press every sixth of a second, the rock's turn every three, in real seconds; the glass's slide a speed (smearX, the flow's units), the same at both rates.
    if (k % Math.round(10 / share) === 0) lab.sheetPress(0.3 + 0.4 * rndA(), 0.3 + 0.4 * rndA(), 0.6, 1e-6);
    lab.sheetStep(secs); lab.flush(over.dt);
    lab.setTime(t);
    await lab.step(1, { ...over, smearX: 8, rockX: 0.2 * Math.sin(2 * Math.PI * t / 3), rockY: 0.2 * Math.cos(2 * Math.PI * t / 3) }, true);
    const c = await s.readCarry();
    sum += c.courant; glass = c.glass[0]; drift = c.drift[0];
  }
  return { mean: sum / steps, glass, drift };
}, { N, rate, steps });

const ratio = async (page) => {
  const a = await face(page, 60), b = await face(page, 30);
  return { r: b.mean / a.mean, a, b };
};
// Line 4's plate: 256², sixty, a third of a second.
const FINE = 256, FINE_STEPS = 20;
let now, fine;
{
  const { page, close } = await openLab();
  try { now = await ratio(page); fine = await face(page, 60, FINE, FINE_STEPS); } finally { await close(); }
}
let was;
{
  const plugins = [{ name: 'drift-most-a-step', setup(b) {
    b.onLoad({ filter: /gpu[\\/]fluid[\\/]passes\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), from = 'const most = driftMostOf(seconds, this.N);';
      if (src.split(from).length !== 2) throw new Error('driftrate: thinProject\'s most not found once; name it here');
      return { loader: 'ts', contents: src.replace(from, 'const most = driftMostOf(1 / 60, this.N);') };
    });
  } }];
  const { page, close } = await openLab({ plugins, tag: 'driftstep' });
  try { was = await ratio(page); } finally { await close(); }
}
// Line 4's control: the most eight cells on every grid (main before PLAN 46e-7e-8).
let fineWas;
{
  const plugins = [{ name: 'drift-most-cells', setup(b) {
    b.onLoad({ filter: /gpu[\\/]fluid[\\/]passes\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), from = 'const most = driftMostOf(seconds, this.N);';
      if (src.split(from).length !== 2) throw new Error('driftrate: thinProject\'s most not found once; name it here');
      return { loader: 'ts', contents: src.replace(from, 'const most = driftMostOf(seconds);') };
    });
  } }];
  const { page, close } = await openLab({ plugins, tag: 'driftcells' });
  try { fineWas = await face(page, 60, FINE, FINE_STEPS); } finally { await close(); }
}
const say = (x) => `fastest face ${x.a.mean.toFixed(2)} cells a step at sixty, ${x.b.mean.toFixed(2)} at thirty (${x.r.toFixed(2)}x); glass ${x.a.glass.toFixed(2)} / ${x.b.glass.toFixed(2)} cells a step, taken out ${x.a.drift.toFixed(2)} / ${x.b.drift.toFixed(2)}`;
check('on the rocked, pressed plate with the glass sliding, a step at thirty asks the carries twice sixty\'s (within 10 %), and with the drift\'s most a step at every rate (the control) it asks past 2.5 times',
  Math.abs(now.r / 2 - 1) <= 0.1 && Math.abs(now.b.glass / now.a.glass / 2 - 1) <= 0.05 && Math.abs(now.b.drift - now.b.glass) <= 0.5 && was.r > 2.5,
  `${say(now)}; control: ${say(was)}`);

const sayFine = (x) => `fastest face ${x.mean.toFixed(2)} cells a step, glass ${x.glass.toFixed(2)} cells, taken out ${x.drift.toFixed(2)}`;
const excess = fine.glass - fineWas.drift;
check(`on ${FINE}² the whole drift is taken out, and the carries' fastest face asks less than with the most eight cells on every grid (the control) by at least half the excess the control leaves in them`,
  fine.glass > 10 && Math.abs(fine.drift - fine.glass) <= 0.05 && fineWas.drift <= 8.5 + 1e-6 && excess > 2 && fineWas.mean - fine.mean >= 0.5 * excess,
  `${sayFine(fine)}; control: ${sayFine(fineWas)}; excess ${excess.toFixed(2)} cells, face ${(fineWas.mean - fine.mean).toFixed(2)} less`);

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
