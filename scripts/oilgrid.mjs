#!/usr/bin/env node
/**
 * Oil mixed evenly through water does not turn into a dotted grid, one cell of
 * oil and one of water by turns (PLAN 38h-16cv).
 *
 *   npm run oilgrid
 *
 * What was reported. A fine dotted grid in pale patches of oil, in films of the
 * running show, with bubbles and without. What was measured: oil laid at an
 * even share of 0.6, with a thousandth of noise on it, stood at 0.29 and 0.70 on
 * alternate cells inside twenty steps. The oil's edge step (mixPhase,
 * src/gpu/wgsl/fluid/oil.ts) took the way its edge faces from the two cells of
 * the face alone and made it a whole unit long, so a difference of a thousandth
 * was sharpened like the edge of a drop, and between two cells of even liquid it
 * never stops: the spreading only balances it once they differ by 2c(1 - c),
 * 0.48 at a share of 0.6. A grid of single cells is where that comes to rest. It
 * is faster and holds longer the finer the grid and the quicker the liquid runs,
 * which is why it was seen on a big plate and not in the small labs.
 *
 * The plate is a still dish at the cell of a 1024 grid, 0.2 mm, with a square of
 * oil mixed at 0.6 on it, a square at 0.87, and three drops.
 *
 *   1. GRID. At every reading no more than FEW of a square's cells stand in a
 *      zigzag: four cells in a row, along x or y, going up, down and up again (or
 *      the other way) by STEP or more each time. A real edge goes one way.
 *   2. PARTS. It is not cured by doing nothing: the mixture still comes apart,
 *      and in two seconds the 0.6 square holds cells of nearly clear water and
 *      cells of nearly pure oil, as oil and water shaken up do.
 *   3. DROPS. A drop two cells in radius, one of three and one of five each keep
 *      KEEPS of their oil, and stay drops: the oil near one counts the halo of a
 *      drop that has melted as well as the drop, so each is also read by how
 *      gathered its oil is (the sum of the shares squared, which falls as it
 *      spreads), at least TIGHT of the old step's.
 *   4. RIM. The largest drop's edge is no wider than it was: the cells between a
 *      tenth and nine tenths of oil are the old step's to WIDER.
 *   5. WHOLE. The dish's oil is the same.
 *
 * Two controls, each the shipped shader with its text changed. One has the old
 * way of facing put back: it must make the grid, and its drops must keep no more
 * oil than ours to within SAME. The other has no sharpening at all, the easy cure
 * for the grid and the wrong one: it must lose the smallest drop by 3's reading.
 *
 * What it does not ask: how the grid looks once lit (a film's question), nor a
 * dish in motion, whose carry smears a zigzag as well.
 */
import { openLab } from './lab.mjs';

const N = 96, READS = [10, 30, 120], DISH = N * 0.2 / 1024;
// In cells: each square's near corner, its side and its share of oil. All of it is well inside the dish's round rim, which is open.
const SQUARES = [{ x: 20, y: 24, side: 26, share: 0.6 }, { x: 50, y: 24, side: 26, share: 0.87 }];
const DROPS = [{ x: 30.3, y: 66.2, r: 2 }, { x: 44.2, y: 69.4, r: 3 }, { x: 61.1, y: 67.3, r: 5 }];
const STEP = 0.02, FEW = 0.02, MANY = 0.05;
const KEEPS = 0.95, SAME = 0.01, WIDER = 0.1, WHOLE = 1e-3, CLEAR = 0.1, TIGHT = 0.95;
const OLD = 'let nDotE = (pq - pp) / sqrt((pq - pp) * (pq - pp) + 0.0625 * (ppTp - ppTm + pqTp - pqTm) * (ppTp - ppTm + pqTp - pqTm) + 1e-8);', NONE = 'let nDotE = 0.0;';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const pct = (v) => `${(100 * v).toFixed(1)}%`;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 300)));

