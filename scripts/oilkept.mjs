#!/usr/bin/env node
/**
 * `npm run oilkept`: the glass pressed on the oil every step keeps every
 * drop of it (PLAN 47p-7c-2w-d-3d, the mix's guard in wgsl/fluid/oil.ts).
 *
 * What was reported (thread "Overlapping glass kicks meet in the film", PR
 * #1534): in the lab, Classic's dish with its glass kicked on every step,
 * the oil's total (classichand's sum of the mix's oil share over the cells)
 * grew +102% in two seconds before that PR and +64% after. Oil is neither
 * made nor destroyed on a plate, so either the pressed film minted oil or
 * the sum read the wrong thing.
 *
 * What was measured (this check's own run, 2 s at 256², read every 6 steps):
 * both, and neither the way it looked.
 *
 *   - The sum read area. mix.r is the oil's share of the column between the
 *     glasses (a volume fraction, 0..1), carried as a volume since PLAN
 *     38w-37 (mixVolumed in wgsl/fluid.ts: c·h kept across each substep).
 *     A glass pressed down to 0.4 of its rest gap squeezes each oil body
 *     thinner and so wider, as a drop squeezed between two plates of glass
 *     spreads: the sum of the share counts its area, which grew 13,816 →
 *     23,016 cells (+66%) while the oil's volume, Σ c·h over the rest gap,
 *     read 13,816.39 → 13,816.39 through the first five steps.
 *   - Then the volume fell: 13,816.4 → 13,759.1 by one second (−0.415%) and
 *     13,673 by two (−1.04%), every drop of it lost on the steps where the
 *     largest share on the plate reached 1.25 (1.199, then 1.25 exactly, for
 *     as long as it read 1.25). The oil the press drives outward goes over
 *     the open rim and packs in the trough's first ring just past it (cells
 *     116,255 and 255,139, r 0.5001, against the grid's edge), and
 *     mixUpdate's guard against a runaway cut an open dish's share at 1.25:
 *     every cell packed past it lost the rest each step. The sealed
 *     bottle's guard was widened to ±8 for the same reason in PLAN 27f-9q
 *     (wax packed against the bottle's wall to c ≈ 1.8 and the guard
 *     destroyed it); the open dish's was kept at 1.25 because its packing
 *     had not been measured. It packed to 4.7 here, for a few steps, and the
 *     packing relaxation shared it back along the ring.
 *
 *  And why it packed (PLAN 47p-7c-2w-d-3e). The thin solve holds the cells
 *  past the open rim, and the grid's edge rows, at the air's pressure and
 *  asks no continuity of them: the liquid a press drives over the rim stops
 *  there, the bead a cover glass squeezes out at its edge, and the oil's
 *  carry divided the oil's volume by the gap, as if the column were still a
 *  gap deep. Now each trough cell keeps its bead and the oil in it
 *  (mixVolumed in wgsl/fluid.ts), so the share is the oil's share of what
 *  stands there and the oil's volume is Σ c·h + the beads' oil. Measured
 *  here: the largest share 3.95 → 1.014 (inside the dish, the solve's own
 *  residual under the press), the cell one in from the trough 1.64 → 1.01,
 *  2.5% of the oil standing in the beads after a second, kept to 0.001%.
 *
 *  Asked, on Classic's own dish (laid by the app's seedPreset, its step as
 *  FluidSimulation hands the solver, as classichand lays it), its glass
 *  pressed with Classic's own kick (kickDepth at Beat Squeeze 1, bass 0.8,
 *  kickPress's discs, the glass's own pace down) at every step for SECS
 *  seconds, the kicks within 30 cells of 128 of the middle, as the app lands
 *  them. Unlike classichand's hand, no Plate Rock: the press alone (with the
 *  rock, classichand's look hand, the numbers read the same to the cell:
 *  -0.42% at 1 s on main, 13,816.39 kept through the first five steps).
 *  About 1.5 minutes on SwiftShader at 256².
 *
 *   1. The oil's volume, Σ c·h / REST over every cell, kept within VOL_KEPT
 *      of what was laid, at every read (main read −0.42% at 1 s).
 *   2. No column packed past full, and the case was there: no cell's share
 *      past FULL at any read (main before 2w-d-3e: 3.95 in the trough's
 *      first ring, r 0.5001), while the beads held oil (at least BEAD_OIL of
 *      it at the most, the tallest bead past a gap) where the press drives
 *      it, from the trough's ring out (or asks 1 and 2 pass on a plate that
 *      never overflowed); and no cell's share went below the old floor's
 *      -0.25 (a deficit there and a surplus elsewhere would sum to a kept
 *      volume).
 *   3. The glass pressed and the oil spread: the middle third's gap under
 *      PRESSED of the dish's own rest there (see restOf below), and the sum of the share (the oil's area) grew past
 *      SPREAD, while ask 1's volume held. This is why the total is read as
 *      a volume here and in classichand: the area is not kept, and should
 *      not be.
 *   4. A grid move keeps the beads' oil (`handOver` folds it into the
 *      carried mix, `takeOver` lays it back: wgsl/fluid/bead.ts). Moved at
 *      once to the same grid, the glass still pressed, the oil read with the
 *      gap it had is kept within MOVE_KEPT, beads and all (dropped, they
 *      were 2.5% of it); then on to MOVE_N², what a move carries kept
 *      within MOVE_KEPT: the share by its area over the plate (carryArea)
 *      and the beads' oil, both over the plate's area. A new solver starts
 *      at the rest gap (the glass lays its press again at the next step),
 *      so bead oil the new grid folds into a cell's share is the same
 *      number there, and the sum is what the move must keep. That sum is read
 *      the moment the move is made, while the new solver's gap is still the
 *      cover's flat 2 mm: a solver lays its dome on its first step (cover.ts,
 *      the lastCurve branch), and the mix re-primes its share to the new gap
 *      then (c·h kept, so the share's area moves with the dome: 0.088% on
 *      Plate Shape 0.5, measured, which is the dome's doing, not the move's).
 *      Its gap is read after that first step, a millionth of a second long,
 *      against the dish's own rest: a new grid must come to the dome.
 *
 *   npm run oilkept                      (any adapter that computes: scripts/lab.mjs)
 *   SECS=2 N=256 node scripts/oilkept.mjs
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const N = Number(process.env.N) || 256, GRID = 192, SECS = Number(process.env.SECS) || 1, READ = 6;
/*
  Main read −0.42% at one second and −1.04% at two; the guard as the
  sealed bottle's read +0.003% at one and −0.012% at two (the packing
  relaxation shares a packed cell's share by area, and its neighbours' gaps
  differ by a few per cent along the lip). The bar is four times the second,
  a tenth of what main lost in one.
*/
const VOL_KEPT = 0.0005;
/*
  The guard was widened at both ends, so ask 2 also reads the floor: a cell
  carried below the old -0.25 and a surplus elsewhere would sum to a kept
  volume in ask 1, where the old floor would have made oil. Measured: the
  least share -0.037 over 2 s. And the packing is asked where it was found,
  the trough's first ring past the open rim (OPEN_RIM 0.5; the cells read
  0.5001 to 0.5008), so a runaway somewhere else does not pass as the case.
*/
const OLD_FLOOR = -0.25;
const RING = [0.49, 0.52];
/*
  The largest share measured: 1.0135, under the press in the middle of the
  dish and one cell in from the trough, which is the thin solve's own
  residual (one V-cycle a step, not met cell for cell) and nothing past the
  rim. Main read 3.95 in the trough. The beads held 2.5% of the oil at the
  most (343 of 13,816 over a second), the tallest 39 rest gaps.
*/
const FULL = 1.05;
const BEAD_OIL = 0.005;
/*
  Measured: the same grid at once, -0.0001% (the beads 342.9 → 342.5, the
  rest folded into the shares, at the new solver's rest gap where the old
  one's was pressed); 256² to 192² and 320² with the glass at rest, 2e-6.
  Dropping the beads lost all they held (2.5% pressed, 0.18% at rest).
*/
const MOVE_KEPT = 0.0002;
const MOVE_N = 192;
const PRESSED = 0.6;
const SPREAD = 0.2;
const REST = 0.03;
/*
  The dish's own rest gap, cell by cell. Until PR 1872 every look rested
  flat at REST, and this file read the gap against that one number. PR 1872
  (PLAN 42a-1) curved every dish a little: the default Plate Shape is 0.5,
  3 mm in the middle and 1 mm at the rim with the same mean, so Classic's
  middle third rests at 1.2778 of REST, and ask 3 read "laid at rest" as
  28% open and went red on a glass that was doing nothing wrong (measured
  on the owner's Mac, deploy 2037, and here: 1.2778 of 0.03, the press down
  to 0.566 of REST). Flattening the check's dish back to 0 would hide what
  the app now ships, so the gap is read against the dome the solver lays,
  the same line gapRest runs (wgsl/fluid/gap.ts):

    rest = clamp(cover − DISH_REST_GAP · curve · (r² − 0.5) · 2, floor, top)

  with r² four times the squared distance from the middle, clamped to 1,
  at each cell's centre. The page cannot import it, so it is written out
  again there and checked here against lib/sheet.ts plateRest, the CPU's
  copy of the same dome, at every cell of a 64² grid before the lab opens:
  a dome changed in one place and not the other fails the run at once
  rather than reading every gap a little wrong. The volume in ask 1 stays
  Σ c·gap / REST, a true volume in units of the flat gap, since a volume
  over a varying rest would weigh the middle's oil less than the rim's.
*/
const restOf = ({ cover, base, floor, top, curve }, x, y) => {
  const r2 = Math.max(0, Math.min(1, ((x - 0.5) ** 2 + (y - 0.5) ** 2) * 4));
  return Math.max(floor, Math.min(top, cover - base * curve * (r2 - 0.5) * 2));
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'oilkept', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export { kickDepth, kickPress } from './src/lib/squish.ts'; export { thinGapViscosity } from './src/gpu/fluid/constants.ts'; export { plateRest } from './src/lib/sheet.ts'; export { DISH_REST_GAP, DISH_GAP_RANGE } from './src/lib/turntable.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const settings = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings, beatSqueeze: 1 };
const dome = { cover: REST, base: app.DISH_REST_GAP, floor: app.DISH_GAP_RANGE[0], top: app.DISH_GAP_RANGE[1], curve: settings.plateCurve };
// A dish read with no curve would fall back to flat on both sides (the check's rest and the solver's) and pass on a dish the app does not ship.
if (!Number.isFinite(dome.curve)) throw new Error(`oilkept: the settings carry no Plate Shape (${settings.plateCurve})`);
{
  let worstDome = 0;
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
    const x = (i + 0.5) / 64, y = (j + 0.5) / 64;
    worstDome = Math.max(worstDome, Math.abs(restOf(dome, x, y) - app.plateRest(x, y, dome.curve)));
  }
  if (!(worstDome < 1e-12)) throw new Error(`oilkept: the page's dome is not plateRest's (off by ${worstDome})`);
}

