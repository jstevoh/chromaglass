#!/usr/bin/env node
/**
 * Lava Pop under its own hand, sheared toward a real show's pace (PLAN 38w-28).
 *
 *   npm run classichand                       (any adapter that computes: scripts/lab.mjs)
 *   node scripts/classichand.mjs --hand=look plateRock=0.5 beatSqueeze=1   a look's dials changed, no asks
 *   node scripts/classichand.mjs --hand=discs                               the old glass kick alone
 *   node scripts/classichand.mjs --frames=<dir>                             and its frames, for a film
 *
 * What was reported (the owner's round five, 2026-11-22, read with `npm run
 * watch`): Lava Pop's water moved a tenth of the 1969 speed. Its own motion
 * 0.7 % of the frame a second against the Joshua Light Show's 8.0 and a bar
 * band's 2.0, a picture's forms turning over in 10.7 s against 1.5 to 2.4,
 * and 80% of what moved was the whole picture sliding, against 14 to 16% in
 * the real shows. Liquids only interact where the water shears; ours slid.
 *
 * What was measured (handoff 38w-28): Lava Pop's kick never pressed (Beat
 * Squeeze 0), and Plate Rock at 0.8, 4.5 times past a real hand's lean,
 * slides every buoyant cell together (Hele-Shaw): that was the 80%. A press
 * across the dish shears the water against the oil, which is the period
 * hand (a second glass pressed on the beat). Pressed as the old discs (the
 * stamp closed by the shader's Stefan film, given back linearly) it reached
 * the pace and pumped the oil out of the frame: 66% of it in the middle
 * third went to 44% in eight seconds, a press and a release down two
 * different paths of shapes (lib/glassPress.ts). Pressed as one rigid glass
 * it keeps the oil where it is.
 *
 * The plate: Lava Pop's own dish, laid by the app's seedPreset (as
 * classicdish lays it), its step as the app's FluidSimulation hands the
 * solver (`lastStep`), 120 bpm kicks driven through the app's own functions
 * (kickRock, stepRock, rockSwing, rockStep, rockPast for the rock; kickDepth
 * and kickPress for the press), the glass through lab.glassPress (the
 * GlassPress the app's pressKick uses) and the sheet through lab.sheetPress.
 * Rendered at W² ten times a second and read with `npm run watch`'s own
 * physics and design reads (watchphysics, watchdesign), the numbers the
 * round-five film was read with. The lab read the owner's film's 0.7 %/s and
 * 80% whole to within the read's spread on main's look.
 *
 * Asked, on the look as shipped:
 *   1. the look presses the whole glass on the kick (Press the Whole Glass,
 *      Beat Squeeze up), its Plate Rock is a real hand's lean (at or under
 *      ROCK_REAL), and the app's own kickPress and layKick send that kick to
 *      the glass, the frame loop handing kickPress the switch
 *   2. the water sheared rather than slid: its own motion at least OWN_MIN,
 *      its forms turning over no slower than TURN_MAX, and the whole
 *      picture's slide no more than WHOLE_MAX of what moves (main's hand
 *      fails all three; the real shows' pace is PLAN 38w-36's)
 *   3. the glass pressed: every kick on it, as deep as the stamp, the gap
 *      under it down at the first kick's bottom, and opened again
 *   4. the oil kept in the frame: its share inside the middle third of the
 *      dish, read each second from the first, within KEPT points of where it
 *      started, and the gap there back at rest between kicks (for a hand that
 *      rolls the glass and so stays on it, once the kicks stop)
 *   5. the colour kept: the last second's colourfulness at least COLOUR of
 *      the first second's
 *   6. the control: the same kicks pressed as the old discs (no render, the
 *      oil read only) lose more than PUMPED points of the oil in the frame,
 *      so ask 3 can see a pump
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { physicsAcc, physicsFrame, physicsSummary, REAL_SHOWS } from 'reelreader/scripts/watchphysics.mjs';
import { designFrame, designSummary, paletteAcc } from 'reelreader/scripts/watchdesign.mjs';
import { frameLoopSource } from './frameloop-source.mjs';

const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const HAND = flag('hand') ?? 'check';
const FRAMES = flag('frames');
const over = Object.fromEntries(args.filter((a) => !a.startsWith('--')).map((a) => { const [k, v] = a.split('='); return [k, v === 'true' ? true : v === 'false' ? false : Number(v)]; }));
const N = Number(process.env.N) || 256, GRID = 192, SECONDS = Number(process.env.SECS) || 6, RATE = Number(process.env.RATE) || 10, W = 320;

/*
  The bars. Main's hand read 0.42 %/s own, turnover 7.78 s and 0.77 of
  what moved the whole picture sliding (here, 6 s at 256²); this PR's,
  0.79, 4.22 s and 0.22. The real shows (watchphysics REAL_SHOWS) are 1.96
  to 8.0 %/s, 1.5 to 2.4 s and 0.14 to 0.16: the rigid glass and a real
  rock go about half the way, and the rest is PLAN 38w-36, whose bars are
  the real shows' (printed beside these). These hold what shipped: main's
  hand fails all three.
*/
const OWN_MIN = 0.7;
const TURN_MAX = 5;
const WHOLE_MAX = 0.3;
const REAL = `real shows ${Math.min(...REAL_SHOWS.map((x) => x.own))}–${Math.max(...REAL_SHOWS.map((x) => x.own))} %/s, ${Math.min(...REAL_SHOWS.map((x) => x.turnover))}–${Math.max(...REAL_SHOWS.map((x) => x.turnover))} s, ${Math.min(...REAL_SHOWS.map((x) => x.wholeShare))}–${Math.max(...REAL_SHOWS.map((x) => x.wholeShare))}`;
const KEPT = 2.5;    // points of the oil in the middle third over 5 s; the glass lost 1.7, the old discs 23
/*
  The control's bar is check 4's own (the owner, 2026-12-09, PLAN 38w-37). It
  was 10 when the old discs lost 23 points in 5 s, but 11 or more of those
  were the mix carried by area: every downstroke diluted the oil inside its
  bodies, and the haze it left drifted out. Carried as a volume, the old discs
  lose 5.0 (65.0 -> 60.0 %, total oil kept to 0.001%), still twice what check
  4 lets the glass lose, so the control still shows that check catching them.
*/
const PUMPED = KEPT;
const COLOUR = 0.9;
const SETTLE_SECS = 20;
const LIFT = 4;           // seconds with no kick for a hand that rolls the glass to come up off it
const SETTLE_WINDOW = 10;
const SETTLE_DRIFT = 1;     // points of middle-third oil over the last 10 s (PLAN 38w-37)
const TOTAL_DRIFT = 0.005;  // total oil (its volume, Σ c·h over the rest gap) kept within 0.5% over 20 s

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'classichand', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export * from './src/lib/plateRock.ts'; export { kickDepth, kickPress, KICK_HOLD } from './src/lib/squish.ts'; export { thinGapViscosity } from './src/gpu/fluid/constants.ts'; export { layKick } from './src/sim/kickLay.ts'; export { GlassPress, glassDepth } from './src/lib/glassPress.ts'; export { KickRelease, PressLifts } from './src/lib/squish.ts'; export { RhythmSheet, plateRest } from './src/lib/sheet.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const look = app.PRESETS.find((p) => p.id === 'classic').settings;
const shipped = { ...app.DEFAULT_SETTINGS, ...look };
const glassDepthOf = (a) => app.glassDepth(a, 3);
const ROCK_REAL = app.ROCK_REAL_TO;   // lib/plateRock.ts: a real hand's lean, 0.45

