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
 * and the two grids. It reads nothing from the solver, but it is the same
 * straight-line blend the solver carries a press across by, so on its own it
 * would only hold the solver to its own arithmetic. Line 3 is the one that
 * blends nothing: the glass that came down, added up over the plate, has to be
 * the palm's own texels times the depth, as many cells as they are wide.
 *
 * The checks, on Classic's flat plate and on the 0.2 and 0.6 domes (whose
 * resting gap is different in every cell):
 *   1. Before the press the plate is the plate asked for, within 1% of its own
 *      curve in every cell, and a dome is a dome: a flat plate would be well
 *      off it. Without this a dome gone flat passes everything below.
 *   2. After HELD held steps every cell the disc touches is within 1% of its
 *      law, and there are part-covered cells to ask it of.
 *   3. The volume the press took is the palm's area times the depth (1%): the
 *      sum over the plate of (h₀ − h)/(h₀ − h_f) is the disc's texel count in
 *      the solver's cells. The old law, which gives an edge cell the whole
 *      depth, takes more than a tenth too much.
 *   4. Nothing is still closing at the end, on a rate channel that was seen
 *      closing under the same press four steps in.
 *   5. The bar tells the laws apart: the old one, max(h_f, h₀ − k·c·a), worked
 *      out on paper for the same cells, is more than 10% off somewhere at the
 *      same step and has cells still closing.
 *   6. A smaller press inside a bigger one never lifts a cell: the bigger
 *      press left the smaller one's edge cells on the floor, below what the
 *      smaller palm's cover would hold them to, and on the next step they
 *      rise by the glass's own spring and no more.
 * And once, on the flat plate:
 *   7. The hand's own palm, which is three discs one inside the other
 *      (PALM_RADII), stands as its widest disc has it. Under the inner discs
 *      the press comes three times as fast, and cover is not how hard a cell
 *      is pressed: a solver that read it from the rate would call the ring
 *      outside them a third covered.
 */
