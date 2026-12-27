#!/usr/bin/env node
/**
 * A trace of one liquid in the other goes back to the bodies, and is not
 * packed into specks (PLAN 38h-16aw).
 *
 *   npm run oiltrace
 *
 * What was reported. Pale patches with hard edges, a few cells across, in the
 * dye of Classic's dish, with or without bubbles. Each sat where the water held
 * 3 to 13% of oil, or the oil that much water, with none of that liquid's dye
 * in it; and the plate reads a tenth of a column of clear liquid as a tenth of
 * the lamp let through. The trace itself is the smear any moving rim leaves on
 * a grid. What made patches of it was the oil's conservative edge step
 * (mixPhase, src/gpu/wgsl/fluid/oil.ts), which packs a liquid up its own slope
 * at full strength however faint the slope is, and holds what it packed.
 *
 * The plate is a still dish of deep blue water with a pool of red oil and three
 * small drops in it. Both liquids are laid with a trace of the other: spots 3
 * cells wide with 9% of clear oil in the water and 12% of clear water in the
 * pool. Four seconds pass. Only cells with no body of the trace's own liquid
 * within two cells are read, since beside a body it is the body's edge.
 *
 *   1. SPECKS. No cell of either liquid holds more than a twentieth of the
 *      other (THICK). At the start 200 cells and more do in each.
 *   2. PICTURE. Away from the bodies the largest step in the picture between
 *      one cell and the next is under SOFTER of what it was as the spots were
 *      laid, soft: they faded and spread, and no edge came up in them.
 *   3. DROPS. What is not a trace is left be: a drop two cells in radius, one
 *      of three and one of five each keep KEEPS of their oil, and the dish's
 *      oil is the same to WHOLE.
 *
 * The control is the same dish with the one factor that keeps the step to an
 * edge (`atEdge`) taken out of the shader's text, which is the kernel as it was
 * before 38h-16aw. It must keep its specks and draw them with an edge, and its
 * drops must keep no more oil than ours to within SAME: the fix may not pay for
 * a clean plate with the small drops.
 *
 * What it does not ask: how much trace a moving dish leaves (that is the
 * carry's, `splitcarry`), nor how soon the last two per cent of a haze goes
 * home, which is Cahn-Hilliard's own slow business and draws no patch.
 */
import { openLab } from './lab.mjs';

const N = 96, STEPS = 240, W = 576;
// Every number a drop or a smear is given here is in cells of this grid.
const POOL = { x: 28.3, y: 60.2, r: 20 };
const DROPS = [{ x: 60.3, y: 14.2, r: 2 }, { x: 69.2, y: 21.4, r: 3 }, { x: 76.1, y: 34.3, r: 5 }];
const THICK = 0.05, LAID = 150, STAYS = 60;
const SOFTER = 0.8, HARDER = 1.5;
const KEEPS = 0.95, SAME = 0.01, WHOLE = 1e-3;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const pct = (v) => `${(100 * v).toFixed(2)}%`;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 300)));

