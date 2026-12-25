#!/usr/bin/env node
/**
 * A pour's surface film at the app's own grid (PLAN 59-20f).
 *
 *   npm run filmgrid
 *
 * What was reported. Poster, 1969, filmed bare on the Mac app at its 512
 * grid, had round patches of liquid flipping light and dark on every solver
 * cell, 46 to 72 levels of 255 over 20 to 37% of the picture. The flow was
 * smooth. What rang was the film a milk pour lays (38w-3): its spreading is a
 * diffusion of coverage whose number a sub-step grows as the square of the
 * grid, and at 512 the capped sub-steps were two and a half times past what
 * stays steady (FILM_FACE, src/gpu/wgsl/fluid/wet.ts). `npm run pourstreaks`
 * and `npm run pourover` ask what the film does on 128, `npm run gridnull` and
 * section 7 of `npm run grating` ask the flow and the filter, and none pours a
 * film on the grid the show runs.
 *
 * Read as: the plate in tiles of six cells; a tile's checkerboard is the mean
 * of its corner-filtered cells taken with alternating signs, which a real edge
 * or a slope cancels and a checkerboard does not. A tile counts when that is
 * over a twentieth of its own mean. Only tiles with the film's colour in them
 * are asked, so an empty plate cannot pass for a clean one.
 *
 *   0. ruler   a checkerboard of a tenth of the level laid on the read field
 *              is found in nine tiles of ten or more, and the same field with
 *              a slope of the same size in none: the ruler sees the fault and
 *              only the fault.
 *   1. dye     milk held a sixth of a second on a 512 plate: at the end of the
 *              pour and a sixth of a second on, a tenth of the colour's tiles
 *              or fewer carry a checkerboard.
 *   2. film    and so the film's own coverage.
 *   3. reach   steadied by holding the film back, not by stopping it: the
 *              film's reach (the radius holding 90% of it) on 512 is within a
 *              tenth of what 256, where no face is held, says it is.
 *   4. pool    the same pour with Pool Depth up (layer.ts, its own kernels and
 *              the same law on the face): lines 1 and 2 again, the milk held
 *              a quarter of a second, not a sixth (HOLD_POOL says why).
 *
 * The lab alone (scripts/lab.mjs), so it runs on software WebGPU as on Metal.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

let failed = 0, passed = 0;
const check = (name, ok, detail) => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const { DEFAULT_LIQUID_TYPES } = await bundle('src/bottles.ts');
const { speciesOf } = await bundle('src/lib/liquidProps.ts');
const MILK = DEFAULT_LIQUID_TYPES.find((b) => b.id === 'milk')?.behaviour;
if (!MILK || !(MILK.tension > 0)) throw new Error('filmgrid: no milk bottle with a tension in DEFAULT_LIQUID_TYPES');

const TILE = 6;
const HOLD = 10, AFTER = 10; // steps of a sixtieth, as the show takes them
/**
 * Line 4 holds the milk fifteen steps, not ten. Since 47g-2 the layer under the
 * pour levels by its surface tension as well as its weight, and a layer with a
 * surface tension gives way to the pour's film more slowly: after ten steps the
 * colour sits in 29 tiles, one short of the thirty this file asks before it
 * will call a field read at all (main, whose layer had no surface tension, read
 * 37). Nothing was wrong in what the line reads: no tile carried a checkerboard
 * (0.0%), and the same pour with the surface tension taken out of the layer
 * reads main's 37. The guard is there so a line never passes on a patch too
 * small to show a fault, so it stays at thirty and the pour runs until the patch
 * is that big again. Measured on a 512 plate at 1 mm: 29 tiles at ten and at
 * twelve steps, 37 from thirteen on; fifteen is two steps past the crossing and
 * reads 37 at the end of the pour and 45 a sixth of a second on, the very
 * figures main read at ten. The owner chose this over a lower guard (PLAN
 * 47g-16, 2026-12-25).
 */
const HOLD_POOL = 15;
const RADIUS = 0.02, TAKE = 0.05;
const BAR = 0.1;