/** The look's liquid laid and its step read, as the app hands them to the solver (classicdish's appLay). */
function layLook(settings) {
  app.setShowSeed(1);
  const sim = new app.FluidSimulation(GRID, 0, 0, 0.1);
  const lay = { mixes: [], water: null, oil: null };
  sim.gpu = new Proxy({ N, addMix: (x, y, r, o) => { lay.mixes.push({ x, y, r, oil: o.oil }); },
    layDye: (dye, o) => { if (dye.length !== N * N * 4) return false; lay.oil = Array.from(o); lay.water = Array.from(dye, (v, i) => v - lay.oil[i]); return true; },
    layShare: () => {} }, { get: (t, k) => t[k] });
  sim.addDensity = () => {}; sim.addOilDensity = () => {};
  sim.seedPreset('classic', () => 0);
  sim.gpu = null;
  let t = 0;
  for (let k = 0; k < 120; k++) { t += 1 / 60; sim.step(settings, t, () => 0); }
  const P = {};
  for (const [k, v] of Object.entries(sim.lastStep)) if (typeof v !== 'object' || Array.isArray(v)) P[k] = v;
  // The solver's step must carry the dish's curve: without it the check's rest and the solver's would both fall back to flat and pass on a dish the app does not ship (PLAN 42a-4). A probe may still change it through POVER, after this.
  if (!Number.isFinite(P.plateCurve) || P.plateCurve !== settings.plateCurve) throw new Error(`classichand: the solver's step carries Plate Shape ${P.plateCurve}, the settings ${settings.plateCurve}`);
  if (process.env.POVER) Object.assign(P, JSON.parse(process.env.POVER));   // a probe's change to the solver's step
  return { P, lay };
}

