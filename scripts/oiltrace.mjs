#!/usr/bin/env node
/**
 * A trace of one liquid in the other is not packed into specks by the solver,
 * nor its dye gathered into spots, and it is not drawn as a hole in the dye by
 * the plate (PLAN 38h-16aw).
 *
 *   npm run oiltrace
 *
 * What was reported. Pale patches with hard edges, a few cells across, in the
 * dye of Classic's dish, with or without bubbles. Each sat where the water held
 * 3 to 13% of oil, or the oil that much water, with none of that liquid's dye
 * in it. The trace itself is the smear any moving rim leaves on a grid. Two
 * things made patches of it. The oil's conservative edge step (mixPhase,
 * src/gpu/wgsl/fluid/oil.ts) packed a liquid up its own slope at full strength
 * however faint the slope was, and held what it packed: the hard edges. And the
 * plate (src/gpu/wgsl/pack.ts) drew a cell with a twentieth of clear oil as a
 * twentieth of its area with no dye in it, the lamp straight through, which is
 * right at an edge and wrong for oil mixed through the water's depth: the pale.
 * With the first put right alone, films of a dish left still showed the specks
 * gone and a wide, soft pale haze where they had been. With both, small dark
 * squares were left: where a trace does hold its own liquid's dye, the two steps
 * that send stray dye back to its liquid (homeward in oilDyeCarry.ts, the drift
 * in bodyPartition) took the trace's own middle for home and heaped it there.
 *
 * The plate is a still dish of deep blue water with a pool of red oil and three
 * small drops in it. Both liquids are laid with a trace of the other: spots 3
 * cells wide with 9% of clear oil in the water and 12% of clear water in the
 * pool. Four seconds pass. Only cells with no body of the trace's own liquid
 * within two cells are read, since beside a body it is the body's edge.
 *
 *   1. SPECKS. No cell of either liquid holds more than a twentieth of the
 *      other (THICK). At the start 200 cells and more do in each.
 *   2. PICTURE. Away from the bodies no step in the picture between one cell
 *      and the next is over EDGE of 255 levels, in any colour.
 *   3. DROPS. What is not a trace is left be: a drop two cells in radius, one
 *      of three and one of five each keep KEEPS of their oil, and the dish's
 *      oil is the same to WHOLE.
 *   4. HAZE. The same dish laid with one wide, smooth haze of 7% in each liquid
 *      and drawn at once: away from the bodies no colour of the water, or of
 *      the pool, is over PALE levels above its darkest. No step between two
 *      cells can catch this one; it is soft all over.
 *   5. RIMS. Where there is an edge nothing is changed: on the hazed dish, the
 *      cells within two of a body's edge are the control's to RIM levels in the
 *      mean, and the trace's are not.
 *   6. DYE. The first dish again with each trace as dyed as its own body. After
 *      two seconds no cell of a trace holds over GATHERED times the strongest
 *      dye laid in one. It may only thin: nothing out there is a home to it.
 *
 *   7. CAUGHT. The dish with no trace in it, and spots of the water's own dye
 *      DEEP cells inside the pool, no water with them, as a fold of the flow
 *      leaves it. Two seconds on no more than HELD of it is still in the pool.
 *      (What stays is handed to the oil and is the drop's for good: the first
 *      cure for 6 stopped the way out along with the heaping, and films of blue
 *      drops had violet patches in them.)
 *
 * Four controls, each the shipped shader with a line of its text changed.
 * `before` has neither: the edge step let loose (`atEdge`) and every share a
 * column of its own (`oilEdgeAt`), the plate as it was before 38h-16aw. Its edges
 * also face as they did then (FACED): since 38h-16cv a weak slope is packed
 * weakly, which by itself thins the water's specks (6 cells of the 60 asked
 * for were left with the edge step let loose alone). It must
 * keep its specks and draw them with an edge, and its drops must keep no more
 * oil than ours to within SAME: the fix may not pay for a clean plate with the
 * small drops. `columns` has only the light as it was, and must draw the haze.
 * `gather` lets stray dye follow any slope: the oil's own share (`near`, in
 * oilDyeCarry.ts) and the blur's, traces and all (BODY_WAY, in mixSmooth), and
 * must heap it. `rim` is that first cure, the water's dye moved only at a face
 * near water, and must keep what is caught.
 *
 * What it does not ask: how much trace a moving dish leaves (that is the
 * carry's, `splitcarry`), nor how soon the last of a haze goes home, which is
 * Cahn-Hilliard's own slow business.
 */
import { openLab } from './lab.mjs';

