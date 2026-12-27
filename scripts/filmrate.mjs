#!/usr/bin/env node
/**
 * `npm run filmrate`: Classic's flow keeps its pace when the step rate
 * halves (PLAN 47p-7c-2w-d-3f, 19ak-54; the films' account in
 * wgsl/fluid/capFace.ts).
 *
 * What was reported (thread "Find the fast oil face on the MacBook Pro",
 * PR #1541). On the MacBook Pro, Classic's fastest carried face reached 428
 * and 579 cells a step on 512², a few steps after the governor dropped the
 * step rate from sixty a second to thirty, in open film at rest gap, with
 * no press, pour or bubble near it, and flipping sign from step to step.
 * The lab played it: at 256² the fastest face went 2.4 → 4.4 cells a step
 * (a step twice as long carries twice as far), at 512² 3.5–7.7 → 9–23.
 *
 * What was measured (this check's own run, Classic's dish at 512², fifteen
 * steps at sixty and then at thirty, the carry's fastest face each step):
 *
 *   - The oil's surface tension drives it: with Oil Tension 0 from the
 *     drop on, the fastest face fell to 4 and died away; with Film Hold 0
 *     (no films: every edge laid as a body's) it read 1.9 times sixty's,
 *     the doubling; as shipped, 2.7 times and still growing, capped.
 *   - The films (wgsl/fluid/capFace.ts's account of them, PLAN 19ak-31): a
 *     film's pull is laid as a thread's, its kind the thread's, so it is
 *     spread at the thread's width. But a thread's pull is slowed by
 *     THREAD_PULL and a film's is not: the film pulls with the whole σκ.
 *     The thread's width is set for the slowed pull, whose waves relax
 *     about the same distance a step at any grid and rate (S·slow, a
 *     constant), so it is a fixed 0.9 cells; a whole pull's waves relax
 *     MσΔt·k³, eight times as far on 512² as on 256² and twice as far at
 *     thirty a second as at sixty. Spread too narrow for its own pull, a
 *     film's short waves overshoot every step and come back larger the
 *     other way (the step's account, above CAP_REACH): the flip from step
 *     to step, growing until the carry capped it. On 256² at sixty the two
 *     widths are one number (the slowed pull is the whole one there), which
 *     is where Film Hold was measured.
 *   - #1549 spread a film at its whole pull's width (the body's), which
 *     held this check but let go of drops, and on the lab's Classic at 256²
 *     and sixty (a higher tension: the slow share 0.36, not 0.98) left the
 *     plate climbing between presses (`npm run substeps` red, PLAN 19ak-54).
 *     Since 19ak-54 the width stays the thread's and a film's pull is slowed
 *     by THREAD_PULL as a thread's is: its edges are as few cells apart.
 *     That let go of Classic's held drops (classicdish 13 of 18 at 384²), so
 *     since 47p-7c-2w-d-3f-c a film keeps its whole pull up to FILM_S_MOST
 *     cells³ a step (12.7 at 384² and sixty) and only past it is slowed to
 *     that S: 3.77 → 7.90 here (2.10); at 32 it read 2.77.
 *   - Since 47p-7c-2w-d-3f-d a film keeps its whole pull at every S, spread
 *     at its whole pull's width along its edge only (capFace.ts's FILM_WALK),
 *     so the film's other edge, two or three cells across, is never read.
 *     After 47p-7c-2w-d-3g that read 2.61 (3.87 → 10.08): the fastest faces
 *     at thirty sat where the walk was cut, a lone thread's cell inside a
 *     patch of film and a film running into its drop's open edge. Since
 *     3f-d-2 the walk runs on through both: 3.80 → 7.44 (1.96).
 *   - Since 13-native-1h-2i a film has no kind of its own: Film Hold's push
 *     is laid at the faces on the edge's own σκ, and the edge is a body's
 *     like any other, spread at a body's width. What that reads is below.
 *
 * Asked, on Classic's own dish (laid by the app's seedPreset, its step as
 * FluidSimulation hands the solver at each rate, as classichand lays it):
 * SETTLE steps at sixty with a kick on the first (the lay's first motion
 * and the kick's dying away), then WINDOW seconds at sixty and the same
 * WINDOW seconds at thirty, each opened by Classic's own kick (kickDepth,
 * kickPress's discs) at the same place in its window, so the two windows
 * read the same motion at two step lengths:
 *
 *   1. The flow keeps its pace: the carry's mean fastest face over the
 *      window at thirty is at most PACE times its mean over the window at
 *      sixty (a step twice as long carries twice as far), and so is the
 *      mean of the window's last LAST steps at thirty (main's grew there
 *      until the carry capped it); no step at thirty asks past what the
 *      grid can carry (carryPlan's capped, sub[3]); and the flow at sixty
 *      is at least MOVING cells a step (a plate gone still reads any ratio).
 *   2. The control: the same run on a lab built with a film's whole pull
 *      laid as a thread's, at the thread's width (lab.mjs's plugins, the
 *      line that says which law an edge is laid by, given the films back;
 *      the run throws if the plugin did not take it) moves as much at sixty
 *      and grows too fast at thirty, or is capped there, so the ask can see
 *      the fault. A control that had stopped the plate shows nothing, and is
 *      a FAIL.
 *
 * Several kicks, not one (PLAN 53-16o). One kick's ratio is a poor witness:
 * scaled by a part in a hundred thousand it moved by 0.4, and five runs of
 * one main on one Mac read 2.32, 2.70, 2.59, 2.59 and 2.61 against a bar of
 * 2.4 that was set on single readings. So each of the two asks runs the
 * whole thing KICKS times, each on a freshly laid plate with its kicks at
 * places drawn further down one stream (the first is the reading this check
 * used to make), and holds the MEAN of the ratios to the same bar. Every
 * kick's ratio is printed, with their mean, range and the mean's standard
 * error, so a change of 0.1 can be told from the swing. No bar moved. A kick
 * that stops the plate, or one step asking past what the grid can carry,
 * still fails line 1.
 *
 * And printed, not asked (it is arithmetic on capSpreadFor): on every grid
 * from 256² to 1024² and every step rate the governor takes, the linear
 * wave's most for a film's whole pull as laid (at its own width along the
 * edge) and at the thread's width (the fault). It says where to look, the
 * runs say what holds.
 *
 *   npm run filmrate                     (any adapter that computes: scripts/lab.mjs)
 *   N=384 node scripts/filmrate.mjs
 *   KICKS=1 node scripts/filmrate.mjs    (one reading, for a quick look; not the check)
 *
 * On software WebGPU at 512² each kick is some minutes; on a Mac's GPU, seconds.
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const N = Number(process.env.N) || 512, GRID = 192;
const SETTLE = 15, WINDOW = 0.3, LAST = 4;
const KICKS = Number(process.env.KICKS) || 5;
/*
  A step twice as long carries twice as far: 2. #1549's films read 2.12
  (3.90 → 8.24 cells a step), its window's last four steps 2.26; the
  main it was cut from 3.84 and 4.79, still climbing when the carry capped
  two steps. 2.4 leaves the doubling a fifth for which faces the kicks land
  near. 19ak-54's films, slowed as threads at the thread's width, read 2.11
  (3.72 → 7.86), the window's end 1.98; 3f-c's, whole up to FILM_S_MOST 16,
  2.10 (3.77 → 7.90), the window's end 2.16. 3f-d's walk cut at every
  change of kind read 2.61 (3.87 → 10.08) on 3g's main; walked along the
  whole edge (3f-d-2) 1.96 (3.80 → 7.44), the window's end 1.75, its
  control 3.04. All of those are single kicks, and the swing between kicks
  is larger than most of their differences (53-16o): the bar is now held by
  the mean of KICKS.
*/
const PACE = 2.4;
const MOVING = 2;        // cells a step at sixty: the run measured 4.9