const dish = (old) => page.evaluate(async ({ N, READS, DISH, SQUARES, DROPS, STEP, old }) => {
  let cut = 0;
  const compile = window.compile ??= GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d) {
    return compile.call(this, { ...d, code: old ? d.code.replace(/let nDotE = [^;]+;/g, () => { cut++; return old; }) : d.code });
  };
  const k = lab.look('classic').settings;
  // Flat glass, so that a cell's share of oil is its amount (oilkept), and next to no tension: this is about the edge step, and a pull would stir.
  const over = { thinGap: 1, bubbleClear: 1, advection: k.advection, plateCurve: 0, depthDrag: k.depthDrag, platePressure: k.platePressure,
    oilTension: 1e-4, oilBodies: k.oilBodies, filmHold: 0, diff: k.diffusionRate, turbScale: 0 };
  await lab.create(N, N, true, DISH);
  const s = lab.solver();
  await lab.step(1, { ...over, dt: 1e-6 });
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
  const laid = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let c = Math.max(...DROPS.map((o) => 1 / (1 + Math.exp((Math.hypot(x - o.x, y - o.y) - o.r) / 0.5))));
    for (const q of SQUARES) {
      const d = Math.min(x - q.x, q.x + q.side - x, y - q.y, q.y + q.side - y);
      c = Math.max(c, q.share / (1 + Math.exp(-d / 0.5)) + (d > 2 ? 1e-3 * rnd() : 0));
    }
    laid[x + y * N] = c;
  }
  s.layOil((u, v) => laid[Math.floor(u * N) + Math.floor(v * N) * N]);
  lab.flush();
  const read = async () => {
    const m = (await s.readChemistry('mix')).data, g = (x, y) => m[(x + y * N) * 4];
    const zigzag = (a, b, c, d) => { const p = b - a, q = c - b, r = d - c; return p * q < 0 && q * r < 0 && Math.min(Math.abs(p), Math.abs(q), Math.abs(r)) >= STEP; };
    const squares = SQUARES.map((q) => {
      const t = { zig: 0, cells: 0, least: 9, most: -9 };
      // Four cells in from the square's own edge, which is a real one and draws in.
      for (let y = q.y + 4; y < q.y + q.side - 4; y++) for (let x = q.x + 4; x < q.x + q.side - 4; x++) {
        const c = g(x, y); t.cells++; t.least = Math.min(t.least, c); t.most = Math.max(t.most, c);
        if (zigzag(g(x - 1, y), c, g(x + 1, y), g(x + 2, y)) || zigzag(g(x, y - 1), c, g(x, y + 1), g(x, y + 2))) t.zig++;
      }
      return t;
    });
    let oil = 0, rim = 0; const drops = DROPS.map(() => 0), tight = DROPS.map(() => 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = g(x, y); oil += c;
      DROPS.forEach((o, i) => { const far = Math.hypot(x - o.x, y - o.y); if (far < o.r + 4) { drops[i] += c; tight[i] += c * c; if (i === 2 && c > 0.1 && c < 0.9) rim++; } });
    }
    return { squares, oil, rim, drops, tight, row: Array.from({ length: 12 }, (_, i) => g(26 + i, 36).toFixed(2)).join(' ') };
  };
  const was = await read(), then = []; let at = 0;
  for (const to of READS) { await lab.step(to - at, over); at = to; then.push(await read()); }
  GPUDevice.prototype.createShaderModule = compile;
  return { was, then, cut };
}, { N, READS, DISH, SQUARES, DROPS, STEP, old });

try {
  const now = await dish(null), old = await dish(OLD), none = await dish(NONE);
  const end = now.then.at(-1), end0 = old.then.at(-1);
  const zig = (r, i) => r.then.map((t) => t.squares[i].zig / t.squares[i].cells);
  const said = (r, i) => READS.map((s, j) => `${pct(zig(r, i)[j])} at step ${s}`).join(', ');
  check('the squares were laid even, and the controls\' shaders are changed', now.was.squares.every((q) => q.zig === 0 && q.most - q.least < 0.01) && old.cut > 0 && none.cut > 0 && now.cut === 0, `${now.was.squares.map((q) => `${q.least.toFixed(3)} to ${q.most.toFixed(3)}`).join(', ')}; ${old.cut} and ${none.cut} shaders changed`);
  SQUARES.forEach((q, i) => {
    check(`oil mixed at ${q.share} is not a grid of single cells`, Math.max(...zig(now, i)) <= FEW, `cells in a zigzag: ${said(now, i)} (bar ${pct(FEW)})${i ? '' : `; a row at step ${READS[0]}: ${now.then[0].row}`}`);
    check('  control: faced by its two cells alone, it is', Math.max(...zig(old, i)) >= MANY, `${said(old, i)} (at least ${pct(MANY)} once)${i ? '' : `; ${old.then[0].row}`}`);
  });
  check('it still comes apart into oil and water', end.squares[0].least <= CLEAR && end.squares[0].most >= 1 - CLEAR, `${end.squares[0].least.toFixed(3)} to ${end.squares[0].most.toFixed(3)} (past ${CLEAR} and ${1 - CLEAR})`);
  const kept = end.drops.map((v, i) => v / now.was.drops[i]), kept0 = end0.drops.map((v, i) => v / old.was.drops[i]);
  check('drops two, three and five cells in radius keep their oil', Math.min(...kept) >= KEEPS, `${kept.map(pct).join(', ')} (bar ${pct(KEEPS)})`);
  check('  and as much of it as they did', kept.every((v, i) => v >= kept0[i] - SAME), `the old step: ${kept0.map(pct).join(', ')} (within ${pct(SAME)})`);
  const tight = end.tight.map((v, i) => v / end0.tight[i]), loose = none.then.at(-1).tight.map((v, i) => v / end0.tight[i]);
  check('  gathered in the drop, not in a halo round it', Math.min(...tight) >= TIGHT, `${tight.map(pct).join(', ')} as gathered as with the old step (bar ${pct(TIGHT)})`);
  check('  control: with no sharpening at all, the smallest melts', loose[0] < TIGHT, `${loose.map(pct).join(', ')}`);
  check('and the largest drop\'s edge is as narrow', end0.rim > 10 && end.rim <= end0.rim * (1 + WIDER), `${end.rim} cells between a tenth and nine tenths, ${end0.rim} with the old step (at most ${pct(WIDER)} more)`);
  check('the oil is all there', Math.abs(end.oil / now.was.oil - 1) <= WHOLE, `${(100 * (end.oil / now.was.oil - 1)).toFixed(3)}% (bar ${100 * WHOLE}%)`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
