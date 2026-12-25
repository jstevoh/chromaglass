#!/usr/bin/env node
/**
 * An oil's dye goes where its oil goes (PLAN 47z-1d-carry).
 *
 *   npm run oildyecarry      (any adapter that computes: scripts/lab.mjs)
 *
 * An oil-soluble dye is in the oil and in nothing else: it has no road
 * through water of its own. The plate moves oil in two ways. The liquid
 * carries it, dye and all (the split carry, npm run splitcarry); and the
 * oil's own edge moves it again every step, un-mixing it from the water and
 * keeping its rim sharp (mixPhase, mixUpdate). That second motion took no
 * dye with it until 47z-1d-carry, so each step left some colour in the water
 * the oil had just left, and that colour crossed a water ring into the next
 * drop (npm run compounddrop, 23.6% of an inner drop's colour in its host at
 * 10 s). `dyeWithOil` (wgsl/fluid/oilDyeCarry.ts) is the law in its place,
 * Jain and Mani's flux for a scalar held in one phase: every unit of oil
 * that crosses a face brings the dye of the cell it came from, and dye found
 * in water goes back up the oil's own slope.
 *
 * compounddrop asks what that does to a picture, over 40 s and about twenty
 * minutes of a cloud machine. This asks the law itself, one half at a time,
 * each half against the same plate with that half taken out too:
 *
 *   1. THE CARRY. A hazy disc of oil, a third oil and two thirds water with
 *      a dozen richer specks in it, each cell dyed in proportion to its oil,
 *      un-mixes for a second. The oil gathers, so a dye that stays behind is
 *      too weak where the oil went and too strong where it left; a dye that
 *      goes with its oil keeps one strength everywhere. The way home is
 *      shut here: it clears the dye out of a haze's thin tail into the edge
 *      beside it, on purpose, and that would be read as the carry's own
 *      error (2.4% with it open, 2026-12-25). Asked: at least
 *      MOVED of all the oil changed cells (or the line says nothing), and
 *      the dye in each unit of oil is within EVEN of what was laid, root
 *      mean square over the cells that hold a fifth of oil or more.
 *      Control: the same with the oil's fluxes never booked (`openOilBook`
 *      answers null), which must be over UNEVEN.
 *   2. THE WAY HOME. A small red drop and a large blue one with a few cells
 *      of water between, and green oil dye, which belongs to neither, laid
 *      in the water on all four sides of the small one. In a second and a
 *      half HOME of it is in the small drop, the one it was beside, and under
 *      CROSSED of it in the large one, though that one's pull is the
 *      stronger. Under WET of the drops' own colour is in water. Control: the
 *      share that goes home set to nothing, under STAYS and over SOAKED. And
 *      with both halves running, as they ship, the dye in each unit of a
 *      drop's oil is within STRENGTH of what was laid: a way home that did
 *      not stop at the rim would heap the colour in the middle.
 *   3. Neither half paints: every colour's total is the same after as
 *      before within KEPT, in both plates, and no red gets into the blue
 *      drop nor blue into the red one (OWN). The plate draws the whole dye
 *      and not the oil's share of it, so both are read, and what one has
 *      over the other, dye in no oil, stays under KEPT too.
 *
 * Measured while writing this (software WebGPU): see each line's own
 * numbers in the plan's entry, docs/plan/log/2026-12/25-47z-1d-carry.md.
 *
 * Broken on purpose (2026-12-25): the Cahn-Hilliard step's flux not booked,
 * the trace of oil in water let carry dye, the whole dye not lowered with the
 * oil's share, the way home pointed wrong in y, and the way home let into the
 * body with no share kept: each turns a line red.
 *
 * What it does not ask: that the dye looks right on the plate (compounddrop,
 * dropcolour), nor what the liquid's own carry does to a drop's colour
 * (oilride, splitcarry). And one of the book's three entries is not reached:
 * oil packed past full (`pairN`, over 1 or under 0) hardly moves on these
 * plates, and with it left out of the book every line still passes.
 */
import { openLab } from './lab.mjs';

const HAZE_N = 64, HAZE_STEPS = 60;
const DROPS_N = 96, DROPS_STEPS = 90;
const MOVED = 0.05, EVEN = 0.006, UNEVEN = 0.018;
const HOME = 0.9, CROSSED = 2.5e-3, STAYS = 0.5;
const KEPT = 1e-3, OWN = 5e-8;
const WET = 5e-4, SOAKED = 2e-3, STRENGTH = 0.02;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const pct = (v) => `${(100 * v).toFixed(2)}%`;
const g = (v) => Number(v).toPrecision(3);

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 300)));