let failed = 0;
const line = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'filmrate', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export { kickDepth, kickPress } from './src/lib/squish.ts'; export { thinGapViscosity, NU_REF, OIL_CELLS } from './src/gpu/fluid/constants.ts'; export { capSpreadFor, CAP_LIMIT, CAP_WIDTHS, CAP_SHARES } from './src/gpu/wgsl/fluid/capFace.ts'; export { THREAD_PULL } from './src/gpu/wgsl/fluid/capillary.ts'; export { STEP_RATES } from './src/lib/governor.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const settings = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings };

/*
  The note first (no GPU). The most of g·(3λΔt + 2) over the edge's waves, as
  capSpreadFor reads it, for a pull of S cells³ a step gathered at a width w.
  S at 256² and sixty is capFaces' own S on the lab's Classic (3.77, read
  off the lab in 47p-7c-2w-d-3f-c's thread; 12.7 at 384², 30.2 at 512²), and
  goes as N³ and as the step's seconds; the slowed pull's S·slow is
  THREAD_PULL·OIL_CELLS·pair whatever the grid and rate (1.35 there: the
  note before 3f-c took that for the whole S).
*/
function mostWave(S, w, one) {
  let m = 0;
  const spread = (k) => (one ? Math.exp(-0.5 * k * k * w * w) : app.CAP_WIDTHS.reduce((g, v, i) => g + app.CAP_SHARES[i] * Math.exp(-0.5 * (k * w * v) ** 2), 0));
  for (let k = 0.02; k <= Math.PI; k += 0.02) m = Math.max(m, spread(k) * (3 * S * k ** 3 * Math.cos(k / 2) ** 4 + 2));
  return m;
}
{
  const S256 = Number(process.env.S256) || 3.77;
  const slowS = Number(process.env.SLOW_S) || 1.35;   // THREAD_PULL·OIL_CELLS·pair, the pair about a third (capFaces' comment)
  const thread = app.capSpreadFor(slowS, true);
  let worstNow = 0, worstOld = 0, oldBad = [];
  const at = Math.max(thread, 0.05);
  for (const n of [256, 384, 512, 768, 1024]) for (const rate of app.STEP_RATES) {
    // Rounded to 1% as capSpreadFor rounds it (its last two answers are kept by that S).
    const S = Math.exp(Math.round(Math.log(S256 * (n / 256) ** 3 * (60 / rate)) * 100) / 100);
    // A film's whole pull at its own width along the edge (capSpreadFor's, the body's four Gaussians); and at the thread's, one.
    const now = mostWave(S, app.capSpreadFor(S)), old = mostWave(S, at, true);
    worstNow = Math.max(worstNow, now); worstOld = Math.max(worstOld, old);
    if (old > 4 && rate === 30 && n >= 384) oldBad.push(`${n}²`);
  }
  console.log(`note: a film's whole pull spread along its edge at its own width: the linear wave's g·(3λΔt + 2) at most ${worstNow.toFixed(2)} (its bound ${app.CAP_LIMIT}; the runs below and classicdish are what ask)`);
  console.log(`note: at the thread's width (${thread.toFixed(2)} cells) it reads up to ${worstOld.toFixed(1)}: at thirty on ${oldBad.join(', ') || 'no grid'} (the fault this check is for)`);
}