import { build } from 'esbuild';
import { rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';
import { GAP_FLOOR, CLOSING, domeRest, palmShare, palmRest } from './heldpresslaw.mjs';

const DT = 0.001, AMOUNT = 0.0035, AT = [56, 64], RADIUS = 5, WIDE = 9, L = 192;
// Twice the eight steps the deepest gap here (0.03) takes to reach the floor at AMOUNT a step.
const HELD = 20;
// Four steps in, the deepest cell is about half way down: the press is certainly still closing.
const MID = 4;
const PLATES = [['flat', 0], ['the 0.2 dome', 0.2], ['the 0.6 dome', 0.6]];

const checks = [];
const check = (name, ok, detail) => { checks.push(ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };

const pc = (v) => `${(100 * v).toFixed(2)}%`;

const out = `.pressrim-${process.pid}.mjs`;
await build({ stdin: { contents: "export { PALM_RADII } from './src/sim/pressLay.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const { PALM_RADII } = await import(pathToFileURL(out).href).finally(() => rmSync(out, { force: true }));
// The hand's cells are of the 128 grid; the press is laid on L.
const PALM = PALM_RADII.map((r) => r * L / 128);

/** The solver cells a disc is worth by area, from its texels alone. */
const discCells = (radius, n) => {
  let texels = 0;
  for (let b = 0; b < L; b++) for (let a = 0; a < L; a++) if (Math.hypot(a - AT[0], b - AT[1]) < radius) texels++;
  return texels * (n / L) ** 2;
};

const { page, close } = await openLab();
try {
  for (const [name, plateCurve] of PLATES) {
    const r = await page.evaluate(async ({ DT, AMOUNT, AT, RADIUS, WIDE, HELD, MID, PALM, plateCurve }) => {
      const s = await lab.look('classic').settings;
      const over = { dt: DT, gapSpring: 1 - Math.pow(0.5, DT / Math.max(0.02, 2.2 * (1 - (s.plateSpring ?? 0.35)) + 0.12)), gapMemory: Math.pow(0.5, DT / 0.22), platePressure: Math.min(1, s.platePressure ?? 0.4), plateCurve };
      const hold = async (radii, steps) => {
        for (let k = 0; k < steps; k++) { for (const r of radii) lab.squish(AT[0], AT[1], r, AMOUNT, 0, 'press', 0, false); lab.flush(over.dt); await lab.step(1, over, true); }
        return lab.squeeze();
      };
      const fresh = async () => { await lab.create(256, 192); await lab.step(1, over, true); return lab.squeeze(); };
      const rest = await fresh();
      const mid = await hold([RADIUS], MID);
      const held = await hold([RADIUS], HELD - MID);
      const wide = await hold([WIDE], HELD);
      const back = await hold([RADIUS], 1);
      let palm = null;
      if (plateCurve === 0) { const from = await fresh(), to = await hold(PALM, HELD); palm = { rest: from.gap, held: to.gap }; }
      return { n: rest.n, spring: over.gapSpring, rest: rest.gap, mid: mid.rate, held: held.gap, rate: held.rate, wide: wide.gap, back: back.gap, palm };
    }, { DT, AMOUNT, AT, RADIUS, WIDE, HELD, MID, PALM, plateCurve });

    let bent = 0, flat = Infinity, moved = 0, oldMoved = 0, mid = 0, finite = true;
    let full = 0, part = 0, off = 0, closing = 0, sum = 0, oldOff = 0, oldClosing = 0, low = 0, lifted = 0;
    for (let j = 0; j < r.n; j++) for (let i = 0; i < r.n; i++) {
      const k = i + j * r.n, c = palmShare(i, j, r.n, { L, at: AT, radius: RADIUS }), h0 = r.rest[k];
      const dome = domeRest(i, j, r.n, plateCurve);
      bent = Math.max(bent, Math.abs(h0 / dome - 1));
      finite &&= Number.isFinite(h0) && Number.isFinite(r.rate[k]) && Number.isFinite(r.mid[k]);
      moved += (h0 - r.held[k]) / (h0 - GAP_FLOOR);
      if (r.mid[k] < CLOSING) mid++;
      if (r.rate[k] < CLOSING) { closing++; sum += r.rate[k]; }
      if (c <= 0) continue;
      if (c < 1) part++; else full++;
      flat = Math.min(flat, Math.abs(0.03 / dome - 1));
      const law = palmRest(c, h0);
      off = Math.max(off, Math.abs(r.held[k] / law - 1));
      const old = Math.max(GAP_FLOOR, h0 - HELD * c * AMOUNT);
      oldOff = Math.max(oldOff, Math.abs(old / law - 1));
      oldMoved += (h0 - old) / (h0 - GAP_FLOOR);
      if (old > GAP_FLOOR) oldClosing++;
      // Edge cells the wide press took to the floor: under the small palm alone they would stand higher.
      if (c < 1 && r.wide[k] < 0.9 * law) {
        low++;
        lifted = Math.max(lifted, r.back[k] - r.wide[k] - r.spring * (h0 - r.wide[k]));
      }
    }
    const cells = discCells(RADIUS, r.n);
    check(`${name}: before the press every cell rests where that plate's curve has it (1%)${plateCurve ? ', where a flat plate would be 1% off or more under the palm' : ''}`,
      finite && bent < 0.01 && (plateCurve === 0 || flat > 0.01), `the worst ${pc(bent)} off${plateCurve ? `, a flat plate at least ${pc(flat)}` : ''}`);
    check(`${name}: held ${HELD} steps, every cell under the palm stands at c·floor + (1 − c)·rest, c its share of the palm (1%)`,
      part >= 40 && full >= 80 && off < 0.01, `${full} whole cells and ${part} part-covered, the worst ${pc(off)} off`);
    check(`${name}: the volume the press took is the palm's own area times its depth (1%), where the old law's is more than a tenth over`,
      Math.abs(moved / cells - 1) < 0.01 && oldMoved / cells > 1.1, `${moved.toFixed(2)} cells' worth against ${cells.toFixed(2)} (${pc(moved / cells - 1)}); the old law on paper ${pc(oldMoved / cells - 1)}`);
    check(`${name}: nothing is still closing, on a rate that was read closing ${MID} steps in`, finite && mid >= 80 && closing === 0,
      `${mid} cells closing at step ${MID}, ${closing} at step ${HELD} (${sum.toFixed(4)} a second)`);
    check(`${name}: the bar tells the laws apart: on paper, every cell driven to the full floor as before is over 10% off and still closing`, oldOff > 0.1 && oldClosing > 0,
      `${pc(oldOff)} off at the worst cell, ${oldClosing} still closing`);
    check(`${name}: a smaller press inside a bigger one lifts no cell beyond its spring`, low >= 40 && lifted < 1e-5,
      `${low} edge cells below the small palm's own rest, the most lifted ${lifted.toExponential(1)}`);
    if (r.palm) {
      let whole = 0, edge = 0, worst = 0, ring = 0;
      for (let j = 0; j < r.n; j++) for (let i = 0; i < r.n; i++) {
        const k = i + j * r.n, c = palmShare(i, j, r.n, { L, at: AT, radius: PALM[0] });
        if (c <= 0) continue;
        if (c < 1) edge++; else whole++;
        // The ring of the widest disc alone, pressed a third as hard as the middle.
        if (c === 1 && palmShare(i, j, r.n, { L, at: AT, radius: PALM[1] }) === 0) ring++;
        worst = Math.max(worst, Math.abs(r.palm.held[k] / palmRest(c, r.palm.rest[k]) - 1));
      }
      check(`${name}: the hand's own palm, three discs one inside the other, stands as its widest has it (1%): cover is not how hard a cell is pressed`,
        edge >= 200 && ring >= 1000 && worst < 0.01, `${whole} whole cells, ${ring} of them outside the inner discs, and ${edge} part-covered, the worst ${pc(worst)} off`);
    }
  }
} finally { await close(); }
const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
