#!/usr/bin/env node
/**
 * The dish size is a value each solver carries (PLAN 58-2).
 *
 * The plate's width was the compile-time PLATE_METRES, 0.2 m, read in every
 * pass: one scale for the whole solver, so on a 192 grid a cell is about a
 * millimetre and water's capillary length (2.7 mm, where surface tension
 * beats gravity: a meniscus, a drop's neck) spans under three cells. No
 * zoom of the picture can show what the grid cannot hold. Macro (58-3) is a
 * solver made for a 25 mm field instead, and this is the piece it stands
 * on: the width is set when the solver is made, and everything in real
 * units reaches the cells through it.
 *
 * What this holds, on the lab's real solver:
 *  - made as every check makes it, the solver is today's 200 mm dish, and
 *    the step's shared uniform carries 0.2 to the shaders (S.dish, slot 58);
 *  - made at 25 mm on a 192 grid, water's capillary length is about twenty
 *    cells (20.9) where the 200 mm dish gives 2.6: the pass mark the plan
 *    set;
 *  - a width the solver cannot be (5 m, not a number) is today's dish, not
 *    a plate of NaN;
 *  - the CPU's own uses of the width (PLAN 58-2b) read the solver's dish:
 *    at 0.2 m each returns exactly what it returned when the width was the
 *    constant (to the bit: today's look), and at 25 mm each scales as its
 *    physics says. Ferrofluid's capillary length stays 1.27 mm in metres, so
 *    the spike pitch in plate widths grows 8 times (0.04 to 0.32); the oil's
 *    open-film tension term, a capillary pull per plate width cubed, grows
 *    512 times; the labyrinth's period, a multiple of the gap in metres,
 *    grows 8 times in plate widths;
 *  - and the physics follows the width, not only the number: the same
 *    molecular diffusivity (D_MOLECULAR, m²/s) spreads a spot of dye 64
 *    times as far in cells² on the 25 mm dish, because each cell is an
 *    eighth as wide (Δσ² = 2·D·t / dx²). Measured, not computed: the second
 *    moment of the dye after the same steps on each solver.
 *
 *   npm run dishsize  (any adapter that computes: scripts/lab.mjs)
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The CPU's uses of the width, bundled from the source as the app bundles them
// (no solver, no GPU): the numbers the solver and the plate are handed.
{
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const out = await build({
    stdin: {
      contents: `export { oilTensionOf, OIL_TENSION, OIL_TENSION_SIGMA } from './src/gpu/fluid/constants';
        export { spikePitchOf, SPIKE_PITCH, FERRO_LC_METRES } from './src/gpu/wgsl/spikes';
        export { mazePeriodOf, mazeBond, MAZE_WIDEST } from './src/gpu/fluid/mazeBond';
        export { DISH_METRES, DISH_GAP_METRES } from './src/lib/turntable';`,
      resolveDir: root, loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent',
  });
  const M = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
  const SIGMA = 0.03; // an oil against water, N/m: any σ serves, the factor is what is read
  const oilOld = M.OIL_TENSION * SIGMA / M.OIL_TENSION_SIGMA; // the open branch before 58-2b
  const oil200 = M.oilTensionOf(SIGMA, false), oil200x = M.oilTensionOf(SIGMA, false, 0.2), oil25 = M.oilTensionOf(SIGMA, false, 0.025);
  console.log(`     oil open-film term: was ${oilOld}, 200 mm ${oil200x}, 25 mm ${oil25} (${(oil25 / oil200).toFixed(2)} times)`);
  check('the oil\'s open-film tension at 0.2 m is exactly what it was',
    oil200 === oilOld && oil200x === oilOld, `${oil200x} against ${oilOld}`);
  check('and at 25 mm it is 512 times (a pull per plate width cubed, (200/25)³)',
    Math.abs(oil25 / oilOld / 512 - 1) < 1e-9, `${(oil25 / oilOld).toFixed(6)} times`);

  const lcMm = M.FERRO_LC_METRES * 1000, p200 = M.spikePitchOf(), p200x = M.spikePitchOf(0.2), p25 = M.spikePitchOf(0.025);
  console.log(`     ferrofluid capillary length ${lcMm.toFixed(4)} mm; spike pitch 200 mm ${p200x}, 25 mm ${p25.toFixed(6)} plate widths`);
  check('ferrofluid\'s capillary length is 1.27 mm in metres, as it always was',
    Math.abs(lcMm - 1.2732) < 1e-3, `${lcMm.toFixed(4)} mm`);
  check('the spike pitch at 0.2 m is exactly SPIKE_PITCH, and 8 times it at 25 mm',
    p200 === M.SPIKE_PITCH && p200x === M.SPIKE_PITCH && Math.abs(p25 / M.SPIKE_PITCH / 8 - 1) < 1e-12,
    `${p200x} and ${p25.toFixed(6)} (${(p25 / M.SPIKE_PITCH).toFixed(6)} times)`);

  // A Labyrinth whose 25 mm period stays under the MAZE_WIDEST cap, so the
  // ratio is the physics and not the clamp.
  const FIELD = 1;
  // The formula as it stood before 58-2b, written out here from the Bond number
  // so the 0.2 m line is held against the old code and not against itself.
  const mOld = Math.min(M.MAZE_WIDEST, (M.DISH_GAP_METRES / M.DISH_METRES) * (1.906 * Math.exp(4 * Math.PI / M.mazeBond(FIELD)) - 0.5));
  const m200 = M.mazePeriodOf(FIELD), m200x = M.mazePeriodOf(FIELD, 0.2), m25 = M.mazePeriodOf(FIELD, 0.025);
  console.log(`     labyrinth period at Labyrinth ${FIELD}: 200 mm ${m200x.toFixed(6)}, 25 mm ${m25.toFixed(6)} plate widths (cap ${M.MAZE_WIDEST})`);
  check('the labyrinth\'s period at 0.2 m is what it was, and 8 times it at 25 mm',
    m200 === m200x && m200 === mOld && m25 < M.MAZE_WIDEST && Math.abs(m25 / m200 / 8 - 1) < 1e-12,
    `${m200x.toFixed(6)} and ${m25.toFixed(6)} (${(m25 / m200).toFixed(6)} times)`);
}

const N = 192;
const STEPS = 60;
// The Diffusion Rate that puts the 25 mm dish's explicit step at about a
// tenth of a cell² a step (fluid.ts: dm = D/dish² · dt · (N-2)² · diff/0.0002,
// dt the lab's 0.004 s): well inside the explicit limit of a quarter, so the
// spot spreads by the formula, and the 200 mm dish's 1/64 of it still reads.
const DIFF = 0.2;
const predicted = (dish) => 2 * (4.0e-10 / (dish * dish)) * 0.004 * (N - 2) * (N - 2) * (DIFF / 0.0002) * STEPS;

const { page, close } = await openLab();
try {
  const read = await page.evaluate(async ({ N, STEPS, DIFF }) => {
    const spread = async (dish) => {
      await lab.create(N, N, true, dish);
      const made = lab.dish();
      // Second moment about the spot's centre, in cells², of the dye's summed
      // absorbance: the width a spreading spot grows by.
      const moment = async () => {
        const d = await lab.field('dye'); const n = Math.round(Math.sqrt(d.length / 4));
        let m = 0, mx = 0, my = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4, a = d[i] + d[i + 1] + d[i + 2];
          m += a; mx += a * x; my += a * y;
        }
        mx /= m; my /= m; let v = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4, a = d[i] + d[i + 1] + d[i + 2];
          v += a * ((x - mx) ** 2 + (y - my) ** 2);
        }
        return { mass: m, var: v / m / 2 }; // per axis
      };
      lab.dye(0.5, 0.5, 0.04, [1, 1, 1], 1); lab.flush();
      await lab.step(1, { diff: 0 });
      const before = await moment();
      await lab.step(STEPS, { diff: DIFF });
      const after = await moment();
      return { made, stepped: lab.dish(), before, after };
    };
    const plain = await (async () => { await lab.create(N, N); return lab.dish(); })();
    const far = await (async () => { await lab.create(N, N, true, 5); return lab.dish(); })();
    const nan = await (async () => { await lab.create(N, N, true, NaN); return lab.dish(); })();
    const tiny = await (async () => { await lab.create(N, N, true, 0.001); return lab.dish(); })();
    return { plain, far, nan, tiny, regular: await spread(undefined), macro: await spread(0.025) };
  }, { N, STEPS, DIFF });

  const { plain, far, nan, tiny, regular, macro } = read;
  console.log(`     made as always: ${plain.metres} m, S.dish ${plain.uniform}, capillary ${plain.cells.toFixed(2)} cells`);
  console.log(`     made at 25 mm: ${macro.made.metres} m, S.dish ${macro.stepped.uniform}, capillary ${macro.made.cells.toFixed(2)} cells`);
  check('a solver made as every check makes it is today\'s 200 mm dish',
    plain.metres === 0.2 && Math.abs(plain.uniform - 0.2) < 1e-7 && Math.abs(regular.stepped.uniform - 0.2) < 1e-7,
    `${plain.metres} m; the step's uniform carries ${regular.stepped.uniform}`);
  // The two capillary lines below are arithmetic on the width the solver stored
  // (capillaryCells(N, dishMetres)): they prove the width reached the solver, not
  // that any kernel used it. What a kernel does with the width is the spread lines
  // further down (through the CPU's molecular step) and 58-2c (a kernel's own read).
  check('on it water\'s capillary length is under three cells, as it always was',
    plain.cells > 2.4 && plain.cells < 2.8, `${plain.cells.toFixed(2)} cells`);
  check('a 25 mm solver gives about twenty cells (the plan\'s pass mark)',
    macro.made.metres === 0.025 && macro.made.cells > 18 && macro.made.cells < 23 && Math.abs(macro.stepped.uniform - 0.025) < 1e-8,
    `${macro.made.cells.toFixed(2)} cells; the step's uniform carries ${macro.stepped.uniform}`);
  check('a width no solver can be is today\'s dish',
    far.metres === 0.2 && nan.metres === 0.2 && tiny.metres === 0.2,
    `5 m gives ${far.metres} m, NaN gives ${nan.metres} m, 1 mm gives ${tiny.metres} m`);

  const grow = (r) => r.after.var - r.before.var;
  const gR = grow(regular), gM = grow(macro);
  const pR = predicted(0.2), pM = predicted(0.025);
  console.log(`     spot spread over ${STEPS} steps: 200 mm ${gR.toFixed(3)} cells² (formula ${pR.toFixed(3)}), 25 mm ${gM.toFixed(2)} cells² (formula ${pM.toFixed(2)})`);
  check('the dye is kept on both (diffusion moves it, it does not lose it)',
    Math.abs(regular.after.mass / regular.before.mass - 1) < 0.02 && Math.abs(macro.after.mass / macro.before.mass - 1) < 0.02,
    `${(regular.after.mass / regular.before.mass).toFixed(4)} and ${(macro.after.mass / macro.before.mass).toFixed(4)} of the dye`);
  check('on the 25 mm dish the same diffusivity spreads the spot as D·t/dx² says',
    Math.abs(gM / pM - 1) < 0.25, `${gM.toFixed(2)} cells² against ${pM.toFixed(2)}`);
  check('about 64 times as far as on the 200 mm dish (each cell an eighth as wide)',
    // (200/25)² = 64. Held to within 30% of it, so a step that read the width
    // only half-way (a cell an eighth as wide but the time step's metres left at
    // 0.2, say) cannot pass as a factor of twenty would have let it.
    Math.abs(gM / Math.max(gR, 1e-9) / 64 - 1) < 0.3 && Math.abs(gR / pR - 1) < 0.5,
    `${(gM / Math.max(gR, 1e-9)).toFixed(1)} times; 200 mm ${gR.toFixed(3)} cells² against ${pR.toFixed(3)}`);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
