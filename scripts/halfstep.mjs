#!/usr/bin/env node
/**
 * Does a step at 120 a second do half of what a step at sixty does?
 *
 *   npm run halfstep        (node only: the real FluidSimulation's step params)
 *
 * PLAN 46e-4. On a 120 Hz screen the governor may now ask for 120 solver steps
 * a second (lib/governor.ts, `SIXTY`), each `dtSeconds` 1/120. The solver's
 * own time step follows it (`dt` is Speed × 0.2 × dtSeconds/SIM_STEP), so the
 * liquid travels as far a second. What does not follow it is anything a step
 * does once that was tuned at sixty: a decay by a fixed factor, a push of a
 * fixed size, a share mixed. The read of every one of them (46e-4's audit,
 * listed in the plan) found these in the step's own parameters, which
 * `FluidSimulation.deriveStep` makes and the GPU solver takes as they are:
 *
 *   - the old plate's velocity damping and the current's damping, 0.99 and
 *     about that a step: at 120 the momentum's memory was half as long;
 *   - vorticity confinement, the Vibration and Rain Drip pushes: a push a
 *     step, twice the push a second;
 *   - the step's dt ceiling, 0.05 a step: a fast look's ceiling a second was
 *     doubled, so it ran faster at 120;
 *   - the dye regulator's evaporation, scaled to cancel `dt`: on a seeded
 *     look a fixed share a step.
 *
 * Each is now held per second above sixty (`fineShare`, a factor raised to
 * the step's share of a sixtieth, a push times it) and left exactly as it was
 * at sixty and at thirty. So, for every look in the app:
 *
 *   1. at thirty every one of those parameters is what it is at sixty, as
 *      before (they never depended on the rate there);
 *   2. at 120, two steps' worth is one step at sixty: a factor squared, a push
 *      doubled, a `dt` doubled, the evaporation squared, to a part in 10⁹.
 *
 * And outside the step, the room's and the film's stir (lib/roomStir.ts), a
 * push a step at sixty: a second of a steady flow at 120 adds what a second
 * at sixty does, within 2 % (the baseline creeps a step at a time, so the
 * two differ by that discretisation, not by a factor).
 *
 * On main (before 46e-4) the second line fails on every look for the
 * damping and on the fast looks for `dt`, and the room adds twice as much a
 * second at 120.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

// The GPU's enums, which the solver's modules read at import (as musicstir does).
globalThis.GPUTextureUsage = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage = { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode = { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage = { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const out = 'node_modules/.cache/halfstep-sim.mjs';
await build({
  stdin: {
    contents: [
      "export { FluidSimulation } from './src/sim/fluidSimulation';",
      "export { PRESETS } from './src/presets';",
      "export { DEFAULT_SETTINGS } from './src/types';",
      "export { RoomStir } from './src/lib/roomStir';",
    ].join('\n'),
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { FluidSimulation, PRESETS, DEFAULT_SETTINGS, RoomStir } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8) + 0.5 * Math.sin(x * 0.61 - y * 0.93);

/** The parameters one step derives from a look at `rate` steps a second. */
function derived(settings, rate) {
  const sim = new FluidSimulation(48, 0, 0, 0.1);
  sim.dtSeconds = 1 / rate;
  sim.step({ ...settings, layerCount: 1 }, 0, noise);
  return sim.lastStep;
}
const looks = PRESETS.map((p) => ({ id: p.id, s: { ...DEFAULT_SETTINGS, ...(p.settings ?? p) } }));
// A fast look too, whatever the list holds: Speed 0.4 is a solver speed of 0.4 (8 × 0.05), dt 0.08 a step at sixty, over the 0.05 ceiling.
looks.push({ id: 'Speed 0.4', s: { ...DEFAULT_SETTINGS, globalSpeed: 0.4 } });

const FACTORS = ['damping', 'currentDamp'];
const PUSHES = ['vorticity', 'vibIntensity', 'drip'];
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const at = looks.map(({ id, s }) => ({ id, p60: derived(s, 60), p30: derived(s, 30), p120: derived(s, 120) }));
check('every look derived a step at 30, 60 and 120 steps a second', at.length > 10 && at.every((r) => r.p60 && r.p30 && r.p120), `${at.length} looks`);

{
  const moved = [];
  for (const r of at) for (const k of [...FACTORS, ...PUSHES]) if (!Object.is(r.p30[k], r.p60[k])) moved.push(`${r.id}: ${k} ${r.p60[k]} at 60, ${r.p30[k]} at 30`);
  check('at thirty steps a second the damping, the current\'s damping, confinement, Vibration and Rain Drip are what they are at sixty, as they were',
    moved.length === 0, moved.slice(0, 4).join('; ') || `${at.length} looks, ${FACTORS.length + PUSHES.length} parameters each`);
}
{
  const off = [];
  for (const r of at) {
    for (const k of FACTORS) if (!near(r.p120[k] ** 2, r.p60[k])) off.push(`${r.id}: ${k} ${r.p120[k]}² against ${r.p60[k]}`);
    for (const k of PUSHES) if (!near(r.p120[k] * 2, r.p60[k])) off.push(`${r.id}: ${k} 2×${r.p120[k]} against ${r.p60[k]}`);
  }
  const used = at.filter((r) => PUSHES.some((k) => r.p60[k] > 0)).length;
  check('at 120 two steps\' damping is one step\'s at sixty, and two steps\' confinement, Vibration and Rain Drip one step\'s',
    off.length === 0 && used > 0, off.slice(0, 4).join('; ') || `every look; ${used} with a push on`);
}
{
  const off = at.filter((r) => !near(r.p120.dt * 2, r.p60.dt)).map((r) => `${r.id}: 2×${r.p120.dt} against ${r.p60.dt}`);
  const capped = at.filter((r) => near(r.p60.dt, 0.05)).map((r) => r.id);
  check('at 120 two steps\' dt is one step\'s at sixty, the fast looks at the ceiling too',
    off.length === 0 && capped.length > 0, off.slice(0, 4).join('; ') || `every look; at the ceiling at sixty: ${capped.join(', ')}`);
}
{
  const off = at.filter((r) => !near(r.p120.evapFactor ** 2, r.p60.evapFactor)).map((r) => `${r.id}: ${r.p120.evapFactor}² against ${r.p60.evapFactor}`);
  check('at 120 two steps\' evaporation is one step\'s at sixty', off.length === 0, off.slice(0, 4).join('; ') || 'every look');
}
{
  // A steady room: one direction everywhere, the stir's lattice at its own size.
  const L = 8, size = 48;
  const reading = { lattice: L, flowX: new Float32Array(L * L).fill(0.05), flowY: new Float32Array(L * L).fill(-0.02) };
  const second = (rate) => {
    const stir = new RoomStir(L);
    const vx = new Float32Array(size * size), vy = new Float32Array(size * size);
    for (let k = 0; k < rate; k++) stir.apply(vx, vy, size, reading, 1, 1 / rate);
    let sum = 0; for (let i = 0; i < vx.length; i++) sum += Math.hypot(vx[i], vy[i]);
    return sum;
  };
  const s60 = second(60), s120 = second(120), s30 = second(30);
  check('a second of the room\'s stir at 120 adds what a second at sixty does (within 2 %), and a nonzero amount',
    s60 > 0 && Math.abs(s120 / s60 - 1) < 0.02, `120/60 = ${(s120 / s60).toFixed(4)}, 30/60 = ${(s30 / s60).toFixed(4)} (thirty is 46e-7's)`);
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
