#!/usr/bin/env node
/**
 * Night Sea under a held breath stirs, and is calm when the breath stops
 * (PLAN 57-31g; src/gpu/fluid/carryClose.ts; `npm run nightair`).
 *
 * What was seen, on film (2026-12-27, a real GPU, the morning's build): Night
 * Sea with a held note's draught at depth 0.45 was a slow blue swirl for about
 * four seconds and then flickering stripes, the picture's change from one
 * frame to the next up from under 0.5 to 14 to 19 of 255, and it stayed that
 * way when the note ended. At 0.15 it stayed smooth, and with the look's
 * Faraday waves off it did the same, so not its waves. Stripes that alternate
 * from frame to frame are more like a solver than like water, and so it was:
 * Night Sea is water (Thickness 0) with Turbulence up, and on a flow that fast
 * the solve that closes the momentum carry on the dish was lagging behind it
 * and laying old changes that opposed nothing, which feeds a flow (PLAN 62-2f,
 * carryClose.ts). That was found on Embers in a loud song and mended the same
 * afternoon, two hours after this film was made; nobody had gone back to Night
 * Sea. The breath at 0.45 is past the speed where the lag fed itself and the
 * one at 0.15 is under it, which is why one broke and the other did not.
 *
 * `npm run fastflow` holds the mend with whirls laid once and left alone.
 * This holds it the way it was met: the look's own numbers for its liquid
 * (taken from the look as the app steps it, glow and waves on), the draught
 * laid where the app lays one (`puffAt`, walking round the dish once in
 * DRAUGHT_TURN_S), as hard as the one that was filmed, for four seconds, and
 * then a second of none. A driven flow is the case the whirls do not cover:
 * the lag had to be fed for about three seconds before it took off, and a
 * flow left alone is past by then. On the grid where it showed (256; at 128
 * the old solve calmed, slowly):
 *
 *   0. both labs ran the thin gap and the breath stirred the water;
 *   1. under the breath the stir is steady: through the second half of the
 *      air its speed is what it was halfway, no faster and not died away,
 *      and the flow has no more comb in it than a jet's own edges are (how
 *      far a cell's flow is from its four neighbours' mean);
 *   2. a second after the breath stops the water is calm;
 *   3. with no comb of the grid left in the flow and every cell a number;
 *   4. the control: the same lab with the solve as it was is by the end of
 *      the air several times as fast as today's under the same breath, and
 *      combed, and a second after it stops is running faster still, so 1, 2
 *      and 3 can fail. It is read against today's build and not against its
 *      own halfway reading, since when it takes off is not the point.
 *
 * The air is fixed here as a share of a firm breath's drag, not as a depth:
 * what a depth blows is the look files' to retune (areaBreath.ts `PUFF_FULL`),
 * and this check is about the water under the breath that broke it.
 *
 *   npm run nightair          (a cloud session needs mesa-vulkan-drivers; about 6 minutes)
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { labStack, openNodeLab } from './nodelab.mjs';

labStack();

const N = 256, L = 192, ON = 240, OFF = 60, EVERY = 30;
/** The breath that was filmed: depth 0.45 when a full depth was 2.5 firm breaths, so 1.125 of one (15.75 m/s), and its drag that squared. */
const SHARE = 1.125 ** 2;

/**
 * The control's build, the two edits `npm run fastflow` makes for its own
 * (there is why each is the old solve): each must be found once and each file
 * loaded, or the control would be the shipped solve.
 */
const EDITS = {
  'src/gpu/fluid/carryClose.ts': ['this.cycle = [...down, small, ...up];', 'this.cycle = [0, 1, 2, 3].flatMap(() => down.slice(0, 2));'],
  'src/gpu/wgsl/fluid/carryClose.ts': ['  P[k] = 0.0;\n  B[k] =', '  B[k] ='],
};
const edited = new Set();
const LAGGING = {
  name: 'lagging-carry',
  setup(b) {
    b.onLoad({ filter: /[\\/]carryClose\.ts$/ }, (a) => {
      const file = Object.keys(EDITS).find((f) => a.path.replaceAll('\\', '/').endsWith(f));
      const [at, to] = EDITS[file], s = readFileSync(a.path, 'utf8');
      if (s.split(at).length !== 2) throw new Error(`nightair: the control found "${at}" ${s.split(at).length - 1} times in ${file}`);
      edited.add(file);
      return { contents: s.replace(at, to), loader: 'ts' };
    });
    b.onEnd(() => { if (edited.size !== 2) throw new Error(`nightair: the control edited ${edited.size} of 2 files`); });
  },
};

