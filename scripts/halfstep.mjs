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
 *     step, twice the push a second (so 46e-4 read them; 46e-7b measured
 *     them as speeds, below);
 *   - the step's dt ceiling, 0.05 a step: a fast look's ceiling a second was
 *     doubled, so it ran faster at 120;
 *   - the dye regulator's evaporation, scaled to cancel `dt`: on a seeded
 *     look a fixed share a step.
 *
 * Each factor is now held per second (`stepShare`, raised to the step's
 * share of a sixtieth) and left exactly as it was at sixty. The pushes were
 * held per second too, times the share, until 46e-7b found on the real
 * solver that the solver reads each as a speed and not a push (the thin
 * gap's `hsPrep` takes it over the step's real seconds; the old plate's
 * velocity lasts one step): Vibration's flow at 120 was 0.49 of sixty's on a
 * thin gap (`npm run pushrate`). So, for every look in the app:
 *
 *   1. at thirty (46e-7b) one step is two at sixty: a factor squared, the
 *      evaporation squared, `dt` doubled, its ceiling too (0.1 a step,
 *      `dtCeiling`, 46e-7e: sixty's 0.05 until then, so a look past Speed
 *      0.125 ran half as far a second at thirty), and confinement,
 *      Vibration and Rain Drip the same speed as at sixty;
 *   2. at 120, two steps' worth is one step at sixty: a factor squared, a
 *      `dt` doubled, the evaporation squared, to a part in 10⁹; and the
 *      pushes the same speed.
 *
 * Before 46e-7b thirty held every factor at sixty's, a sixtieth's damping in
 * a step of two sixtieths, and line 1 reads red on that build for the
 * damping on every look; line 2 reads red on 46e-4's rule for the pushes.
 *
 * And outside the step, the room's and the film's stir (lib/roomStir.ts), a
 * push a step at sixty: a second of a steady flow at 120 adds what a second
 * at sixty does, within 2 % (the baseline creeps a step at a time, so the
 * two differ by that discretisation, not by a factor), and with a room so
 * strong that every cell is at `ROOM_MAX` the cap is a step's share too; a
 * press held for half a second counts the same sixtieths toward the rim's
 * 45; and a stream off a thin gap (`layStream`) lays the same colour and heat
 * a second. The check-skeptic's pass found the room's cap and the stream's
 * heat still a step's at sixty (120/60 = 1.59 and 2.0); both lines are red
 * on that build. And each of those at thirty too (46e-7b): the press counted
 * 15 sixtieths in half a second there, and the stream laid half.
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
      "export { layStream } from './src/sim/dropSplash';",
    ].join('\n'),
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { FluidSimulation, PRESETS, DEFAULT_SETTINGS, RoomStir, layStream } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const noise = (x, y) => Math.sin(x * 1.7 + 0.3) * Math.cos(y * 1.3 - 0.8) + 0.5 * Math.sin(x * 0.61 - y * 0.93);

