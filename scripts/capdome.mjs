#!/usr/bin/env node
/**
 * Classic on the default dish holds its drops at the finest grid's
 * stiffness (PLAN 38h-16cy).
 *
 *   npm run capdome
 *
 * What was found. On the 1024² grid the plate tore itself into black and
 * white noise within seconds, with nothing laid and no music, and stayed so.
 * Two things in the oil's capillary step did it (wgsl/fluid/capFace.ts,
 * CAP_WIDTHS and capStiffOf). The spread that holds the step was worked out
 * for the plate's mean gap, and the dish is a dome: its middle, 1.5 times as
 * deep, pulls 2.25 times as hard, and there the step's own bound was broken.
 * And the spread was one Gaussian, which at that stiffness gives a wave a few
 * cells long no pull at all, so every tooth an edge was given it kept.
 * `capbound` holds both as arithmetic, in seconds; this runs the look.
 *
 * What it asks. Stiffness is S = MσΔt in cells³ a step, and it goes as the
 * grid cubed, so 1024²'s 241 is had on 256² with the tension 64 times what it
 * is there: the same walls in cells, a sixteenth of the cells. Classic is
 * laid as the app lays it (seed 7), its Plate Shape set to the default dish's
 * 0.5 (the look's own is 0.2 since 38h-16al, which is what hid this), and run
 * 36 steps, over half a second at sixty. Then two things: how many of the steps asked for a
 * face faster than the carry can take (capped), and how fast the plate's fastest
 * face goes, on the mean of the last twelve steps. The specks, cells standing a
 * quarter or more off the mean of their four neighbours, are printed and not
 * asked: at one moment on this small a grid they are a matter of which drop is
 * just closing (200 to 435 on three seeds of the same step), and only on 512²
 * do they stand clear, 63 to 116 against 1268 to 2149.
 *
 * The control is the step as it was: one Gaussian, sized for the mean gap.
 *
 * What that lay cannot show. It has 1024²'s stiffness and not 1024²'s gap: in
 * cells the glass is four times as shallow, so no wall of oil is narrower than
 * it. On 1024² itself the plate still ran away, from the sixth step, in the
 * dish's middle, where the glass is 15 cells deep: walls left between a hole
 * and its drop's edge read as threads there, and a fifth of the edge being
 * such walls was enough to slow the whole patch of a fat drop's edge, some 180
 * times weaker than the edge beside it (capFace.ts, VOTE_THREAD). So a second
 * pair of runs is the middle quarter of that plate as it is: 512², the lay
 * twice as large about the centre, the gap and the vote's box twice as many
 * cells, the tension eight times over. The walls, the holes, the glass and the
 * stiffness are then all 1024²'s, cell for cell, and it runs away at the same
 * place in the same way. Fifteen steps, and the control is the vote as it was,
 * at a fifth.
 *
 * What it does not see: 1024² itself, which a Mac films, and anything past
 * the 36 steps.
 *
 * Some minutes on software WebGPU, seconds on Metal.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const N = 256, STEPS = 36, SEED = Number(process.env.SEED) || 7, STIFF = (1024 / N) ** 3;
// The bars, each about midway: 0 to 3 steps capped against 20 to 27 on three seeds and two grids,
// and a fastest face of 5 to 13 cells a step against 19 to 25.
const CAPPED = 10, FACE = 16, LAST = 12;
// The middle of 1024² (above): its own grid, steps and stiffness; asked for no more than DEEP_CAPPED steps past the
// carry (0 against 7) and the same face over its last DEEP_LAST steps (12 against 46).
const DEEP_N = 512, DEEP_STEPS = 15, DEEP_ZOOM = 1024 / DEEP_N, DEEP_CAPPED = 2, DEEP_LAST = 4;

// One word of a source file changed on its way into the lab, and loud if it has moved.
const swap = (file, pairs) => (b) => b.onLoad({ filter: file }, (a) => {
  let src = readFileSync(a.path, 'utf8');
  for (const [from, to] of pairs) {
    if (src.split(from).length !== 2) throw new Error(`capdome: "${from}" is not once in ${a.path}, as this check expects`);
    src = src.replace(from, to);
  }
  return { contents: src, loader: 'ts' };
});
const PASSES = /gpu[\\/]fluid[\\/]passes\.ts$/, CAPFACE = /wgsl[\\/]fluid[\\/]capFace\.ts$/;
// The tension raised where the capillary step is told of it, σ and Film Hold's σ, so nothing else of the look is touched.
const tense = (stiff) => ['// S for the spreads (capSpreadFor', `a = [a[0] * ${stiff}, a[1], a[2] * ${stiff}, a[3]];\n    // S for the spreads (capSpreadFor`];
const TENSE = tense(STIFF);
const MEAN = ['S60 * capStiffOf(S60, this.coverGap, p.plateCurve)', 'S60'];
const LONE = [['capSpreadFor(S0: number, one = false): number {', 'capSpreadFor(S0: number, one = false): number { one = true;'],
  ['return c.map((v) => v / all); })();', 'return c.map((v, i) => (i ? 0 : 1)); })();']];
// The middle of the plate, DEEP_ZOOM times as large: the oil as 1024² is laid (each grid draws its own), how deep the glass is in cells, and how far
// the vote looks. (The dye is laid as it was: it has no say in the step.)
const deep = (b, thread) => {
  swap(PASSES, [tense(DEEP_ZOOM ** 3)])(b);
  swap(/wgsl[\\/]fluid[\\/]capillary\.ts$/, [['* n * (${DISH_METRES.toFixed(1)} / S.dish);\n  let gl', `* n * (\${DISH_METRES.toFixed(1)} / S.dish) * ${DEEP_ZOOM}.0;\n  let gl`]])(b);
  swap(CAPFACE, [['VOTE_REACH = 1 / 32;', `VOTE_REACH = ${DEEP_ZOOM} / 32;`], ...(thread ? [['VOTE_THREAD = 0.85;', `VOTE_THREAD = ${thread};`]] : [])])(b);
  swap(/dawnplate-entry\.ts$/, [['for (const m of lay.mixes) sv.addMix(m.x, m.y, m.r, { oil: m.oil });',
    `for (const m of classicLay(N * ${DEEP_ZOOM}, seed).mixes) {
      const at = (v: number) => (v - 0.5) * ${DEEP_ZOOM} + 0.5, x = at(m.x), y = at(m.y), r = m.r * ${DEEP_ZOOM};
      if (x + r > 0 && y + r > 0 && x - r < 1 && y - r < 1) sv.addMix(x, y, r, { oil: m.oil });
    }`]])(b);
};
const DEEP = new Set(['deep', 'fifth']);
const ARMS = {
  deep: { name: 'capdome-deep', setup(b) { deep(b); } },
  fifth: { name: 'capdome-fifth', setup(b) { deep(b, 0.2); } },
  ours: { name: 'capdome', setup(b) { swap(PASSES, [TENSE])(b); } },
  was: { name: 'capdome-was', setup(b) { swap(PASSES, [TENSE, MEAN])(b); swap(CAPFACE, LONE)(b); } },
  mean: { name: 'capdome-mean', setup(b) { swap(PASSES, [TENSE, MEAN])(b); } },
  lone: { name: 'capdome-lone', setup(b) { swap(PASSES, [TENSE])(b); swap(CAPFACE, LONE)(b); } },
};

async function run(arm) {
  const { page, close } = await openLab({ entry: 'scripts/dawnplate-entry.ts', plugins: [ARMS[arm]], tag: `capdome-${arm}` });
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    return { errors, ...await page.evaluate(async ({ N, STEPS, SEED }) => {
      const plate = await dawnplate.openClassic(N, SEED), over = { ...plate.over, plateCurve: 0.5 };
      const pace = [];
      let capped = 0;
      for (let i = 0; i < STEPS; i++) {
        await lab.step(1, over, true);
        const c = await lab.solver().readCarry();
        pace.push(c.courant); capped = c.capped;
      }
      const f = await lab.solver().readField('mix', 'gpu'), of = f.length / (N * N), o = (x, y) => f[(y * N + x) * of];
      let specks = 0, oil = 0;
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        oil += o(x, y);
        if (Math.abs(o(x, y) - (o(x - 1, y) + o(x + 1, y) + o(x, y - 1) + o(x, y + 1)) / 4) > 0.25) specks++;
      }
      return { pace, capped, specks, oil };
    }, DEEP.has(arm) ? { N: DEEP_N, STEPS: DEEP_STEPS, SEED } : { N, STEPS, SEED }) };
  } finally { await close(); }
}

const t0 = Date.now();
const names = process.env.ARMS ? process.env.ARMS.split(',') : ['ours', 'was', 'deep', 'fifth'];
const got = Object.fromEntries(await Promise.all(names.map(async (a) => [a, await run(a)])));
const lastOf = (r) => (r.pace.length === STEPS ? LAST : DEEP_LAST);
const late = (r) => r.pace.slice(-lastOf(r)).reduce((a, v) => a + v, 0) / lastOf(r);
const say = (r) => `${r.capped} of ${r.pace.length} steps capped, ${r.specks} specks in ${Math.round(r.oil)} cells of oil, fastest face ${late(r).toFixed(1)} cells a step over the last ${lastOf(r)} (${Math.max(...r.pace).toFixed(1)} at most)`;
if (process.env.ARMS) for (const a of names) console.log(`  ${a}: ${say(got[a])}`);
else {
  const { ours, was, deep: mid, fifth } = got;
  const errors = names.flatMap((a) => got[a].errors);
  check('nothing in the step is refused by the GPU', !errors.length, errors[0] ?? 'no errors');
  check('the plate is laid and moving', ours.oil > 5000 && Math.max(...ours.pace) > 0.5, say(ours));
  check(`at most ${CAPPED} steps ask for more than the carry can take`, ours.capped <= CAPPED, `${ours.capped} of ${STEPS}`);
  check(`the fastest face goes under ${FACE} cells a step over the last ${LAST}`, late(ours) < FACE, late(ours).toFixed(1));
  check('and as it was, one Gaussian for the mean gap, both fail', was.capped > CAPPED && late(was) > FACE, say(was));
  check(`in the dish's middle, as deep in cells as 1024² has it, at most ${DEEP_CAPPED} steps do`, mid.oil > 5000 && mid.capped <= DEEP_CAPPED, `${mid.capped} of ${DEEP_STEPS}`);
  check(`and the fastest face there goes under ${FACE} cells a step over the last ${DEEP_LAST}`, late(mid) < FACE, say(mid));
  check('and with a fifth of a patch enough to call it thread, both fail', fifth.capped > DEEP_CAPPED && late(fifth) > FACE, say(fifth));
}
console.log(`(${((Date.now() - t0) / 60000).toFixed(1)} min)`);
process.exit(failed ? 1 : 0);