// Classic's dish as the app lays it, and the step it hands the solver (classichand's layLook).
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
// The solver's step must carry the dish's curve: without it the check's rest and the solver's would both fall back to flat and pass on a dish the app does not ship (PLAN 42a-4).
if (!Number.isFinite(P.plateCurve) || P.plateCurve !== settings.plateCurve) throw new Error(`oilkept: the solver's step carries Plate Shape ${P.plateCurve}, the settings ${settings.plateCurve}`);

// Classic's own kick, landed every step where the app lands the glass's (within 30 cells of 128 of the middle).
const kp = app.kickPress(app.thinGapViscosity(settings.gapThickness), settings.frameSway ?? 0, undefined, true);
const a = app.kickDepth(1, 0.8, 1) * kp.share;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const kicks = Array.from({ length: SECS * 60 }, () => ({ x: 0.5 + (rnd() - 0.5) * 30 / 128, y: 0.5 + (rnd() - 0.5) * 30 / 128 }));

const { page, close } = await openLab();
const reads = [];
let moves = null;
try {
  await page.evaluate(async ({ N, P, lay, restOfSrc }) => {
    await lab.create(N, N);
    await lab.step(1, { ...P, dt: 1e-6 });
    const sv = lab.solver();
    for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });
    lab.addDye(lay.water); lab.addOilDye(lay.oil); lab.flush();
    /*
      The oil read two ways from the same cells: its area (Σ c, what
      classichand summed) and its volume (Σ c·h over the rest gap, what a
      plate keeps), with the largest share and where, and the middle
      third's gap. The squeeze's grid is read at each mix cell's centre.
    */
    globalThis.__restOf = new Function(`return ${restOfSrc}`)();
    globalThis.__read = async (dome, gapWas) => {
      const m = await lab.chemistry('mix'); const M = m.n; const q = gapWas ?? await lab.squeeze(); const b = await lab.mixBead();
      if (!q) throw new Error('oilkept: no squeeze to read the gap from');
      let area = 0, vol = 0, most = -Infinity, least = Infinity, at = null, gm = 0, gn = 0, beadOil = 0, tallest = 0, beadAt = null, off = 0;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const c = m.data[(i + j * M) * 4];
        // The squeeze cell under this mix cell, its gap over the flat REST (h, for the volume) and over the dome's rest there (hr).
        const gi = Math.min(q.n - 1, Math.floor((i + 0.5) * q.n / M)), gj = Math.min(q.n - 1, Math.floor((j + 0.5) * q.n / M));
        const g = q.gap[gi + gj * q.n];
        const h = g / dome.cover, hr = g / __restOf(dome, (gi + 0.5) / q.n, (gj + 0.5) / q.n);
        const r = Math.hypot((i + 0.5) / M - 0.5, (j + 0.5) / M - 0.5);
        const bo = b ? b.oil[i + j * M] : 0;
        const e = b ? b.bead[i + j * M] : 0;
        area += c; vol += c * h + bo; beadOil += bo;
        if (e > tallest) { tallest = e; beadAt = { i, j, r }; }
        if (c > most) { most = c; at = { i, j, r }; }
        if (c < least) least = c;
        if (r < 1 / 3) { gm += hr; gn++; }
        off = Math.max(off, Math.abs(hr - 1));
      }
      return { area, vol, most, least, at, gap: gn ? gm / gn : null, beadOil, tallest, beadAt, off, n: M, q };
    };
  }, { N, P, lay, restOfSrc: restOf.toString() });
  reads.push(await page.evaluate(async (dome) => { const r = await __read(dome); delete r.q; return r; }, dome));
  for (let s = 0; s < kicks.length; s += READ) {
    reads.push(await page.evaluate(async ({ P, kicks, a, radii, dome }) => {
      for (const k of kicks) {
        lab.glassPress(k.x, k.y, a, radii);
        lab.sheetStep(1 / 60, P.gapSpring, P.plateCurve);
        lab.glassStep(1 / 60, P.gapSpring, P.plateCurve);
        lab.flush();
        await lab.step(1, P, true);
      }
      const r = await __read(dome); delete r.q; return r;
    }, { P, kicks: kicks.slice(s, s + READ), a, radii: kp.radii, dome }));
  }
  /*
    Ask 4: the same grid at once, read with the gap the old solver had (the
    new one starts at rest), then on to MOVE_N, read as what a move carries.
  */
  moves = await page.evaluate(async ({ P, N, dome, to }) => {
    const was = await __read(dome);
    await lab.regrid(N, true);
    const same = await __read(dome, was.q);
    const calm = await __read(dome);
    await lab.regrid(to, true);
    const moved = await __read(dome);
    await lab.step(1, { ...P, dt: 1e-6 });
    const domed = await __read(dome);
    for (const r of [was, same, calm, moved, domed]) delete r.q;
    return { was, same, calm, moved, domed };
  }, { P, N, dome, to: MOVE_N });
} finally { await close(); }

