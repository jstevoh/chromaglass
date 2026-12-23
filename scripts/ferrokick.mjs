#!/usr/bin/env node
/**
 * Does a pool of ferrofluid come back where it was after one whole-glass
 * kick (PLAN 29c-8, 29c-13)?
 *
 *   npm run ferrokick
 *
 * What was reported: `npm run ferrodrift` ("The band leaves the ferrofluid
 * where it was poured") went red on the Mac from #1044 on, when Lava Pop
 * (Classic) took Beat Squeeze 1 with Kick Glass, so the band's kicks press
 * the whole clock glass (lib/glassPress.ts) in the seconds before that check
 * holds the plate. A Mac A/B (11-29) put it on the press: Kick Glass off or
 * Beat Squeeze 0 was green, with the band's bubbles or without.
 *
 * The physics this asks for: the press is a slow flow in a thin gap, the
 * liquids' inertia a few steps of drag, so it is close to Stokes's
 * reversible flow, where the glass pressed and let go undoes what it did.
 * A pool off the middle goes out with the press and comes back with the
 * release to where it started, whatever its viscosity against the oil's.
 * What the plate did instead, measured here on main before this check:
 * 0.00079 of the plate further in after one kick (256²), against 0.00009 with
 * no kick at all, and Lava Pop kicks about twice a second. Half of that was
 * phaseVelocity's rim carry (PLAN 29c-8), which carried the rim at the
 * body's mean velocity rather than the body's velocity field; the other half
 * is open (29c-13) and why the bar below has room: it comes only with the
 * ferrofluid's viscosity unlike the oil's.
 *
 * The scene (as the thread that found it built it): Classic's settled step,
 * a pool of radius 0.06 at x 0.75 on a 256² plate with red dye on it and a
 * green spot beside, one kick at the middle of the Beat Squeeze a kick of
 * full strength presses, and a second's steps after it. Against the same
 * plate stepped as long with no kick.
 *
 *   1. The kick landed: at the press's deepest the pool has gone out at
 *      least 0.02 of the plate (it goes about 0.045), so a press that never
 *      reached the pool cannot pass.
 *   2. The pool comes back: a second on, the ferrofluid's centre of mass is
 *      within KICK_BAR of where the unkicked plate's is (main before 29c-8's
 *      fit: 0.00070 in; with it 0.00028).
 *
 * The dye's centres are printed beside it: the dye drifts out a few ten
 * thousandths a kick on its own, which is not this check's question.
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal in CI, a
 * Linux box's software WebGPU anywhere else (about two and a half minutes).
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

/** How far from the unkicked pool's centre the kicked one may end, in plate widths. */
const KICK_BAR = 0.0005;
/** How far out the press must have taken the pool at its deepest. */
const KICK_REACH = 0.02;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// Classic's own step, as the app settles it: the solver's parameters after two seconds.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'ferrokick', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: {
    contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export { kickDepth } from './src/lib/squish.ts';",
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const look = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings, phaseAmount: 0.6, rotationSpeed: 0, turbulenceScale: 0, plateRock: 0, buoyancy: 0 };
app.setShowSeed(1);
const sim = new app.FluidSimulation(192, 0, 0, 0.1);
let t = 0;
for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(look, t, () => 0); }
let P = {};
for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
const amount = app.kickDepth(1, 0.8, 1);