/** The app's own code for the look and the breath, bundled once a lab is open (the sim module wants the GPU's names defined). */
async function appCode() {
  const out = `node_modules/.cache/nightair-app-${process.pid}.mjs`;
  mkdirSync('node_modules/.cache', { recursive: true });
  await build({
    stdin: {
      contents: [
        "export { FluidSimulation } from './src/sim/fluidSimulation';",
        "export { PRESETS } from './src/presets';",
        "export { DEFAULT_SETTINGS } from './src/types';",
        "export { puffAt, PUFF_ORBIT, PUFF_SKEW, DRAUGHT_TURN_S } from './src/lib/areaBreath';",
      ].join('\n'),
      resolveDir: process.cwd(), loader: 'ts',
    },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
  });
  return import(pathToFileURL(`${process.cwd()}/${out}`).href);
}

/** Night Sea's numbers for a step, as the app's own loop hands them to the solver once its eases have settled (two seconds of steps, no sound). */
function lookStep(app) {
  const look = app.PRESETS.find((p) => p.id === 'night-sea');
  if (!look) throw new Error('nightair: no look night-sea');
  const sim = new app.FluidSimulation(L, 0, 0, 0.1), settings = { ...app.DEFAULT_SETTINGS, ...look.settings }, P = {};
  for (let k = 1; k <= 120; k++) { sim.dtSeconds = 1 / 60; sim.step(settings, k / 60, () => 0); }
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object') P[k] = v;
  return P;
}

async function run(plugins) {
  const { lab, close } = await openNodeLab({ plugins });
  const app = await appCode(), P = lookStep(app);
  await lab.create(N, L);
  await lab.step(1, P);
  // Dye for the flow to carry, the same every run: the glow and the gap ride on it as they do in the look.
  let s = 7;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 14; k++) lab.dye(0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd(), 0.04 + 0.08 * rnd(), [0.2 + rnd(), 0.5, 0.9 * rnd()], 0.6);
  lab.flush(P.dt);
  // The fields come back on the lab's own lattice (L), whatever the solver's grid.
  const read = async () => {
    const v = await lab.field('vel');
    let q = 0, c = 0, most = 0, h = 0, e = 0, bad = 0;
    for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
      const r = Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5), o = (i + j * L) * 4;
      if (!Number.isFinite(v[o]) || !Number.isFinite(v[o + 1])) { bad++; continue; }
      if (r < 0.47) { const w = v[o] ** 2 + v[o + 1] ** 2; q += w; most = Math.max(most, w); c++; }
      if (r < 0.4) { e++; for (const k of [0, 1]) h += (v[o + k] - 0.25 * (v[o + k - 4] + v[o + k + 4] + v[o + k - 4 * L] + v[o + k + 4 * L])) ** 2; }
    }
    return { rms: Math.sqrt(q / c), most: Math.sqrt(most), flowComb: Math.sqrt(h / e), bad };
  };
  const at = [], puff = { x: 0, y: 0, r: 0, dx: 0, dy: 0, share: 0 };
  for (let k = 0; k < ON + OFF; k++) {
    if (k < ON) {
      // Where a held note's draught is k steps in: the straw walks round the dish, blowing across its middle a little aside.
      app.puffAt(puff, L / 2, L / 2, L / 2, 1, { angle: 2 * Math.PI * (k / 60) / app.DRAUGHT_TURN_S, turn: Math.PI - app.PUFF_SKEW, orbit: app.PUFF_ORBIT });
      lab.breath(puff.x, puff.y, puff.r, puff.dx, puff.dy, SHARE);
      lab.airDent(puff.x, puff.y, puff.r, puff.dx, puff.dy, SHARE);
    }
    // The glass, and the breath's dent in the film, at the look's own spring, curve and Thickness (water dents 22 times as fast as the default oil).
    lab.glassStep(1 / 60, P.gapSpring, P.plateCurve, P.gapThickness);
    lab.flush(P.dt);
    await lab.step(1, P, true);
    if ((k + 1) % EVERY === 0) at.push(await read());
  }
  const thin = lab.thinLive();
  close();
  const half = ON / EVERY / 2 - 1, end = ON / EVERY - 1;
  // `late`: the readings of the air's second half, the fastest and the slowest of them.
  const late = at.slice(half + 1, end + 1).map((x) => x.rms);
  return { at, thin, P, water: P.gapThickness === 0 && P.thinGap === 1, half: at[half], end: at[end], last: at[at.length - 1], top: Math.max(...late), low: Math.min(...late) };
}

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };
const list = (r, k, d) => r.at.map((x) => x[k].toFixed(d)).join(' ');