/**
 * The hand a step at a time, on node: the rock the solver takes and where a
 * kick presses, at 120 bpm (a beat every 30 steps at 60 a second), the bass
 * a kick usually reads (0.8). `press` is 'glass', 'sheet' or 'discs'.
 */
function handOf(settings, press, secs = SECONDS) {
  const R = settings.plateRock ?? 0, SQ = settings.beatSqueeze ?? 0;
  const nu = app.thinGapViscosity(settings.gapThickness);
  const kp = app.kickPress(nu, settings.frameSway ?? 0, undefined, press !== 'sheet');
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rock = app.restingHand();
  const hand = [];
  for (let k = 0; k < secs * 60; k++) {
    let kick = null;
    if (k % 30 === 0) {
      if (R > 0) app.kickRock(rock, 0.8, 1);
      // Where the app lands it (sim/tools.ts kickCenter): the sheet anywhere in the middle half, the glass within 30 cells of 128 of the middle.
      const spread = press === 'sheet' ? 0.5 : 30 / 128;
      if (SQ > 0) kick = { x: 0.5 + (rnd() - 0.5) * spread, y: 0.5 + (rnd() - 0.5) * spread, a: app.kickDepth(SQ, 0.8, 1) * kp.share, radii: kp.radii, roll: settings.glassRoll ?? 0 };
    }
    app.stepRock(rock, 1 / 60);
    const [sx, sy] = app.rockSwing(rock, R, 0, 0);
    hand.push({ kick, ...app.rockStep(sx * app.HOLD_TILT, sy * app.HOLD_TILT, sx, sy, app.rockPast(R)) });
  }
  return { hand, nu, kp };
}

