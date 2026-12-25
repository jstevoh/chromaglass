#!/usr/bin/env node
/**
 * Lava Lamp's wax boundary carries a sawtooth on the solver grid (PLAN 34a-9f).
 *
 *   npm run lavasaw
 *
 * Reported (768² Hymn to the Dawn film, 2026-12-09): the dark inner rim of
 * every blob and tendril showed teeth about 10 px apart at 1080p (clear at
 * 2:23). Not the seed: an artefact of the interface on the solver grid.
 *
 * How this measures edge roughness (printed on every run):
 *   1. Extract the c = 0.5 contour of the solver's `mix` oil field inside
 *      r <= 0.46 (away from the bottle rim, so wall contact is not counted as
 *      teeth) using marching squares with linear interpolation along each
 *      crossed grid edge.
 *   2. Chain segments into ordered contours (closed loops and open arcs),
 *      drop fragments shorter than 32 segments, and resample each contour at
 *      uniform arc-length spacing ds = 1.0 cell.
 *   3. Smooth each resampled contour with a Savitzky-Golay degree-2/3 local
 *      quadratic filter (half-window W = 6 cells, 13-cell span). Unlike a
 *      Gaussian blur, a quadratic fit preserves smooth circular curvature
 *      without shrinking the blob; high-frequency teeth (wavelength ~2-10
 *      cells) pass straight into the residual.
 *   4. Project the residual (p - p_smooth) onto the smoothed local unit normal
 *      n (from the Savitzky-Golay degree-1/3 derivative) to get signed normal
 *      tooth height r_k in cells.
 *   5. Aggregate across all contour vertices from all reading frames (t >= 5 s):
 *      - `rms`: sqrt(mean(r_k^2)) in cells (the primary roughness metric)
 *      - `p95`: 95th percentile of |r_k| in cells
 *      - `turnDeg`: RMS high-frequency turning angle per cell (degrees)
 *      - `toothCells`: dominant wavelength in [2.5, 16] cells from the DFT of
 *        r_k over closed loops (weighted by loop length)
 *      - `width1090`: median 10-90% oil edge width in cells along each
 *        crossing's local normal (guards against fixing teeth with a blur)
 *      - `discOil`: sum of c inside the dish (guards against losing wax)
 *      - `round`: area-weighted 4*pi*A/P^2 (as in lavaround.mjs)
 *
 * Known-answer controls run first in Node on synthetic 256² fields:
 *   - smooth disc (R = 28 cells, tanh width 1.2 cells): must read rms < 0.02
 *   - sawtooth disc (R = 28 + 0.5 sin(35 theta), ~5.0-cell teeth): must read
 *     rms >= 0.25 and dominant tooth period in [4.2, 5.8] cells
 *
 * Environment overrides for exploration (defaults pin the check):
 *   LAVASAW_N (default 512), LAVASAW_RATE (default 60),
 *   LAVASAW_SECONDS (default 20), LAVASAW_EVERY (default 5),
 *   LAVASAW_MEASURE_ONLY=1 (print numbers and exit 0 without enforcing the bar).
 */
import { openLab } from './lab.mjs';

const N = Number(process.env.LAVASAW_N || 512);
const RATE = Number(process.env.LAVASAW_RATE || 60);
const SECONDS = Number(process.env.LAVASAW_SECONDS || 20);
const EVERY = Number(process.env.LAVASAW_EVERY || 5);
const MEASURE_ONLY = process.env.LAVASAW_MEASURE_ONLY === '1';

// Bar set from origin/main baseline (updated once baseline is printed).
const MAX_RMS = Number(process.env.LAVASAW_MAX_RMS || 0.04);
const MAX_WIDTH_RATIO = 1.35;
const MAX_OIL_LOST = 0.001;