const N = 96, STEPS = 240, W = 576;
// Every number a drop or a smear is given here is in cells of this grid.
const POOL = { x: 28.3, y: 60.2, r: 20 };
const DROPS = [{ x: 60.3, y: 14.2, r: 2 }, { x: 69.2, y: 21.4, r: 3 }, { x: 76.1, y: 34.3, r: 5 }];
const THICK = 0.05, LAID = 150, STAYS = 60;
const EDGE = 6, HARD = 18, PALE = 10, SHOWN = 40, RIM = 1.5;
const KEEPS = 0.95, SAME = 0.01, WHOLE = 1e-3, GATHERED = 1.1, SPOTS = 3;
const DEEP = 6, HELD = 0.45, STUCK = 0.75;
// The way an edge faced until PLAN 38h-16cv: from its two cells alone, a whole unit for any difference.
const FACED = 'let nDotE = (pq - pp) / sqrt((pq - pp) * (pq - pp) + 0.0625 * (ppTp - ppTm + pqTp - pqTm) * (ppTp - ppTm + pqTp - pqTm) + 1e-8);';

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

const dish = (arm, lay = 'clear') => page.evaluate(async ({ N, STEPS, W, POOL, DROPS, THICK, DEEP, FACED, arm, lay }) => {
  const haze = lay === 'haze', dyed = lay === 'dyed', caught = lay === 'caught';
  // A control is the shipped shader with a factor taken out of its text, and `cut` counts that each was found there.
  const cut = { step: 0, face: 0, light: 0, home: 0, way: 0, rim: 0 };
  const compile = window.compile ??= GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d) {
    let code = d.code;
    if (arm === 'before') code = code.replace(/atEdge\(sc, stepS, tStepS\) \* /g, () => { cut.step++; return ''; }).replace(/let nDotE = [^;]+;/g, () => { cut.face++; return FACED; });
    if (arm === 'gather') code = code.replace(/let near = [^;]+;/g, () => { cut.home++; return 'let near = 1.0;'; }).replace(/\* max\(1\.0, A\.a\.x\)/, () => { cut.way++; return ''; });
    else if (arm === 'rim') code = code.replace(/let up = clamp\(A\.b\.x/, () => { cut.rim++; return 'let up = smoothstep(0.1, 0.3, 1.0 - min(rh, rq)) * clamp(A.b.x'; });
    else if (arm !== 'shipped') code = code.replace(/oilEdgeAt\(mixT, p, share\)/g, () => { cut.light++; return '1.0'; });
    return compile.call(this, { ...d, code });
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
    const wide = (cx, cy, r) => 0.07 * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / 2 / r ** 2);
    if (haze) { if (b < 0.02) c += wide(26, 20, 8); if (b > 0.98) c -= wide(28, 60, 7); }
    else if (!caught) {
      if (b < 0.02) for (const [a, d] of wet) c += speck(x, y, a, d, 0.09);
      if (b > 0.98) for (const [a, d] of dry) c -= speck(x, y, a, d, 0.12);
    }
    laid[x + y * N] = Math.max(0, Math.min(1, c));
    // The dye a trace has in a running dish: mostly none. Each body's own dye fills it, the trace beside it is clear; or, `dyed`, as strong as its own body's.
    const i = (x + y * N) * 4;
    if (b < 0.5) { water[i] = 0.9 * (1 - b); water[i + 1] = 1.4 * (1 - b); water[i + 3] = 1 - b; }
    else { oilDye[i + 1] = 1.4 * b; oilDye[i + 2] = 0.9 * b; oilDye[i + 3] = b; }
    const t = Math.abs(c - b);
    if (dyed && b < 0.5) { oilDye[i + 1] = 1.4 * t; oilDye[i + 2] = 0.9 * t; oilDye[i + 3] = t; }
    if (dyed && b >= 0.5) { water[i] = 0.9 * t; water[i + 1] = 1.4 * t; water[i + 3] = t; }
    // Eight spots round the pool, no water with them. Red is in the water's dye and never in the pool's own.
    if (caught) for (let k = 0; k < 8; k++) water[i] += speck(x, y, POOL.x + (POOL.r - DEEP) * Math.cos(k * Math.PI / 4), POOL.y + (POOL.r - DEEP) * Math.sin(k * Math.PI / 4), 0.5);
  }
  s.layOil((u, v) => laid[Math.floor(u * N) + Math.floor(v * N) * N]);
  lab.addDye(water); lab.addOilDye(oilDye); lab.flush();
  const near = (f, x, y, r) => { let m = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = Math.max(0, Math.min(N - 1, x + a)), j = Math.max(0, Math.min(N - 1, y + b)); m = Math.max(m, f(i + j * N)); } return m; };
  const read = async () => {
    const m = (await s.readChemistry('mix')).data;
    const oils = dyed ? await lab.field('oilDye') : null, all = dyed || caught ? await lab.field('dye') : null;
    const px = await lab.render(W, k, { zoom: 1, macroAmount: 0 });
    const out = { held: 0, oil: 0, drops: DROPS.map(() => 0), step: 0, seen: 0 };
    // The picture shows the middle two thirds of the plate, y down. Sampled at each cell's middle, and a pair is read where both cells are three clear of a body's edge.
    const at = (x, y) => { const X = Math.round((((x + 0.5) / N - 0.5) * 1.5 + 0.5) * W), Y = Math.round((0.5 - ((y + 0.5) / N - 0.5) * 1.5) * W); return X >= 0 && Y >= 0 && X < W && Y < W ? (X + Y * W) * 4 : -1; };
    const inside = (x, y) => { const c = m[(x + y * N) * 4], own = c < 0.5 ? (i) => m[i * 4] : (i) => 1 - m[i * 4]; return near(own, x, y, 3) < 0.45; };
    for (let y = 4; y < N - 5; y++) for (let x = 4; x < N - 5; x++) for (const [a, b] of [[1, 0], [0, 1]]) {
      const p = at(x, y), q = at(x + a, y + b);
      if (p < 0 || q < 0 || !inside(x, y) || !inside(x + a, y + b)) continue;
      out.seen++;
      for (let c = 0; c < 3; c++) out.step = Math.max(out.step, Math.abs(px[p + c] - px[q + c]));
    }
    // How far the palest cell of each liquid stands over its darkest, colour by colour, clear of every edge; and the picture of the cells at an edge.
    out.pale = [0, 0]; out.rims = [];
    const low = [[255, 255, 255], [255, 255, 255]], high = [[0, 0, 0], [0, 0, 0]];
    for (let y = 4; y < N - 5; y++) for (let x = 4; x < N - 5; x++) {
      const p = at(x, y); if (p < 0) continue;
      const c = m[(x + y * N) * 4], q = c < 0.5 ? 0 : 1;
      if (inside(x, y)) for (let h = 0; h < 3; h++) { low[q][h] = Math.min(low[q][h], px[p + h]); high[q][h] = Math.max(high[q][h], px[p + h]); }
      else if (c > 0.1 && c < 0.9) out.rims.push(px[p], px[p + 1], px[p + 2]);
    }
    for (const q of [0, 1]) out.pale[q] = Math.max(...high[q].map((v, h) => v - low[q][h]));
    for (const [name, f] of [['water', (i) => m[i * 4]], ['body', (i) => 1 - m[i * 4]]]) {
      const t = { cells: 0, most: 0, sum: 0, dye: 0 };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (near(f, x, y, 2) >= 0.45) continue;       // a body of this liquid is beside it: that is its edge
        const c = f(x + y * N); t.sum += c; t.most = Math.max(t.most, c); if (c > THICK) t.cells++;
        if (dyed) { const a = (x + y * N) * 4 + 3; t.dye = Math.max(t.dye, name === 'water' ? oils[a] : all[a] - oils[a]); }
      }
      out[name] = t;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = m[(x + y * N) * 4]; out.oil += c; if (caught && Math.hypot(x - POOL.x, y - POOL.y) < POOL.r - 2) out.held += all[(x + y * N) * 4]; DROPS.forEach((o, q) => { if (Math.hypot(x - o.x, y - o.y) < o.r + 3) out.drops[q] += c; }); }
    return out;
  };
  const was = await read();
  if (!haze) await lab.step(dyed || caught ? STEPS / 2 : STEPS, over);
  const now = haze ? was : await read();
  GPUDevice.prototype.createShaderModule = compile;
  return { was, now, cut };
}, { N, STEPS, W, POOL, DROPS, THICK, DEEP, FACED, arm, lay });

