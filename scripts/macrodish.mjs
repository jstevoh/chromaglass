#!/usr/bin/env node
/**
 * What Macro's own 25 mm dish does today (PLAN 58-3), on the lab's real solver.
 *
 * 58-2 made the dish's width a value each solver carries, so a solver can be
 * made for a 25 mm field: on a 192 grid a cell is 0.13 mm and water's
 * capillary length spans about twenty cells, where the 200 mm plate's
 * millimetre cells give it under three. 58-3 is that solver in the app,
 * under Macro. Before building the cut onto it, this measures whether the
 * physics the looks run holds on the small dish, with the look Macro is for:
 * the clock glass ('classic': oil in water between two glasses, a thin gap
 * with the oil's own surface tension, its bodies and its film).
 *
 * The test is a resting round drop. A round oil drop between two glasses is
 * an equilibrium: its curvature is the same all round, so the Young–Laplace
 * pressure jump is uniform and drives nothing. Real liquid there is still.
 * On a grid the circle is a staircase, and the curvature read off it has an
 * error at the grid's scale, which drives a small current at the edge
 * (the spurious, or parasitic, current every capillary solver has). On a
 * thin gap the liquid answers a force as Darcy says, u = (h²/12μ)·f, and
 * the capillary force there is σκ∇c with κ and ∇c each a cell's inverse:
 * so that error current goes as σh²/(μ·dx²) in metres a second, and as
 * 1/dx³ in cells a step. Eight times finer cells make it 512 times faster
 * against the grid. That is what this reads: the fastest flow in the dish
 * a few steps after the drop is laid, in mm/s, on each width.
 *
 * What holds today (ok lines):
 *  - on the 200 mm plate the resting drop stays still, as it always has,
 *    and its small staircase current is there (so the drop was laid and its
 *    tension reached the step) and does not grow;
 *  - on the 25 mm dish, with the oil's tension at nought, the drop stays
 *    where it was laid (its bodies and the thin gap's drag still run; the
 *    film and the slump go with the tension, so this line alone says
 *    little about the width);
 *  - what does say it: a stir on the bare thin gap loses the same share in
 *    the same steps on both dishes, since the gap's drag (12ν/h² a second)
 *    does not hang on the dish's width. So the width reaches the drag
 *    soundly, and what runs away below is the tension.
 *
 * And the drop at the oil's real tension on the 25 mm dish stays still
 * and does not grow (PLAN 58-3a). Until 58-3a this line was printed as
 * `gap`: the drop's edge current ran away, 143 then 860 mm/s from a still
 * start, which made the clock glass's step there about six times dearer
 * (the carries take as many substeps as the flow asks). It was not the
 * explicit capillary step failing at these cells, as first thought, but
 * two terms written for the 200 mm plate's cells:
 *  - the dome's part of the meniscus (domeCurve) and a thread's 2/h
 *    (threadCurve) took the gap in cells as the gap field times the 200 mm
 *    plate's widths, so on the 25 mm dish a 2 mm gap read 1.9 cells where
 *    it is 15.4, and its 2/h came eight times too strong;
 *  - Film Hold took every edge cell with oil both ways along a line within
 *    FILM_REACH for a film's, the oil's own side of a lone drop's edge too,
 *    and read and laid those cells by a thread's law, not the body's.
 * Either alone runs the drop away on the small dish (47.9 and 45.6 mm/s at
 * the sixth step of scratch's probe); on the plate both were too small
 * against its cells to show. With both read as the physics says, the
 * drop's current on the small dish is a tenth of the plate's staircase
 * current, as a drop resolved by twenty cells should be.
 *
 * A floor too: with the tension off the small dish reads nought, so a
 * current under LAID_SMALL there means the tension never reached the step.
 *
 *   npm run macrodish  (any adapter that computes: scripts/lab.mjs)
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 192;
const STEPS = 6;
// Still, in mm/s: under the speed of a slow stir of the clock glass (about
// 4 mm/s). Not nought: on the 200 mm plate the drop (3 mm in radius, so
// about six cells across) is a staircase more than a circle, and its edge
// current reads about 1 mm/s (measured, 0.98), which is what the plate has
// always shipped.
const STILL = 4;
// And a floor under that current on the 200 mm plate: the staircase's
// current is there only when the drop was laid and its tension reached the
// step, so a reading of nought there means the run measured nothing.
const LAID = 0.2;
// The same floor on the 25 mm dish, where the drop is resolved (about twenty
// cells across its radius) and its staircase current is a tenth of the
// plate's (measured 0.10 to 0.12 mm/s): a fifth of that.
const LAID_SMALL = 0.02;

const { page, close } = await openLab();
try {
  const runs = await page.evaluate(async ({ N, STEPS }) => {
    // The step as the app makes it from the clock glass (fluidSimulation's
    // settings-to-step map, the keys that bear on the thin gap and its oil),
    // on the lab's clock (BASE dt): a flow in mm/s does not hang on the step's
    // length while the step holds, and the unit change below uses that dt.
    const overOf = (tension) => {
      const { settings: s } = lab.look('classic');
      const c01 = (v) => Math.max(0, Math.min(1, v));
      // The domed dish every look had when the five percent below was measured (Plate Shape 0.5, 42a-1). Lava Pop's
      // own has been all but flat since the owner flattened it on 2026-12-26 (0.05, presetsCrowd.ts), and a flat dish
      // has no deep middle for the stir to live in: 6.03% of it left at 0.5, 2.54% at 0.2, 1.39% at 0.05. What is asked
      // here is how the thin gap scales with the dish's size, so the dish is named and no look can move it.
      const over = { thinGap: 1, advection: s.advection, plateCurve: 0.5, depthDrag: s.depthDrag, platePressure: s.platePressure,
        oilTension: tension ? s.oilTension : 0, oilBodies: s.oilBodies, filmHold: c01(s.filmHold), meniscus: c01(s.meniscus),
        oilThickness: s.oilThickness, oilWeight: Math.max(-1, Math.min(1, s.oilWeight)), gapThickness: c01(s.gapThickness ?? 0.45),
        damping: s.damping || 0.99, diff: s.diffusionRate };
      // A key left undefined would overwrite the lab's own value with nothing.
      for (const [k, v] of Object.entries(over)) if (!Number.isFinite(v)) throw new Error(`classic's ${k} is ${v}`);
      return over;
    };
    const toMm = (dish, over) => lab.perPlateSecond(0.004, over.advection, N) * dish * 1000;
    const fastest = async (dish, over) => {
      const v = await lab.field('vel'); const stride = Math.round(v.length / (N * N));
      let most = 0;
      for (let i = 0; i < N * N; i++) { const s2 = Math.hypot(v[i * stride], v[i * stride + 1]); most = Number.isFinite(s2) ? Math.max(most, s2) : Infinity; }
      return most * toMm(dish, over);
    };
    // The oil's area in cells (the mix's oil over a half), against the disc laid.
    const oilCells = async () => {
      const m = await lab.solver().readField('mix'); const stride = Math.round(m.length / (N * N));
      let n = 0; for (let i = 0; i < N * N; i++) if (m[i * stride] > 0.5) n++;
      return n;
    };
    const rest = async (dish, tension) => {
      await lab.create(N, N, true, dish);
      const over = overOf(tension);
      // Lengths in millimetres, whatever the dish: oil 3 mm in radius in a 5 mm spot of dye.
      const u = (mm) => mm / 1000 / dish;
      lab.solver().addMix(0.5, 0.5, u(3), { oil: 1 });
      lab.dye(0.5, 0.5, u(5), [0.8, 0.2, 0.1], 1); lab.flush();
      const ms = []; let half = 0;
      for (let k = 0; k < STEPS; k++) {
        const t = performance.now(); await lab.step(1, over); ms.push(performance.now() - t);
        if (k === STEPS / 2 - 1) half = await fastest(dish, over);
      }
      // A step's cost after the first, which builds pipelines.
      const later = ms.slice(1).reduce((a, b) => a + b, 0) / (ms.length - 1);
      const laid = Math.PI * (u(3) * N) ** 2;
      return { dish, tension, half, most: await fastest(dish, over), ms: later, cells: lab.dish().cells, oil: (await oilCells()) / laid };
    };
    // A stir on the bare thin gap: the gap's drag slows liquid at 12ν/h² a
    // second whatever the dish's width, so the share of a stir left after
    // the steps is the same on both dishes when the width reaches the step
    // soundly (a term scaled by the width where it should not be, or not
    // where it should, makes the two part).
    const stir = async (dish) => {
      await lab.create(N, N, true, dish);
      const over = overOf(false);
      lab.vel(0.5, 0.5, 0.2, [0.02, 0, 0, 0]); lab.flush();
      // The forced field is written by a step, so the stir is read after the first.
      await lab.step(1, over);
      const before = await fastest(dish, over);
      await lab.step(STEPS, over);
      return { dish, left: (await fastest(dish, over)) / Math.max(before, 1e-12), before };
    };
    return { rests: [await rest(0.2, true), await rest(0.025, false), await rest(0.025, true)], stirs: [await stir(0.2), await stir(0.025)] };
  }, { N, STEPS });

  const [plate, still, macro] = runs.rests;
  const [wide, small] = runs.stirs;
  for (const r of runs.rests) console.log(`     ${r.dish * 1000} mm, tension ${r.tension ? 'on ' : 'off'}: fastest flow ${r.half.toPrecision(3)} then ${r.most.toPrecision(3)} mm/s, oil ${(r.oil * 100).toFixed(0)}% of the disc laid, ${r.ms.toFixed(0)} ms a step, capillary ${r.cells.toFixed(1)} cells`);
  for (const r of runs.stirs) console.log(`     ${r.dish * 1000} mm stir: ${r.before.toPrecision(3)} mm/s laid, ${(r.left * 100).toFixed(1)}% left after ${STEPS} more steps`);
  check('on the 200 mm plate a resting oil drop stays under a slow stir, and does not grow',
    plate.most > LAID && plate.most < STILL && plate.most <= 1.5 * plate.half && Math.abs(plate.oil - 1) < 0.3,
    `${plate.half.toPrecision(3)} then ${plate.most.toPrecision(3)} mm/s (laid and still: ${LAID} to ${STILL}), oil ${(plate.oil * 100).toFixed(0)}% of the disc`);
  check('on the 25 mm dish, tension off, the drop stays where it was laid',
    still.most < STILL && Math.abs(still.oil - 1) < 0.3, `${still.most.toPrecision(3)} mm/s, oil ${(still.oil * 100).toFixed(0)}% of the disc`);
  check('the thin gap slows a stir by the same share on the 25 mm dish as on the 200 mm plate',
    wide.left > 0.05 && wide.left < 0.98 && Math.abs(small.left - wide.left) < 0.1 * wide.left,
    `${(wide.left * 100).toFixed(1)}% and ${(small.left * 100).toFixed(1)}% left`);
  // The staircase's current alone would be 64 times the 200 mm plate's in
  // mm/s (σh²/μdx², dx an eighth), and less, since the drop is resolved on
  // the small dish where it is a staircase on the plate; what it measures
  // (a tenth) is the resolved drop's. The step's cost is printed, not
  // checked: a runaway showed there as six times the plate's, but a time on
  // a shared runner is not a bar.
  const times = plate.most > LAID ? (macro.most / plate.most).toFixed(2) : 'n/a';
  check('on the 25 mm dish a resting oil drop at the real tension stays still, and does not grow (PLAN 58-3a)',
    macro.most > LAID_SMALL && macro.most < STILL && macro.most <= 1.5 * macro.half && Math.abs(macro.oil - 1) < 0.3,
    `${macro.half.toPrecision(3)} then ${macro.most.toPrecision(3)} mm/s (laid and still: ${LAID_SMALL} to ${STILL}), ${times} times the 200 mm plate's, oil ${(macro.oil * 100).toFixed(0)}% of the disc; ${(macro.ms / Math.max(plate.ms, 1)).toFixed(1)} times its step's cost`);
} finally { await close(); }
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