/** One run: the look's dish under a hand, rendered (or not) and read. */
async function run(settings, press, render, label, secs = SECONDS) {
  const { P, lay } = layLook(settings);
  const { hand, nu, kp } = handOf(settings, press, secs);
  console.log(`${label}: Beat Squeeze ${settings.beatSqueeze}, Plate Rock ${settings.plateRock}, the kick ${press} (${kp.radii.join('/')} of 128), ${secs} s at ${N}²`);
  const { page, close } = await openLab();
  try {
    const total0 = await page.evaluate(async ({ N, P, lay }) => {
      await lab.create(N, N);
      await lab.step(1, { ...P, dt: 1e-6 });
      const sv = lab.solver();
      for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
      lab.addDye(lay.water); lab.addOilDye(lay.oil); lab.flush();
      // The oil's volume as laid (the glass at rest, so its area too: the reads below).
      const m = await lab.chemistry('mix'); const M = m.n; const q = await lab.squeeze();
      if (!q) throw new Error('classichand: no squeeze to read the oil\'s volume by');
      let all = 0;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) all += m.data[(i + j * M) * 4] * q.gap[Math.min(q.n - 1, Math.floor((i + 0.5) * q.n / M)) + Math.min(q.n - 1, Math.floor((j + 0.5) * q.n / M)) * q.n] / 0.03;
      return all;
    }, { N, P, lay });
    const phys = physicsAcc(), design = [], pacc = paletteAcc(), oil = [], totals = [], gaps = [];
    let least = null, glass = null, gapN = null;
    const t0 = Date.now();
    const per = 60 / RATE;
    for (let f = 0; f < secs * RATE; f++) {
      const got = await page.evaluate(async ({ P, hand, nu, from, n, W, s, press, render, read, bottom, curve, down }) => {
        for (let k = from; k < from + n; k++) {
          const h = hand[k];
          if (h.kick) {
            const L = lab.solver().N ?? 256;
            if (press === 'glass') lab.glassPress(h.kick.x, h.kick.y, h.kick.a, h.kick.radii, down, h.kick.roll);
            else if (press === 'sheet') lab.sheetPress(h.kick.x, h.kick.y, h.kick.a, nu, undefined, curve);
            else globalThis.__discs = { cx: Math.round(h.kick.x * L), cy: Math.round(h.kick.y * L), radii: h.kick.radii.map((r) => Math.round(r * L / 128)), a: h.kick.a, k: 0 };
          }
          // The old glass kick (FluidSimulation.pressKick before 38w-28): the discs stamped, held against the spring, given back linearly over 20 steps.
          const g = globalThis.__discs;
          if (press === 'discs' && g) {
            const amt = g.k === 0 ? g.a : g.k < 9 ? g.a * P.gapSpring / 0.30 ** 3 : g.k < 29 ? -g.a / 20 : 0;
            if (amt) for (const r of g.radii) lab.squish(g.cx, g.cy, r, amt, 0, 'press', 0, true);
            g.k++;
          }
          lab.sheetStep(1 / 60, P.gapSpring, curve);
          lab.glassStep(1 / 60, P.gapSpring, curve);
          lab.flush();
          await lab.step(1, { ...P, rockX: h.rockX, rockY: h.rockY, rockGain: h.rockGain }, true);
        }
        const px = render ? Array.from(await lab.render(W, s, { zoom: 1, macroAmount: 0 })) : null;
        let inner = null, allOil = null, gap = null, gapN = null;
        if (read) {
          // The oil's share inside the middle third of the dish (r < 1/3 of the width), of all of it.
          // By area: it is read once a second, just before a kick, with the glass back at rest (ask 4). On the flat dish
          // area and volume are one number there; on a clock glass (PLAN 42a-1) they are not, the middle third being
          // deeper, but every run here reads it the same way and asks 4, 6 and 7 read a hand's share against the still
          // dish's, so the dome's weight is the same on both sides of each difference.
          const m = await lab.chemistry('mix'); const M = m.n; let all = 0, mid = 0;
          for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const c = m.data[(i + j * M) * 4]; if (Math.hypot((i + 0.5) / M - 0.5, (j + 0.5) / M - 0.5) < 1 / 3) mid += c; all += c; }
          inner = 100 * mid / all;
          /*
            The total as the oil's volume, Σ c·h over the rest gap (mix.r is
            its share of the column, carried as a volume: mixVolumed in
            wgsl/fluid.ts). Σ c is its area, which a press changes and should:
            kicked every step, the sum grew +64% in 2 s while the volume held
            to the guard's loss (PLAN 47p-7c-2w-d-3d, `npm run oilkept`). At
            rest the two are the same number. And the oil standing in the
            trough's beads past the rim (PLAN 47p-7c-2w-d-3e), which is the
            oil's too and not in any share.
          */
          const q = await lab.squeeze();
          if (!q) throw new Error('classichand: no squeeze to read the oil\'s volume by');
          allOil = 0;
          const beads = await lab.mixBead();
          if (beads) for (const v of beads.oil) allOil += v;
          for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) allOil += m.data[(i + j * M) * 4] * q.gap[Math.min(q.n - 1, Math.floor((i + 0.5) * q.n / M)) + Math.min(q.n - 1, Math.floor((j + 0.5) * q.n / M)) * q.n] / 0.03;
          // And the gap there, which a glass that came back up where it went down leaves at rest.
          let gm = 0, gn = 0;
          if (q) for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) if (Math.hypot((i + 0.5) / q.n - 0.5, (j + 0.5) / q.n - 0.5) < 1 / 3) { gm += q.gap[i + j * q.n]; gn++; }
          gap = gn ? gm / gn : null; gapN = q.n;
        }
        // The glass at the bottom of the first kick (0.2 s after it, the depth at 95% of its way down): the least gap in the middle third.
        let least = null;
        if (bottom) {
          const q = await lab.squeeze();
          if (q) { least = { gap: 1, i: 0, j: 0, n: q.n, all: Array.from(q.gap) }; for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) if (Math.hypot((i + 0.5) / q.n - 0.5, (j + 0.5) / q.n - 0.5) < 1 / 3 && q.gap[i + j * q.n] < least.gap) Object.assign(least, { gap: q.gap[i + j * q.n], i, j }); }
        }
        return { px, inner, allOil, gap, gapN, least, glass: lab.glassState() };
      }, { P, hand, nu, from: f * per, n: per, W, s: settings, press, render, read: f % RATE === RATE - 1, bottom: f === Math.round(0.2 * RATE) - 1, curve: P.plateCurve, down: process.env.DOWN ? Number(process.env.DOWN) : undefined });
      if (got.inner != null) { oil.push(got.inner); totals.push(got.allOil); gaps.push(got.gap); gapN = got.gapN; }
      if (got.least != null) least = got.least;
      glass = got.glass;
      if (got.px) {
        const rgb = new Uint8Array(W * W * 3);
        for (let i = 0; i < W * W; i++) { rgb[i * 3] = got.px[i * 4]; rgb[i * 3 + 1] = got.px[i * 4 + 1]; rgb[i * 3 + 2] = got.px[i * 4 + 2]; }
        physicsFrame(rgb, W, W, phys, f);
        design.push(designFrame(rgb, W, W, pacc));
        if (FRAMES) { mkdirSync(FRAMES, { recursive: true }); writeFileSync(join(FRAMES, `${label}-${String(f).padStart(3, '0')}.rgb`), rgb); }
      }
    }
    /*
      A hand that rolls the glass (Glass Roll, PLAN 38w-36) keeps some of its
      weight on it between kicks, so the gap is not at rest there and is not
      meant to be. What ask 4 is after is that the glass takes nothing with it:
      let the kicks stop, and the glass comes up and leaves the gap where it
      was. So a rolled run goes on LIFT seconds with no kick, and the gap is
      read then, by the same bar. The hand has its own time to come up
      (lib/glassRoll.ts ROLL_LIFT_AFTER and ROLL_UP, 2.7 s together).
    */
    let lifted = null;
    if (press === 'glass' && settings.glassRoll > 0) lifted = await page.evaluate(async ({ P, steps, curve }) => {
      for (let k = 0; k < steps; k++) { lab.sheetStep(1 / 60, P.gapSpring, curve); lab.glassStep(1 / 60, P.gapSpring, curve); lab.flush(); await lab.step(1, { ...P, rockX: 0, rockY: 0 }, true); }
      const q = await lab.squeeze(); let gm = 0, gn = 0;
      for (let j = 0; j < q.n; j++) for (let i = 0; i < q.n; i++) if (Math.hypot((i + 0.5) / q.n - 0.5, (j + 0.5) / q.n - 0.5) < 1 / 3) { gm += q.gap[i + j * q.n]; gn++; }
      return gm / gn;
    }, { P, steps: LIFT * 60, curve: P.plateCurve });
    /*
      The dish's own rest under the reads (PLAN 42a-1 made every dish a
      little curved, 3 mm in the middle and 1 mm at the rim, Lava Pop's
      among them). Ask 3's press is read against each cell's own rest (below),
      and ask 4's middle-third mean against the same mean of
      the dish's own rest, both from the app's plateRest (lib/sheet.ts),
      the CPU copy of the solver's gap at rest: on the flat dish both are 0.03,
      as the asks were written. The Mac read the middle third at 0.03833
      against a flat 0.03000 the moment the default curved, with the glass
      exactly at rest (1.2778 of 0.03 is that dome's middle-third mean),
      and the least gap 0.0269 against a flat bound of 0.0227 although the
      glass went the stamp's whole 0.0145 down into a middle that rests at
      0.0450.
    */
    const curve = P.plateCurve;
    let restMid = null;
    if (gapN) {
      let sum = 0, cnt = 0;
      for (let j = 0; j < gapN; j++) for (let i = 0; i < gapN; i++) if (Math.hypot((i + 0.5) / gapN - 0.5, (j + 0.5) / gapN - 0.5) < 1 / 3) { sum += app.plateRest((i + 0.5) / gapN, (j + 0.5) / gapN, curve); cnt++; }
      restMid = sum / cnt;
    }
    const leastRest = least ? app.plateRest((least.i + 0.5) / least.n, (least.j + 0.5) / least.n, curve) : null;
    /*
      How far the glass went down at the first kick's bottom is read cell by
      cell against that cell's own rest: the deepest press in the middle
      third, rest minus gap. On the flat dish this is the old ask exactly
      (every cell rests at 0.03, so the least gap is the deepest press), but
      on the curved dish the least gap is not where the glass pressed
      deepest. The cloud read it 0.0269 at a cell resting at 0.0317, out on
      the middle third's edge where the kick's stamp has fallen off to
      0.0048, while the middle, resting at 0.0450, went the stamp's whole
      way down and still sat above it. Judging the least gap against its own
      cell's rest asked the stamp's edge to be as deep as its middle.
    */
    let deepest = null;
    if (least?.all) {
      deepest = { depth: -Infinity, i: 0, j: 0, rest: null };
      for (let j = 0; j < least.n; j++) for (let i = 0; i < least.n; i++) {
        const x = (i + 0.5) / least.n, y = (j + 0.5) / least.n;
        if (Math.hypot(x - 0.5, y - 0.5) >= 1 / 3) continue;
        const rest = app.plateRest(x, y, curve), d = rest - least.all[i + j * least.n];
        if (d > deepest.depth) deepest = { depth: d, i, j, rest };
      }
    }
    const res = { oil, total0, totals, gaps, lifted, restMid, least: least?.gap ?? null, leastRest, deepest, curve, glass, kicks: hand.filter((h) => h.kick).length, depth: hand.find((h) => h.kick)?.kick, seconds: (Date.now() - t0) / 1000 };
    if (render) {
      const ds = designSummary(design, pacc);
      const ps = physicsSummary(phys, { rate: RATE, cut: design.map(() => false), W, scale: ds.scaleX?.med ?? null });
      const col = design.map((d) => d.colourfulness).filter((x) => Number.isFinite(x));
      const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
      Object.assign(res, { colours: col.length, own: ps.own.med, whole: ps.wholeShare, turnover: ps.turnover, speed: ps.speed.med, colourStart: mean(col.slice(0, RATE)), colourEnd: mean(col.slice(-RATE)) });
    }
    const r = (x, d = 2) => (x == null || !Number.isFinite(x) ? '-' : x.toFixed(d));
    const totalPct = total0 > 0 && totals.length ? 100 * (totals.at(-1) - total0) / total0 : 0;
    console.log(`  oil in the middle third ${oil.map((x) => x.toFixed(1)).join(' → ')} % (total ${r(total0, 1)} → ${r(totals.at(-1), 1)}, ${totalPct >= 0 ? '+' : ''}${r(totalPct, 3)}%), the gap there ${gaps.map((x) => (x ?? 0).toFixed(5)).join(' → ')}` + (render ? `; own ${r(res.own)} %/s, turnover ${r(res.turnover)} s, whole ${r(res.whole)}, colourfulness ${r(res.colourStart, 1)} → ${r(res.colourEnd, 1)}` : '') + ` (${res.seconds.toFixed(0)} s)`);
    return res;
  } finally { await close(); }
}

