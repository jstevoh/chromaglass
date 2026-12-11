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
 *
 * And the path the light takes (PLAN 18l-8a). Beer and Lambert: what gets
 * through is exp(−ε·c·h), so its log goes as the dye's amount in the column
 * times the depth of liquid it crosses. Until 18l-8a only two looks drew the
 * gap's depth (Layer Depth, `thicknessOptics`, at 0.6 and 0.4), and every
 * other look drew a pressed plate as deep as one at rest, its dye only
 * thinned by what the press pushed out. Now every look draws it, and Layer
 * Depth ramps from 1 (the real law) to 3 (the gap's share to that power).
 * Plates, 64², a thin gap with no spring, one disc of a soft dye at rest and
 * pressed evenly toward half the rest gap; the middle pixel read in linear
 * light against the bare lamp at the same gap, the dye's amount and the gap
 * read back from the solver there:
 *
 *   4. at the default Layer Depth, pressed, ln T in each channel is the
 *      rest's times the amount's ratio times the gap's, within 5% (main's
 *      default of 0 ignored the gap and read the amount's ratio alone: 0.782
 *      against 0.618, 27% off at a gap of 0.79 rest, measured 2026-12-11 on
 *      SwiftShader)
 *   5. control: at Layer Depth 2 the gap's share is squared, within 5%, and
 *      the pressed plate is paler than at 1 by more than the bar, so line 4
 *      reads the gap's depth and not only the amount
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

const SOFT = [0.3, 0.6, 0.9];
const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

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

  // 4 and 5: the gap's depth (18l-8a).
  const deep = await page.evaluate(async ({ SOFT }) => {
    const N = 64, mid = (N / 2) * N + N / 2, i = mid * 4;
    const look = { rotationSpeed: 0, lampGround: 1, saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0, beads: 0, lacing: 0, cells: 0, glossiness: 0, microDroplets: 0, thinFilm: 0, gooeyEffect: 0, transmission: 1 };
    const out = {};
    for (const press of [0, -0.009]) for (const dyed of [false, true]) {
      const over = { thinGap: 1, gapSpring: 0 };
      await lab.create(N, N);
      await lab.step(1, over);
      if (press) lab.vel(0.5, 0.5, 5, [0, 0, 0, press]);
      if (dyed) lab.dye(0.5, 0.5, 0.45, SOFT, 0.4);
      lab.flush();
      await lab.step(1, over, true);
      const sq = await lab.squeeze();
      const d = await lab.field('dye');
      const key = `${press}:${dyed}`;
      out[key] = { gap: sq.gap[(sq.n >> 1) * sq.n + (sq.n >> 1)], amount: d[mid * 4 + 3] };
      // 1: the look's own Layer Depth, left as DEFAULT_SETTINGS has it (0 on main, the gap ignored); 2: the dial at 2.
      for (const depth of [1, 2]) {
        const px = await lab.render(N, depth === 1 ? look : { ...look, thicknessOptics: depth }, { zoom: 1 });
        out[key][depth] = [px[i], px[i + 1], px[i + 2]];
      }
    }
    return out;
  }, { SOFT });
  const rest = deep['0:true'], pressed = deep['-0.009:true'];
  const lnT = (dyed, bare, depth) => dyed[depth].map((v, c) => Math.log(lin(v) / lin(bare[depth][c])));
  const ratio = (depth) => lnT(pressed, deep['-0.009:false'], depth).map((v, c) => v / lnT(rest, deep['0:false'], depth)[c]);
  const aR = pressed.amount / rest.amount, gR = pressed.gap / rest.gap;
  const off = (got, want) => got.map((g) => Math.abs(g / want - 1));
  const r1 = ratio(1), r2 = ratio(2);
  const pressedAtAll = gR < 0.9 && rest.amount > 0.1;
  console.log(`  gap ${rest.gap.toFixed(4)} → ${pressed.gap.toFixed(4)} (${gR.toFixed(3)} of rest), amount ${rest.amount.toFixed(3)} → ${pressed.amount.toFixed(3)} (${aR.toFixed(3)})`);
  check('18l-8a: at the default Layer Depth, pressed, ln T is the rest\'s times the amount\'s ratio times the gap\'s, each channel within 5%',
    pressedAtAll && Math.max(...off(r1, aR * gR)) <= 0.05,
    `ln T ratio ${r1.map((r) => r.toFixed(3)).join('/')} against ${(aR * gR).toFixed(3)} (the amount alone ${aR.toFixed(3)}); the gap ${gR.toFixed(3)} of rest`);
  check('control: Layer Depth 2 squares the gap\'s share within 5%, and pales the pressed plate past the bar',
    pressedAtAll && Math.max(...off(r2, aR * gR * gR)) <= 0.05 && r2.every((r, c) => r < r1[c] * (1 - 0.1)),
    `ln T ratio ${r2.map((r) => r.toFixed(3)).join('/')} against ${(aR * gR * gR).toFixed(3)}; at 1 ${r1.map((r) => r.toFixed(3)).join('/')}`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
