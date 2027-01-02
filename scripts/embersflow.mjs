#!/usr/bin/env node
/**
 * Embers' liquid goes at under half the speed it was called "very fast" at
 * (PLAN 62-2m; src/presetsNight.ts; `npm run embersflow`).
 *
 * What was reported (the owner, 2027-01-02, of the December films): "they are
 * very fast". The first answer turned the look's Speed down by a third, which
 * is 44% of the clock since the dial is squared, and `npm run firelight` held
 * that number. Filmed before and after on a real GPU, the liquid had not
 * slowed at all: 3.9% of the picture's width a second before and 5.0 after.
 *
 * The clock was the wrong thing to hold. What moves this dish is the snare's
 * breath, a drag in pascals on a real film, and the solver turns a real push
 * into the same millimetres a second whatever Speed is set to (`perSecond` in
 * gpu/fluid.ts), as it should. The dish was water, which coasts for three
 * seconds after a push; the look says syrup. Syrup is what slows it: in a thin
 * gap a push goes as one over the thickness and dies as fast as the glass can
 * stop it.
 *
 * So this measures the liquid and not the setting. The look as it ships, on
 * the real solver, a snare a second from the look's own cord where the app
 * blows it, for two seconds, and how far the liquid in the picture goes:
 *
 *   0. the thin gap ran, and the breath moves December's dish at all;
 *   1. the look's liquid goes at under half December's pace, at the middle
 *      cell and in the mean square;
 *   2. and is not stopped: a dish that stands still is not a fire's;
 *   3. the control: December's water at the look's Speed of today is as fast
 *      as it was, which is the answer that failed, so 1 can fail.
 *
 *   npm run embersflow        (a cloud session needs mesa-vulkan-drivers; about 3 minutes)
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { labStack, openNodeLab } from './nodelab.mjs';

labStack();

const N = 256, L = 192, STEPS = 120, EVERY = 15;
/** The look as it was filmed in December: its Speed, and water between the glasses. */
const DECEMBER = { globalSpeed: 0.012, gapThickness: 0 };

/** The app's own code for the look and the breath, bundled once a lab is open (the sim module wants the GPU's names defined). */
async function appCode() {
  const out = `node_modules/.cache/embersflow-app-${process.pid}.mjs`;
  mkdirSync('node_modules/.cache', { recursive: true });
  await build({
    stdin: {
      contents: [
        "export { FluidSimulation } from './src/sim/fluidSimulation';",
        "export { PRESETS } from './src/presets';",
        "export { DEFAULT_SETTINGS } from './src/types';",
        "export { puffAt, puffShare, GOLDEN, PUFF_ORBIT, PUFF_SKEW } from './src/lib/areaBreath';",
        "export { stepDisplacement } from './src/lib/detailFlow';",
      ].join('\n'),
      resolveDir: process.cwd(), loader: 'ts',
    },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
  });
  return import(pathToFileURL(`${process.cwd()}/${out}`).href);
}

const { lab, close } = await openNodeLab({});
const app = await appCode();
const look = app.PRESETS.find((p) => p.id === 'embers');
const cord = look?.settings.sceneMappings?.find((m) => m.setting === 'areaBlow');
if (!cord) throw new Error('embersflow: Embers, or the breath on its snare, is gone');
/** The snare's breath: the cord's amount under Sound Drive, as a share of a firm breath's drag, and how fast its drag dies (the speed squared, so twice the cord's rate). */
const SHARE = app.puffShare(cord.depth * Math.min(1, look.settings.audioImpact * 2)), DIES = 2 / cord.release;