/*
  Both plates start here. The solver is the lab's own, so each arm puts back
  what the last one took out; the two halves are taken out by the two names
  the law goes by, the book it is written in and its dispatch's own number,
  and `heard` counts that the law was dispatched at all, so that a rename
  reads as a failure and not as a control that agrees with the build.
*/
await page.evaluate(() => {
  const k = lab.look('classic').settings;
  window.over = { thinGap: 1, bubbleClear: 1, advection: k.advection, plateCurve: k.plateCurve, depthDrag: k.depthDrag, platePressure: k.platePressure,
    oilTension: k.oilTension, oilBodies: k.oilBodies, filmHold: 0, diff: k.diffusionRate, turbScale: 0 };
  window.plate = async (n, arm) => {
    await lab.create(n, n);
    const s = lab.solver();
    delete s.openOilBook; delete s.arg;
    window.heard = { law: 0, home: 0 };
    const arg = s.arg.bind(s);
    s.arg = (name, v, ...rest) => {
      let w = v;
      if (name === 'dye with oil') {
        if (arm === 'no way home') w = [v[0], 0, v[2], v[3]];
        heard.law++; heard.home = Math.max(heard.home, w[1]);
      }
      return arg(name, w, ...rest);
    };
    if (arm === 'no carry') s.openOilBook = () => null;
    return s;
  };
  window.oilNow = async (s) => (await s.readChemistry('mix')).data;
  window.lay = (o) => { lab.addDye(o); lab.flush(); lab.share(o); };
});

const haze = (arm) => page.evaluate(async ({ N, STEPS, arm }) => {
  const s = await plate(N, arm);
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  s.addMix(0.5, 0.5, 0.25, { oil: 0.35 });
  for (let k = 0; k < 12; k++) s.addMix(0.3 + 0.4 * rnd(), 0.3 + 0.4 * rnd(), 0.05, { oil: 0.15 });
  await lab.step(1, over);
  const before = Array.from(await oilNow(s));
  const o = new Array(N * N * 4).fill(0);
  for (let i = 0; i < N * N; i++) o[i * 4] = o[i * 4 + 3] = Math.max(0, before[i * 4]);
  lay(o);
  const sum = (f) => { let t = 0; for (let i = 0; i < N * N; i++) t += f[i * 4]; return t; };
  const laid = sum(await lab.field('oilDye'));
  await lab.step(STEPS, over);
  const f = await lab.field('oilDye'), m = await oilNow(s);
  let moved = 0, oil = 0, worst = 0, sq = 0, cells = 0;
  for (let i = 0; i < N * N; i++) {
    const c = m[i * 4];
    oil += c; moved += Math.abs(c - before[i * 4]) / 2;
    if (c > 0.2) { const e = Math.abs(f[i * 4] / c - 1); worst = Math.max(worst, e); sq += e * e; cells++; }
  }
  return { moved: moved / oil, rms: Math.sqrt(sq / cells), worst, cells, kept: sum(f) / laid - 1, laid, heard };
}, { N: HAZE_N, STEPS: HAZE_STEPS, arm });

const drops = (arm) => page.evaluate(async ({ N, STEPS, arm }) => {
  const s = await plate(N, arm);
  s.addMix(0.27, 0.5, 0.07, { oil: 1 });
  s.addMix(0.565, 0.5, 0.17, { oil: 1 });
  await lab.step(1, over);
  let m = await oilNow(s);
  const row = N / 2;
  let mid = 0, low = 9, edge = Math.round(0.27 * N);
  for (let x = edge; x < 0.565 * N; x++) if (m[(row * N + x) * 4] < low) { low = m[(row * N + x) * 4]; mid = x; }
  while (m[(row * N + edge) * 4] >= 0.05) edge++;
  // two cells of it on each of the small drop's four sides, five wide: a way home with one direction wrong keeps a quarter of it out
  const cx = Math.round(0.27 * N), stray = new Set();
  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let r = 0;
    while (m[((row + ay * r) * N + cx + ax * r) * 4] >= 0.05) r++;
    for (let k = r; k < r + 2; k++) for (let w = -2; w <= 2; w++) stray.add((row + ay * k + ax * w) * N + cx + ax * k + ay * w);
  }
  const o = new Array(N * N * 4).fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, c = Math.max(0, m[i * 4]);
    o[i * 4 + (x < mid ? 0 : 2)] = c; o[i * 4 + 3] = c;
    if (stray.has(i)) { o[i * 4 + 1] = 0.3; o[i * 4 + 3] += 0.3; }
  }
  lay(o);
  const read = async () => {
    const f = await lab.field('oilDye'), all = await lab.field('dye'); m = await oilNow(s);
    const t = { red: 0, green: 0, blue: 0, small: 0, large: 0, water: 0, crossed: 0, wet: 0, rms: 0, worst: 0, cells: 0, all: [0, 0, 0], loose: 0 };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, green = f[i * 4 + 1];
      t.red += f[i * 4]; t.green += green; t.blue += f[i * 4 + 2];
      for (let k = 0; k < 3; k++) { t.all[k] += all[i * 4 + k]; t.loose += Math.abs(all[i * 4 + k] - f[i * 4 + k]); }
      const c = m[i * 4], own = f[i * 4] + f[i * 4 + 2];
      if (c < 0.05) t.wet += own;
      if (c > 0.2) { const e = Math.abs(own / c - 1); t.worst = Math.max(t.worst, e); t.rms += e * e; t.cells++; }
      if (m[i * 4] < 0.05) t.water += green; else if (x < mid) t.small += green; else t.large += green;
      if (m[i * 4] >= 0.05) t.crossed += f[i * 4 + (x < mid ? 2 : 0)];
    }
    t.rms = Math.sqrt(t.rms / t.cells);
    return t;
  };
  const was = await read();
  await lab.step(STEPS, over);
  return { was, now: await read(), water: mid - edge, heard };
}, { N: DROPS_N, STEPS: DROPS_STEPS, arm });