/** The look's step as FluidSimulation hands it to the solver at `rate` steps a second, and its lay (classichand's layLook). */
function layLook(rate) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  sim.dtSeconds = 1 / rate;
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({ N, addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => { if (dye.length !== N * N * 4) return false; lay.oil = Array.from(o); lay.water = Array.from(dye, (v, i) => v - lay.oil[i]); return true; },
    layShare: () => {} }, { get: (t, k) => t[k] });
  sim.addDensity = () => {}; sim.addOilDensity = () => {};
  sim.seedPreset('classic', () => 0);
  sim.gpu = null;
  let t = 0;
  for (let k = 0; k < 2 * rate; k++) { t += 1 / rate; sim.step(settings, t, () => 0); }
  const P = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
  return { P, lay };
}
const at60 = layLook(60), at30 = layLook(30);
if (!(at30.P.magnetSeconds > 1.9 * at60.P.magnetSeconds)) throw new Error('filmrate: the step at thirty is not twice sixty\'s');
const nu = app.thinGapViscosity(settings.gapThickness);
const kp = app.kickPress(nu, settings.frameSway ?? 0, undefined, true);
const kickA = app.kickDepth(settings.beatSqueeze ?? 0, 0.8, 1) * kp.share;

/*
  The control's lab: a film's edge laid at the thread's width with its pull
  whole, as before #1549, the fault this check was written for. A film has
  no kind of its own since 13-native-1h-2i, so the control finds the films
  as the kernel does, by filmPush's own answer (oil across less than
  FILM_REACH cells of water), and lays those cells by the slowed law. Each
  keeps its own read of its body, so the next step's vote is as it was and
  only the law changes. Fails loudly if the line it swaps has moved.

  The share of a step an edge answers by (stepGain, PLAN 53-16r) is put out
  with it. It lays less of a pull a step cannot hold, whatever made the pull
  too much, so it holds this fault as well: read on Metal, the control's
  thirty was 2.63 times its sixty before the share and 1.96 with it. The
  fault this check was written for had no share to hide behind.
*/
const FILM_LINE = 'let kind = select(own, ownSlow, slowed);';
const SHARE_LINE = 'let gain = stepGain(slowed);';
const FILM_AS_THREAD = 'let kind = select(own, ownSlow, slowed || (A.a.z > 0.0 && filmPush(vec2f(p) + 0.5 + g / gl * d, g / gl, drainF, n) != 0.0));';
let controlTook = false;
const asThread = {
  name: 'films-as-threads',
  setup(b) {
    b.onLoad({ filter: /wgsl[\\/]fluid[\\/]capFace\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      if (!src.includes(FILM_LINE)) throw new Error('filmrate: the films\' pull line in capFace.ts moved; update the control');
      if (src.split(SHARE_LINE).length !== 2) throw new Error('filmrate: the edge\'s share of a step in capFace.ts moved; update the control');
      controlTook = true;
      return { contents: src.replace(FILM_LINE, FILM_AS_THREAD).replace(SHARE_LINE, 'let gain = 1.0;'), loader: 'ts' };
    });
  },
};