/** The share of a field's covered tiles that carry a checkerboard (the header says how it is read), and how many are covered. */
function checkered(field, n, least) {
  const at = (x, y) => field[y * n + x];
  let hit = 0, asked = 0;
  for (let ty = 1; ty + TILE < n; ty += TILE) for (let tx = 1; tx + TILE < n; tx += TILE) {
    let signed = 0, mean = 0;
    for (let y = ty; y < ty + TILE; y++) for (let x = tx; x < tx + TILE; x++) {
      const corner = (4 * at(x, y) - 2 * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1))
        + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16;
      signed += (x + y) & 1 ? -corner : corner;
      mean += at(x, y);
    }
    if (mean / TILE ** 2 < least) continue;
    asked++;
    if (Math.abs(signed) > 0.05 * mean) hit++;
  }
  return { share: asked ? hit / asked : NaN, asked };
}
/** The radius about the pour that holds 90% of a field. */
function reach(field, n) {
  const rows = [];
  let all = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = field[y * n + x];
    if (v > 0) { rows.push([Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5), v]); all += v; }
  }
  rows.sort((a, b) => a[0] - b[0]);
  let sum = 0;
  for (const [r, v] of rows) { sum += v; if (sum >= 0.9 * all) return r; }
  return NaN;
}

const { page, close } = await openLab();
try {
  /** Milk held at the middle of an n × n plate; the milk's own blue and its film, after the hold and at the end. */
  const pour = (n, layerDepth, hold = HOLD) => page.evaluate(async ([n, layerDepth, what, sp, R, TAKE, HOLD, AFTER]) => {
    const p = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, layerDepth };
    await lab.create(n, 256);
    await lab.step(1, { ...p, magnetSeconds: 1e-4 });
    lab.dye(0.5, 0.5, R, [0, 0, 1], 1.5);
    const s = lab.solver();
    const read = async () => {
      const dye = await s.readField('dye', 'gpu');
      const film = (await s.readOilSpread()).data;
      const one = (f, c) => Array.from({ length: n * n }, (_, k) => +f[k * 4 + c].toPrecision(6));
      return { dye: one(dye, 2), film: one(film, 0) };
    };
    for (let i = 0; i < HOLD; i++) {
      s.pour(0.5, 0.5, R, TAKE, sp, true, what);
      if (i === 0) lab.flush(p.dt); // the blue goes in with the stream's first step (a lab's dye lands only at a flush)
      await lab.step(1, { ...p, magnetSeconds: 1 / 60 }, i === 0);
    }
    const held = await read();
    await lab.step(AFTER, { ...p, magnetSeconds: 1 / 60 });
    return [held, await read()];
  }, [n, layerDepth, MILK, speciesOf(MILK), RADIUS, TAKE, hold, AFTER]);

  const pct = (v) => `${(100 * v).toFixed(1)}%`;
  const lines = (ids, name, reads, n) => {
    for (const [k, [key, what]] of [['dye', 'colour'], ['film', 'film']].entries()) {
      const got = reads.map((r) => checkered(r[key], n, 0.02));
      check(`${ids[k]}. ${name}: the ${what} carries no checkerboard`,
        got.every((g) => g.asked >= 30 && g.share <= BAR),
        `${got.map((g) => `${pct(g.share)} of ${g.asked} tiles`).join(' at the end of the pour, ')} a sixth of a second on (bar ${pct(BAR)}, 30 tiles or more)`);
    }
  };

  const fine = await pour(512, 0);
  const half = await pour(256, 0);

  // The ruler, on the 256 plate's own film: a checkerboard of a tenth laid on it, and a slope of a tenth a cell.
  const n = 256, film = half[1].film;
  const laid = checkered(film.map((v, k) => v * (1 + ((k % n) + Math.floor(k / n)) % 2 * 0.2 - 0.1)), n, 0.02);
  const slope = checkered(film.map((v, k) => (v > 0.02 ? 1 + 0.1 * (k % n) : 0)).map((v) => v + 1), n, 0.02);
  check('0. the ruler finds a laid checkerboard, and does not take a slope for one', laid.share >= 0.9 && slope.share <= 0.05,
    `a tenth laid: ${pct(laid.share)} of ${laid.asked} tiles (bar 90%); a slope of a tenth a cell, with the film's edge in it: ${pct(slope.share)} of ${slope.asked} (bar 5%)`);

  lines(['1', '2'], 'milk on the 512 plate', fine, 512);
  const [r512, r256] = [reach(fine[1].film, 512), reach(half[1].film, 256)];
  check('3. the film still spreads: as far on 512 as on 256', Math.abs(r512 / r256 - 1) <= 0.1 && r256 > 1.5 * RADIUS,
    `90% of it within ${r512.toFixed(4)} of the plate on 512, ${r256.toFixed(4)} on 256: ×${(r512 / r256).toFixed(3)} (bar 1 ± 0.1, and past one and a half pour radii)`);
  lines(['4', '4'], 'with Pool Depth at 1 mm, held a quarter of a second', await pour(512, 1, HOLD_POOL), 512);
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
