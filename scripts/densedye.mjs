#!/usr/bin/env node
/**
 * A dye that thickens never lets light back in (PLAN 18l-2).
 *
 *   npm run densedye      (any adapter that computes: scripts/lab.mjs)
 *
 * What was wrong: the plate's packed dye stored each channel's absorbance
 * as sqrt(d / 8) in eight bits and clamped it at 8, the total (alpha) too.
 * A dye that blocks one band hard (absorbance 3.2 a unit in red, 1 in green,
 * 0.35 in blue: a cobalt) filled its red store at a density of 2.5 while its
 * other channels and its total went on rising, so the decode's colour per
 * unit (each channel over the total) held less red than the dye has; past
 * the total's own cap the depth stopped too. Light is only ever taken out
 * as a liquid thickens (Beer–Lambert: T = exp(-A d)), and the drawn pool got
 * brighter: 65 in blue at five units, 68 at ten and twenty, on main
 * (SwiftShader, 2026-12-10). #1375 packs the plate's dye as half floats,
 * still sqrt(d / 8) so every filter between keeps its curve, with no cap at
 * 8 (60,000, for the half float's range).
 *
 * Plates, 64², each one disc of that cobalt laid at an amount, stepped
 * once, drawn on the lamp, the middle pixel read:
 *
 *   1. control: the amounts that no cap reaches (0.5, 1, 2.5) are each
 *      darker than the last in green and blue, so the check sees density
 *   2. past the old cap the dye is still drawn deeper: blue falls from 2.5 to
 *      5 units (the depth the decode draws stops at 4 units, 18l-3, so past
 *      5 a flat level is that floor, not a cap; this line is what tells a
 *      pack clamped near the old cap from the floor)
 *   3. from 2.5 up (5, 10, 20) no channel brightens: each at most the one
 *      before it (a drawn level is a whole number, so equal is allowed)
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const COBALT = [3.2, 1.0, 0.35];
const LOW = [0.5, 1, 2.5];
const HIGH = [2.5, 5, 10, 20];

const { page, close } = await openLab();
try {
  const amounts = [...new Set([...LOW, ...HIGH])];
  const drawn = await page.evaluate(async ({ amounts, COBALT }) => {
    const out = {};
    for (const amt of amounts) {
      await lab.create(64);
      lab.dye(0.5, 0.5, 0.45, COBALT, amt);
      lab.flush();
      await lab.step(1);
      const px = await lab.render(64, { rotationSpeed: 0 }, { zoom: 1 });
      const i = (32 * 64 + 32) * 4;
      out[amt] = [px[i], px[i + 1], px[i + 2]];
    }
    return out;
  }, { amounts, COBALT });
  for (const a of amounts) console.log(`  amount ${a}: ${drawn[a].join(', ')}`);

  const pairs = (list) => list.slice(1).map((a, k) => [list[k], a]);
  const low = pairs(LOW).every(([a, b]) => drawn[b][1] < drawn[a][1] && drawn[b][2] < drawn[a][2]);
  check('control: below the old cap each amount is darker than the last in green and blue', low,
    LOW.map((a) => `${a}: ${drawn[a].slice(1).join('/')}`).join(' → '));
  check('past the old cap the dye is drawn deeper: blue falls from 2.5 to 5 units', drawn[5][2] < drawn[2.5][2] - 10,
    `blue ${drawn[2.5][2]} → ${drawn[5][2]} (at least 10 levels)`);
  const bright = pairs(HIGH).flatMap(([a, b]) => [0, 1, 2].filter((c) => drawn[b][c] > drawn[a][c]).map((c) => `${'rgb'[c]} ${drawn[a][c]} → ${drawn[b][c]} at ${a} → ${b}`));
  check('from 2.5 up no channel brightens as the dye thickens', bright.length === 0,
    bright.length ? bright.join('; ') : HIGH.map((a) => `${a}: ${drawn[a].join('/')}`).join(' → '));
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