if (HAND !== 'check') {
  const s = { ...shipped, ...over };
  await run(s, HAND === 'look' ? (s.kickGlass ? 'glass' : 'sheet') : HAND, HAND !== 'discs' && !args.includes('--oil'), HAND);
  process.exit(0);
}

const checks = [];
const check = (name, ok, detail = '') => { checks.push(ok); console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const r = (x, d = 2) => (x == null || !Number.isFinite(x) ? '-' : x.toFixed(d));
/*
  And the app routes it there: the lab calls GlassPress itself, so this asks
  the app's own pieces. kickPress with the look's switch picks the glass's
  discs, and FluidSimulation's pressKick (sim/kickLay.ts layKick) on a thin
  gap hands such a kick to the glass, never to the old discs' KickRelease;
  the frame loop passes the switch to kickPress (LiquidVisualizer).
*/
const plate = { size: GRID, gpu: { coverMetres: 0.002 }, thinGap: true, pressLift: new app.PressLifts(), sheet: new app.RhythmSheet(), glassPress: new app.GlassPress(), kickRelease: new app.KickRelease(), pressedCells: { hand: 0, kick: 0, bubble: 0 }, pressedDepth: { hand: 0, kick: 0, bubble: 0 }, dishKicks: [], applySquish() {} };
const kp = app.kickPress(app.thinGapViscosity(shipped.gapThickness), shipped.frameSway ?? 0, undefined, shipped.kickGlass);
app.layKick(plate, GRID / 2, GRID / 2, app.kickDepth(shipped.beatSqueeze, 0.8, 1) * kp.share, 0, kp.radii, 1e-6, 0);
const frameLoop = frameLoopSource();   // the steps are src/engine/frame/step.ts since PLAN 50c-7b
const passes = /kickPress\(nu, currentSettings\.frameSway \?\? 0, [^)]*currentSettings\.kickGlass\)/.test(frameLoop);
check('1. Lava Pop presses the whole glass on the kick, rocked at a real hand\'s lean, and the app routes it to the glass',
  shipped.kickGlass === true && shipped.beatSqueeze > 0 && (shipped.plateRock ?? 0) > 0 && shipped.plateRock <= ROCK_REAL
    && kp.radii.length === 3 && plate.glassPress.kicksPressed === 1 && plate.kickRelease.kicks === 0 && plate.pressedCells.kick > 0 && passes,
  `Press the Whole Glass ${shipped.kickGlass}, Beat Squeeze ${shipped.beatSqueeze}, Plate Rock ${shipped.plateRock} (real to ${ROCK_REAL}); kickPress ${kp.radii.join('/')}; layKick: ${plate.glassPress.kicksPressed} on the glass, ${plate.kickRelease.kicks} on the discs; the frame loop ${passes ? 'passes' : 'does not pass'} the switch`);