const N = 256, X = 0.75, R = 0.06, STEPS = 60;
const { page, close } = await openLab();
const run = (kick) => page.evaluate(async ({ N, P, amount, kick, X, R, STEPS }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  lab.addPhase(X, 0.5, R, 1);
  lab.dye(X, 0.5, R, [1, 0, 0], 1);
  lab.dye(X, 0.5 + 2.2 * R, R * 0.6, [0, 1, 0], 1);
  lab.flush();
  await lab.step(2, P);
  const centres = async () => {
    const f = await lab.phase();
    let s = 0, sx = 0;
    for (let y = 0; y < f.n; y++) for (let x = 0; x < f.n; x++) { const c = f.data[x + y * f.n]; s += c; sx += c * (x + 0.5) / f.n; }
    const d = await lab.field('dye');
    const n = Math.round(Math.sqrt(d.length / 4));
    let r = 0, rx = 0, g = 0, gx = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (x + y * n) * 4;
      r += d[i]; rx += d[i] * (x + 0.5) / n; g += d[i + 1]; gx += d[i + 1] * (x + 0.5) / n;
    }
    return { ferro: sx / s, volume: s, red: rx / r, green: gx / g };
  };
  const start = await centres();
  let deepest = start;
  for (let k = 0; k < STEPS; k++) {
    if (k === 0 && kick) lab.glassPress(0.5, 0.5, amount);
    /* The glass springs back to the dish's own rest, as the app's press does
       (src/sim/fluidSimulation.ts passes lastStep.plateCurve to glassPress.step). This
       passed 0 until 42a-8, so on the curved dish the glass came back to the flat rest
       while the plate under it was laid on the dome's: the pool came back 0.00148 in;
       pressed on the dome's own rest, 0.00109 (cloud lab, 12-23). */
    lab.glassStep(1 / 60, P.gapSpring, P.plateCurve ?? 0);
    lab.flush();
    await lab.step(1, P, true);
    if (k === 8) deepest = await centres();
  }
  return { start, deepest, end: await centres(), glass: lab.glassState() };
}, { N, P, amount, kick, X, R, STEPS });

/*
  The press without the liquid's own momentum (PLAN 19ak-43e). Since 56-1a
  (#1255) the thin gap carries the liquid's momentum again, ρ u·∇u, and a
  press and its release are then not Stokes's reversible pair: the liquid's
  inertia leaves the pool a little further in, at any step (main 12-08,
  cloud: 0.00051 at 60 steps a second, 0.00055 at 120, 0.00024 with the
  momentum off). That is physics this check never asked about. What it asks
  is whether the ferrofluid's rim carry ratchets (29c-8, 29c-13), so the
  question is put on the plate with the momentum off (\`inertia: 0\`, as
  \`npm run rings\` takes its control), and the momentum's own drift is
  printed beside it.
*/
const stokes = { ...P, inertia: 0 };
const PK = P;
try {
  P = stokes;
  const still = await run(false);
  const kicked = await run(true);
  P = PK;
  const withMomentum = (await run(true)).end.ferro - (await run(false)).end.ferro;
  const f = (o) => `ferro ${o.ferro.toFixed(5)} red ${o.red.toFixed(5)} green ${o.green.toFixed(5)}`;
  console.log(`  unkicked: start ${f(still.start)}; end ${f(still.end)}`);
  console.log(`  kicked:   start ${f(kicked.start)}; deepest ${f(kicked.deepest)}; end ${f(kicked.end)}`);
  const reach = kicked.deepest.ferro - kicked.start.ferro;
  check('the kick landed and took the pool out with the press', kicked.glass?.kicks === 1 && reach >= KICK_REACH,
    `out ${reach.toFixed(4)} at the deepest (at least ${KICK_REACH}), kicks ${kicked.glass?.kicks ?? 0}`);
  const moved = kicked.end.ferro - still.end.ferro;
  check('the pool comes back where it was', Math.abs(moved) <= KICK_BAR,
    `${moved >= 0 ? 'out' : 'in'} ${Math.abs(moved).toFixed(5)} against the unkicked plate (within ${KICK_BAR}), the momentum off; with it ${withMomentum >= 0 ? 'out' : 'in'} ${Math.abs(withMomentum).toFixed(5)} (the liquid's inertia, not asked); dye red ${(kicked.end.red - still.end.red).toFixed(5)}, green ${(kicked.end.green - still.end.green).toFixed(5)}`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
