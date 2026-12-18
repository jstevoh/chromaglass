#!/usr/bin/env node
/**
 * Each dye in the liquid it dissolves in (PLAN 12-tv-loops-5s; `npm run
 * owndye`, node, under a second).
 *
 * What was reported: Clock Glass left to Evolve turned its purple water
 * maroon, then brown. The hands that keep a dish going drew their colour
 * from the whole palette and dropped it as water, so the oils' colours
 * (red, amber, cobalt, coral, teal) went into the purple water and stacked
 * toward brown there. A dish's oil is dyed with oil-soluble dyes and its
 * water with water-soluble ones, and neither crosses (sim/dropSplash.ts
 * ownDye says why). This holds the rule a hand's drop goes in by:
 *
 *  1. On a look laid with its oil and water dyed apart (layOilCrowdPreset:
 *     Clock Glass, Splodascope, Classic), the lay records the water's dye and
 *     the oils', and the next look's lay clears them.
 *  2. A drop of water carries the water's dye, whatever colour was drawn.
 *  3. A drop of oil (a bottle of polarity −1) keeps its colour when it is
 *     one of the oils', and takes one of theirs when it is not (the water's,
 *     or a bottle's own tint); the pick is by place, the same each time.
 *  4. A look not dyed apart changes nothing.
 *  5. Clock Glass's feeds' water drops (feedDrops) take their strength of ink in turn
 *     (CLOCK_GLASS_INKS, sim/dropSplash.ts waterInk; the owner, 12-18: the
 *     violet read flat): the strengths differ, their mean is 1 so the feed's
 *     dye per drop is what it was, an oil drop keeps 1 and takes no turn,
 *     and Splodascope, laid the same way without inks, keeps 1. A drop
 *     not marked as a feed's (a performer's own dropper) keeps 1 too.
 *  0. The control: with the rule left out (every drop keeps its colour) the
 *     water is given the oils' colours, so line 2 can fail.
 */
import { ownDye, waterInk, feedDrops } from '../src/sim/dropSplash.ts';
import { CLOCK_GLASS_INKS } from '../src/lib/oilLay.ts';
import { SolverSeeds, layOilCrowdPreset } from '../src/sim/solverLay.ts';
import { PALETTE_RGB } from '../src/constants.ts';
import { PRESET_CONTRACTS } from '../src/presetPlate.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const key = (c) => `${c.r.toFixed(2)},${c.g.toFixed(2)},${c.b.toFixed(2)}`;

// 1. Clock Glass's own contract, laid with no solver (the lay's CPU path).
const contract = PRESET_CONTRACTS['clock-glass'];
const col = (i) => PALETTE_RGB[contract[i % contract.length]];
const seeds = new SolverSeeds();
seeds.beginLay();
layOilCrowdPreset('clock-glass', seeds, null, 128, (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(),
  contract.length, col, 1, () => {}, () => {}, () => {});
const apart = seeds.dyedApart;
check('a dish dyed apart records its water\'s dye and its oils\'', apart && key(apart.water) === key(col(0)) && apart.oils.length === contract.length - 1
  && apart.oils.every((c, k) => key(c) === key(col(k + 1))), apart ? `water ${key(apart.water)}, ${apart.oils.length} oils` : 'none recorded');

const sim = { seeds };
const OIL = { polarity: -1, viscosity: 50 };
const WATER = undefined;
const colourOf = (rule, x, y, c, what) => rule ? (ownDye(sim, x, y, c.r, c.g, c.b, what) ?? c) : c;
const drops = (rule) => {
  let waterOff = 0, oilOff = 0, oilKept = 0, oilTotal = 0;
  for (let i = 0; i < contract.length; i++) for (let x = 0; x < 20; x++) {
    const c = col(i);
    if (key(colourOf(rule, x, 3 * x, c, WATER)) !== key(col(0))) waterOff++;
    const o = colourOf(rule, x, 3 * x, c, OIL);
    if (!apart.oils.some((q) => key(q) === key(o))) oilOff++;
    if (i > 0) { oilTotal++; if (key(o) === key(c)) oilKept++; }
  }
  return { waterOff, oilOff, oilKept, oilTotal };
};
const on = drops(true), off = drops(false);
// 2.
check('a drop of water carries the water\'s dye', on.waterOff === 0, `${on.waterOff} of ${contract.length * 20} drops in another colour`);
// 3.
check('a drop of oil carries an oil\'s dye, its own when it is one', on.oilOff === 0 && on.oilKept === on.oilTotal,
  `${on.oilOff} in a colour no oil has; ${on.oilKept} of ${on.oilTotal} oil-coloured drops kept theirs`);
const tint = { r: 0.95, g: 0.85, b: 0.4 };
const a = ownDye(sim, 40, 17, tint.r, tint.g, tint.b, OIL), b = ownDye(sim, 40, 17, tint.r, tint.g, tint.b, OIL);
check('and a bottle\'s own tint becomes an oil\'s, the same at the same place', a && b && a === b && apart.oils.includes(a), a ? key(a) : 'kept the tint');
// 5.
const own = [waterInk(sim, WATER), waterInk(sim, WATER), waterInk(sim, WATER)];
check('a performer\'s own water drop keeps its full dye and takes no turn', own.every((v) => v === 1) && (apart.turn ?? 0) === 0, `own ${own.join(' ')}, turn ${apart.turn ?? 0}`);
feedDrops(true);
const inks = [];
for (let i = 0; i < 3 * CLOCK_GLASS_INKS.length; i++) inks.push(waterInk(sim, WATER));
const mean = inks.reduce((s, v) => s + v, 0) / inks.length;
check('Clock Glass\'s water drops are inked in turn at strengths that differ, mean 1',
  apart.inks === CLOCK_GLASS_INKS && Math.max(...inks) > Math.min(...inks) && Math.abs(mean - 1) < 1e-9,
  `strengths ${inks.join(' ')}, mean ${mean.toFixed(3)}`);
const turn = apart.turn;
const oilInks = [waterInk(sim, OIL), waterInk(sim, OIL), waterInk(sim, OIL)];
check('an oil drop keeps its full dye and takes no turn', oilInks.every((v) => v === 1) && apart.turn === turn, `oil ${oilInks.join(' ')}, turn ${turn} -> ${apart.turn}`);
const splSeeds = new SolverSeeds();
splSeeds.beginLay();
const spl = PRESET_CONTRACTS['splodascope'];
layOilCrowdPreset('splodascope', splSeeds, null, 128, (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(),
  spl.length, (i) => PALETTE_RGB[spl[i % spl.length]], 1, () => {}, () => {}, () => {});
const splInks = [0, 1, 2, 3].map(() => waterInk({ seeds: splSeeds }, WATER));
feedDrops(false);
check('Splodascope, dyed apart without inks, keeps every drop at 1', splSeeds.dyedApart && !splSeeds.dyedApart.inks && splInks.every((v) => v === 1), splInks.join(' '));

// 4.
seeds.beginLay();
check('the next look\'s lay clears it, and then nothing changes', seeds.dyedApart === null && ownDye(sim, 3, 4, 0.1, 0.2, 0.3) === null);
// 0.
check('control: without the rule the water takes the oils\' colours', off.waterOff > 0, `${off.waterOff} drops of water in an oil's colour`);

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