const HALF_WIN = 6;
const MIN_LOOP = 32;
const DISH_CUT = 0.46;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** Savitzky-Golay weights for degree-2/3 smoothing and degree-1/3 derivative on [-w..w]. */
function sgWeights(w) {
  const n = 2 * w + 1;
  let s2 = 0, s4 = 0;
  for (let t = -w; t <= w; t++) { s2 += t * t; s4 += t * t * t * t; }
  const denom = n * s4 - s2 * s2;
  const smooth = new Float64Array(n);
  const deriv = new Float64Array(n);
  // Cubic derivative weights: p'(0) = ( (S4*t - S2*t^3) ) / (S2*S6 - S4^2)... wait:
  // For odd terms b*t + d*t^3, S2*b + S4*d = sum(t*y), S4*b + S6*d = sum(t^3*y).
  let s6 = 0;
  for (let t = -w; t <= w; t++) s6 += t ** 6;
  const dDenom = s2 * s6 - s4 * s4;
  for (let t = -w; t <= w; t++) {
    smooth[t + w] = (s4 - s2 * t * t) / denom;
    deriv[t + w] = (s6 * t - s4 * t * t * t) / dDenom;
  }
  return { smooth, deriv };
}

const SG = sgWeights(HALF_WIN);

/** Chain marching-squares segments (keyed by quantized edge id) into ordered polylines. */
function extractContours(field, m, level = 0.5, cutR = DISH_CUT) {
  const at = (i, j) => field[j * m + i];
  const interp = (v0, v1) => {
    const d = v1 - v0;
    if (Math.abs(d) < 1e-12) return 0.5;
    return Math.max(0, Math.min(1, (level - v0) / d));
  };
  // Horizontal edge (i, j) connects (i, j) to (i+1, j); vertical edge connects (i, j) to (i, j+1).
  const hKey = (i, j) => j * (m + 1) + i;
  const vKey = (i, j) => (m + 1) * (m + 1) + j * (m + 1) + i;
  const pts = new Map();
  const adj = new Map();
  const addEdge = (k1, p1, k2, p2) => {
    if (k1 === k2) return;
    if (!pts.has(k1)) pts.set(k1, p1);
    if (!pts.has(k2)) pts.set(k2, p2);
    let a1 = adj.get(k1); if (!a1) adj.set(k1, a1 = []); a1.push(k2);
    let a2 = adj.get(k2); if (!a2) adj.set(k2, a2 = []); a2.push(k1);
  };
  const cx = m * 0.5 - 0.5, cy = m * 0.5 - 0.5, rMax = cutR * m;
  for (let j = 0; j < m - 1; j++) {
    for (let i = 0; i < m - 1; i++) {
      if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) > rMax) continue;
      const v00 = at(i, j), v10 = at(i + 1, j), v11 = at(i + 1, j + 1), v01 = at(i, j + 1);
      const mask = (v00 > level ? 1 : 0) | (v10 > level ? 2 : 0) | (v11 > level ? 4 : 0) | (v01 > level ? 8 : 0);
      if (mask === 0 || mask === 15) continue;
      // Edge indices: 0=bottom(v00-v10), 1=right(v10-v11), 2=top(v01-v11), 3=left(v00-v01)
      const e = (id) => {
        if (id === 0) return [hKey(i, j), [i + interp(v00, v10), j]];
        if (id === 1) return [vKey(i + 1, j), [i + 1, j + interp(v10, v11)]];
        if (id === 2) return [hKey(i, j + 1), [i + interp(v01, v11), j + 1]];
        return [vKey(i, j), [i, j + interp(v00, v01)]];
      };
      const pair = (a, b) => { const [ka, pa] = e(a), [kb, pb] = e(b); addEdge(ka, pa, kb, pb); };
      const mid = 0.25 * (v00 + v10 + v11 + v01) > level;
      switch (mask) {
        case 1: case 14: pair(3, 0); break;
        case 2: case 13: pair(0, 1); break;
        case 3: case 12: pair(3, 1); break;
        case 4: case 11: pair(1, 2); break;
        case 5: if (mid) { pair(3, 2); pair(0, 1); } else { pair(3, 0); pair(1, 2); } break;
        case 6: case 9: pair(0, 2); break;
        case 7: case 8: pair(3, 2); break;
        case 10: if (mid) { pair(3, 0); pair(1, 2); } else { pair(3, 2); pair(0, 1); } break;
      }
    }
  }
  const visited = new Set();
  const edgeId = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const walk = (start, next) => {
    const line = [pts.get(start)];
    let prev = start, cur = next;
    visited.add(edgeId(prev, cur));
    for (;;) {
      line.push(pts.get(cur));
      if (cur === start) return { points: line.slice(0, -1), closed: true };
      const nbrs = adj.get(cur);
      if (!nbrs || nbrs.length < 2) return { points: line, closed: false };
      let pick = -1;
      for (const cand of nbrs) {
        if (!visited.has(edgeId(cur, cand))) { pick = cand; break; }
      }
      if (pick < 0) return { points: line, closed: false };
      prev = cur; cur = pick;
      visited.add(edgeId(prev, cur));
    }
  };
  const contours = [];
  // Open endpoints first so open arcs are traced whole.
  for (const [k, nbrs] of adj) {
    if (nbrs.length !== 1) continue;
    for (const n of nbrs) if (!visited.has(edgeId(k, n))) contours.push(walk(k, n));
  }
  for (const [k, nbrs] of adj) {
    for (const n of nbrs) if (!visited.has(edgeId(k, n))) contours.push(walk(k, n));
  }
  return contours.filter((c) => c.points.length >= MIN_LOOP);
}

