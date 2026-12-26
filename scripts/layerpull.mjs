#!/usr/bin/env node
/**
 * Soap's and ethanol's pull (`tensionDrive`) on a thin layer (PLAN 47g-7).
 *
 * On a shallow pool (`layerDepth` > 0), soap and ethanol lower surface tension
 * just as a pour film or spreading oil does. `tensionDrive` (PLAN 42n-1,
 * src/gpu/wgsl/fluid/alcohol.ts) holds their combined tension drop in units of
 * `SOAP_DROP`; `FluidLayer` (src/gpu/fluid/layer.ts, src/gpu/wgsl/fluid/layer.ts)
 * adds that drop in N/m to the layer's surface pressure Π so the lubrication
 * flux T = (h₀ dt / 2μ dx²) H² ΔΠ + (ρ g h₀³ dt / 3μ dx²) H³ ΔH thins the pool
 * under the drop and drives a travelling rim ahead of it (Jensen & Grotberg 1992).
 *
 *   c1. inert     With Pool Depth 0 the layer is never made (`readLayer` null)
 *                 for both an Alcohol Burst and a soap pour.
 *   1.  alcohol   An Alcohol Burst on a 0.5 mm pool (thin gap): water and dye
 *                 conserved within 1e-5; centre's H falls at least 20% and a
 *                 rim stands above 1 ahead of it within 2 s; rim radius grows
 *                 with exponent d ln r / d ln t in 0.15–0.35.
 *   2.  soap      A soap pour on a 0.5 mm pool: same bars as alcohol.
 *   3.  heap      A thin drop carrying a spreading oil, heaped on a film 25
 *                 times thinner: within 10 s the film just ahead of the drop
 *                 is pulled to under 0.8 of its depth and a rim over 1.2
 *                 stands ahead of that; the layer's water kept within 1e-5.
 *   c3. no oil    The same heap with no oil on it: over the rings where the
 *                 oil thinned and heaped the film, it keeps its depth within
 *                 5%, while the heap itself has moved (the layer stepped).
 *   4.  fingers   (`--fingers` only) by 100 s the rings from the drop's edge
 *                 to the rim ripple by 0.1 of their own depth, six cells or
 *                 more crest to crest, and by twice the no-oil heap's ripple.
 *   5.  width     (`--width` only) the ripple's width in millimetres moves by
 *                 no more than a quarter when the cells are halved (`--n`
 *                 against half of it, from one field of noise), and when the
 *                 noise it grew from is laid twice as fine.
 *
 * The heaped drop (PLAN 47g-5). Troian, Herbolzheimer and Safran (PRL 65, 333,
 * 1990) put the fingers of a spreading surfactant drop down to "a thin layer
 * which develops in front of the drop": the drop's edge advances into a band
 * the pull has thinned, and a thick front moving into a thin, slow band is
 * unstable the way a thin liquid driven into a thick one is in a Hele-Shaw
 * cell. Lines 1 and 2 cannot reach that state, because a pour on a level pool
 * has no thick drop: it thins its own centre. So line 3 lays the state by
 * hand (`setLayer`: a parabolic heap 0.05 mm high on a 0.002 mm film, on a
 * 50 mm dish so a cell at 128 is 0.39 mm) and pours a spreading oil at three
 * times a full film over it (`pourOilSpread`; the film's law saturates at one
 * full film, so the drop's own surface is at one tension and the pull acts
 * only past its edge, as on a real drop that carries a reservoir).
 *
 * What was measured before the bars were set (the plan log of 2026-12-25,
 * 47g-5, has the whole table):
 *
 * - The oil must cover the whole drop. Poured at the heap's own radius its
 *   soft edge sits inside the drop's foot (coverage 0.7 where the drop is
 *   still a fifth of its height), the pull drags the foot out with it (a
 *   shelf at four times the film) and nothing ahead thins: film min 1.00 at
 *   10 s. Poured 15% wider the film ahead reads 0.58 of its depth at 9.1 mm
 *   and the rim 1.48 at 11.4 mm at 10 s, which is the layer Troian describes
 *   and the shape a CPU strip of the same law settles to (the film ahead at
 *   about half its depth behind a rim near 1.8). Hence OVER.
 * - The band does ripple, and the ripple grows: ring modes 6 and up, the
 *   grid's fourfold ones left out, read 0.0059 of the ring's depth at the
 *   start (the 2% noise the heap is laid with) and 0.0148 at 90 s, the
 *   strongest mode 22 around the ring, 2.6–2.8 mm crest to crest, seven
 *   cells. The strip grows the same way (0.021 at 20 s, 0.067 at 100 s,
 *   0.17 at 200 s) at 1.7 mm on a 0.39 mm cell and 1.1 mm on a 0.20 mm one,
 *   unmoved by weight four times up or down and by the surface's curvature
 *   switched off. So the instability is in the layer's equations, and the
 *   finger's width still moves with the grid. That is why line 4 is owed for
 *   the grid and not for a kernel.
 * - How it moves was read on a real GPU by line 5 (the plan log of 2026-12-25,
 *   47g-18), the same noise in millimetres on every grid, at 100 s:
 *
 *     cells across     256    384    512    768
 *     cell, mm       0.195  0.130  0.098  0.065
 *     width, mm       2.01   1.73   1.50   1.32
 *     width, cells    10.3   13.3   15.4   20.3
 *
 *   The first draft of this header said a finger is a fixed count of cells.
 *   It is not: a cell three times finer narrowed it 1.52 times. But it has
 *   not settled either (1.34 and 1.31 times apart across a halving, against
 *   the bar of 1.25), and four widths cannot tell one that levels off near
 *   1 mm from one that goes on shrinking. Noise laid on knots half the size
 *   moved the width 1.02 times, so what is left is the grid, not the start.
 *
 * Line 4 is slow (100 s of plate time, with and without oil, is over twenty
 * minutes on a software GPU), so it runs only when asked, and it takes the grid: `--n=512` reads a 0.1 mm
 * cell, with the step shortened by the square of the cell so the layer takes
 * the same seventeen sub-steps a step it takes at 128 (under its ceiling of
 * 32; with the step left at 0.05 s a 512 grid asks for about 260 and the face
 * limiter, not the physics, shapes the ring: PLAN 47g-11). `--owed=fingers`
 * excuses it only while the cell is coarser than 0.1 mm, the size at which
 * the plan asks for the reading, and only while the ripple is still twice
 * the no-oil heap's; on a finer grid it must pass.
 *
 *   npm run layerpull
 *   npm run layerpull -- --fingers --owed=fingers            (128: owed)
 *   npm run layerpull -- --fingers --n=512                   (a Mac: must pass)
 *
 *   npm run layerpull -- --width --n=512 --owed=width       (a Mac: 256 against 512, 7 min)
 *   npm run layerpull -- --width --n=768 --owed=width       (a Mac: 384 against 768, 31 min)
 *
 * The `--fingers --n=512` line carries no `--owed`: a line that passes while owed fails
 * ("no longer owed"), and at 512 a miss is not excused either, so with the
 * id there neither outcome could print green.
 */