const now = await run([]), was = await run([LAGGING]);
console.log(`  Night Sea's step: turbulence ${now.P.turbScale}, advection ${now.P.advection}, damping ${now.P.damping}, glow ${now.P.glow}, waves ${now.P.faraday} at ${now.P.faradayHz} Hz; the breath ${Math.sqrt(SHARE).toFixed(3)} firm breaths for ${ON} steps, then ${OFF} of none`);
for (const [name, r] of [['now', now], ['control', was]]) {
  console.log(`  ${name}, every ${EVERY} steps: speed ${list(r, 'rms', 2)}\n    fastest ${list(r, 'most', 0)}\n    flow comb ${list(r, 'flowComb', 3)}`);
}
check('0. both labs ran Night Sea\'s water on the thin gap with Turbulence up, and the breath stirred it', now.thin && was.thin && now.water && was.water && now.P.turbScale > 0.5 && was.P.turbScale === now.P.turbScale && now.at[0].rms > 10 && was.at[0].rms > 10,
  `${now.at[0].rms.toFixed(1)} and ${was.at[0].rms.toFixed(1)} cells a second rms after ${EVERY} steps (bar 10); Thickness ${now.P.gapThickness}, turbulence ${now.P.turbScale} (bar 0.5: a look retuned to less is another check's water, and the control may then not take off)`);
check('1. under a held breath the stir is steady, and not combed', now.half.rms > 10 && now.top < 1.15 * now.half.rms && now.low > 0.85 * now.half.rms && now.end.flowComb < 0.8,
  `${now.low.toFixed(2)} to ${now.top.toFixed(2)} cells a second through the second half of the air, ${now.half.rms.toFixed(2)} halfway (bars 0.85 and 1.15 times, and 10); ${now.end.flowComb.toFixed(3)} from one cell to the next at its end (bar 0.8)`);
check('2. and a second after the breath stops the water is calm', now.last.rms < 3, `${now.last.rms.toFixed(2)} cells a second (bar 3)`);
const bad = now.at.reduce((n, x) => n + x.bad, 0);
check('3. with no comb of the grid in the flow, and every cell a number', now.last.flowComb < 0.05 && bad === 0, `${now.last.flowComb.toFixed(4)} cells a second from one cell to the next (bar 0.05); ${bad} cells not a number`);
check('4. control: with the solve left to catch up, the same breath drives it several times as fast, combed, and it runs on when the breath stops', was.end.rms > 2 * now.end.rms && was.end.flowComb > 0.8 && was.last.rms > 10 * now.last.rms && was.last.rms > 20 && was.last.flowComb > 0.5,
  `${was.end.rms.toFixed(2)} cells a second at the end of the air for today's ${now.end.rms.toFixed(2)} (bar twice), comb ${was.end.flowComb.toFixed(2)} (bar 0.8); ${was.last.rms.toFixed(2)} a second after for today's ${now.last.rms.toFixed(2)} (bar ten times, and 20), comb ${was.last.flowComb.toFixed(2)} (bar 0.5)`);
console.log(failed ? `\nnightair: ${failed} FAILED` : '\nnightair: all ok');
process.exit(failed ? 1 : 0);