/** Resample polyline at uniform arc length ds = 1 cell. */
function resample(contour, ds = 1.0) {
  const { points, closed } = contour;
  const n = points.length;
  const segs = closed ? n : n - 1;
  const cum = new Float64Array(segs + 1);
  for (let i = 0; i < segs; i++) {
    const a = points[i], b = points[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = cum[segs];
  if (total < MIN_LOOP) return null;
  const count = Math.max(MIN_LOOP, closed ? Math.round(total / ds) : Math.floor(total / ds) + 1);
  const step = closed ? total / count : ds;
  const out = new Array(count);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = Math.min(total, i * step);
    while (j < segs - 1 && cum[j + 1] < s) j++;
    const segLen = cum[j + 1] - cum[j];
    const t = segLen > 1e-12 ? (s - cum[j]) / segLen : 0;
    const a = points[j], b = points[(j + 1) % n];
    out[i] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  return { points: out, closed };
}

/** Bilinear sample of field at (x, y) in cell-index coordinates. */
function sampleBilinear(field, m, x, y) {
  const fx = Math.max(0, Math.min(m - 1.0001, x));
  const fy = Math.max(0, Math.min(m - 1.0001, y));
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  const v00 = field[iy * m + ix], v10 = field[iy * m + ix + 1];
  const v01 = field[(iy + 1) * m + ix], v11 = field[(iy + 1) * m + ix + 1];
  return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
}

/** Compute edge roughness, turning angle, tooth wavelength, and 10-90% width of a field. */
function measureField(field, m, cutR = DISH_CUT) {
  const rawContours = extractContours(field, m, 0.5, cutR);
  const residuals = [];
  const absResiduals = [];
  const turnDiffs = [];
  const widths = [];
  const spectrum = new Float64Array(64);
  let specWeight = 0;

  for (const rc of rawContours) {
    const c = resample(rc, 1.0);
    if (!c) continue;
    const pts = c.points, len = pts.length;
    const iStart = c.closed ? 0 : HALF_WIN;
    const iEnd = c.closed ? len : len - HALF_WIN;
    if (iEnd <= iStart + 4) continue;
    const at = (idx) => pts[c.closed ? ((idx % len) + len) % len : idx];

    const resArr = [];
    const theta = [];
    const smoothX = [], smoothY = [];
    for (let i = iStart; i < iEnd; i++) {
      let sx = 0, sy = 0, dx = 0, dy = 0;
      for (let t = -HALF_WIN; t <= HALF_WIN; t++) {
        const p = at(i + t);
        const ws = SG.smooth[t + HALF_WIN], wd = SG.deriv[t + HALF_WIN];
        sx += ws * p[0]; sy += ws * p[1];
        dx += wd * p[0]; dy += wd * p[1];
      }
      smoothX.push(sx); smoothY.push(sy);
      const gl = Math.hypot(dx, dy);
      if (gl < 1e-6) { resArr.push(0); theta.push(0); continue; }
      const nx = -dy / gl, ny = dx / gl;
      const p = at(i);
      const r = (p[0] - sx) * nx + (p[1] - sy) * ny;
      resArr.push(r);
      residuals.push(r);
      absResiduals.push(Math.abs(r));
      theta.push(Math.atan2(dy, dx));
      // Subsample 10-90% width along local normal using field values.
      if (i % 4 === 0) {
        let s10 = null, s90 = null;
        const vals = [];
        for (let k = -6; k <= 6; k++) vals.push(sampleBilinear(field, m, p[0] + nx * k * 0.5, p[1] + ny * k * 0.5));
        const inc = vals[vals.length - 1] > vals[0];
        for (let k = 0; k < vals.length - 1; k++) {
          const a = vals[k], b = vals[k + 1];
          const lo = (k - 6) * 0.5;
          if (inc) {
            if (s10 === null && a <= 0.1 && b >= 0.1) s10 = lo + 0.5 * (0.1 - a) / Math.max(b - a, 1e-9);
            if (s90 === null && a <= 0.9 && b >= 0.9) s90 = lo + 0.5 * (0.9 - a) / Math.max(b - a, 1e-9);
          } else {
            if (s90 === null && a >= 0.9 && b <= 0.9) s90 = lo + 0.5 * (0.9 - a) / Math.min(b - a, -1e-9);
            if (s10 === null && a >= 0.1 && b <= 0.1) s10 = lo + 0.5 * (0.1 - a) / Math.min(b - a, -1e-9);
          }
        }
        if (s10 !== null && s90 !== null) widths.push(Math.abs(s90 - s10));
      }
    }

    // High-frequency turning angle per cell: actual step angle minus smoothed tangent step angle.
    const rawStep = [];
    const smStep = [];
    for (let k = 0; k < resArr.length - 1; k++) {
      const a = at(iStart + k), b = at(iStart + k + 1), d = at(iStart + k + 2);
      if (iStart + k + 2 >= iEnd && !c.closed) break;
      const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const t2 = Math.atan2(d[1] - b[1], d[0] - b[0]);
      let dt = t2 - t1; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
      rawStep.push(dt);
      let st = theta[k + 1] - theta[k]; while (st > Math.PI) st -= 2 * Math.PI; while (st < -Math.PI) st += 2 * Math.PI;
      smStep.push(st);
    }
    for (let k = 0; k < rawStep.length; k++) turnDiffs.push(Math.abs(rawStep[k] - smStep[k]) * 180 / Math.PI);

    // DFT power spectrum of signed normal residual across closed loops for wavelengths 2.5..16 cells.
    if (c.closed && resArr.length >= 32) {
      const L = resArr.length;
      const mean = resArr.reduce((s, x) => s + x, 0) / L;
      const bins = 64;
      for (let b = 0; b < bins; b++) {
        const wl = 2.5 + (b / (bins - 1)) * (16 - 2.5);
        const omega = (2 * Math.PI) / wl;
        let re = 0, im = 0;
        for (let k = 0; k < L; k++) {
          const v = resArr[k] - mean;
          re += v * Math.cos(omega * k);
          im += v * Math.sin(omega * k);
        }
        spectrum[b] += ((re * re + im * im) / (L * L)) * L;
      }
      specWeight += L;
    }
  }

  let discOil = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    if (Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5) <= 0.5) discOil += field[j * m + i];
  }

  // Roundness as in lavaround.mjs.
  const lbl = new Int32Array(m * m).fill(-1);
  let nl = 0;
  const C = (i, j) => (i < 0 || j < 0 || i >= m || j >= m) ? 0 : field[j * m + i];
  const inDisc = (i, j) => Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5) <= 0.5;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    if (lbl[j * m + i] >= 0 || C(i, j) <= 0.5 || !inDisc(i, j)) continue;
    const st = [j * m + i]; lbl[j * m + i] = nl;
    while (st.length) {
      const q = st.pop(), x = q % m, y = (q / m) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= m || Y >= m) continue;
        const r = Y * m + X;
        if (lbl[r] < 0 && C(X, Y) > 0.5 && inDisc(X, Y)) { lbl[r] = nl; st.push(r); }
      }
    }
    nl++;
  }
  let own = lbl;
  for (let it = 0; it < 3; it++) {
    const nx = own.slice();
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      if (own[j * m + i] >= 0) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = i + dx, Y = j + dy;
        if (X < 0 || Y < 0 || X >= m || Y >= m) continue;
        if (own[Y * m + X] >= 0) { nx[j * m + i] = own[Y * m + X]; break; }
      }
    }
    own = nx;
  }
  const A = new Float64Array(nl), P = new Float64Array(nl);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const l = own[j * m + i];
    if (l < 0) continue;
    A[l] += Math.min(1, Math.max(0, C(i, j)));
    P[l] += Math.hypot(0.5 * (C(i + 1, j) - C(i - 1, j)), 0.5 * (C(i, j + 1) - C(i, j - 1)));
  }
  let wr = 0, wa = 0, bodies = 0;
  for (let l = 0; l < nl; l++) {
    if (A[l] < 20) continue;
    wr += Math.min(1, 4 * Math.PI * A[l] / (P[l] * P[l])) * A[l]; wa += A[l]; bodies++;
  }

  const rms = residuals.length ? Math.sqrt(residuals.reduce((s, x) => s + x * x, 0) / residuals.length) : 0;
  absResiduals.sort((a, b) => a - b);
  const p95 = absResiduals.length ? absResiduals[Math.min(absResiduals.length - 1, Math.floor(absResiduals.length * 0.95))] : 0;
  const maxRes = absResiduals.length ? absResiduals[absResiduals.length - 1] : 0;
  const turnDeg = turnDiffs.length ? Math.sqrt(turnDiffs.reduce((s, x) => s + x * x, 0) / turnDiffs.length) : 0;
  widths.sort((a, b) => a - b);
  const width1090 = widths.length ? widths[Math.floor(widths.length / 2)] : 0;
  let peakWl = 0, peakPow = 0;
  if (specWeight > 0) {
    for (let b = 0; b < spectrum.length; b++) {
      if (spectrum[b] > peakPow) { peakPow = spectrum[b]; peakWl = 2.5 + (b / (spectrum.length - 1)) * (16 - 2.5); }
    }
  }
  return { vertices: residuals.length, loops: rawContours.length, rms, p95, maxRes, turnDeg, toothCells: peakWl, width1090, discOil, round: wa ? wr / wa : 0, bodies };
}