let fails = 0;
const ok = (good, line) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${line}`); if (!good) fails++; };
const pct = (x) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(3)}%`;
const [laid, ...after] = reads;
console.log(`Classic's dish, its glass kicked every step for ${SECS} s at ${N}² (read every ${READ} steps): the oil's volume ${after.map((x) => x.vol.toFixed(1)).join(' → ')} (laid ${laid.vol.toFixed(1)}), its largest share ${after.map((x) => x.most.toFixed(2)).join(' → ')}`);
const worst = after.reduce((w, x) => Math.abs(x.vol / laid.vol - 1) > Math.abs(w) ? x.vol / laid.vol - 1 : w, 0);
ok(after.length === Math.ceil(SECS * 60 / READ) && after.every((x) => Number.isFinite(x.vol)) && Math.abs(worst) <= VOL_KEPT,
  `1. the oil's volume (Σ c·h over the rest gap, and the beads' oil) kept at every read: at worst ${pct(worst)}, the last ${pct(after.at(-1).vol / laid.vol - 1)} (within ${pct(VOL_KEPT)}; main ${pct(-0.00415)} at 1 s)`);
const packed = after.reduce((p, x) => (x.most > p.most ? x : p), after[0]);
const low = Math.min(...after.map((x) => x.least));
const beady = after.reduce((p, x) => (x.beadOil > p.beadOil ? x : p), after[0]);
ok(packed.most <= FULL && low >= OLD_FLOOR && beady.beadOil >= BEAD_OIL * laid.vol && beady.tallest > 1 && !!beady.beadAt && beady.beadAt.r >= RING[0],
  `2. no column packed past full while the beads held oil: the largest share ${packed.most.toFixed(4)} at cell ${packed.at.i},${packed.at.j}, ${packed.at.r.toFixed(4)} of the width from the middle (at most ${FULL}; main 3.95 in the trough), the beads' oil at most ${beady.beadOil.toFixed(1)} (${pct(beady.beadOil / laid.vol)} of the oil, at least ${pct(BEAD_OIL)}), the tallest bead ${beady.tallest.toFixed(2)} rest gaps at r ${beady.beadAt ? beady.beadAt.r.toFixed(4) : '-'} (past 1, from ${RING[0]}), the least share ${low.toFixed(3)} (at least ${OLD_FLOOR})`);