import { openLab } from './lab.mjs';

const IDS = ['fingers', 'width'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
/*
  A number argument is read strictly. The first draft fell back to the
  default on anything it could not read, so `--n 512` (a space, not `=`) or
  `--n=abc` ran the 128 grid and printed a green owed line for a reading that
  was never taken. Now a malformed or unknown argument is a FAIL before the
  lab opens.
*/
const badArgs = [];
const num = (key, fallback) => {
  const a = process.argv.slice(2).find((x) => x === `--${key}` || x.startsWith(`--${key}=`));
  if (!a) return fallback;
  const v = Number(a.slice(key.length + 3));
  if (a === `--${key}` || !Number.isFinite(v) || v <= 0) { badArgs.push(`${a} (write --${key}=<number>)`); return fallback; }
  return v;
};
for (const a of process.argv.slice(2)) {
  if (!(a === '--fingers' || a === '--width' || a.startsWith('--owed=') || a === '--n' || a.startsWith('--n=') || a === '--seconds' || a.startsWith('--seconds='))) badArgs.push(`${a} (not an argument of this check)`);
}
const FINGERS = process.argv.includes('--fingers');
const WIDTH = process.argv.includes('--width');

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
if (owed.has('fingers') && !FINGERS) check('--owed=fingers comes with --fingers', false, 'line 4 only runs with --fingers, so an owed id without it excuses nothing');
if (owed.has('width') && !WIDTH) check('--owed=width comes with --width', false, 'line 5 only runs with --width, so an owed id without it excuses nothing');
/** `excused`: what the line is owed for is absent, the only state an owed line is let off in (as in pourstreaks). */
const line = (id, name, ok, detail, excused) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!excused) return check(name, false, `${detail}; owed, but what it is owed for is here and it misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const N = 128;
const STEP = 0.05;
const R0 = 0.04;
const TIMES = [0.25, 0.5, 1, 2];
const DEPTH_MM = 0.5;
const THIN = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };
/*
  The heaped drop of lines 3, c3 and 4. R is the heap's radius as a share of
  the plate (8 mm on the 50 mm dish), OVER how much wider the oil is poured
  than the heap (see the header: at 1 the pull drags the foot and nothing
  thins), COVER the oil's coverage in full films, NOISE the heap's cell-by-cell
  roughness (a smooth start seeds nothing; 2% is what the strip was read with).
*/
const HEAP = { DISH: 0.05, DROP_MM: 0.05, FILM_MM: 0.002, R: 0.16, OVER: 1.15, COVER: 3, NOISE: 0.02 };
const HEAP_N = Math.round(num('n', 128));
const HEAP_SECONDS = 10;
const FINGER_SECONDS = num('seconds', 100);
/*
  Two limits on those arguments, both found by review. The layer caps one step
  at 0.1 s (stepCarrierWet), so a grid coarser than 128, whose scaled step
  would be longer than that, would run less time than the line prints. And a
  `--seconds` at or under the heap line's 10 s asks for a negative number of
  steps. Either is refused rather than run.
*/
if (!Number.isInteger(num('n', 128)) || HEAP_N < 128) badArgs.push(`--n=${num('n', 128)} (a whole number, 128 or more: the layer caps a step at 0.1 s, so a coarser grid's scaled step would not run its seconds)`);
if (FINGER_SECONDS <= HEAP_SECONDS) badArgs.push(`--seconds=${FINGER_SECONDS} (more than the heap line's ${HEAP_SECONDS} s)`);
if (WIDTH && (HEAP_N < 256 || HEAP_N % 2)) badArgs.push(`--width with --n=${HEAP_N} (an even number, 256 or more: line 5 also reads the grid of half as many cells, and that one may not be under 128)`);
const FINGER_BAR = 0.1;
/*
  Line 5's noise is laid on knots a fixed number of MILLIMETRES apart, so both
  grids start from the same liquid. WIDTH_HOLDS is a ratio either way: a width
  the grid sets moves by 2 when the cells are halved (measured 1.69 between
  0.195 and 0.098 mm, with noise laid per cell), and one the liquid sets by 1.
  WIDTH_RIM is how far out the rim may stand, in heap radii: it reads 18.5 mm
  at 100 s (2.3 radii), and past 2.5 the ring found is the wall's, not the drop's.
*/
const KNOTS_MM = 0.2;
const FINE_KNOTS_MM = 0.1;
const WIDTH_HOLDS = 1.25;
const WIDTH_GROWS = 2;
const WIDTH_RIM = 2.5;
const FINGER_CELL_MM = 0.1;
const FINGER_CELLS = 6;
const HEAP_MOVED = 0.001;

if (badArgs.length) {
  check('every argument is one this check reads', false, [...new Set(badArgs)].join('; '));
  console.log(`${passed}/${passed + failed}`);
  process.exit(1);
}
const { page, close } = await openLab();
try {
  const run = (mode, depth, times) => page.evaluate(async ([N, STEP, R0, THIN, mode, depth, times]) => {
    await lab.create(N, N);
    const params = mode === 'alcohol'
      ? { ...THIN, alcoholBurst: 1, magnetSeconds: STEP, layerDepth: depth }
      : { magnetSeconds: STEP, layerDepth: depth, surfactantFlow: 1 };
    lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
    lab.flush();
    await lab.step(1, params);
    const dyeSum = async () => {
      const d = await lab.solver().readField('dye', 'gpu');
      const n = Math.round(Math.sqrt(d.length / 4));
      let sum = 0;
      for (let i = 0; i < n * n; i++) sum += d[i * 4 + 3];
      return sum;
    };
    const dye0 = await dyeSum();
    if (mode === 'alcohol') {
      lab.addSpecies(0.5, 0.5, R0, 0.35, 'alcohol', false);
    } else {
      lab.solver().addMix(0.5, 0.5, R0, { soap: 6 });
    }
    let t = 0;
    const reads = [];
    for (const target of times) {
      const steps = Math.round((target - t) / STEP);
      await lab.step(steps, params);
      t += steps * STEP;
      const layer = await lab.solver().readLayer();
      const dye = await dyeSum();
      if (!layer) { reads.push({ t, layer: null, dye }); continue; }
      const { n, data } = layer;
      const bins = new Float64Array(n), counts = new Float64Array(n);
      let sumH = 0, moved = 0, hc = 0, hn = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const h = data[j * n + i];
        sumH += h;
        moved += Math.abs(h - 1);
        const dx = i + 0.5 - n / 2, dy = j + 0.5 - n / 2;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r <= 2) { hc += h; hn++; }
        const b = Math.floor(r);
        if (b < n) { bins[b] += h; counts[b]++; }
      }
      const prof = Array.from(bins, (s, k) => (counts[k] ? s / counts[k] : 1));
      reads.push({ t, n, meanH: sumH / (n * n), moved: moved / (n * n), hCentre: hc / hn, prof, dye });
    }
    return { dye0, reads };
  }, [N, STEP, R0, THIN, mode, depth, times]);

  const rim = (read) => {
    const p = read.prof, lim = Math.floor(read.n / 2) - 2;
    let k = 1;
    for (let i = 1; i < lim; i++) if (p[i] > p[k]) k = i;
    const a = p[k - 1], b = p[k], c = p[k + 1];
    const den = a - 2 * b + c;
    const off = den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) : 0;
    return { r: (k + 0.5 + off) / read.n, peak: b };
  };
  const thin = (read) => {
    const p = read.prof, lim = Math.floor(read.n / 2) - 2;
    let k = 0;
    for (let i = 1; i < lim; i++) if (p[i] < p[k]) k = i;
    return { r: (k + 0.5) / read.n, h: p[k] };
  };

  const offAlc = await run('alcohol', 0, [0.5]);
  const offSoap = await run('soap', 0, [0.5]);
  check('c1. Pool Depth 0: no layer is made for alcohol or soap',
    offAlc.reads[0].layer === null && offSoap.reads[0].layer === null,
    `alcohol readLayer ${offAlc.reads[0].layer === null ? 'null' : 'made'}; soap readLayer ${offSoap.reads[0].layer === null ? 'null' : 'made'}`);

  const evalMode = async (label, mode) => {
    const res = await run(mode, DEPTH_MM, TIMES);
    const last = res.reads[res.reads.length - 1];
    const worstH = Math.max(...res.reads.map((r) => Math.abs(r.meanH - 1)));
    const worstDye = Math.max(...res.reads.map((r) => Math.abs(r.dye / res.dye0 - 1)));
    const rims = res.reads.map(rim);
    const thins = res.reads.map(thin);
    const rA = rims[rims.length - 2].r, rB = rims[rims.length - 1].r;
    const tA = res.reads[res.reads.length - 2].t, tB = last.t;
    const expo = rA > 0 && rB > 0 ? Math.log(rB / rA) / Math.log(tB / tA) : NaN;
    const rimLast = rims[rims.length - 1], thinLast = thins[thins.length - 1];
    const keptOk = worstH <= 1e-5 && worstDye <= 1e-5 && last.moved >= 0.005;
    const shapeOk = last.hCentre <= 0.8 && rimLast.peak > 1 && rimLast.r > thinLast.r && rimLast.r >= R0 + 2 / N;
    const expoOk = rims.every((r, i) => i === 0 || r.r >= rims[i - 1].r) && expo >= 0.15 && expo <= 0.35;
    check(`${label}: water and dye kept within 1e-5`,
      keptOk,
      `mean H off 1 by ${worstH.toExponential(2)}; dye off by ${worstDye.toExponential(2)} (bars 1e-5); moved ${last.moved.toFixed(4)}`);
    check(`${label}: centre H falls >= 20% and rim > 1 ahead within 2 s`,
      shapeOk,
      `t ${last.t.toFixed(1)} s: centre H ${last.hCentre.toFixed(3)} (bar ≤ 0.8), min H ${thinLast.h.toFixed(3)} at r ${thinLast.r.toFixed(3)}, rim H ${rimLast.peak.toFixed(3)} at r ${rimLast.r.toFixed(3)} (bar > 1 at r ≥ ${(R0 + 2 / N).toFixed(3)})`);
    check(`${label}: front radius grows with exponent 0.15–0.35`,
      expoOk,
      `rim r ${rims.map((r) => r.r.toFixed(3)).join(' → ')} at ${res.reads.map((r) => r.t).join(', ')} s; d ln r / d ln t ${expo.toFixed(3)} from ${tA} to ${tB} s (bar 0.15–0.35; similarity 0.25)`);
  };

  await evalMode('1. alcohol', 'alcohol');
  await evalMode('2. soap', 'soap');

  /*
    One read of the heap: every ring of one cell's width from half the heap's
    radius to near the wall, as its mean depth and its ripple. The ripple is
    the ring's depth sampled round the circle (bilinear, four samples a cell
    at the widest ring) and taken apart into modes: 6 and up, since the lower
    ones are the drop sitting off centre or the square plate; not the
    multiples of 4, which a square grid makes of any round front by itself;
    and none shorter than four cells crest to crest, which a grid cannot
    carry as a shape. What is left, as an rms over the ring's own mean, is
    the measure the plan's CPU studies used (bar 0.1), so the numbers compare.
    The multiples of 4 are not thrown away unseen: their rms is returned as
    `grid` and printed beside the ripple, so a finger that happens to come at
    20 or 24 round the ring shows in the line instead of vanishing from it.
  */
  const heap = (cover, times, { cells = HEAP_N, stepOf = cells, knotsMm = 0, wideCells = 4 } = {}) => page.evaluate(async ([n, step, H, cover, times, knotsMm, wideCells]) => {
    await lab.create(n, n, true, H.DISH);
    const params = { magnetSeconds: step, layerDepth: H.DROP_MM };
    lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
    lab.flush();
    await lab.step(1, params);
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    const film = H.FILM_MM / H.DROP_MM;
    // Per cell (lines 3 and 4), or on knots fixed in millimetres and read between them (line 5), which is one field whatever the grid.
    let noise = rnd;
    if (knotsMm > 0) {
      const K = Math.ceil((1000 * H.DISH) / knotsMm) + 2;
      const knots = Float64Array.from({ length: K * K }, rnd);
      noise = (x, y) => {
        const u = (x * 1000 * H.DISH) / knotsMm, v = (y * 1000 * H.DISH) / knotsMm;
        const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
        return (knots[j * K + i] * (1 - a) + knots[j * K + i + 1] * a) * (1 - b) + (knots[(j + 1) * K + i] * (1 - a) + knots[(j + 1) * K + i + 1] * a) * b;
      };
    }
    lab.solver().setLayer((x, y) => {
      const r = Math.hypot(x - 0.5, y - 0.5) / H.R;
      return (film + (1 - film) * Math.max(0, 1 - r * r)) * (1 + H.NOISE * 2 * noise(x, y));
    }, H.DROP_MM);
    if (cover > 0) lab.solver().pourOilSpread(0.5, 0.5, H.R * H.OVER, undefined, cover);
    const ringAt = (data, rc) => {
      const M = Math.max(512, 2 ** Math.ceil(Math.log2(8 * Math.PI * rc)));
      const v = new Float64Array(M);
      let mean = 0;
      for (let k = 0; k < M; k++) {
        const a = (2 * Math.PI * k) / M;
        const x = n / 2 + rc * Math.cos(a) - 0.5, y = n / 2 + rc * Math.sin(a) - 0.5;
        const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
        const at = (ii, jj) => data[Math.min(n - 1, Math.max(0, jj)) * n + Math.min(n - 1, Math.max(0, ii))];
        v[k] = (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
        mean += v[k];
      }
      mean /= M;
      let pow = 0, powM = 0, wide = 0, wideM = 0, grid = 0, top = 0, topM = 0;
      const mMax = Math.floor((Math.PI * rc) / 2);
      // One turn of the cosine, looked up (sin a = cos(a − a quarter turn)): a 768 grid has some ten million of these a ring.
      const cos = Float64Array.from({ length: M }, (_, k) => Math.cos((2 * Math.PI * k) / M));
      for (let m = 6; m <= mMax; m++) {
        let re = 0, im = 0;
        for (let k = 0; k < M; k++) { const q = (m * k) % M; re += v[k] * cos[q]; im += v[k] * cos[(q + M - M / 4) % M]; }
        const amp = (2 * Math.hypot(re, im)) / M / Math.max(mean, 1e-9);
        if (m % 4 === 0) { grid += (amp * amp) / 2; continue; }
        pow += (amp * amp) / 2;
        powM += (m * amp * amp) / 2;
        // The same two sums over crests `wideCells` or more apart, the band two grids of different cell can both hold (line 5).
        if (m * wideCells <= 2 * Math.PI * rc) { wide += (amp * amp) / 2; wideM += (m * amp * amp) / 2; }
        if (amp > top) { top = amp; topM = m; }
      }
      return { rc, mean, ripple: Math.sqrt(pow), grid: Math.sqrt(grid), topM, pow, powM, wide, wideM };
    };
    const read = async (t) => {
      const layer = await lab.solver().readLayer();
      if (!layer) return { t, layer: null };
      let sum = 0;
      for (let k = 0; k < n * n; k++) sum += layer.data[k];
      const rings = [];
      for (let rc = 0.5 * H.R * n; rc < 0.45 * n; rc += 1) rings.push(ringAt(layer.data, rc));
      return { t, sum, rings };
    };
    const reads = [await read(0)];
    let t = 0;
    for (const target of times) {
      // In runs of 200, not one call: at 512 the 100 s are 28,800 steps, and one call that long gives the page no turn until it ends.
      const steps = Math.round((target - t) / step);
      for (let left = steps; left > 0; left -= 200) await lab.step(Math.min(200, left), params);
      t += steps * step;
      reads.push(await read(t));
    }
    return reads;
  }, [cells, STEP * (128 / stepOf) ** 2, HEAP, cover, times, knotsMm, wideCells]);

  const cellMm = (1000 * HEAP.DISH) / HEAP_N;
  const edgeMm = 1000 * HEAP.DISH * HEAP.R;
  const filmH = HEAP.FILM_MM / HEAP.DROP_MM;
  /*
    The shape of one read, in units of the film's depth: the thinnest ring
    past the heap's edge, the highest ring past THAT (the rim, which is ahead
    of the thinned band; without "past that" the drop's own foot, which is
    thicker than any rim, is what a maximum finds), and the worst ripple on
    the rings from the heap's edge out to the rim. That stretch takes in the
    drop's advancing foot as well as the thinned film, on purpose: the
    experiments' fingers grow at the drop's front, where it meets the film it
    has thinned. So that a foot rippling for a reason of its own cannot count,
    line 4 reads the no-oil heap over the same rings at the same time and asks
    for twice its ripple.
  */
  const shape = (read, to = null, cells = HEAP_N) => {
    const cellMm = (1000 * HEAP.DISH) / cells;
    const edge = HEAP.R * cells;
    const out = read.rings.filter((q) => q.rc > edge);
    const thinnest = out.reduce((a, q) => (q.mean < a.mean ? q : a));
    const ahead = out.filter((q) => q.rc > thinnest.rc);
    const rimRing = ahead.length ? ahead.reduce((a, q) => (q.mean > a.mean ? q : a)) : thinnest;
    const band = out.filter((q) => q.rc <= (to ?? rimRing.rc));
    const worst = (band.length ? band : out).reduce((a, q) => (q.ripple > a.ripple ? q : a));
    return { thin: thinnest.mean / filmH, thinRc: thinnest.rc, thinMm: thinnest.rc * cellMm, rim: rimRing.mean / filmH, rimRc: rimRing.rc, rimMm: rimRing.rc * cellMm, ripple: worst.ripple, grid: worst.grid, rippleMm: worst.rc * cellMm, topM: worst.topM, spacingMm: worst.topM ? (2 * Math.PI * worst.rc * cellMm) / worst.topM : 0 };
  };
  const said = (s) => `film ahead ${s.thin.toFixed(3)} of its depth at ${s.thinMm.toFixed(1)} mm, rim ${s.rim.toFixed(2)} at ${s.rimMm.toFixed(1)} mm`;

  const times = FINGERS ? [HEAP_SECONDS, FINGER_SECONDS] : [HEAP_SECONDS];
  const oiled = await heap(HEAP.COVER, times);
  const bare = await heap(0, times);
  const made = oiled.every((r) => r.rings) && bare.every((r) => r.rings);
  const finite = made && [...oiled, ...bare].every((r) => Number.isFinite(r.sum) && r.rings.every((q) => Number.isFinite(q.mean) && Number.isFinite(q.ripple)));
  if (!made || !finite) {
    check('3. heap: the heaped drop has a layer to read', false, made ? 'a ring of the layer read as not a number' : 'readLayer gave nothing for the heap');
  } else {
    const at10 = shape(oiled[1]);
    const off = (run) => Math.max(...run.map((r) => Math.abs(r.sum / run[0].sum - 1)));
    const kept = Math.max(off(oiled), off(bare));
    /*
      "Just ahead of the drop" is a bar, not a word in the name: the first
      draft asked only that the rim be past the thin ring, which the way the
      rim is found makes true of any profile. The thin ring has to lie within
      half a heap radius of the heap's edge and the rim within one radius
      (measured: 1.1 mm and 3.4 mm past an edge at 8 mm), so a dip or a bump
      out by the wall is not this shape.
    */
    const near = at10.thinMm <= edgeMm * 1.5 && at10.rimMm > at10.thinMm && at10.rimMm <= edgeMm * 2;
    check(`3. heap: the film just ahead of an oil-laden drop thins under 0.8 and a rim over 1.2 stands ahead of it within ${HEAP_SECONDS} s`,
      kept <= 1e-5 && at10.thin <= 0.8 && at10.rim >= 1.2 && near,
      `${HEAP_N} cells of ${cellMm.toFixed(3)} mm, t ${oiled[1].t.toFixed(1)} s: ${said(at10)} (bars ≤ 0.8 within ${(edgeMm * 1.5).toFixed(0)} mm, ≥ 1.2 past it within ${(edgeMm * 2).toFixed(0)} mm; the heap's edge is at ${edgeMm.toFixed(0)} mm); water off by ${kept.toExponential(2)} with and without oil (bar 1e-5)`);
    /*
      The control is read where the oil made its shape, not where the control's
      own profile happens to be lowest. The first draft looked for the bare
      heap's thinnest ring (noise, out at 16 mm) and a rim past that, so a bare
      heap that grew the same rim at 11 mm would have passed it. Every ring
      from the oiled run's thin ring to its rim has to stay at the film's
      depth, and the bare heap has to have moved at all (its foot relaxes
      under its weight), or a layer that never stepped would pass by standing
      still.
    */
    const between = bare[1].rings.filter((q) => q.rc >= at10.thinRc && q.rc <= at10.rimRc).map((q) => q.mean / filmH);
    const lo = Math.min(...between), hi = Math.max(...between);
    const moved = Math.max(...bare[1].rings.map((q, k) => Math.abs(q.mean - bare[0].rings[k].mean) / filmH));
    check('c3. no oil: the same heap leaves the film at its depth where the oil thinned and heaped it',
      between.length > 0 && lo >= 0.95 && hi <= 1.05 && moved >= HEAP_MOVED,
      `t ${bare[1].t.toFixed(1)} s, the ${between.length} rings from ${at10.thinMm.toFixed(1)} to ${at10.rimMm.toFixed(1)} mm: ${lo.toFixed(3)} to ${hi.toFixed(3)} of the film's depth (bars ≥ 0.95, ≤ 1.05); the heap itself moved by ${moved.toFixed(3)} of the film's depth at its most (bar ≥ ${HEAP_MOVED}: the layer stepped)`);
    if (FINGERS) {
      /*
        Line 4. Three bars, each one a way the first draft could pass or be
        excused on nothing. The ripple reaches the plan's 0.1. Its strongest
        mode is six cells or more crest to crest: the measure itself drops
        anything under four cells, so "four or more" could never fail, and
        four to six cells is where the CPU strip's ripple sat on both of its
        grids, the grid's own spacing and not the liquid's. And it is twice
        the no-oil heap's ripple over the same rings at the same time
        (measured 0.0156 against 0.0055), which holds even while the line is
        owed: an owed line is excused for the grid being coarse, not for the
        instability being absent.
      */
      const start = shape(oiled[0]), end = shape(oiled[2]);
      const ctl = shape(bare[2], end.rimRc);
      const cells = end.spacingMm / cellMm;
      const grows = end.ripple >= 2 * ctl.ripple;
      line('fingers', `4. fingers: the rings from the drop's edge to the rim ripple by ${FINGER_BAR} of their depth, ${FINGER_CELLS} cells or more crest to crest, by ${FINGER_SECONDS} s`,
        end.ripple >= FINGER_BAR && cells >= FINGER_CELLS && grows,
        `ripple ${start.ripple.toFixed(4)} at the start, ${at10.ripple.toFixed(4)} at ${HEAP_SECONDS} s, ${end.ripple.toFixed(4)} at ${oiled[2].t.toFixed(0)} s on the ring at ${end.rippleMm.toFixed(1)} mm (bar ≥ ${FINGER_BAR}); with no oil ${ctl.ripple.toFixed(4)} over the same rings (bar: twice it, ${grows ? 'met' : 'MISSED'}); strongest mode ${end.topM} round the ring, ${end.spacingMm.toFixed(2)} mm crest to crest, ${cells.toFixed(1)} cells of ${cellMm.toFixed(3)} mm (bar ≥ ${FINGER_CELLS} cells); the grid's own modes (multiples of 4) ${end.grid.toFixed(4)}; ${said(end)}`,
        cellMm > FINGER_CELL_MM && grows);
    }
  }
  /*
    Line 5 (PLAN 47g-18): the width of a finger is the liquid's, not the
    grid's. Line 4 asks for six cells or more crest to crest, and the runs at
    0.195 and 0.098 mm both cleared that (13 and 16 cells) while the spacing
    went from 2.58 to 1.53 mm, so cells cannot say it; only millimetres on two
    grids can.

    The width is the mean wavenumber of the ripple, weighted by its power over
    every ring from the drop's edge out to one radius, the nearest rim of the
    three runs, turned into millimetres. One radius for all, because a mode
    that keeps its count round the ring is wider the further out it is read,
    and a rim that moved would move the width by itself. The strongest single
    mode is printed and not held to the bar: it is one draw from a broad
    spectrum, and two draws from the SAME spectrum differ by over 1.25 about a
    third of the time (a spread of 0.3 of its centre), so a width the liquid
    sets would go on missing by luck.

    The ways this could pass, or be excused, on nothing:

    - The grids start from one field of noise, so a ripple that never grew
      would keep that field's spacing and "hold". Every run has to grow to
      twice its start over the same rings, and to twice what the no-oil heap
      on its own grid shows.
    - Noise that grows by the same amount at every width also keeps the
      field's spacing, so the finer grid is run again from knots half as far
      apart: a width that follows the knots is the noise's. The knots are fine
      ones, 0.2 and 0.1 mm, because noise read between knots is already weak
      well above their spacing (from 0.4 mm knots a 1 mm wave starts with a
      third of a long wave's power, and a 0.8 mm finger set by the liquid
      would have read 1.35 times apart).
    - A wavy foot, all of it in the lowest modes counted, reads the same on
      any grid. So the width has to be under half that of the lowest mode
      counted (six round the drop's edge).
    - The coarse grid takes the fine grid's step, or what moved could be the
      step's and not the cell's (its own would be four times as long).
    - It is owed for the grid setting the width, so it is excused only while
      the finer grid's fingers are the narrower ones by more than the bar.

    Each grid counts crests down to four of its own cells. That is left in,
    because a finger that shrank below the coarse grid's reach is the very
    fault this looks for, and the width over the band both grids hold is
    printed beside it, so a miss can be told from the cut's own effect (under
    1.05 for a finger of a millimetre, up to 1.2 at 0.6 mm).
  */
  if (WIDTH) {
    const half = HEAP_N / 2;
    const to = [FINGER_SECONDS];
    const mmOf = (cells) => (1000 * HEAP.DISH) / cells;
    const asked = [[half, KNOTS_MM], [HEAP_N, KNOTS_MM], [HEAP_N, FINE_KNOTS_MM]];
    const with5 = (cells, knotsMm) => ({ cells, knotsMm, stepOf: HEAP_N, wideCells: (4 * cells) / half });
    const runs = [];
    for (const [cells, knots] of asked) runs.push({ cells, name: `${cells} cells of ${mmOf(cells).toFixed(3)} mm, noise on ${knots} mm knots`, reads: await heap(HEAP.COVER, to, with5(cells, knots)) });
    const still = { [half]: await heap(0, to, with5(half, KNOTS_MM)), [HEAP_N]: await heap(0, to, with5(HEAP_N, KNOTS_MM)) };
    const sound = (reads) => reads.every((q) => q.rings && Number.isFinite(q.sum) && q.rings.every((g) => Number.isFinite(g.mean) && Number.isFinite(g.pow)));
    const bad = [...runs.map((q) => [q.name, q.reads]), ...Object.entries(still).map(([cells, reads]) => [`${cells} cells, no oil`, reads])].filter(([, reads]) => !sound(reads));
    if (bad.length) {
      check('5. width: every run has a layer to read', false, bad.map(([name]) => name).join('; '));
    } else {
      const toMm = Math.min(...runs.map((q) => shape(q.reads[1], null, q.cells).rimMm));
      const width = (read, cells, p, m) => {
        // Σ power over Σ power × wavenumber, each ring's mode m being m / (2π r) crests a millimetre.
        const band = read.rings.filter((q) => q.rc > HEAP.R * cells && q.rc * mmOf(cells) <= toMm);
        const k = band.reduce((a, q) => a + q[m] / (2 * Math.PI * q.rc * mmOf(cells)), 0);
        return k > 0 ? band.reduce((a, q) => a + q[p], 0) / k : 0;
      };
      for (const q of runs) {
        const upTo = toMm / mmOf(q.cells);
        q.rimMm = shape(q.reads[1], null, q.cells).rimMm;
        q.start = shape(q.reads[0], upTo, q.cells);
        q.end = shape(q.reads[1], upTo, q.cells);
        q.bare = shape(still[q.cells][1], upTo, q.cells).ripple;
        [q.was, q.is] = q.reads.map((read) => width(read, q.cells, 'pow', 'powM'));
        q.wide = width(q.reads[1], q.cells, 'wide', 'wideM');
        console.log(`      ${q.name}: ripple ${q.start.ripple.toFixed(4)} → ${q.end.ripple.toFixed(4)} (no oil ${q.bare.toFixed(4)}), width ${q.was.toFixed(2)} → ${q.is.toFixed(2)} mm (${q.wide.toFixed(2)} over crests ${(4 * mmOf(half)).toFixed(2)} mm or more apart), strongest ${q.end.spacingMm.toFixed(2)} mm (mode ${q.end.topM} at ${q.end.rippleMm.toFixed(1)} mm); ${said(shape(q.reads[1], null, q.cells))}`);
      }
      const [coarse, fine, other] = runs;
      const apart = (a, b) => (a > 0 && b > 0 ? Math.max(a / b, b / a) : Infinity);
      const grid = apart(coarse.is, fine.is), seed = apart(other.is, fine.is);
      const grew = runs.every((q) => q.end.ripple >= WIDTH_GROWS * q.start.ripple && q.end.ripple >= WIDTH_GROWS * q.bare);
      const lowMm = (2 * Math.PI * edgeMm) / 6;
      const finger = runs.every((q) => q.is > 0 && q.is <= lowMm / 2) && runs.every((q) => q.rimMm <= WIDTH_RIM * edgeMm);
      line('width', '5. width: a finger is as wide in millimetres when the cells are halved, and when the noise it grew from is',
        grew && finger && grid <= WIDTH_HOLDS && seed <= WIDTH_HOLDS,
        `t ${FINGER_SECONDS} s, rings from ${edgeMm.toFixed(0)} to ${toMm.toFixed(1)} mm: cells halved, the width goes ${coarse.is.toFixed(2)} → ${fine.is.toFixed(2)} mm, ${grid.toFixed(2)} times apart (${apart(coarse.wide, fine.wide).toFixed(2)} over the band both hold); knots halved, ${fine.is.toFixed(2)} → ${other.is.toFixed(2)} mm, ${seed.toFixed(2)} times (bar ≤ ${WIDTH_HOLDS} each); the ripple is ${runs.map((q) => (q.end.ripple / q.start.ripple).toFixed(1)).join(', ')} times its start and ${runs.map((q) => (q.end.ripple / q.bare).toFixed(1)).join(', ')} times the no-oil heap's (bar ≥ ${WIDTH_GROWS} each); every width under ${(lowMm / 2).toFixed(1)} mm and rim within ${(WIDTH_RIM * edgeMm).toFixed(0)} mm: ${finger ? 'met' : 'MISSED'}`,
        grew && finger && coarse.is / fine.is > WIDTH_HOLDS);
    }
  }
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