/** Known-answer synthetic disc control. */
function synthDisc(m, rCells, amp, lobes) {
  const f = new Float32Array(m * m);
  const cx = m * 0.5, cy = m * 0.5;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const dx = i + 0.5 - cx, dy = j + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    const th = Math.atan2(dy, dx);
    const r = rCells + amp * Math.sin(lobes * th);
    f[j * m + i] = 0.5 + 0.5 * Math.tanh((r - d) / 1.2);
  }
  return f;
}

console.log(`lavasaw (PLAN 34a-9f): marching-squares c=0.5 contour inside r<=${DISH_CUT}, ds=1 cell, Savitzky-Golay degree-2/3 W=${HALF_WIN}, normal residual rms/p95 in cells`);

// 1. Known-answer controls in Node.
const smoothCtrl = measureField(synthDisc(256, 28, 0, 0), 256);
check('control: smooth disc reads rms < 0.02 cells', smoothCtrl.rms < 0.02 && smoothCtrl.vertices >= 100,
  `rms ${smoothCtrl.rms.toFixed(4)}, p95 ${smoothCtrl.p95.toFixed(4)}, turn ${smoothCtrl.turnDeg.toFixed(2)} deg, w1090 ${smoothCtrl.width1090.toFixed(2)}`);

const sawCtrl = measureField(synthDisc(256, 28, 0.5, 35), 256);
const expectedWl = (2 * Math.PI * 28) / 35;
check('control: sawtooth disc (amp 0.5, period 5.0 cells) reads rms >= 0.25 and period in [4.2, 5.8]',
  sawCtrl.rms >= 0.25 && sawCtrl.toothCells >= 4.2 && sawCtrl.toothCells <= 5.8,
  `rms ${sawCtrl.rms.toFixed(4)}, p95 ${sawCtrl.p95.toFixed(4)}, tooth ${sawCtrl.toothCells.toFixed(2)} cells (expected ${expectedWl.toFixed(2)}), turn ${sawCtrl.turnDeg.toFixed(2)} deg`);

