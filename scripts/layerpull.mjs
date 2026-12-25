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
 *   c3. no oil    The same heap with no oil on it: the film ahead keeps its
 *                 depth within 5%.
 *   4.  fingers   (`--fingers` only) by 100 s the thinned band's ring ripples
 *                 by 0.1 of its own depth at a spacing of four cells or more.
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
 *   0.17 at 200 s) at 1.1–1.7 mm, four to six of ITS cells whatever the cell
 *   (0.39 and 0.20 mm), with weight four times up or down and with the
 *   surface's curvature switched off. So the instability is in the layer's
 *   equations, and nothing in them picks its spacing: the cut-off is under
 *   the cell. That is why line 4 is owed for the grid and not for a kernel.
 *
 * Line 4 is slow (100 s of plate time is eleven minutes on a software GPU),
 * so it runs only when asked, and it takes the grid: `--n=512` reads a 0.1 mm
 * cell, with the step shortened by the square of the cell so the layer takes
 * the same seventeen sub-steps a step it takes at 128 (under its ceiling of
 * 32; with the step left at 0.05 s a 512 grid asks for about 260 and the face
 * limiter, not the physics, shapes the ring: PLAN 47g-11). `--owed=fingers`
 * excuses it only while the cell is coarser than 0.1 mm, the size at which
 * the plan asks for the reading; on a finer grid it must pass.
 *
 *   npm run layerpull
 *   npm run layerpull -- --fingers --owed=fingers            (128: owed)
 *   npm run layerpull -- --fingers --n=512 --owed=fingers    (a Mac: must pass)
 */
import { openLab } from './lab.mjs';