/** The look with `over` laid on it, played for two seconds: how fast the liquid in the picture goes, in % of the dish's width a second. */
async function run(over) {
  const settings = { ...app.DEFAULT_SETTINGS, ...look.settings, ...over }, sim = new app.FluidSimulation(L, 0, 0, 0.1), P = {};
  for (let k = 1; k <= 120; k++) { sim.dtSeconds = 1 / 60; sim.step(settings, k / 60, () => 0); }
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object') P[k] = v;
  await lab.create(N, L);
  await lab.step(1, P);
  // Dye and oil for it to carry, the same every run.
  let s = 7;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 14; k++) lab.dye(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.04 + 0.08 * rnd(), [0.2 + rnd(), 0.5, 0.9 * rnd()], 0.6);
  for (let k = 0; k < 6; k++) lab.solver().addMix(0.25 + 0.5 * rnd(), 0.25 + 0.5 * rnd(), 0.05, { oil: 1 });
  lab.flush(P.dt);
  const pace = 100 * 60 * app.stepDisplacement(P.dt, P.advection, N), puff = { x: 0, y: 0, r: 0, dx: 0, dy: 0, share: 0 };
  const mid = [], square = [];
  let share = 0, hit = 0;
  for (let k = 0; k < STEPS; k++) {
    if (k % 60 === 15) { share = SHARE; hit++; }
    if (share > 1e-3) {
      app.puffAt(puff, L / 2, L / 2, L / 2, 1, { angle: app.GOLDEN * hit, turn: Math.PI - app.PUFF_SKEW, orbit: app.PUFF_ORBIT });
      lab.breath(puff.x, puff.y, puff.r, puff.dx, puff.dy, share);
      lab.airDent(puff.x, puff.y, puff.r, puff.dx, puff.dy, share);
      share *= Math.exp(-DIES / 60);
    }
    lab.glassStep(1 / 60, P.gapSpring, P.plateCurve, P.gapThickness);
    lab.flush(P.dt);
    await lab.step(1, P, true);
    if (k > 15 && (k + 1) % EVERY === 0) {
      const v = await lab.field('vel'), a = [];
      // The middle third of the dish each way, which is what the wall shows.
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5) < 0.33) a.push(Math.hypot(v[(i + j * L) * 4], v[(i + j * L) * 4 + 1]) * pace);
      a.sort((x, y) => x - y);
      mid.push(a[a.length >> 1]); square.push(a.reduce((q, x) => q + x * x, 0) / a.length);
    }
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  return { thin: lab.thinLive(), mid, pace: mean(mid), rms: Math.sqrt(mean(square)), speed: settings.globalSpeed, thick: settings.gapThickness };
}

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };
const now = await run({}), was = await run(DECEMBER), slow = await run({ gapThickness: DECEMBER.gapThickness });
close();
console.log(`  the snare's breath: ${SHARE.toFixed(2)} of a firm breath's drag, once a second`);
for (const [name, r] of [['now', now], ['December', was], ['control', slow]]) {
  console.log(`  ${name}: Speed ${r.speed}, Thickness ${r.thick}; the middle cell every ${EVERY} steps ${r.mid.map((x) => x.toFixed(2)).join(' ')}; ${r.pace.toFixed(2)} on the mean, ${r.rms.toFixed(2)} rms (% of the dish a second)`);
}
const of = (r, k) => r[k] / was[k], pct = (x) => `${(100 * x).toFixed(0)}%`;
check('0. the thin gap ran, and the breath moves December\'s dish', now.thin && was.thin && slow.thin && was.rms > 1, `${was.rms.toFixed(2)}% of the dish a second rms (bar 1)`);
check('1. Embers\' liquid goes at under half December\'s pace', of(now, 'pace') < 0.5 && of(now, 'rms') < 0.5, `${pct(of(now, 'pace'))} of it at the middle cell, ${pct(of(now, 'rms'))} rms (bar 50%)`);
check('2. and still moves', now.pace > 0.1, `${now.pace.toFixed(2)}% of the dish a second at the middle cell (bar 0.1)`);
check('3. control: December\'s water at today\'s Speed is as fast as it was', of(slow, 'pace') > 0.8 && of(slow, 'rms') > 0.8, `${pct(of(slow, 'pace'))} and ${pct(of(slow, 'rms'))} (bar 80%)`);
console.log(failed ? `\nembersflow: ${failed} FAILED` : '\nembersflow: all ok');
process.exit(failed ? 1 : 0);