// 2. Real Lava Lamp solver run.
const gpuErrors = [];
const lab = await openLab({ tag: 'lavasaw' });
lab.page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });

let readings = [];
try {
  await lab.page.evaluate(async ({ N, RATE }) => {
    const look = lab.look('lava-lamp').settings;
    if (!Number.isFinite(look.oilThickness)) throw new Error(`lavasaw: oilThickness is ${look.oilThickness}`);
    const WAX = lab.dyeOf([0.86, 0.08, 0.24]);
    const visc = look.viscosity === 'thick' ? 1.5 : 0.5;
    const sh = Math.max(0, Math.min(1, look.sharpness ?? 0)), tu = Math.max(0, Math.min(1, look.turbulenceScale));
    window.__saw = {
      thinGap: 1, gapThickness: look.gapThickness ?? 0.45, plateUpright: look.plateUpright, solutalBuoyancy: look.solutalBuoyancy,
      gravityX: 0, gravityY: -1, gravityReach: 0.3, dt: 0.00133 * (60 / RATE), magnetSeconds: 1 / RATE,
      heatDecay: look.heatDecay, currentBuoy: look.buoyancy * 0.3, maxCurrent: 0.3,
      doubleDiffusion: look.doubleDiffusion, oilTension: look.oilTension, oilBodies: look.oilBodies, oilWeight: look.oilWeight, oilThickness: look.oilThickness,
      advection: look.advection, diff: look.diffusionRate ?? 0, damping: look.damping || 0.99, visc, nu: visc * 0.0001,
      sharpness: sh * (0.225 - 0.09 * sh), turbScale: tu * (1 + 3 * tu ** 3), turbDetail: Math.round(look.turbulenceDetail ?? 3),
      platePressure: look.platePressure ?? 0.4,
    };
    await lab.create(N);
    const s = lab.solver();
    for (let k = 0; k < 120 && !s.sealReady(); k++) await new Promise((q) => setTimeout(q, 250));
    if (!s.sealReady()) throw new Error('lavasaw: the sealed bottle never readied');
    await lab.step(1, window.__saw);
    for (const b of lab.lavaBodies) s.addMix(b.x, b.y, b.r, { oil: 1 });
    const L = 192, d = new Array(L * L * 4).fill(0);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const c = lab.lavaLampCell((i + 0.5) / L, (j + 0.5) / L, L);
      if (c.dye > 0) { const k = (j * L + i) * 4; d[k] = WAX[0] * c.dye; d[k + 1] = WAX[1] * c.dye; d[k + 2] = WAX[2] * c.dye; d[k + 3] = c.dye; }
    }
    lab.addDye(d); lab.flush();
  }, { N, RATE });

  for (let sec = 0; sec <= SECONDS; sec += EVERY) {
    const raw = await lab.page.evaluate(async ({ steps }) => {
      if (steps) await lab.step(steps, window.__saw);
      const mix = await lab.chemistry('mix');
      const m = mix.n, oil = new Float32Array(m * m);
      for (let i = 0; i < m * m; i++) oil[i] = mix.data[i * 4];
      return { n: m, oil: Array.from(oil) };
    }, { steps: sec ? Math.round(EVERY * RATE) : 0 });
    const st = measureField(Float32Array.from(raw.oil), raw.n);
    readings.push({ sec, ...st });
    console.log(`  t=${String(sec).padStart(2)}s N=${raw.n}: rms ${st.rms.toFixed(4)} cells, p95 ${st.p95.toFixed(4)}, max ${st.maxRes.toFixed(3)}, turn ${st.turnDeg.toFixed(2)} deg, tooth ${st.toothCells.toFixed(2)} cells, w1090 ${st.width1090.toFixed(2)}, round ${st.round.toFixed(3)} (${st.bodies} bodies), disc ${st.discOil.toFixed(0)}, verts ${st.vertices}`);
  }
} finally {
  await lab.close();
}