/** The parameters one step derives from a look at `rate` steps a second. */
function derived(settings, rate, seedMean = null) {
  const sim = new FluidSimulation(48, 0, 0, 0.1);
  sim.dtSeconds = 1 / rate;
  sim.seedMean = seedMean;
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
// The dye regulator evaporates only on a seeded look (`seedMean`, what the look laid); unseeded its factor is 1 at every rate and says nothing.
const seeded = looks.map(({ id, s }) => ({ id, p60: derived(s, 60, 0.2), p120: derived(s, 120, 0.2), p30: derived(s, 30, 0.2) }));
check('every look derived a step at 30, 60 and 120 steps a second', at.length > 10 && at.every((r) => r.p60 && r.p30 && r.p120), `${at.length} looks`);

{
  const off = [];
  for (const r of at) {
    for (const k of FACTORS) if (!near(r.p60[k] ** 2, r.p30[k])) off.push(`${r.id}: ${k} ${r.p60[k]}² at 60 against ${r.p30[k]} at 30`);
    for (const k of PUSHES) if (!near(r.p60[k], r.p30[k])) off.push(`${r.id}: ${k} ${r.p60[k]} at 60 against ${r.p30[k]} at 30`);
  }
  // dt doubled on every look, the fast ones at the ceiling too (46e-7e): a step at thirty is two sixtieths of the plate's own time, so it goes as far and dries as fast a second.
  const dtOff = at.filter((r) => !near(r.p60.dt * 2, r.p30.dt)).map((r) => `${r.id}: dt 2×${r.p60.dt} against ${r.p30.dt}`);
  const atCeiling = at.filter((r) => near(r.p60.dt, 0.05)).map((r) => r.id);
  const fast = at.find((r) => r.id === 'Speed 0.4');
  const evapOff = seeded.filter((r) => !near(r.p60.evapFactor ** 2, r.p30.evapFactor)).map((r) => `${r.id}: evaporation ${r.p60.evapFactor}² against ${r.p30.evapFactor}`);
  check('at thirty one step is two at sixty: the dampings squared, the evaporation squared, dt doubled (at full Speed too), and confinement, Vibration and Rain Drip the same speed',
    // The fast stand-in must sit at sixty's ceiling, or the doubled ceiling at thirty is never read.
    off.length + dtOff.length + evapOff.length === 0 && atCeiling.includes('Speed 0.4'),
    [...off, ...dtOff, ...evapOff].slice(0, 4).join('; ') || `${at.length} looks, ${FACTORS.length + PUSHES.length} parameters each; at full Speed's ceiling (46e-7e) ${atCeiling.join(', ')}: dt ${fast.p60.dt} at 60, ${fast.p30.dt} at 30`);
  // And the line read on the ceiling before 46e-7e (sixty's 0.05 at thirty), for the record: the fast look's dt at thirty must be over it.
  check('control: at full Speed thirty\'s step is over sixty\'s 0.05, the ceiling it was held at before 46e-7e (half as far a second)',
    fast.p30.dt > 0.05 + 1e-9, `Speed 0.4 at 30: dt ${fast.p30.dt}`);
}
{
  const off = [];
  for (const r of at) {
    for (const k of FACTORS) if (!near(r.p120[k] ** 2, r.p60[k])) off.push(`${r.id}: ${k} ${r.p120[k]}² against ${r.p60[k]}`);
    for (const k of PUSHES) if (!near(r.p120[k], r.p60[k])) off.push(`${r.id}: ${k} ${r.p120[k]} at 120 against ${r.p60[k]}`);
  }
  // Each push must be on in some look, or its line holds 0 = 2 × 0 and measures nothing; a factor of 1 likewise.
  const idle = [...PUSHES.filter((k) => !at.some((r) => r.p60[k] > 0)), ...FACTORS.filter((k) => !at.some((r) => r.p60[k] < 1))];
  check('at 120 two steps\' damping is one step\'s at sixty, and confinement, Vibration and Rain Drip the same speed as at sixty',
    off.length === 0 && idle.length === 0, off.slice(0, 4).join('; ') || (idle.length ? `never on in any look: ${idle.join(', ')}`
      : `every look; on in ${[...FACTORS, ...PUSHES].map((k) => `${k} ${at.filter((r) => k in r.p60 && (FACTORS.includes(k) ? r.p60[k] < 1 : r.p60[k] > 0)).length}`).join(', ')}`));
}
{
  const off = at.filter((r) => !near(r.p120.dt * 2, r.p60.dt)).map((r) => `${r.id}: 2×${r.p120.dt} against ${r.p60.dt}`);
  const capped = at.filter((r) => near(r.p60.dt, 0.05)).map((r) => r.id);
  check('at 120 two steps\' dt is one step\'s at sixty, the fast looks at the ceiling too',
    off.length === 0 && capped.length > 0, off.slice(0, 4).join('; ') || `every look; at the ceiling at sixty: ${capped.join(', ')}`);
}
{
  const off = seeded.filter((r) => !near(r.p120.evapFactor ** 2, r.p60.evapFactor)).map((r) => `${r.id}: ${r.p120.evapFactor}² against ${r.p60.evapFactor}`);
  const on = seeded.filter((r) => r.p60.evapFactor < 1).sort((a, b) => a.p60.evapFactor - b.p60.evapFactor);
  check('at 120 two steps\' evaporation is one step\'s at sixty, on a seeded look',
    off.length === 0 && on.length > 0, off.slice(0, 4).join('; ') || `every look seeded at 0.2; evaporating in ${on.length} (e.g. ${on[0]?.id} ${on[0]?.p60.evapFactor.toFixed(6)} at 60, ${on[0]?.p120.evapFactor.toFixed(6)} at 120)`);
}
{
  // A press held for half a second: the rim piles for its first 45 steps at sixty (`squishSteps`), so it counts sixtieths, not steps.
  const counted = (rate) => {
    const sim = new FluidSimulation(48, 0, 0, 0.1);
    sim.dtSeconds = 1 / rate;
    for (let k = 0; k < rate / 2; k++) { sim.stepIndex = k + 1; sim.applySquish(24, 24, 4, 0.01, 1, true, 'press', 'hand'); }
    return sim.squishSteps;
  };
  const c60 = counted(60), c120 = counted(120), c30 = counted(30);
  check('half a second of a press counts the same sixtieths at 120 and at thirty as at sixty (the rim\'s 45)', c60 === 30 && near(c120, c60) && near(c30, c60),
    `60: ${c60}, 120: ${c120}, 30: ${c30}`);
}
{
  // A stream held off a thin gap for a second: the colour and heat it lays a second.
  const second = (rate) => {
    const sim = new FluidSimulation(48, 0, 0, 0.1);
    sim.dtSeconds = 1 / rate;
    let laid = 0;
    for (let k = 0; k < rate; k++) laid += layStream(sim, 24, 24, 4, 0.02, 1, 1, 0.5, 0.2, 0.05, undefined, 0);
    let heat = 0; for (let i = 0; i < sim.temp.length; i++) heat += sim.temp[i];
    return { laid, heat };
  };
  const s60 = second(60), s120 = second(120), s30 = second(30);
  check('a second of a stream off a thin gap lays the same colour and heat at 120 and at thirty as at sixty',
    s60.laid > 0 && s60.heat > 0 && near(s120.laid, s60.laid) && Math.abs(s120.heat / s60.heat - 1) < 1e-6 && near(s30.laid, s60.laid) && Math.abs(s30.heat / s60.heat - 1) < 1e-6,
    `colour ${s60.laid.toFixed(4)} at 60, ${s120.laid.toFixed(4)} at 120, ${s30.laid.toFixed(4)} at 30; heat ${s60.heat.toFixed(4)} at 60, ${s120.heat.toFixed(4)} at 120, ${s30.heat.toFixed(4)} at 30`);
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
  check('a second of the room\'s stir at 120 and at thirty adds what a second at sixty does (within 2 %), and a nonzero amount',
    s60 > 0 && Math.abs(s120 / s60 - 1) < 0.02 && Math.abs(s30 / s60 - 1) < 0.02, `120/60 = ${(s120 / s60).toFixed(4)}, 30/60 = ${(s30 / s60).toFixed(4)}`);
  // And a strong room, 0.5 a cell (0.45 a step at full drive, over `ROOM_MAX`'s 0.25): every cell at the cap, which must be a step's share too.
  reading.flowX.fill(0.5); reading.flowY.fill(0);
  const c60 = second(60), c120 = second(120), c30 = second(30);
  check('a strong room, every cell at its cap, adds as much a second at 120 and at thirty as at sixty (within 2 %)',
    c60 > 0 && Math.abs(c120 / c60 - 1) < 0.02 && Math.abs(c30 / c60 - 1) < 0.02, `120/60 = ${(c120 / c60).toFixed(4)}, 30/60 = ${(c30 / c60).toFixed(4)}`);
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
