#!/usr/bin/env node
/**
 * Layer height H feeds plate depth and refraction (PLAN 47g-4).
 *
 *   npm run layerdepth
 *
 * On a shallow pool of resting depth h₀ (Pool Depth > 0, PLAN 47g), the solver
 * tracks dimensionless layer thickness H = h / h₀. A thinned region (H < 1)
 * should transmit more (tint less) and bend light by its real slope
 * ∇h = h₀ ∇H; a raised rim (H > 1) should tint more and bend light more.
 * At Pool Depth 0 the layer is inactive and the plate renders byte-for-byte
 * identically to main.
 *
 *   1. physical snell   Under Light = Physical, a known tilted bump in H
 *                       (h₀ = 1 mm, slope m = 0.045 along y over the back
 *                       disc) shifts the back plate's dye disc by the exact
 *                       Snell ray trace (air -> water -> flat floor -> air,
 *                       75 mm back depth), signed, within 8%.
 *   2. classic snell    Under Light = Classic, the same known tilted bump in H
 *                       bends a bright horizontal stripe in the lamp's film
 *                       layer (20 mm below the dish) by exact thin-prism
 *                       Snell's law (n - 1) ∇h * 0.02 m, signed, within 12%.
 *   3. beer-lambert     On a uniformly dyed shallow pool (h₀ = 0.5 mm,
 *                       lampGround 1), a thinned band (H = 0.4) transmits more
 *                       light than rest (H = 1.0), and a raised rim band
 *                       (H = 1.6) transmits less, matching exp(-a H) within
 *                       5% under both Classic and Physical.
 *   4. live drop        After stepping a real Marangoni drop (pourOilSpread,
 *                       layerDepth 0.5 mm), the thinned ring inside the rim
 *                       transmits more light than a flat H = 1 layer with the
 *                       same dye, and the rim differs from the thinned ring
 *                       in the right direction.
 *   5. pool depth 0     With Pool Depth 0 (layer inactive), both Classic and
 *                       Physical renders match a fresh plate with zero layer
 *                       to the byte (0 bytes differ), and print SHA-256
 *                       digests so they can be compared directly against main.
 *
 * Optional flag: `--save-baseline=<path>` writes the Pool Depth 0 digests;
 * `--check-baseline=<path>` verifies the current renders match them byte-for-byte.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const savePath = process.argv.find((a) => a.startsWith('--save-baseline='))?.slice('--save-baseline='.length) ?? '';
const checkPath = process.argv.find((a) => a.startsWith('--check-baseline='))?.slice('--check-baseline='.length) ?? '';

const N = 256;
const SIZE = 512;
const DISH = 0.2;
const H0_MM = 1.0;
const H0_M = H0_MM / 1000;
const TILT = 0.045;
const BACK_DEPTH_M = 0.075;
const VIDEO_LAMP_DEPTH_M = 0.02;
const DEPTH_MM_TINT = 0.5;
const N_GREEN = 1.333 + 3046 * (1 / 550 ** 2 - 1 / 589 ** 2);
const N_WATER = 1.333;

// Exact finite-angle Snell ray trace through the layer's top interface (slope mTop along y),
// across water thickness `water`, and out the flat floor into air to `depth` below.
function snellBackShift({ mTop, nW, water, depth }) {
  const unit = (m) => { const l = Math.hypot(m, 1); return [0, -m / l, 1 / l]; };
  const refract = (d, nn, n1, n2) => {
    let c = -(d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]);
    let mm = nn;
    if (c < 0) { mm = nn.map((v) => -v); c = -c; }
    const eta = n1 / n2;
    const k = 1 - eta * eta * (1 - c * c);
    const t = d.map((v, j) => eta * v + (eta * c - Math.sqrt(k)) * mm[j]);
    const l = Math.hypot(...t);
    return t.map((v) => v / l);
  };
  const d = refract([0, 0, -1], unit(mTop), 1, nW);
  const yWater = (d[1] * water) / -d[2];
  const o = refract(d, [0, 0, 1], nW, 1);
  return yWater + (o[1] * depth) / -o[2];
}

// A pixel-weighted y centroid inside a box.
function centroidY(rgba, size, x0, x1, y0, y1, bgRef = null) {
  let lo = 255, hi = 0;
  const luma = (i) => 0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2];
  if (!bgRef) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const l = luma(y * size + x);
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
  }
  const thresh = bgRef ?? (lo + hi) * 0.5;
  let w = 0, sy = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const d = Math.max(0, luma(y * size + x) - thresh);
    w += d;
    sy += d * (y + 0.5);
  }
  return { y: sy / Math.max(w, 1e-9), w };
}

function digestOf(bytes) {
  return crypto.createHash('sha256').update(Uint8Array.from(bytes)).digest('hex');
}

function meanLuma(rgba, size, x0, x1, y0, y1) {
  let sum = 0, count = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = 4 * (y * size + x);
    sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    count++;
  }
  return sum / Math.max(count, 1);
}

const { page, close } = await openLab();
try {
  const data = await page.evaluate(async ({ N, SIZE, DISH, H0_MM, H0_M, TILT, DEPTH_MM_TINT }) => {
    const plain = {
      granulation: 0, edgeRelief: 0, gooey: 0, postBlur: 0, cells: 0, lacing: 0,
      microDroplets: 0, beads: 0, dishVignette: 0, filmGain: 1, filmLevel: 0,
      lampWarmth: 0, vignette: 0, saturationBoost: 1, crispEdges: 0, glossiness: 0,
      boundaryContrast: 0, projectorFocus: 0.5, thickOptics: 1,
      lampHotspot: 0, secondLamp: 0, markMix: 0, layerCount: 1,
    };
    const flatH = new Array(N * N).fill(1);
    const rampAt = (sign) => {
      const out = new Array(N * N);
      for (let j = 0; j < N; j++) {
        const y = (j + 0.5) / N;
        // Linear ramp over the middle ±0.09 plate uv around y=0.5 (total Δh = 0.045 * 0.036 m = 1.62 mm -> H in [0.19, 1.81]).
        const dy = Math.max(-0.09, Math.min(0.09, y - 0.5));
        const h = 1.0 + sign * (TILT * dy * DISH) / H0_M;
        const clamped = Math.max(0.05, h);
        for (let i = 0; i < N; i++) out[j * N + i] = clamped;
      }
      return out;
    };

    // ── 1. Physical Snell: back-plate dye disc refracted by bump in H ──
    await lab.create(N, N);
    lab.dyeDisc(0.7, 0.5, 0.02, [0.2, 0.2, 0.2], 3);
    lab.flush();
    const backOpts = { ...plain, backPlate: true, backRotation: Math.PI };
    const twoSet = { layerCount: 2, backDepth: 1, lightModel: 1, saturationBoost: 1 };
    const physZero = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...twoSet, layerDepth: 0 }, backOpts)));
    const physNoLayer = Array.from(new Uint8ClampedArray(await lab.render(SIZE, twoSet, { ...backOpts, keepPlate: false })));
    lab.setLayer(flatH, H0_MM);
    const physFlat = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...twoSet, layerDepth: H0_MM }, backOpts)));
    lab.setLayer(rampAt(1), H0_MM);
    const physPos = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...twoSet, layerDepth: H0_MM }, backOpts)));
    lab.setLayer(rampAt(-1), H0_MM);
    const physNeg = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...twoSet, layerDepth: H0_MM }, backOpts)));

    // ── 2. Classic Snell: bright horizontal stripe in lamp film bent by bump in H ──
    await lab.create(N, N);
    lab.flush();
    const filmCanvas = new OffscreenCanvas(256, 256);
    const fg = filmCanvas.getContext('2d');
    fg.fillStyle = '#000000';
    fg.fillRect(0, 0, 256, 256);
    // Crisp bright horizontal band centred at y = 0.5 (height 10 px / 256).
    fg.fillStyle = '#ffffff';
    fg.fillRect(0, 123, 256, 10);
    const LAMP_ORDER = 'led gel lumia film front back mark';
    const lampSet = { ...plain, mixOrder: LAMP_ORDER, filmMix: 1, filmBlend: 'own', lampGround: 1, lightModel: 0 };
    const lampCam = { film: filmCanvas, time: 1 };
    const clsLampZero = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...plain, layerDepth: 0 }, { ...plain })));
    const clsLampNoLayer = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...plain }, { ...plain, keepPlate: false })));
    lab.setLayer(flatH, H0_MM);
    const clsLampFlat = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...lampSet, layerDepth: H0_MM }, lampCam)));
    lab.setLayer(rampAt(1), H0_MM);
    const clsLampPos = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...lampSet, layerDepth: H0_MM }, lampCam)));
    lab.setLayer(rampAt(-1), H0_MM);
    const clsLampNeg = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...lampSet, layerDepth: H0_MM }, lampCam)));

    // ── 3. Beer-Lambert depth/tint: H=0.4 (thin) vs H=1.0 (rest) vs H=1.6 (rim) ──
    await lab.create(N, N);
    // Uniform neutral grey dye across the plate so transmittance measures Beer-Lambert directly.
    lab.dyeDisc(0.5, 0.5, 1.0, [0.5, 0.5, 0.5], 1.2);
    lab.flush();
    const bands = new Array(N * N);
    for (let j = 0; j < N; j++) {
      const y = (j + 0.5) / N;
      const h = y < 0.42 ? 0.4 : y > 0.58 ? 1.6 : 1.0;
      for (let i = 0; i < N; i++) bands[j * N + i] = h;
    }
    const tintSet = { ...plain, lampGround: 1, layerDepth: DEPTH_MM_TINT };
    lab.setLayer(flatH, DEPTH_MM_TINT);
    const clsTintFlat = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...tintSet, lightModel: 0 }, { ...plain })));
    const physTintFlat = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...tintSet, lightModel: 1 }, { ...plain })));
    lab.setLayer(bands, DEPTH_MM_TINT);
    const clsTintBand = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...tintSet, lightModel: 0 }, { ...plain })));
    const physTintBand = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...tintSet, lightModel: 1 }, { ...plain })));

    // ── 4. Live Marangoni drop: thinned ring vs rim vs flat ──
    await lab.create(128, 128);
    lab.dyeDisc(0.5, 0.5, 1.0, [0.5, 0.5, 0.5], 1.2);
    lab.flush();
    await lab.step(1, { magnetSeconds: 0.05, layerDepth: 0.5 });
    lab.solver().pourOilSpread(0.5, 0.5, 0.04);
    await lab.step(40, { magnetSeconds: 0.05, layerDepth: 0.5 });
    const dropLayer = await lab.solver().readLayer();
    let minH = 1e9, maxH = 0, minR = 0, maxR = 0;
    if (dropLayer) {
      const n = dropLayer.n, d = dropLayer.data;
      const bins = new Float64Array(n), cnt = new Float64Array(n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const b = Math.floor(Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2));
        if (b < n) { bins[b] += d[j * n + i]; cnt[b]++; }
      }
      for (let b = 0; b < n / 2 - 2; b++) {
        if (!cnt[b]) continue;
        const h = bins[b] / cnt[b];
        if (h < minH) { minH = h; minR = (b + 0.5) / n; }
        if (h > maxH) { maxH = h; maxR = (b + 0.5) / n; }
      }
    }
    const dropCls = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...plain, lampGround: 1, lightModel: 0, layerDepth: 0.5 }, { ...plain })));
    // Compare against the exact same dye rendered with flat H = 1 (isolates H's own look effect).
    lab.setLayer(new Array(128 * 128).fill(1), 0.5);
    const dropFlatCls = Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...plain, lampGround: 1, lightModel: 0, layerDepth: 0.5 }, { ...plain })));

    return {
      physZero, physNoLayer, physFlat, physPos, physNeg,
      clsLampZero, clsLampNoLayer, clsLampFlat, clsLampPos, clsLampNeg,
      clsTintFlat, physTintFlat, clsTintBand, physTintBand,
      dropInfo: { minH, maxH, minR, maxR, live: !!dropLayer },
      dropCls, dropFlatCls,
    };
  }, { N, SIZE, DISH, H0_MM, H0_M, TILT, DEPTH_MM_TINT });

  // One plate uv is 1.5 frames on a square frame (uvToFluid, at zoom 1; matches scripts/surface.mjs).
  const pxPerPlate = 1.5 * SIZE;
  const pxPerM = pxPerPlate / DISH;

  // ── 1. Physical Snell ──
  // Back disc at layer1 (0.7, 0.5), rotated PI -> frame x ≈ 0.2, y = 0.5.
  // Signed: frame rows run down against plate +y and an image moves against its ray,
  // so a positive slope in H shifts the image down (+row), matching scripts/surface.mjs.
  const bx0 = Math.round(SIZE * 0.1), bx1 = Math.round(SIZE * 0.3);
  const by0 = Math.round(SIZE * 0.4), by1 = Math.round(SIZE * 0.6);
  const cFlat = centroidY(data.physFlat, SIZE, bx0, bx1, by0, by1);
  const cPos = centroidY(data.physPos, SIZE, bx0, bx1, by0, by1);
  const cNeg = centroidY(data.physNeg, SIZE, bx0, bx1, by0, by1);
  const wantPhysM = snellBackShift({ mTop: TILT, nW: N_GREEN, water: H0_M, depth: BACK_DEPTH_M });
  const wantPhysPx = wantPhysM * pxPerM;
  const gotPos = cPos.y - cFlat.y;
  const gotNeg = cNeg.y - cFlat.y;
  const errPos = Math.abs(gotPos - wantPhysPx) / Math.abs(wantPhysPx);
  const errNeg = Math.abs(gotNeg + wantPhysPx) / Math.abs(wantPhysPx);
  check('1. physical snell: known bump in H bends back disc by exact Snell law (within 8%)',
    errPos < 0.08 && errNeg < 0.08,
    `+ramp ${gotPos.toFixed(3)} px, -ramp ${gotNeg.toFixed(3)} px, Snell ${wantPhysPx.toFixed(3)} px (err ${(errPos * 100).toFixed(1)}% / ${(errNeg * 100).toFixed(1)}%)`);

  // ── 2. Classic Snell (lamp film stripe) ──
  const lx0 = Math.round(SIZE * 0.35), lx1 = Math.round(SIZE * 0.65);
  const ly0 = Math.round(SIZE * 0.42), ly1 = Math.round(SIZE * 0.58);
  const lFlat = centroidY(data.clsLampFlat, SIZE, lx0, lx1, ly0, ly1, 30);
  const lPos = centroidY(data.clsLampPos, SIZE, lx0, lx1, ly0, ly1, 30);
  const lNeg = centroidY(data.clsLampNeg, SIZE, lx0, lx1, ly0, ly1, 30);
  const wantClsM = (N_WATER - 1) * TILT * VIDEO_LAMP_DEPTH_M;
  const wantClsPx = wantClsM * pxPerM;
  const gotLPos = lPos.y - lFlat.y;
  const gotLNeg = lNeg.y - lFlat.y;
  const errLPos = Math.abs(gotLPos - wantClsPx) / Math.abs(wantClsPx);
  const errLNeg = Math.abs(gotLNeg + wantClsPx) / Math.abs(wantClsPx);
  check('2. classic snell: known bump in H bends lamp pattern by thin-prism Snell (within 12%)',
    errLPos < 0.12 && errLNeg < 0.12,
    `+ramp ${gotLPos.toFixed(3)} px, -ramp ${gotLNeg.toFixed(3)} px, Snell ${wantClsPx.toFixed(3)} px (err ${(errLPos * 100).toFixed(1)}% / ${(errLNeg * 100).toFixed(1)}%)`);

  // ── 3. Beer-Lambert tinting (H=0.4 thin, H=1.0 rest, H=1.6 rim) ──
  const bandBox = (plateY) => {
    // plateY in [0, 1] (y up) -> frame pixel y (1.5 frames per plate uv, origin at centre 0.5).
    const sy = 0.5 - (plateY - 0.5) * 1.5;
    const cy = Math.round(sy * SIZE);
    return [Math.round(SIZE * 0.35), Math.round(SIZE * 0.65), Math.max(0, cy - 12), Math.min(SIZE, cy + 12)];
  };
  const thinB = bandBox(0.35), restB = bandBox(0.50), rimB = bandBox(0.65);
  const measureTint = (rgba, flat) => {
    const tThin = meanLuma(rgba, SIZE, ...thinB) / 255;
    const tRest = meanLuma(rgba, SIZE, ...restB) / 255;
    const tRim = meanLuma(rgba, SIZE, ...rimB) / 255;
    const fRest = meanLuma(flat, SIZE, ...restB) / 255;
    // Account for display gamma ~2.2 when comparing Beer-Lambert T^H:
    const lin = (v) => Math.max(v, 1e-4) ** 2.2;
    const wantThin = lin(fRest) ** 0.4;
    const wantRim = lin(fRest) ** 1.6;
    const eThin = Math.abs(lin(tThin) - wantThin) / wantThin;
    const eRim = Math.abs(lin(tRim) - wantRim) / wantRim;
    return { tThin, tRest, tRim, fRest, eThin, eRim, linThin: lin(tThin), linRim: lin(tRim), wantThin, wantRim };
  };
  const cT = measureTint(data.clsTintBand, data.clsTintFlat);
  const pT = measureTint(data.physTintBand, data.physTintFlat);
  check('3a. classic tint: thinned H=0.4 brighter, rim H=1.6 darker than H=1.0 (Beer-Lambert)',
    cT.tThin > cT.tRest + 0.03 && cT.tRim < cT.tRest - 0.03 && cT.eThin < 0.08 && cT.eRim < 0.08,
    `thin ${cT.tThin.toFixed(3)} (lin ${cT.linThin.toFixed(3)} vs ${cT.wantThin.toFixed(3)}), rest ${cT.tRest.toFixed(3)}, rim ${cT.tRim.toFixed(3)} (lin ${cT.linRim.toFixed(3)} vs ${cT.wantRim.toFixed(3)})`);
  check('3b. physical tint: thinned H=0.4 brighter, rim H=1.6 darker than H=1.0',
    pT.tThin > pT.tRest + 0.02 && pT.tRim < pT.tRest - 0.02,
    `thin ${pT.tThin.toFixed(3)}, rest ${pT.tRest.toFixed(3)}, rim ${pT.tRim.toFixed(3)}`);

  // ── 4. Live Marangoni drop ──
  const ringLuma = (rgba, rPlate) => {
    let sum = 0, cnt = 0;
    const rPx = rPlate * pxPerPlate;
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * 2 * Math.PI;
      const x = Math.round(SIZE / 2 + Math.cos(a) * rPx);
      const y = Math.round(SIZE / 2 + Math.sin(a) * rPx);
      if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) {
        const i = 4 * (y * SIZE + x);
        sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
        cnt++;
      }
    }
    return sum / Math.max(cnt, 1);
  };
  const { minH, maxH, minR, maxR } = data.dropInfo;
  const thinDrop = ringLuma(data.dropCls, minR);
  const thinFlat = ringLuma(data.dropFlatCls, minR);
  const rimDrop = ringLuma(data.dropCls, maxR);
  const rimFlat = ringLuma(data.dropFlatCls, maxR);
  check('4. live Marangoni drop: H brightens thinned ring and darkens rim vs flat H=1 (same dye)',
    data.dropInfo.live && thinDrop > thinFlat + 2 && rimDrop < rimFlat - 1,
    `minH ${minH.toFixed(2)}@r=${minR.toFixed(3)} luma ${thinDrop.toFixed(1)} vs flat ${thinFlat.toFixed(1)}; maxH ${maxH.toFixed(2)}@r=${maxR.toFixed(3)} luma ${rimDrop.toFixed(1)} vs flat ${rimFlat.toFixed(1)}`);

  // ── 5. Pool Depth 0 byte-equal ──
  const byteDiff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
  const physDiff = byteDiff(data.physZero, data.physNoLayer);
  const clsDiff = byteDiff(data.clsLampZero, data.clsLampNoLayer);
  const digests = {
    physZero: digestOf(data.physZero),
    clsLampZero: digestOf(data.clsLampZero),
  };
  if (savePath) {
    fs.writeFileSync(savePath, JSON.stringify(digests, null, 2));
    console.log(`saved baseline digests to ${savePath}`);
  }
  let baseOk = true, baseNote = '';
  if (checkPath) {
    const base = JSON.parse(fs.readFileSync(checkPath, 'utf8'));
    const pSame = base.physZero === digests.physZero;
    const cSame = base.clsLampZero === digests.clsLampZero;
    baseOk = pSame && cSame;
    baseNote = `; vs main baseline: phys ${pSame ? 'identical' : 'DIFF'}, classic ${cSame ? 'identical' : 'DIFF'}`;
  }
  check('5. Pool Depth 0 byte-equal to no-layer plate' + (checkPath ? ' and main baseline' : ''),
    physDiff === 0 && clsDiff === 0 && baseOk,
    `phys diff ${physDiff} bytes (${digests.physZero.slice(0, 12)}), classic diff ${clsDiff} bytes (${digests.clsLampZero.slice(0, 12)})${baseNote}`);
} finally {
  await close();
}

const ok = checks.every((c) => c.ok);
console.log(`\n${checks.filter((c) => c.ok).length}/${checks.length} checks passed`);
process.exit(ok ? 0 : 1);