const active = readings.filter((r) => r.sec >= EVERY);
const meanRms = active.reduce((s, r) => s + r.rms, 0) / active.length;
const worstRms = Math.max(...active.map((r) => r.rms));
const meanP95 = active.reduce((s, r) => s + r.p95, 0) / active.length;
const meanTurn = active.reduce((s, r) => s + r.turnDeg, 0) / active.length;
const meanWidth = active.reduce((s, r) => s + r.width1090, 0) / active.length;
const meanTooth = active.reduce((s, r) => s + r.toothCells, 0) / active.length;
const meanRound = active.reduce((s, r) => s + r.round, 0) / active.length;
const laidOil = readings[0].discOil;
const oilLost = Math.max(...readings.map((r) => Math.abs(r.discOil / laidOil - 1)));
const minVerts = Math.min(...active.map((r) => r.vertices));

console.log(`summary N=${N} rate=${RATE}Hz ${SECONDS}s: mean rms ${meanRms.toFixed(4)} cells (worst ${worstRms.toFixed(4)}), p95 ${meanP95.toFixed(4)}, turn ${meanTurn.toFixed(2)} deg, tooth ${meanTooth.toFixed(2)} cells (${(meanTooth * 1080 / N).toFixed(1)} px@1080), w1090 ${meanWidth.toFixed(2)} cells, round ${meanRound.toFixed(3)}, oilLost ${(100 * oilLost).toFixed(3)}%`);

if (!MEASURE_ONLY) {
  check(`wax boundary mean roughness <= ${MAX_RMS.toFixed(4)} cells`, meanRms <= MAX_RMS && minVerts >= 100,
    `mean rms ${meanRms.toFixed(4)} cells, worst ${worstRms.toFixed(4)}, p95 ${meanP95.toFixed(4)}, verts>=${minVerts}`);
  check(`edge stays sharp: median 10-90 width <= ${(readings[0].width1090 * MAX_WIDTH_RATIO).toFixed(2)} cells`,
    meanWidth <= Math.max(readings[0].width1090 * MAX_WIDTH_RATIO, 2.8),
    `w1090 ${meanWidth.toFixed(2)} cells (laid ${readings[0].width1090.toFixed(2)})`);
  check(`lamp keeps its oil within ${(100 * MAX_OIL_LOST).toFixed(1)}%`, laidOil > 1000 && oilLost <= MAX_OIL_LOST,
    `laid ${laidOil.toFixed(0)}, worst ${(100 * oilLost).toFixed(3)}%`);
}
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
