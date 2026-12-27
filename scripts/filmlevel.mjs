#!/usr/bin/env node
/**
 * Whether a film that lowers the water's surface tension slows its levelling (PLAN 47g-12).
 *
 *   PW_WEBGPU=1 npm run filmlevel
 *   PW_WEBGPU=1 npm run filmlevel -- --owed=film,soap     (while it is not built)
 *
 * A shallow pool (Pool Depth) flattens its own ripples two ways: its weight pulls the crests down and
 * its surface, which is stretched like a skin, pulls them flat (PLAN 47g-2, `npm run marangonidrop`
 * line 6). The skin of clean water pulls with 0.072 N/m. Milk, oil or soap lying on it takes part of
 * that away, which is why they spread at all, so under a film the skin pulls less and a short ripple
 * lasts longer. The solve used clean water's figure everywhere, film or no film.
 *
 * What is measured. A ripple is laid right across the plate and a film over its left side only. Well
 * inside the film, where it is a full layer with nothing pulling sideways, and well out in the clean
 * water on the right, the ripple's height is read before and after a step. The share a ripple keeps in
 * one step has an exact answer from its length, the pool's depth, water's weight and the surface
 * tension there, and both answers are worked out here from those numbers and not read from the solver.
 * Both sides are on one plate and in one step, so a solve that took one surface tension for the whole
 * dish, whichever it took, gets one of the two sides wrong.
 *
 * Two films, because they reach the solve by different roads: `film` is a poured film's own (Π, the
 * film's texture), `soap` is the soap in the water (47g-7, the pull made by `tensionDrive`), which has
 * no film texture at all.
 *
 * And two amounts of it. A weaker film (Π half as strong) has a rate of its own between the two, so a
 * switch from one tension to another where there is a film is not enough. Film and soap together can
 * take more than all of water's tension; a skin cannot push, so there the ripple levels by its weight,
 * or close to it, and never slower or the wrong way.
 *
 * True today and held: the clean side levels at clean water's rate beside either film, the water is
 * conserved, and a long ripple, which its weight levels and not its skin, keeps the same share on both
 * sides. That last one is what stops a fix from slowing the whole of the levelling under a film.
 */
import { openLab } from './lab.mjs';