/*
  The still dish beside them: the same look laid the same way, no kick and no
  rock (Beat Squeeze 0, Plate Rock 0), stepped as long as ask 7's settle. Asks
  4, 6 and 7 measure what the hand does to the oil, and on the flat dish they
  were written on a still dish keeps it exactly (the revert run read 65.9 →
  65.9 % with the hand on), so "the oil kept" and "the oil moved" were read
  against zero. Since PLAN 42a-1 every dish is a shallow clock glass, and on a
  clock glass a still dish does not keep the oil where it was laid: every body
  of oil is at higher pressure on its rim side (a meniscus across a thinner
  gap) than its middle side, and the water pushes it inward toward the deep
  middle. That is the confinement-gradient migration the solver models on
  purpose (domeCurve, gpu/wgsl/fluid/capillary.ts; Reyssat, J. Fluid Mech.
  748, 2014; Dangla, Kayi and Baroud, PNAS 110, 2013). Measured in the cloud
  on Lava Pop at Plate Shape 0.5: the still dish 67.6 → 76.3 % in the middle
  third over 5 s, the glass under the hand 67.5 → 75.3 %, the old discs
  68.7 → 84.6 %. So each of those asks reads the hand's change against the
  still dish's change over the same seconds, the same bar on what the hand
  adds. On the flat dish the still dish's change is the zero the asks were
  written against, and they ask exactly what they asked.
*/
/*
  The old discs' own dish. What the control shows is a fault measured on the
  bowl the app gives every look unless it says otherwise (Plate Shape 0.5, where
  the discs pumped 7.2 points of oil in), and Lava Pop left that bowl at PLAN
  38h-16al. On its flatter 0.2 the same discs pump the oil the other way: -3.5
  points past the still dish on the owner's Mac, still past the bar and still a
  fault, but between the flat dish's -6.2 and the bowl's +7.2, so how much of it
  shows there is an accident of the curve. So the discs and the still dish they
  are read against both stand on the default bowl, and the bar and the
  direction asked are the ones it was written with.
*/
const OLD_DISH = { ...shipped, plateCurve: app.DEFAULT_SETTINGS.plateCurve };
const [now, discs, still, stillOld] = await Promise.all([run(shipped, shipped.kickGlass ? 'glass' : 'sheet', true, 'now'), run(OLD_DISH, 'discs', false, 'discs'), run({ ...shipped, beatSqueeze: 0, plateRock: 0 }, shipped.kickGlass ? 'glass' : 'sheet', false, 'still', Math.max(SECONDS, SETTLE_SECS)), run({ ...OLD_DISH, beatSqueeze: 0, plateRock: 0 }, shipped.kickGlass ? 'glass' : 'sheet', false, 'still-old')]);
// The still dish's own change between two of its reads (one a second), the same reads a hand run took.
const stillDrift = (from, to) => (still.oil.length > to ? still.oil[to] - still.oil[from] : NaN);
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
check('2. the water sheared, not slid: twice main\'s pace or more, the slide under a third',
  fin(now.own) && fin(now.turnover) && fin(now.whole) && now.own >= OWN_MIN && now.turnover <= TURN_MAX && now.whole <= WHOLE_MAX,
  `own ${r(now.own)} %/s (at least ${OWN_MIN}), turnover ${r(now.turnover)} s (at most ${TURN_MAX}), whole ${r(now.whole)} of what moves (at most ${WHOLE_MAX}); ${REAL}, PLAN 38w-36`);