const cells = (t) => `${t.cells} cells of the water, ${t.most.toFixed(3)} the most, and ${t.inOil} of the pool, ${t.mostIn.toFixed(3)}`;
const flat = (r) => ({ cells: r.water.cells, most: r.water.most, inOil: r.body.cells, mostIn: r.body.most });
try {
  const d = await dish('shipped'), h = await dish('shipped', 'haze'), c = await dish('shipped', 'dyed'), u = await dish('shipped', 'caught');
  const d0 = await dish('before'), h0 = await dish('columns', 'haze'), c0 = await dish('gather', 'dyed'), u0 = await dish('rim', 'caught');
  const kept = d.now.drops.map((v, i) => v / d.was.drops[i]), kept0 = d0.now.drops.map((v, i) => v / d0.was.drops[i]);
  const found = d.cut.step + d.cut.face + d.cut.light + h.cut.light + c.cut.home + c.cut.way + u.cut.rim === 0 && c0.cut.home > 0 && c0.cut.way > 0 && u0.cut.rim > 0 && d0.cut.step > 0 && d0.cut.face > 0 && d0.cut.light > 0 && h0.cut.light > 0;
  check('a trace was laid in both liquids, and the controls\' shaders are the old ones', Math.min(d.was.water.cells, d.was.body.cells) >= LAID && found, `over ${THICK} in ${cells(flat(d.was))} (at least ${LAID} each); ${JSON.stringify([d0.cut, h0.cut, c0.cut, u0.cut])}`);
  check('four seconds on, no speck of either liquid is left in the other', d.now.water.cells === 0 && d.now.body.cells === 0, `over ${THICK} in ${cells(flat(d.now))} (bar 0)`);
  check('  control: with the edge step let loose on a trace and facing as it did, they stay', d0.now.water.cells >= STAYS && d0.now.body.cells >= STAYS, `${cells(flat(d0.now))} (at least ${STAYS} each)`);
  check('and the picture has no edge where they were', d.now.seen > 1000 && d.now.step <= EDGE, `${d.now.step} of 255 the largest step from a cell to the next, over ${d.now.seen} pairs, and ${d.was.step} as laid (bar ${EDGE})`);
  check('  control: the plate as it was draws them with one', d0.now.step >= HARD, `${d0.now.step} of 255 (at least ${HARD})`);
  check('drops two, three and five cells in radius keep their oil', Math.min(...kept) >= KEEPS, `${kept.map(pct).join(', ')} (bar ${pct(KEEPS)})`);
  check('  and as much of it as with the old kernel', kept.every((v, i) => v >= kept0[i] - SAME), `the old one: ${kept0.map(pct).join(', ')} (within ${pct(SAME)})`);
  check('the oil is all there', Math.abs(d.now.oil / d.was.oil - 1) <= WHOLE, `${pct(d.now.oil / d.was.oil - 1)} (bar ${pct(WHOLE)})`);
  const most = (r) => `${r.was.water.most.toFixed(3)} of oil in the water, ${r.was.body.most.toFixed(3)} of water in the pool`;
  check('a wide haze of one liquid in the other does not pale it', Math.min(h.was.water.most, h.was.body.most) > THICK && Math.max(...h.was.pale) <= PALE, `${most(h)}: ${h.was.pale[0]} and ${h.was.pale[1]} of 255 over the darkest (bar ${PALE})`);
  check('  control: with every share a clear column, it does', Math.min(...h0.was.pale) >= SHOWN, `${h0.was.pale[0]} and ${h0.was.pale[1]} (at least ${SHOWN} each)`);
  const rim = h.was.rims.reduce((t, v, i) => t + Math.abs(v - h0.was.rims[i]), 0) / h.was.rims.length;
  check('and the bodies\' own edges are drawn as they were', h.was.rims.length > 300 && h.was.rims.length === h0.was.rims.length && rim <= RIM, `${rim.toFixed(2)} of 255 the mean change over ${h.was.rims.length / 3} edge cells (bar ${RIM})`);
  const grew = (q) => ['water', 'body'].map((l) => q.now[l].dye / q.was[l].dye), said = (q) => ['water', 'body'].map((l) => `${q.was[l].dye.toFixed(3)} to ${q.now[l].dye.toFixed(3)}`).join(', ');
  check('two seconds on, a dyed trace is no darker anywhere than it was', Math.max(...grew(c)) <= GATHERED, `the strongest of the oil's dye in the water, and of the water's in the pool: ${said(c)} (at most ${GATHERED} times)`);
  check('  control: with stray dye sent up any slope, it gathers in spots', Math.min(...grew(c0)) >= SPOTS, `${said(c0)} (at least ${SPOTS} times each)`);
  const stays = (q) => q.now.held / q.was.held;
  check(`and the water's dye caught ${DEEP} cells inside a drop finds its way out of it`, u.was.held > 10 && stays(u) <= HELD, `${pct(stays(u))} of it is still inside two seconds on (at most ${pct(HELD)})`);
  check('  control: moved only where water is near, it stays', stays(u0) >= STUCK, `${pct(stays(u0))} (at least ${pct(STUCK)})`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