const IDS = ['film', 'soap'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, clean water's rate under the film. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const N = 128, STEP = 1 / 60, AMP = 0.02, STEPS = 2;
const CLEAN = 0.072, PULL = 0.035, DX = 0.2 / N;
/*
  The film's Π is 0.035 N/m unless a case names its own `pull`: a full layer of soap's (SOAP_DROP), and for the poured film a
  bottle whose tensions against air and water add to 35 less than water's 72.8. Where each lies flat and where it ends, in
  plates from the middle of the left edge: the poured film is whole to 0.72 of its 0.5 (oilSpreadSplat's
  profile), the soap, a dome six layers deep in the middle, to 0.36 of its 0.4. The windows keep a
  margin of a dozen cells and more from the film's edge, whose own pull moves the water near it.
*/
const LEFT = [0, 32], RIGHT = [88, 120], ROWS = [54, 74];
const CASES = [
  { depth: 1, cells: 8 },
  { depth: 1, cells: 4 },
  { depth: 0.6, cells: 4 },
  { depth: 1, cells: 32, long: true },
];
/** The film alone, at 18.5 mN/m, and a film of 50 under soap of 35: 85 of water's 72. `least` is what the tension left may be at most, for a floor kept above nothing. */
const WEAK = { depth: 1, cells: 8, pull: 0.0185 }, OVER = { depth: 1, cells: 8, pull: 0.05, soap: true, least: 0.01 };
/** The share of a ripple `cells` long that one step leaves, for a surface tension of `sigma`. */
const kept = (depthMm, cells, sigma) => {
  const kG = (1000 * 9.81 * (depthMm / 1000) ** 3 * STEP) / (3 * 0.05 * DX * DX);
  const l2 = sigma / (1000 * 9.81 * DX * DX);
  const lam = 4 * Math.sin(Math.PI / cells) ** 2;
  return 1 / (1 + kG * lam * (1 + l2 * lam));
};
const within = (got, want, bar) => got.every((s) => Math.abs(s / want - 1) <= bar);
/*
  The long ripple keeps 98% a step, so its share says little: what it loses is compared instead, to a
  tenth. The skin does a tenth of its levelling in clean water, so today's answer and the right one are
  5% apart and both pass; a fix that weakened the weight's half with the skin's would lose half as much.
*/
const loses = (got, want, bar) => got.every((s) => Math.abs((1 / s - 1) / (1 / want - 1) - 1) <= bar);

const { page, close } = await openLab();
try {
  for (const id of IDS) {
    console.log(id === 'film' ? '\nA poured film over the left of the pool' : '\nSoap in the left of the pool');
    for (const { depth, cells, long, pull = PULL, soap = id === 'soap', least } of id === 'film' ? [...CASES, WEAK, OVER] : CASES) {
      const got = await page.evaluate(async ([N, STEP, AMP, STEPS, id, depth, cells, LEFT, RIGHT, ROWS, pull, soap]) => {
        await lab.create(N, N);
        const wave = (i) => Math.cos((2 * Math.PI * (i + 0.5)) / cells);
        const laid = new Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) laid[j * N + i] = 1 + AMP * wave(i);
        lab.setLayer(laid, depth);
        if (id === 'film') lab.solver().pourOilSpread(0, 0.5, 0.5, { tension: 10, interfacial: 62.8 - 1000 * pull }, 3);
        if (soap) lab.solver().addMix(0, 0.5, 0.4, { soap: 6 });
        const amp = (data, [from, to]) => {
          let a = 0;
          for (let j = ROWS[0]; j < ROWS[1]; j++) for (let i = from; i < to; i++) a += (data[j * N + i] - 1) * wave(i);
          return (2 * a) / ((to - from) * (ROWS[1] - ROWS[0]));
        };
        const reads = [{ left: AMP, right: AMP }];
        let drift = 0;
        for (let s = 0; s < STEPS; s++) {
          await lab.step(1, { magnetSeconds: STEP, layerDepth: depth, ...(soap ? { surfactantFlow: 1 } : {}) });
          const layer = await lab.solver().readLayer();
          if (!layer) return null;
          let sum = 0;
          for (let k = 0; k < N * N; k++) sum += layer.data[k];
          drift = Math.max(drift, Math.abs(sum / (N * N) - 1));
          reads.push({ left: amp(layer.data, LEFT), right: amp(layer.data, RIGHT) });
        }
        const share = (side) => reads.slice(1).map((r, i) => r[side] / reads[i][side]);
        return { left: share('left'), right: share('right'), drift };
      }, [N, STEP, AMP, STEPS, id, depth, cells, LEFT, RIGHT, ROWS, pull, soap]);
      const what = `${id}${pull === PULL ? '' : ` of ${1000 * pull} mN/m`}${id === 'film' && soap ? ' under soap' : ''}, ${depth} mm, a ripple of ${((1000 * 0.2 * cells) / N).toFixed(1)} mm`;
      if (!got) { check(`${what}: there is a layer to read`, false, 'readLayer gave nothing'); continue; }
      const clean = kept(depth, cells, CLEAN), under = kept(depth, cells, Math.max(0, CLEAN - pull - (id === 'film' && soap ? PULL : 0)));
      const said = (s) => s.map((x) => x.toFixed(4)).join(', ');
      check(`${what}: the clean side levels at clean water's rate, and no water is lost`, within(got.right, clean, 0.02) && loses(got.right, clean, 0.1) && got.drift <= 1e-5,
        `kept a step ${said(got.right)}, for ${clean.toFixed(4)}; mean H off 1 by ${got.drift.toExponential(1)}`);
      if (long) {
        check(`${what}: under the film its weight still levels it`, loses(got.left, under, 0.1),
          `kept a step ${said(got.left)}, for ${under.toFixed(4)} (clean ${clean.toFixed(4)})`);
      } else if (least) {
        const floor = kept(depth, cells, least);
        owing(id, `${what}: with no tension left it levels by its weight, and no slower`, got.left.every((s) => s >= floor * 0.98 && s <= under * 1.02),
          `kept a step ${said(got.left)}, for ${floor.toFixed(4)} to ${under.toFixed(4)}; clean water's is ${clean.toFixed(4)}`, within(got.left, clean, 0.02));
      } else {
        owing(id, `${what}: under the film it levels at the lower tension's rate`, within(got.left, under, 0.02),
          `kept a step ${said(got.left)}, for ${under.toFixed(4)}; clean water's is ${clean.toFixed(4)}`, within(got.left, clean, 0.02));
      }
    }
  }
} finally {
  await close();
}
console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