/*
  The glass pressed: every kick of the hand landed on it, it went as deep as
  the stamp asked, the plate's gap went down under it (read at the bottom of
  the first kick), and opened again (no more than it closed: the spring gives
  back the share of the dent it took, which the glass pressed again each step,
  so the gap back at rest is ask 4's). Without this, ask 4 passes
  on a plate no kick touched (check-skeptic: Beat Squeeze 0 read 65.8 → 65.7%,
  the gap at rest, as the shipped run reads).
*/
const g = now.glass, want = glassDepthOf(now.depth?.a ?? 0);
check('3. the glass pressed on every kick, as deep as the stamp, and let back up',
  !!g && g.kicks === now.kicks && now.kicks === 2 * SECONDS && g.deepest >= 0.9 * want && !!now.deepest && fin(now.deepest.depth) && now.deepest.depth >= 0.5 * want && g.opened > 0 && g.opened <= g.closed,
  g ? `${g.kicks} of ${now.kicks} kicks on the glass (${2 * SECONDS} beats), ${r(g.deepest, 4)} deep at the middle (the stamp ${r(want, 4)}), at the first kick's bottom the deepest press ${r(now.deepest?.depth, 4)} under its cell's own rest ${r(now.deepest?.rest, 4)} (at least half the stamp, ${r(0.5 * want, 4)}, at Plate Shape ${now.curve}; the least gap ${r(now.least, 4)} where the dish rests at ${r(now.leastRest, 4)}), ${r(g.opened, 1)} opened against ${r(g.closed, 1)} closed` : 'no glass');