/** One kick's run: SETTLE steps at sixty, then WINDOW seconds at sixty and WINDOW at thirty, each opened by a kick; the carry's fastest face each step. */
async function sample(plugins, tag, which) {
  const { page, close } = await openLab({ plugins, tag });
  try {
    await page.evaluate(async ({ N, P, lay }) => {
      await lab.create(N, N);
      await lab.step(1, { ...P, dt: 1e-6 });
      const sv = lab.solver();
      for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
      lab.addDye(lay.water); lab.addOilDye(lay.oil); lab.flush();
    }, { N, P: at60.P, lay: at60.lay });
    let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // Three kicks a run, two draws each: run `which` takes the stream where the one before left it.
    for (let k = 0; k < 6 * which; k++) rnd();
    const w60 = Math.round(WINDOW * 60), w30 = Math.round(WINDOW * 30);
    // [rate, kick on this step, read into]
    const plan = [];
    for (let k = 0; k < SETTLE; k++) plan.push([60, k === 0, null]);
    for (let k = 0; k < w60; k++) plan.push([60, k === 0, 60]);
    for (let k = 0; k < w30; k++) plan.push([30, k === 0, 30]);
    let t = 0, capped0 = 0, capped = 0;
    const fast = { 60: [], 30: [] };
    for (const [rate, kicks, into] of plan) {
      const P = rate === 60 ? at60.P : at30.P;
      t += 1 / rate;
      const kick = kicks ? { x: 0.5 + (rnd() - 0.5) * 30 / 128, y: 0.5 + (rnd() - 0.5) * 30 / 128 } : null;
      const c = await page.evaluate(async ({ P, rate, kick, kickA, radii, t }) => {
        if (kick) lab.glassPress(kick.x, kick.y, kickA, radii);
        lab.glassStep(1 / rate, P.gapSpring, P.plateCurve ?? 0);
        lab.flush();
        lab.setTime(t);
        await lab.step(1, P, true);
        return lab.carry();
      }, { P, rate, kick, kickA, radii: kp.radii, t });
      if (!c) throw new Error('filmrate: no carry plan to read (the thin gap is off?)');
      // carryPlan's capped counts every step since the grid was made: thirty's are what it adds after sixty's last.
      if (rate === 60) capped0 = c.capped;
      else capped = c.capped - capped0;
      if (into) fast[into].push(c.courant);
    }
    return { m60: mean(fast[60]), m30: mean(fast[30]), late30: mean(fast[30].slice(-LAST)), capped };
  } finally { await close(); }
}

