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
 *     every cell packed past it lost the rest each step. (Why the carry
 *     packs a column past full there at all is PLAN 47p-7c-2w-d-3e.) The
 *     sealed bottle's guard was widened to ±8 for the same reason in PLAN
 *     27f-9q (wax packed against the bottle's wall to c ≈ 1.8 and the guard
 *     destroyed it); the open dish's was kept at 1.25 because its packing
 *     had not been measured. It packs to 4.7 here, for a few steps, and the
 *     packing relaxation shares it back along the ring.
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
 *   1. The oil's volume, Σ c·h / rest over every cell, kept within VOL_KEPT
 *      of what was laid, at every read (main read −0.42% at 1 s).
 *   2. The case was there: the oil packed past the old guard's 1.25 in the
 *      trough's first ring past the open rim, short of the new guard's 8
 *      (or ask 1 passes on a plate that never packed, and asks nothing of
 *      the guard), and no cell's share went below the old floor's -0.25 (a
 *      deficit there and a surplus elsewhere would sum to a kept volume). On main this reads 1.25 at
 *      most, the guard itself, and fails with ask 1.
 *   3. The glass pressed and the oil spread: the middle third's gap under
 *      PRESSED of rest, and the sum of the share (the oil's area) grew past
 *      SPREAD, while ask 1's volume held. This is why the total is read as
 *      a volume here and in classichand: the area is not kept, and should
 *      not be.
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
const OLD_GUARD = 1.25;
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
const PRESSED = 0.6;
const SPREAD = 0.2;
const REST = 0.03;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules', '.cache', 'oilkept', 'app.mjs');
mkdirSync(dirname(out), { recursive: true });
await build({
  stdin: { contents: "export { FluidSimulation } from './src/sim/fluidSimulation.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts'; export { setShowSeed } from './src/lib/rng.ts'; export { kickDepth, kickPress } from './src/lib/squish.ts'; export { thinGapViscosity } from './src/gpu/fluid/constants.ts';", resolveDir: root, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const app = await import(pathToFileURL(out).href);
const settings = { ...app.DEFAULT_SETTINGS, ...app.PRESETS.find((p) => p.id === 'classic').settings, beatSqueeze: 1 };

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

// Classic's own kick, landed every step where the app lands the glass's (within 30 cells of 128 of the middle).
const kp = app.kickPress(app.thinGapViscosity(settings.gapThickness), settings.frameSway ?? 0, undefined, true);
const a = app.kickDepth(1, 0.8, 1) * kp.share;
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const kicks = Array.from({ length: SECS * 60 }, () => ({ x: 0.5 + (rnd() - 0.5) * 30 / 128, y: 0.5 + (rnd() - 0.5) * 30 / 128 }));

const { page, close } = await openLab();
const reads = [];
try {
  await page.evaluate(async ({ N, P, lay }) => {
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
    globalThis.__read = async (rest) => {
      const m = await lab.chemistry('mix'); const M = m.n; const q = await lab.squeeze();
      if (!q) throw new Error('oilkept: no squeeze to read the gap from');
      let area = 0, vol = 0, most = -Infinity, least = Infinity, at = null, gm = 0, gn = 0;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const c = m.data[(i + j * M) * 4];
        const h = q.gap[Math.min(q.n - 1, Math.floor((i + 0.5) * q.n / M)) + Math.min(q.n - 1, Math.floor((j + 0.5) * q.n / M)) * q.n] / rest;
        const r = Math.hypot((i + 0.5) / M - 0.5, (j + 0.5) / M - 0.5);
        area += c; vol += c * h;
        if (c > most) { most = c; at = { i, j, r }; }
        if (c < least) least = c;
        if (r < 1 / 3) { gm += h; gn++; }
      }
      return { area, vol, most, least, at, gap: gn ? gm / gn : null };
    };
  }, { N, P, lay });
  reads.push(await page.evaluate((rest) => __read(rest), REST));
  for (let s = 0; s < kicks.length; s += READ) {
    reads.push(await page.evaluate(async ({ P, kicks, a, radii, rest }) => {
      for (const k of kicks) {
        lab.glassPress(k.x, k.y, a, radii);
        lab.sheetStep(1 / 60, P.gapSpring, P.plateCurve ?? 0);
        lab.glassStep(1 / 60, P.gapSpring, P.plateCurve ?? 0);
        lab.flush();
        await lab.step(1, P, true);
      }
      return __read(rest);
    }, { P, kicks: kicks.slice(s, s + READ), a, radii: kp.radii, rest: REST }));
  }
} finally { await close(); }

let fails = 0;
const ok = (good, line) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${line}`); if (!good) fails++; };
const pct = (x) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(3)}%`;
const [laid, ...after] = reads;
console.log(`Classic's dish, its glass kicked every step for ${SECS} s at ${N}² (read every ${READ} steps): the oil's volume ${after.map((x) => x.vol.toFixed(1)).join(' → ')} (laid ${laid.vol.toFixed(1)}), its largest share ${after.map((x) => x.most.toFixed(2)).join(' → ')}`);
const worst = after.reduce((w, x) => Math.abs(x.vol / laid.vol - 1) > Math.abs(w) ? x.vol / laid.vol - 1 : w, 0);
ok(after.length === Math.ceil(SECS * 60 / READ) && after.every((x) => Number.isFinite(x.vol)) && Math.abs(worst) <= VOL_KEPT,
  `1. the oil's volume (Σ c·h over the rest gap) kept at every read: at worst ${pct(worst)}, the last ${pct(after.at(-1).vol / laid.vol - 1)} (within ${pct(VOL_KEPT)}; main ${pct(-0.00415)} at 1 s)`);
const packed = after.reduce((p, x) => (x.most > p.most ? x : p), after[0]);
const low = Math.min(...after.map((x) => x.least));
ok(packed.most > OLD_GUARD && packed.most < 8 && packed.at.r >= RING[0] && packed.at.r <= RING[1] && low >= OLD_FLOOR,
  `2. the oil packed past the old guard where the press drives it, and no lower than the old floor: its largest share ${packed.most.toFixed(2)} (past ${OLD_GUARD}, short of the new guard's 8) at cell ${packed.at.i},${packed.at.j}, ${packed.at.r.toFixed(4)} of the width from the middle (the trough's first ring, ${RING[0]}–${RING[1]}), the least share ${low.toFixed(3)} (at least ${OLD_FLOOR})`);
const least = Math.min(...after.map((x) => x.gap));
const spread = after.at(-1).area / laid.area - 1;
ok(Math.abs(laid.gap - 1) < 0.01 && least < PRESSED && spread > SPREAD,
  `3. the glass pressed and the oil spread: laid at rest (the middle third's gap ${laid.gap.toFixed(4)} of ${REST}), the middle third's gap down to ${least.toFixed(3)} of rest (under ${PRESSED}), the oil's area ${laid.area.toFixed(0)} → ${after.at(-1).area.toFixed(0)} cells (${pct(spread)}, past ${pct(SPREAD)}): the area a sum of the share reads, which a press should change and ask 1's volume should not`);
console.log(fails ? `oilkept: ${fails} FAIL` : 'oilkept: all ok');
process.exit(fails ? 1 : 0);