const own = stillDrift(0, now.oil.length - 1);
const kept = now.oil.at(-1) - now.oil[0] - own;
/*
  The still dish is subtracted, so a fault that moved the oil the same way in
  both runs would cancel here. The still dish's own drift is held too, by
  which way it may go: on a flat dish it keeps the oil where it was laid (the
  revert run 65.9 → 65.9 %), so within KEPT; on a curved one the dome draws
  the oil toward the deep middle and never out (+8.7 points in 5 s on the 0.5
  dish), so not below -KEPT. How fast it draws is ask 2's (its whole, red on
  the 0.5 dish as PLAN 42a-5) and is the owner's call, not a bar here.
*/
const stillWay = (d, bar) => fin(d) && (now.curve > 0 ? d > -bar : Math.abs(d) <= bar);
const rolls = shipped.glassRoll > 0;
const atRest = now.gaps.length === SECONDS && fin(now.restMid) && (rolls ? [now.lifted] : now.gaps).every((x) => fin(x) && Math.abs(x - now.restMid) < 3e-4);
check(`4. the oil kept in the frame, the glass back at rest ${rolls ? 'once the hand comes up' : 'between kicks'}`, fin(kept) && Math.abs(kept) <= KEPT && stillWay(own, KEPT) && atRest,
  `${r(now.oil[0], 1)} → ${r(now.oil.at(-1), 1)} % in the middle third, the still dish ${r(still.oil[0], 1)} → ${r(still.oil[now.oil.length - 1], 1)} % (${own >= 0 ? '+' : ''}${r(own, 1)}, ${now.curve > 0 ? `not below -${KEPT} on a curved dish` : `within ${KEPT} on a flat one`}): the hand's own ${kept >= 0 ? '+' : ''}${r(kept, 1)} (within ${KEPT} points); the gap there ${now.gaps.map((x) => r(x, 5)).join(', ')}${rolls ? `, and ${r(now.lifted, 5)} once the hand came up` : ''} (the dish's own rest there ${r(now.restMid, 5)}, Plate Shape ${now.curve})`);
check('5. the colour kept', now.colours >= 2 * RATE && now.colourStart > 0 && now.colourEnd >= COLOUR * now.colourStart, `colourfulness ${r(now.colourStart, 1)} → ${r(now.colourEnd, 1)} (at least ${COLOUR * 100}%, ${now.colours} frames read)`);
/*
  The control shows ask 4 catching a hand that pumps, and ask 4 is two-sided
  (|kept| within KEPT), so the control asks that the old discs move the oil
  by more than that bar against the same still dish, the way the dish sends
  them, and that every one of the discs' kicks was handed (a discs run whose
  kicks never land would read only the rock). On the
  flat dish they pump it out (the revert run 64.8 → 58.6 %, -6.2). On the
  clock glass they pump it in, 7.2 points past the still dish's own drift in
  5 s: every downstroke squeezes the liquid from under the discs, and the oil,
  which does not wet the glass, is pushed toward the deeper gap the dome
  already draws it to. Either is a hand ask 4 would fail.
*/
const pumped = discs.oil.at(-1) - discs.oil[0] - (stillOld.oil[discs.oil.length - 1] - stillOld.oil[0]);
check('6. the control: the old discs pump the oil in the frame, past the still dish', fin(pumped) && discs.kicks === 2 * SECONDS && (discs.curve > 0 ? pumped > PUMPED : pumped < -PUMPED),
  `${r(discs.oil[0], 1)} → ${r(discs.oil.at(-1), 1)} %, the still dish ${r(stillOld.oil[0], 1)} → ${r(stillOld.oil[discs.oil.length - 1], 1)} %: the discs' own ${pumped >= 0 ? '+' : ''}${r(pumped, 1)} (${discs.curve > 0 ? 'in' : 'out'} by more than ${PUMPED} points, Plate Shape ${discs.curve}; ${discs.kicks} of ${2 * SECONDS} kicks)`);
const settled = await run(shipped, shipped.kickGlass ? 'glass' : 'sheet', false, 'settled', Math.max(SECONDS, SETTLE_SECS));
const settleDrift = stillDrift(settled.oil.length - 1 - SETTLE_WINDOW, settled.oil.length - 1);
const settleDelta = settled.oil.at(-1) - settled.oil.at(-1 - SETTLE_WINDOW) - settleDrift;
const totalDrift = Math.abs(settled.totals.at(-1) - settled.total0) / settled.total0;
check('7. under full Beat Squeeze over 20 s, middle-third oil settles (< 1 pt in last 10 s past the still dish) and total oil holds (<= 0.5%)',
  fin(settleDelta) && Math.abs(settleDelta) < SETTLE_DRIFT && stillWay(settleDrift, SETTLE_DRIFT) && fin(totalDrift) && totalDrift <= TOTAL_DRIFT,
  `${r(settled.oil.at(-1 - SETTLE_WINDOW), 1)} → ${r(settled.oil.at(-1), 1)} % over last ${SETTLE_WINDOW} s, the still dish ${r(still.oil.at(-1 - SETTLE_WINDOW), 1)} → ${r(still.oil.at(-1), 1)} % (the hand's |Δ| ${r(Math.abs(settleDelta), 2)} < ${SETTLE_DRIFT}), total oil ${r(settled.total0, 1)} → ${r(settled.totals.at(-1), 1)} (${r(totalDrift * 100, 3)}% <= ${TOTAL_DRIFT * 100}%)`);
const failed = checks.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