const dish = (arm) => page.evaluate(async ({ N, STEPS, W, POOL, DROPS, THICK, arm }) => {
  // The control is the shipped kernel with the one factor taken out of its text, and `cut` counts that it was found there.
  let cut = 0;
  const compile = window.compile ??= GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d) {
    if (arm !== 'everywhere' || !d.code.includes('atEdge(sc, stepS, tStepS) * ')) return compile.call(this, d);
    return compile.call(this, { ...d, code: d.code.replace(/atEdge\(sc, stepS, tStepS\) \* /g, () => { cut++; return ''; }) });
  };
  const k = lab.look('classic').settings;
  // Flat glass, so that a cell's share of oil is its amount: under a curved one the sum of the shares is an area (oilkept).
  const over = { thinGap: 1, bubbleClear: 1, advection: k.advection, plateCurve: 0, depthDrag: k.depthDrag, platePressure: k.platePressure,
    oilTension: k.oilTension, oilBodies: k.oilBodies, filmHold: 0, diff: k.diffusionRate, turbScale: 0 };
  await lab.create(N, N);
  const s = lab.solver();
  await lab.step(1, { ...over, dt: 1e-6 });
  const body = (x, y, o) => 1 / (1 + Math.exp((Math.hypot(x - o.x, y - o.y) - o.r) / 0.5));
  const speck = (x, y, cx, cy, a) => a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / 2 / 1.6 ** 2);
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
  const wet = [], dry = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) wet.push([14 + 8 * i + rnd(), 12 + 8 * j + rnd()]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) wet.push([58 + 8 * i + rnd(), 48 + 8 * j + rnd()]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 18 + 7 * i, y = 50 + 7 * j; if (Math.hypot(x - POOL.x, y - POOL.y) < POOL.r - 5) dry.push([x, y]); }
  const laid = new Float32Array(N * N), water = new Array(N * N * 4).fill(0), oilDye = new Array(N * N * 4).fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const b = Math.max(body(x, y, POOL), ...DROPS.map((o) => body(x, y, o)));
    let c = b;
    if (b < 0.02) for (const [a, d] of wet) c += speck(x, y, a, d, 0.09);
    if (b > 0.98) for (const [a, d] of dry) c -= speck(x, y, a, d, 0.12);
    laid[x + y * N] = Math.max(0, Math.min(1, c));
    // The dye a trace has in a running dish: none. Each body's own dye fills it, the trace beside it is clear.
    const i = (x + y * N) * 4;
    if (b < 0.5) { water[i] = 0.9 * (1 - b); water[i + 1] = 1.4 * (1 - b); water[i + 3] = 1 - b; }
    else { oilDye[i + 1] = 1.4 * b; oilDye[i + 2] = 0.9 * b; oilDye[i + 3] = b; }
  }
  s.layOil((u, v) => laid[Math.floor(u * N) + Math.floor(v * N) * N]);
  lab.addDye(water); lab.addOilDye(oilDye); lab.flush();
  const near = (f, x, y, r) => { let m = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = Math.max(0, Math.min(N - 1, x + a)), j = Math.max(0, Math.min(N - 1, y + b)); m = Math.max(m, f(i + j * N)); } return m; };
  const read = async () => {
    const m = (await s.readChemistry('mix')).data;
    const px = await lab.render(W, k, { zoom: 1, macroAmount: 0 });
    const out = { oil: 0, drops: DROPS.map(() => 0), step: 0, seen: 0 };
    // The picture shows the middle two thirds of the plate, y down. Sampled at each cell's middle, and a pair is read where both cells are three clear of a body's edge.
    const at = (x, y) => { const X = Math.round((((x + 0.5) / N - 0.5) * 1.5 + 0.5) * W), Y = Math.round((0.5 - ((y + 0.5) / N - 0.5) * 1.5) * W); return X >= 0 && Y >= 0 && X < W && Y < W ? (X + Y * W) * 4 : -1; };
    const inside = (x, y) => { const c = m[(x + y * N) * 4], own = c < 0.5 ? (i) => m[i * 4] : (i) => 1 - m[i * 4]; return near(own, x, y, 3) < 0.45; };
    for (let y = 4; y < N - 5; y++) for (let x = 4; x < N - 5; x++) for (const [a, b] of [[1, 0], [0, 1]]) {
      const p = at(x, y), q = at(x + a, y + b);
      if (p < 0 || q < 0 || !inside(x, y) || !inside(x + a, y + b)) continue;
      out.seen++;
      for (let c = 0; c < 3; c++) out.step = Math.max(out.step, Math.abs(px[p + c] - px[q + c]));
    }
    for (const [name, f] of [['water', (i) => m[i * 4]], ['body', (i) => 1 - m[i * 4]]]) {
      const t = { cells: 0, most: 0, sum: 0 };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (near(f, x, y, 2) >= 0.45) continue;       // a body of this liquid is beside it: that is its edge
        const c = f(x + y * N); t.sum += c; t.most = Math.max(t.most, c); if (c > THICK) t.cells++;
      }
      out[name] = t;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = m[(x + y * N) * 4]; out.oil += c; DROPS.forEach((o, q) => { if (Math.hypot(x - o.x, y - o.y) < o.r + 3) out.drops[q] += c; }); }
    return out;
  };
  const was = await read();
  await lab.step(STEPS, over);
  const now = await read();
  GPUDevice.prototype.createShaderModule = compile;
  return { was, now, cut };
}, { N, STEPS, W, POOL, DROPS, THICK, arm });

const cells = (t) => `${t.cells} cells of the water, ${t.most.toFixed(3)} the most, and ${t.inOil} of the pool, ${t.mostIn.toFixed(3)}`;
const flat = (r) => ({ cells: r.water.cells, most: r.water.most, inOil: r.body.cells, mostIn: r.body.most });
try {
  const d = await dish('shipped'), d0 = await dish('everywhere');
  const kept = d.now.drops.map((v, i) => v / d.was.drops[i]), kept0 = d0.now.drops.map((v, i) => v / d0.was.drops[i]);
  check('a trace was laid in both liquids, and the control\'s kernel is the old one', Math.min(d.was.water.cells, d.was.body.cells) >= LAID && d.cut === 0 && d0.cut > 0, `over ${THICK} in ${cells(flat(d.was))} (at least ${LAID} each)`);
  check('four seconds on, no speck of either liquid is left in the other', d.now.water.cells === 0 && d.now.body.cells === 0, `over ${THICK} in ${cells(flat(d.now))} (bar 0)`);
  check('  control: with the edge step let loose on a trace, they stay', d0.now.water.cells >= STAYS && d0.now.body.cells >= STAYS, `${cells(flat(d0.now))} (at least ${STAYS} each)`);
  check('and the picture has no edge where they were', d.now.seen > 1000 && d.now.step <= SOFTER * d.was.step, `${d.now.step} of 255 the largest step from a cell to the next, over ${d.now.seen} pairs, and ${d.was.step} as laid (bar ${SOFTER} of it)`);
  check('  control: the old kernel draws them with one', d0.now.step >= HARDER * d0.was.step, `${d0.now.step} of 255 (at least ${HARDER} of as laid)`);
  check('drops two, three and five cells in radius keep their oil', Math.min(...kept) >= KEEPS, `${kept.map(pct).join(', ')} (bar ${pct(KEEPS)})`);
  check('  and as much of it as with the old kernel', kept.every((v, i) => v >= kept0[i] - SAME), `the old one: ${kept0.map(pct).join(', ')} (within ${pct(SAME)})`);
  check('the oil is all there', Math.abs(d.now.oil / d.was.oil - 1) <= WHOLE, `${pct(d.now.oil / d.was.oil - 1)} (bar ${pct(WHOLE)})`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