const least = Math.min(...after.map((x) => x.gap));
const spread = after.at(-1).area / laid.area - 1;
ok(Math.abs(laid.gap - 1) < 0.01 && least < PRESSED && spread > SPREAD,
  `3. the glass pressed and the oil spread: laid at rest (the middle third's gap ${laid.gap.toFixed(4)} of its own rest, Plate Shape ${dome.curve}), the middle third's gap down to ${least.toFixed(3)} of its rest (under ${PRESSED}), the oil's area ${laid.area.toFixed(0)} → ${after.at(-1).area.toFixed(0)} cells (${pct(spread)}, past ${pct(SPREAD)}): the area a sum of the share reads, which a press should change and ask 1's volume should not`);
const sameKept = moves ? moves.same.vol / moves.was.vol - 1 : NaN;
const carried = (r) => (r.area + r.beadOil) / r.n ** 2;
const movedKept = moves ? carried(moves.moved) / carried(moves.calm) - 1 : NaN;
/*
  The volume across the move, read on the dish's own rest at both ends. The
  new grid's solver starts at the flat cover, so the read straight after the
  regrid (moved) weighs the carried share by a flat gap, and its volume is
  not one to compare: on the 0.5 dish it reads 0.8% under the read after the
  first step (domed), which is the dome being laid under the same share, not
  oil made. Before the move (calm, at rest on the old grid) and after that
  first step (domed, at rest on the new one) both weigh the share by the
  dish's own rest, so per cell of the plate they must agree to MOVE_KEPT: a
  regrid or a first step that loses oil on a curved dish reads here, which
  the area alone (movedKept) would not see, since the step re-primes c·h.
*/
const perCell = (r) => r.vol / r.n ** 2;
const domedKept = moves ? perCell(moves.domed) / perCell(moves.calm) - 1 : NaN;
ok(!!moves && moves.was.beadOil >= BEAD_OIL * laid.vol && Math.abs(sameKept) <= MOVE_KEPT && moves.domed.off < 1e-5 && moves.calm.beadOil >= BEAD_OIL * laid.vol && Math.abs(movedKept) <= MOVE_KEPT,
  `4. a grid move keeps the beads' oil: at once to ${N}², pressed, ${moves ? moves.was.vol.toFixed(2) : '-'} → ${moves ? moves.same.vol.toFixed(2) : '-'} (${pct(sameKept)}, the beads ${moves ? moves.was.beadOil.toFixed(1) : '-'} → ${moves ? moves.same.beadOil.toFixed(1) : '-'}); on to ${MOVE_N}² (its gap at the dish's own rest after its first step within ${moves ? moves.domed.off.toExponential(1) : '-'}, the area through the step ${moves ? pct(carried(moves.domed) / carried(moves.moved) - 1) : '-'}), the share's area and the beads' oil over the plate ${pct(movedKept)}, ${moves ? moves.calm.beadOil.toFixed(1) : '-'} in beads before (each within ${pct(MOVE_KEPT)})`);