try {
  const h = await haze('no way home'), h0 = await haze('no carry');
  check('the plate ran the law, and its control did not', h.heard.law > 0 && h.heard.home === 0 && h0.heard.law === 0, `${h.heard.law} dispatches, the way home shut; control ${h0.heard.law}`);
  check('the haze un-mixed', h.moved >= MOVED && h0.moved >= MOVED, `${pct(h.moved)} of the oil changed cells in ${HAZE_STEPS} steps (bar ${pct(MOVED)})`);
  check('the oil keeps one strength of dye as it gathers', h.cells > 100 && h.rms <= EVEN, `${pct(h.rms)} off root mean square over ${h.cells} cells, ${pct(h.worst)} at the worst (bar ${pct(EVEN)})`);
  check('  control: with no dye in the oil\'s own flow it does not', h0.rms >= UNEVEN, `${pct(h0.rms)}, ${pct(h0.worst)} at the worst (at least ${pct(UNEVEN)})`);

  const d = await drops('built'), d0 = await drops('no way home');
  const home = d.now.small / d.now.green, stays = d0.now.small / d0.now.green;
  check('the stray was laid in water, between two drops, and the way home open', d.heard.home > 0 && d.water >= 2 && d.was.green > 1 && d.was.water / d.was.green > 0.99, `${pct(d.was.water / d.was.green)} of ${g(d.was.green)} in water, ${d.water} cells from the small drop's rim to the emptiest column, ${d.heard.home.toFixed(2)} of a stray home a step`);
  check('stray dye goes home to the drop it is beside', home >= HOME, `${pct(home)} in the small drop after ${DROPS_STEPS} steps, ${pct(d.now.water / d.now.green)} still in water (bar ${pct(HOME)})`);
  check('and not to the larger one across the water', d.now.large / d.now.green <= CROSSED, `${g(d.now.large / d.now.green)} (bar ${CROSSED})`);
  check('  control: with no way home it stays in the water', d0.heard.law > 0 && d0.heard.home === 0 && stays <= STAYS, `${pct(stays)} in the small drop, ${pct(d0.now.water / d0.now.green)} in water (at most ${pct(STAYS)})`);
  const wet = (a) => a.now.wet / (a.now.red + a.now.blue);
  const own = d.now.crossed / (d.now.red + d.now.blue);
  check('neither drop has the other\'s colour', own <= OWN, `${g(own)} of the two (bar ${OWN})`);
  check('the drops leave no colour of their own in the water', wet(d) <= WET, `${pct(wet(d))} of it in cells under a twentieth oil (bar ${pct(WET)})`);
  check('  control: with no way home they do', wet(d0) >= SOAKED, `${pct(wet(d0))} (at least ${pct(SOAKED)})`);
  check('and a drop keeps one strength of dye with the whole law running', d.now.cells > 100 && d.now.rms <= STRENGTH, `${pct(d.now.rms)} off root mean square over ${d.now.cells} cells, ${pct(d.now.worst)} at the worst (bar ${pct(STRENGTH)})`);
  const lost = Math.max(Math.abs(h.kept), ...['red', 'green', 'blue'].map((k) => Math.abs(d.now[k] / d.was[k] - 1)), ...d.now.all.map((v, k) => Math.abs(v / d.was.all[k] - 1)));
  const loose = d.now.loose / (d.now.red + d.now.green + d.now.blue);
  check('the drawn dye went with the oil\'s share of it', loose <= KEPT, `${g(loose)} of the dye is no longer the oil's (bar ${KEPT})`);
  check('every colour kept whole', h.laid > 1 && lost <= KEPT, `${g(lost)} the most any total moved (bar ${KEPT})`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