const times = (r) => r.m30 / r.m60, late = (r) => r.late30 / r.m60;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// Mean, range and the mean's standard error: how far a mean of this many kicks can be trusted.
const spread = (a) => {
  const m = mean(a), sd = a.length > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) : NaN;
  return { m, text: `${m.toFixed(2)} (${Math.min(...a).toFixed(2)}–${Math.max(...a).toFixed(2)}${a.length > 1 ? `, ± ${(sd / Math.sqrt(a.length)).toFixed(2)}` : ''})` };
};

/** KICKS runs of one lab, each printed as it lands, and what they read together. */
async function run(plugins, tag, name) {
  const each = [];
  for (let k = 0; k < KICKS; k++) {
    const r = await sample(plugins, tag, k);
    each.push(r);
    console.log(`  ${name}, kick ${k + 1} of ${KICKS}: ${r.m60.toFixed(2)} cells a step at sixty → ${r.m30.toFixed(2)} at thirty (${times(r).toFixed(2)} times; its last ${LAST} steps ${late(r).toFixed(2)}), ${r.capped} steps capped`);
  }
  return { slowest: Math.min(...each.map((r) => r.m60)), times: spread(each.map(times)), late: spread(each.map(late)),
    capped: each.reduce((a, r) => a + r.capped, 0), cappedKicks: each.filter((r) => r.capped > 0).length };
}

console.log(`Classic at ${N}², ${SETTLE} steps at sixty to settle, then ${WINDOW} s at sixty and ${WINDOW} s at thirty, each opened by a kick; ${KICKS} kicks, each on a fresh plate`);
const t0 = Date.now();
const asked = (r) => r.slowest >= MOVING && r.times.m <= PACE && r.late.m <= PACE && r.capped === 0;
const say = (r) => `over ${KICKS} kicks the mean ratio is ${r.times.text}, its last ${LAST} steps' ${r.late.text}, ${r.capped} steps capped, slowest at sixty ${r.slowest.toFixed(2)} cells a step`;
const now = await run([], '', 'the ask');
line(asked(now), `1. the fastest face ${say(now)}: at most ${PACE} times (twice is the step's length), none capped, at least ${MOVING} at sixty on every kick`);
const ctl = await run([asThread], 'filmrate-control', 'the control');
if (!controlTook) throw new Error('filmrate: the control lab was not built on the films\' pull line');
// Capped counts only when most kicks do it: one lucky cap must not stand for a fault the check can see.
const tooFast = (r) => r.slowest >= MOVING && (r.times.m > PACE || r.late.m > PACE || r.cappedKicks > KICKS / 2);
line(tooFast(ctl), `2. control, a film's pull whole at the thread's width: ${say(ctl)}, ${ctl.cappedKicks} kicks capped (must move at sixty on every kick, and grow past ${PACE} times on the mean or be capped on most kicks, at thirty)`);
console.log(`(${((Date.now() - t0) / 60000).toFixed(1)} min)`);
if (failed) { console.log(`${failed} FAIL`); process.exit(1); }