const IDS = ['fingers'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const num = (key, fallback) => {
  const a = process.argv.find((x) => x.startsWith(`--${key}=`));
  const v = a ? Number(a.slice(key.length + 3)) : NaN;
  return Number.isFinite(v) && v > 0 ? v : fallback;
};
const FINGERS = process.argv.includes('--fingers');

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
if (owed.has('fingers') && !FINGERS) check('--owed=fingers comes with --fingers', false, 'line 4 only runs with --fingers, so an owed id without it excuses nothing');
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
const HEAP_STEP = STEP * (128 / HEAP_N) ** 2;
const HEAP_SECONDS = 10;
const FINGER_SECONDS = num('seconds', 100);
const FINGER_BAR = 0.1;
const FINGER_CELL_MM = 0.1;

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
  */
  const heap = (cover, times) => page.evaluate(async ([n, step, H, cover, times]) => {
    await lab.create(n, n, true, H.DISH);
    const params = { magnetSeconds: step, layerDepth: H.DROP_MM };
    lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
    lab.flush();
    await lab.step(1, params);
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    const film = H.FILM_MM / H.DROP_MM;
    lab.solver().setLayer((x, y) => {
      const r = Math.hypot(x - 0.5, y - 0.5) / H.R;
      return (film + (1 - film) * Math.max(0, 1 - r * r)) * (1 + H.NOISE * 2 * rnd());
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
      let pow = 0, top = 0, topM = 0;
      const mMax = Math.floor((Math.PI * rc) / 2);
      for (let m = 6; m <= mMax; m++) {
        if (m % 4 === 0) continue;
        let re = 0, im = 0;
        for (let k = 0; k < M; k++) { const a = (2 * Math.PI * m * k) / M; re += v[k] * Math.cos(a); im += v[k] * Math.sin(a); }
        const amp = (2 * Math.hypot(re, im)) / M / Math.max(mean, 1e-9);
        pow += (amp * amp) / 2;
        if (amp > top) { top = amp; topM = m; }
      }
      return { rc, mean, ripple: Math.sqrt(pow), topM };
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
      const steps = Math.round((target - t) / step);
      await lab.step(steps, params);
      t += steps * step;
      reads.push(await read(t));
    }
    return reads;
  }, [HEAP_N, HEAP_STEP, HEAP, cover, times]);

  const cellMm = (1000 * HEAP.DISH) / HEAP_N;
  const edge = HEAP.R * HEAP_N;
  const filmH = HEAP.FILM_MM / HEAP.DROP_MM;
  /*
    The shape of one read, in units of the film's depth: the thinnest ring
    past the heap's edge, the highest ring past THAT (the rim, which is ahead
    of the thinned band; without "past that" the drop's own foot, which is
    thicker than any rim, is what a maximum finds), and the worst ripple on
    the rings from the heap's edge out to the rim.
  */
  const shape = (read) => {
    const out = read.rings.filter((q) => q.rc > edge);
    const thinnest = out.reduce((a, q) => (q.mean < a.mean ? q : a));
    const ahead = out.filter((q) => q.rc > thinnest.rc);
    const rimRing = ahead.length ? ahead.reduce((a, q) => (q.mean > a.mean ? q : a)) : thinnest;
    const band = out.filter((q) => q.rc <= rimRing.rc);
    const worst = (band.length ? band : out).reduce((a, q) => (q.ripple > a.ripple ? q : a));
    return { thin: thinnest.mean / filmH, thinMm: thinnest.rc * cellMm, rim: rimRing.mean / filmH, rimMm: rimRing.rc * cellMm, ripple: worst.ripple, rippleMm: worst.rc * cellMm, topM: worst.topM, spacingMm: worst.topM ? (2 * Math.PI * worst.rc * cellMm) / worst.topM : 0 };
  };
  const said = (s) => `film ahead ${s.thin.toFixed(3)} of its depth at ${s.thinMm.toFixed(1)} mm, rim ${s.rim.toFixed(2)} at ${s.rimMm.toFixed(1)} mm`;

  const oiled = await heap(HEAP.COVER, FINGERS ? [HEAP_SECONDS, FINGER_SECONDS] : [HEAP_SECONDS]);
  const bare = await heap(0, [HEAP_SECONDS]);
  const made = oiled.every((r) => r.rings) && bare.every((r) => r.rings);
  if (!made) {
    check('3. heap: the heaped drop has a layer to read', false, 'readLayer gave nothing for the heap');
  } else {
    const at10 = shape(oiled[1]), bare10 = shape(bare[1]);
    const kept = Math.max(...oiled.map((r) => Math.abs(r.sum / oiled[0].sum - 1)));
    check(`3. heap: the film ahead of an oil-laden drop thins under 0.8 and a rim over 1.2 stands ahead of it within ${HEAP_SECONDS} s`,
      kept <= 1e-5 && at10.thin <= 0.8 && at10.rim >= 1.2 && at10.rimMm > at10.thinMm,
      `${HEAP_N} cells of ${cellMm.toFixed(3)} mm, t ${oiled[1].t.toFixed(1)} s: ${said(at10)} (bars ≤ 0.8, ≥ 1.2, rim past the thin ring); water off by ${kept.toExponential(2)} (bar 1e-5)`);
    check('c3. no oil: the same heap leaves the film ahead at its depth',
      bare10.thin >= 0.95 && bare10.rim <= 1.05,
      `t ${bare[1].t.toFixed(1)} s: ${said(bare10)} (bars ≥ 0.95, ≤ 1.05)`);
    if (FINGERS) {
      const start = shape(oiled[0]), end = shape(oiled[2]);
      line('fingers', `4. fingers: the thinned band's ring ripples by ${FINGER_BAR} of its depth at four cells or more by ${FINGER_SECONDS} s`,
        end.ripple >= FINGER_BAR && end.spacingMm >= 4 * cellMm,
        `ripple ${start.ripple.toFixed(4)} at the start, ${at10.ripple.toFixed(4)} at ${HEAP_SECONDS} s, ${end.ripple.toFixed(4)} at ${oiled[2].t.toFixed(0)} s on the ring at ${end.rippleMm.toFixed(1)} mm (bar ≥ ${FINGER_BAR}); strongest mode ${end.topM} round the ring, ${end.spacingMm.toFixed(2)} mm crest to crest, ${(end.spacingMm / cellMm).toFixed(1)} cells of ${cellMm.toFixed(3)} mm (bar ≥ 4 cells); ${said(end)}`,
        cellMm > FINGER_CELL_MM);
    }
  }
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
