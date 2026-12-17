#!/usr/bin/env node
/**
 * Chemical Garden's pump left running keeps the liquid (PLAN 48t-8, 48t-9;
 * `npm run gardenpump`, the lab, about five minutes on SwiftShader).
 *
 * What was reported. Filmed on the Mac, the look's syringe pump (sim/pump.ts,
 * PLAN 48t-5) broke the plate after 80 to 160 s of pumping: flat grey with
 * nothing torn, or a white negative with grid dot lattices and square blocks
 * with the tear on. No console error, no device loss, and main without the
 * pump never broke.
 *
 * What was measured. In the lab (128², the look's own step, the pump's own
 * needles, runs and flow) the salt piled past what its column holds: 4.7
 * columns of salt in one column ten seconds in, 144 cells over 1.05, where
 * the same pump into a dish with no silicate (no walls) held every column at
 * its height (1.04 rest gaps then, the glass's gap over the rest gap). Every field stayed finite: the
 * plate broke on numbers no column can hold (an index sum of 6.3 where
 * water's is 1.35), not on a NaN. The thin solve's multigrid lost liquid in
 * the pockets between walls of a thousandfold drag: the net flow out of an
 * open cell boxed in by sealed ones came out at −0.22, a sink, against
 * −0.002 with no walls, so what the pump put in a pocket never came out.
 * The walls' drag was held at four hundred, where the plain V-cycles
 * conserved under the pump (PLAN 48t-8), until the solve took its V-cycles as
 * the directions of a conjugate gradient (PLAN 48t-9, fluid/thinSolve.ts):
 * lib/garden.ts GARDEN_LN_DRAG has the numbers, and it is a thousand again.
 *
 * The line. The look's pump run as stepPump runs it (its needles, its runs
 * and rests, the stream's share of a column at the glass's live gap, as
 * layStream hands it to the pour) for LONG_S seconds: a run, its rest and
 * the start of the next. Every five seconds every column inside the rim is
 * asked to hold no more than PILE_TOL over its own height of salt (the
 * glass's gap over the rest gap, which a pour lays its share in:
 * speciesSplat), and nothing in the species, the garden or the flow may be
 * not finite. The walls must have grown (over a hundred sealed columns) and
 * torn, so the line is not read on an empty dish. Its control: the same
 * pump and the same thousandfold walls, solved by the plain V-cycles
 * (fluid/thinSolve.ts THIN_KRYLOV off), piles past it inside ten seconds:
 * what the line holds is the Krylov step's, not the drag's.
 *
 * Its own script, not a line of `npm run garden`: that check is nineteen
 * minutes on a cloud box already, and its shard's job is bounded at
 * twenty-five.
 */
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const N = 128;
/** Seconds of show the pump runs: its first run, its rest, and two seconds of the next. */
const LONG_S = 30;
/*
  A column's salt over its own height. The pour lays its share against the
  gap the glass has (speciesSplat's `tall`) and the carry conserves to f32,
  so a dish with no walls reads 1.00 to 1.01 of it at the pump's needle; the
  thousandfold drag read 4.7 at ten seconds, and 2.0 at five, on the plain
  V-cycles; four hundred read 1.021 through thirty on them, and a thousand
  1.006 on the Krylov step with the garden's two cycles more (2.37 without).
*/
const PILE_TOL = 0.05;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const swap = (name, at, to, file) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      const found = s.split(at).length - 1;
      if (found !== 1) throw new Error(`gardenpump: the ${name} control found ${found} of 1 lines in ${a.path.replace(/^.*src/, 'src')}`);
      return { contents: s.replace(at, to), loader: 'ts' };
    });
  },
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'gardenpump', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { FluidSimulation } from './src/sim/fluidSimulation.ts';",
      "export { PRESETS } from './src/presets.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { setShowSeed } from './src/lib/rng.ts';",
      "export * as G from './src/lib/garden.ts';",
      "export * as Pump from './src/sim/pump.ts';",
      "export { DISH_METRES, DISH_GAP_METRES } from './src/lib/turntable.ts';",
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

// Chemical Garden's step as the app makes it (scripts/garden.mjs does the same): the plate on node stepped a few seconds, then the step it asked for.
const look = app.PRESETS.find((p) => p.id === 'chemical-garden');
if (!look) throw new Error('gardenpump: no look chemical-garden');
const settings = { ...app.DEFAULT_SETTINGS, ...look.settings };
app.setShowSeed(1);
const P = (() => {
  const sim = new app.FluidSimulation(96, 0, 0, 0.1);
  let t = 0;
  for (let k = 0; k < 200; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const p = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) p[k] = v;
  return p;
})();
if (P.thinGap !== 1 || P.waterGlass !== 1) throw new Error(`gardenpump: Chemical Garden's step is thinGap ${P.thinGap}, Water Glass ${P.waterGlass}`);
const seal = app.G.GARDEN_SEAL;

