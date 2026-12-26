#!/usr/bin/env node
/**
 * A press closes a cell only as far as the palm covers it (PLAN 38w-19e).
 * Measured on the GPU solver (scripts/lab.mjs) with the app's own press.
 *
 *   npm run pressrim
 *
 * What was wrong. The hands lay a press as a disc on their own 192 grid, and
 * the solver's cells are finer, so a cell on the disc's edge can lie under
 * the palm by a sixty-fourth of its area and no more. The old plate (Thin Gap
 * off) drove every cell with any closing rate at all to the full floor. The
 * sixty-fourth cell got a sixty-fourth of the rate, so it crept down for as
 * long as the hand was held: two such cells were still closing at −0.098 a
 * second after 240 held steps and at −0.093 after 360 (`npm run heldpress`,
 * line "rim"), pushing liquid out from under glass that was not there.
 *
 * The law. A cell's gap is the mean over its area. Glass covers the share c
 * of it and stands on the floor h_f; the rest of the cell keeps its own
 * resting gap h₀. So the lowest the mean can go is
 *
 *     h = c·h_f + (1 − c)·h₀
 *
 * and since the rate is shared by the same c, every cell of the disc arrives
 * in the same number of steps, edge and middle alike, and stops.
 *
 * c is worked out here from the disc the press was asked for (centre, radius)
 * and the two grids, never from the solver's own share, so a solver that
 * miscounts its cover fails.
 *
 * The checks, on Classic's flat plate and on the 0.2 and 0.6 domes (whose
 * resting gap is different in every cell):
 *   1. After HELD held steps every cell the disc touches is within 1% of its
 *      law, and there are part-covered cells to ask it of.
 *   2. Nothing is still closing.
 *   3. Control: the old law, max(h_f, h₀ − k·c·a), worked out for the same
 *      cells, is more than 10% off somewhere at the same step, and has cells
 *      still closing, so lines 1 and 2 can tell the two apart.
 *   4. A smaller press inside a bigger one never lifts a cell: the bigger
 *      press left the smaller one's edge cells on the floor, below what the
 *      smaller palm's cover would hold them to, and on the next step they
 *      rise by the glass's own spring and no more.
 */
import { openLab } from './lab.mjs';
import { GAP_FLOOR, CLOSING } from './heldpresslaw.mjs';

const DT = 0.001, AMOUNT = 0.0035, AT = [56, 64], RADIUS = 5, WIDE = 9, L = 192;
// Twice the eight steps the deepest gap here (0.03) takes to reach the floor at AMOUNT a step.
const HELD = 20;
const PLATES = [['flat', 0], ['the 0.2 dome', 0.2], ['the 0.6 dome', 0.6]];

const checks = [];
const check = (name, ok, detail) => { checks.push(ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };

/** The share of solver cell (i, j) of n that a disc laid on the hands' grid covers, as the bilinear read weighs it. */
const share = (i, j, n, radius) => {
  const X = (i + 0.5) * L / n - 0.5, Y = (j + 0.5) * L / n - 0.5;
  const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
  let c = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    if (Math.hypot(x0 + a - AT[0], y0 + b - AT[1]) < radius) c += (a ? fx : 1 - fx) * (b ? fy : 1 - fy);
  }
  return c;
};

const { page, close } = await openLab();
try {
  for (const [name, plateCurve] of PLATES) {
    const r = await page.evaluate(async ({ DT, AMOUNT, AT, RADIUS, WIDE, HELD, plateCurve }) => {
      const s = await lab.look('classic').settings;
      const over = { dt: DT, gapSpring: 1 - Math.pow(0.5, DT / Math.max(0.02, 2.2 * (1 - (s.plateSpring ?? 0.35)) + 0.12)), gapMemory: Math.pow(0.5, DT / 0.22), platePressure: Math.min(1, s.platePressure ?? 0.4), plateCurve };
      const hold = async (radius, steps) => {
        for (let k = 0; k < steps; k++) { lab.squish(AT[0], AT[1], radius, AMOUNT, 0, 'press', 0, false); lab.flush(over.dt); await lab.step(1, over, true); }
        return lab.squeeze();
      };
      await lab.create(256, 192);
      await lab.step(1, over, true);
      const rest = await lab.squeeze();
      const held = await hold(RADIUS, HELD);
      const wide = await hold(WIDE, HELD);
      const back = await hold(RADIUS, 1);
      return { n: rest.n, spring: over.gapSpring, rest: rest.gap, held: held.gap, rate: held.rate, wide: wide.gap, back: back.gap };
    }, { DT, AMOUNT, AT, RADIUS, WIDE, HELD, plateCurve });

    let full = 0, part = 0, off = 0, closing = 0, sum = 0, oldOff = 0, oldClosing = 0, low = 0, lifted = 0;
    for (let j = 0; j < r.n; j++) for (let i = 0; i < r.n; i++) {
      const k = i + j * r.n, c = share(i, j, r.n, RADIUS), h0 = r.rest[k];
      if (r.rate[k] < CLOSING) { closing++; sum += r.rate[k]; }
      if (c <= 0) continue;
      if (c < 1) part++; else full++;
      const law = c * GAP_FLOOR + (1 - c) * h0;
      off = Math.max(off, Math.abs(r.held[k] / law - 1));
      const old = Math.max(GAP_FLOOR, h0 - HELD * c * AMOUNT);
      oldOff = Math.max(oldOff, Math.abs(old / law - 1));
      if (old > GAP_FLOOR) oldClosing++;
      // Edge cells the wide press took to the floor: under the small palm alone they would stand higher.
      if (c < 1 && r.wide[k] < 0.9 * law) {
        low++;
        lifted = Math.max(lifted, r.back[k] - r.wide[k] - r.spring * (h0 - r.wide[k]));
      }
    }
    const pc = (v) => `${(100 * v).toFixed(2)}%`;
    check(`${name}: held ${HELD} steps, every cell under the palm stands at c·floor + (1 − c)·rest, c its share of the palm (1%)`,
      part >= 40 && full >= 80 && off < 0.01, `${full} whole cells and ${part} part-covered, the worst ${pc(off)} off`);
    check(`${name}: and nothing is still closing`, closing === 0, `${closing} cells, ${sum.toFixed(4)} a second`);
    check(`${name}: control, every cell driven to the full floor as before is not this law`, oldOff > 0.1 && oldClosing > 0,
      `${pc(oldOff)} off at the worst cell, ${oldClosing} still closing`);
    check(`${name}: a smaller press inside a bigger one lifts no cell beyond its spring`, low >= 40 && lifted < 1e-5,
      `${low} edge cells below the small palm's own rest, the most lifted ${lifted.toExponential(1)}`);
  }
} finally { await close(); }
const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