/*
  Ask 5, owed (42a-9): on the curved dish the regrid's first step makes oil.
  Read on the dish's own rest before the move (calm) and after the new
  solver's first step (domed), the oil's volume per cell of the plate rose
  +0.804% on the 0.5 dish in the cloud, with the share's area through that
  step -0.088%, and the same script on main with 42a-1 reverted (flat,
  Plate Shape 0) read -0.000% and -0.000%. So it is the dish's, not the
  read's. Why is not yet known. The new solver starts at the flat cover and
  its first step lays the dome, with the volume carry not yet primed
  (mixVolumed's A.a.z), and a flat dish, whose cover is its rest, never has
  a gap to lay; but a share kept whole while the gap moved would read the
  same volume as before the move, and this one moved (its area -0.088%), so
  something in that first step (the beads, a fifth of the oil here, or the
  resample) is the likelier place. Not fixed here: it is a solver change,
  for its own PR, which starts by reading the beads and the share apart
  across that one step.

  So the line is owed, the way onepress's are: with --owed=lay
  (scripts/checks.json) it prints owed while it reads in main's own way,
  LAY_MAIN, about a fifth either side of the cloud's +0.804%, on a curved
  dish; any other reading is red, and a fix that brings it within MOVE_KEPT
  fails until "lay" is taken out of --owed. Without the flag it is red.
*/
const LAY_MAIN = [0.0064, 0.0097];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknownOwed = [...owed].filter((id) => id !== 'lay');
if (unknownOwed.length) ok(false, `every id in --owed is a line of this check: unknown ${unknownOwed.join(', ')} (known: lay)`);
const layKept = Number.isFinite(domedKept) && Math.abs(domedKept) <= MOVE_KEPT;
const layLine = `5. a grid move's first step on the dish keeps the oil: the volume per cell on the dish's own rest from before the move to after the new grid's first step ${pct(domedKept)} (within ${pct(MOVE_KEPT)}), Plate Shape ${dome.curve}`;
if (!owed.has('lay')) ok(layKept, layLine);
else if (layKept) ok(false, `${layLine}; it passes, so it is no longer owed: take "lay" out of --owed`);
else if (!(dome.curve > 0 && domedKept >= LAY_MAIN[0] && domedKept <= LAY_MAIN[1])) ok(false, `${layLine}; owed, but not in main's way (${pct(LAY_MAIN[0])} to ${pct(LAY_MAIN[1])} on a curved dish): red`);
else console.log(`owed ${layLine} (owed while it reads ${pct(LAY_MAIN[0])} to ${pct(LAY_MAIN[1])} on a curved dish, 42a-9; flat -0.000%)`);
console.log(fails ? `oilkept: ${fails} FAIL` : 'oilkept: all ok');
process.exit(fails ? 1 : 0);