const pump = app.Pump.LOOK_PUMPS['chemical-garden'];
const plan = [];
for (let k = 0; k < LONG_S * 60; k++) {
  const { run, on } = app.Pump.pumpRun(pump, k / 60);
  if (!on) { plan.push(null); continue; }
  const at = { x: 0, y: 0, reverse: false, salt: 0 };
  app.Pump.pumpSpot(pump, run, at);
  plan.push([(Math.round(at.x * N - 0.5) + 0.5) / N, (Math.round(at.y * N - 0.5) + 0.5) / N, at.reverse ? pump.reverse : pump.liquid]);
}
const longRun = (page, steps) => page.evaluate(async ({ P, N, plan, steps, R, flowStep, dish, rest, seal, most }) => {
  await lab.create(N, N);
  await lab.step(1, { ...P, dt: 1e-6 });
  const sv = lab.solver();
  let worst = 0, bad = 0, over = 0;
  for (let k = 0; k < steps; k++) {
    const q = plan[k];
    // The stream's share of a column at the glass's live gap, as layStream hands the pour (lib/liquidProps.ts pourShare).
    if (q) lab.addSpecies(q[0], q[1], R / N, Math.min(1, flowStep / (Math.PI * (R / N * dish) ** 2 / 2 * lab.coverMetres())), q[2], true);
    await lab.step(1, P);
    if ((k + 1) % 300 !== 0) continue;
    const sp = await sv.readField('species'), tall = lab.coverMetres() / rest;
    for (const f of [sp, await sv.readField('garden'), await sv.readField('vel')]) for (let i = 0; i < f.length; i++) if (!Number.isFinite(f[i])) bad++;
    for (let c = 0; c < N * N; c++) {
      if (Math.hypot((c % N + 0.5) / N - 0.5, (Math.floor(c / N) + 0.5) / N - 0.5) > 0.44) continue;
      const r = sp[c * 4] / tall;
      worst = Math.max(worst, r);
      if (r > most) over++;
    }
  }
  const g = await sv.readField('garden');
  let sealed = 0, torn = 0;
  for (let c = 0; c < N * N; c++) { torn += g[c * 4]; if (g[c * 4 + 3] >= seal) sealed++; }
  return { worst, bad, over, sealed, torn };
}, { P, N, plan, steps, R: Math.max(1.5, pump.needle), flowStep: pump.flow / 60, dish: app.DISH_METRES, rest: app.DISH_GAP_METRES, seal, most: 1 + PILE_TOL });
let kept, piled;
{
  const { page, close } = await openLab({ tag: 'garden-long' });
  try { kept = await longRun(page, LONG_S * 60); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [swap('plain-cycles', 'export const THIN_KRYLOV = true;', 'export const THIN_KRYLOV = false;', /src[\\/]gpu[\\/]fluid[\\/]thinSolve\.ts$/)], tag: 'garden-plaincycles' });
  try { piled = await longRun(page, 10 * 60); } finally { await close(); }
}
check(`the pump left running ${LONG_S} s keeps the liquid: no column holds more than ${PILE_TOL} over its own height of salt, nothing not finite, the walls grown and torn`,
  kept.worst <= 1 + PILE_TOL && kept.bad === 0 && kept.sealed > 100 && kept.torn > 0.5,
  `worst column ${kept.worst.toFixed(3)} of its height, ${kept.over} reads over ${(1 + PILE_TOL).toFixed(2)}, ${kept.bad} not finite, ${kept.sealed} sealed, torn ${kept.torn.toFixed(2)}`);
// The control must pile, not blow up: an infinite column is over the bar too, and a
// solve that diverged would have passed it while measuring nothing (check-skeptic, 48t-9).
check('control: the same walls solved by plain V-cycles, without the Krylov step, pile the salt past it in ten seconds, every read finite', piled.worst > 1 + PILE_TOL && piled.bad === 0 && piled.sealed > 100,
  `worst column ${piled.worst.toFixed(3)} of its height, ${piled.over} reads over, ${piled.bad} not finite, ${piled.sealed} sealed`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
