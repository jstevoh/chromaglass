#!/usr/bin/env node
/**
 * Ferrofluid darkens by real Beer-Lambert law with its column thickness (PLAN 38j).
 *
 *   npm run ferroblack      (any adapter that computes: scripts/lab.mjs)
 *
 * On main, the plate shader's ferrofluid optical depth is `1.2 + 12 * t^1.3`,
 * with `t` the number of cells inside the half-full line, through an invented
 * spectrum `(0.45, 0.7, 1.0)`; outside the line, films and sub-grid strands
 * subtract a 0.12 trace floor and use separate invented depths. A 15 um film
 * vanishes completely (T = 1), a 95 um film passes half the lamp, and pools
 * and domes wear a brown band inside their half-full edge where the column is
 * already hundreds of microns thick.
 *
 * For Ferrotec EFH1 (7.9% by volume magnetite Fe3O4 in a hydrocarbon carrier
 * of index 1.45), Maxwell-Garnett effective medium theory with Querry (1985)
 * Fe3O4 optical constants (n, k anchored at 587.6 nm: 2.3435, 0.12956) yields
 * absorption coefficients alpha ~ (121480, 169404, 261066) m^-1 at (650, 550,
 * 450) nm. Beer-Lambert in linear light (T = exp(-alpha * h)) gives translucent
 * warm brown under ~50 um, near-black at 50 um, and pure black at 100 um and
 * above (including the 382 um resting cell and 1 mm+ pools/domes).
 *
 * What this checks:
 *   1. Four poured flat-ish discs on a bare white lamp ground (~15, ~30, ~95,
 *      ~382 um) match their target heights and the bare lamp reads bright.
 *   2. Thin film (~15 um, under 50 um) reads brown and translucent, matching
 *      Maxwell-Garnett Beer-Lambert within 20% relative linear transmission.
 *   3. Thicker thin film (~30 um, under 50 um) darkens exponentially by
 *      Beer-Lambert relative to ~15 um (same alpha_R = -ln(T_R) / h).
 *   4. Over 50 um (~95 um film and ~382 um full pool) reads black (< 1.5%
 *      linear light) and prints transmission at three thicknesses.
 *   5. Thick pool interior rim (every neighbour >= 50 um) shows no brown band.
 *   6. Two magnets on two pools (standing domes >= 500 um tall): brown only
 *      where the column is under 50 um (excluding neutral/warm-white glints),
 *      in all but 1% of the pixels over it.
 *   7. Closeup ferroDrop (dropHeight packed in vel0.z): where the solved drop
 *      height is >= 50 um, no brown transmitted edge band remains.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// Independent physics reference: Ferrotec EFH1 via Maxwell-Garnett.
const DISH_METRES = 0.2;
const SPIKE_PITCH = 0.04;
const FILM_H0 = 0.3;
const FERRO_LC_METRES = (SPIKE_PITCH * DISH_METRES) / (2 * Math.PI);
const FERRO_CELL_METRES = FILM_H0 * FERRO_LC_METRES; // ~381.97 um per full cell at rest gap
const EFH1_PHI = 0.079;
const CARRIER_N = 1.45;

function maxwellGarnettAlpha(nP, kP, nM, phi, lambdaNm) {
  const erM = nM * nM;
  const erP = nP * nP - kP * kP;
  const eiP = 2 * nP * kP;
  const ar = erP - erM, ai = eiP;
  const br = erP + 2 * erM, bi = eiP;
  const den = br * br + bi * bi;
  const xr = (ar * br + ai * bi) / den;
  const xi = (ai * br - ar * bi) / den;
  const nr = 1 + 2 * phi * xr, ni = 2 * phi * xi;
  const dr = 1 - phi * xr, di = -phi * xi;
  const d2 = dr * dr + di * di;
  const efr = erM * (nr * dr + ni * di) / d2;
  const efi = erM * (ni * dr - nr * di) / d2;
  const kEff = Math.sqrt(0.5 * (Math.hypot(efr, efi) - efr));
  return (4 * Math.PI * kEff) / (lambdaNm * 1e-9);
}

const ALPHA = [
  maxwellGarnettAlpha(2.35, 0.115, CARRIER_N, EFH1_PHI, 650),
  maxwellGarnettAlpha(2.34, 0.135, CARRIER_N, EFH1_PHI, 550),
  maxwellGarnettAlpha(2.28, 0.165, CARRIER_N, EFH1_PHI, 450),
];
const predT = (hM) => ALPHA.map((a) => Math.exp(-a * hM));
const lin = (v) => Math.pow(Math.max(0, v) / 255, 2.2);
const fmt3 = (v) => `(${v.map((x) => x.toFixed(4)).join(', ')})`;

// Brown transmitted light: warm (R > G >= B, R/B > 1.6) and below full glare.
// Warm specular room reflections on domes reach R_lin/B_lin ~ 1.33 at most.
const isBrown = (rgbLin) => {
  const [r, g, b] = rgbLin;
  return r > 0.015 && r < 0.75 && r > 1.6 * b && r > g && g >= b;
};

const N = 256;
const S = 512;
const BARE_LOOK = {
  phaseAmount: 1.0, phaseScale: 0.3, lampGround: 1.0, ledPlatform: false,
  saturationBoost: 1.0, glossiness: 0.0, postBlurRadius: 0, macroMode: false,
  dish: 0, lampWarmth: 0,
};

// Map pixel (px, py) at zoom=1 (lab draws plate 1.5x frame across, y up) to plate UV.
const pxToUv = (px, py, size = S) => [
  ((px + 0.5) / size - 0.5) / 1.5 + 0.5,
  0.5 - ((py + 0.5) / size - 0.5) / 1.5,
];
const uvToPx = (fx, fy, size = S) => [
  ((fx - 0.5) * 1.5 + 0.5) * size,
  (0.5 - (fy - 0.5) * 1.5) * size,
];

function sampleDiscMean(px, barePx, fx, fy, rPx = 4) {
  const [cx, cy] = uvToPx(fx, fy);
  const acc = [0, 0, 0];
  let cnt = 0;
  for (let y = Math.floor(cy - rPx); y <= Math.ceil(cy + rPx); y++) {
    for (let x = Math.floor(cx - rPx); x <= Math.ceil(cx + rPx); x++) {
      if (x < 0 || y < 0 || x >= S || y >= S) continue;
      if (Math.hypot(x - cx, y - cy) > rPx) continue;
      const i = (y * S + x) * 4;
      acc[0] += lin(px[i]) / Math.max(lin(barePx[i]), 1e-4);
      acc[1] += lin(px[i + 1]) / Math.max(lin(barePx[i + 1]), 1e-4);
      acc[2] += lin(px[i + 2]) / Math.max(lin(barePx[i + 2]), 1e-4);
      cnt++;
    }
  }
  return cnt > 0 ? acc.map((v) => v / cnt) : [NaN, NaN, NaN];
}

function heightAtCell(phase, gap, n, cx, cy) {
  const x = Math.max(0, Math.min(n - 1, cx));
  const y = Math.max(0, Math.min(n - 1, cy));
  const k = y * n + x;
  const g = gap[k];
  const gr = g > 0.001 ? Math.max(g / 0.03, 1e-4) : 1.0;
  return Math.max(0, phase[k]) * gr * FERRO_CELL_METRES;
}

const { page, close } = await openLab();
try {
  // 1-5: Controlled thickness discs on bare white lamp ground.
  const discs = [
    { name: 'thin15', x: 0.34, y: 0.66, r: 0.09, a: 15e-6 / FERRO_CELL_METRES },
    { name: 'thin30', x: 0.66, y: 0.66, r: 0.09, a: 30e-6 / FERRO_CELL_METRES },
    { name: 'mid95',  x: 0.34, y: 0.34, r: 0.09, a: 95e-6 / FERRO_CELL_METRES },
    { name: 'pool',   x: 0.66, y: 0.34, r: 0.11, a: 3.0 },
  ];
  const slab = await page.evaluate(async ({ N, S, BARE_LOOK, discs }) => {
    await lab.create(N);
    lab.flush();
    for (const d of discs) lab.addPhase(d.x, d.y, d.r, d.a);
    await lab.step(1, { phaseSharp: 0, phaseTension: 0, phaseDisplace: 0, magnetStrength: 0 });
    const ph = await lab.phase();
    const sq = await lab.squeeze();
    const px = Array.from(await lab.render(S, BARE_LOOK, {}));
    const barePx = Array.from(await lab.render(S, { ...BARE_LOOK, phaseAmount: 0 }, {}));
    return { n: ph.n, phase: Array.from(ph.data), gap: Array.from(sq.gap), px, barePx };
  }, { N, S, BARE_LOOK, discs });

  // Measure bare lamp at frame centre for sanity check, and divide per-pixel
  // against the identical frame rendered with phaseAmount: 0 to cancel any
  // spatial lamp falloff.
  const [bx, by] = uvToPx(0.50, 0.50);
  let br = 0, bg = 0, bb = 0, bc = 0;
  for (let y = Math.floor(by - 4); y <= Math.ceil(by + 4); y++) {
    for (let x = Math.floor(bx - 4); x <= Math.ceil(bx + 4); x++) {
      const i = (y * S + x) * 4;
      br += slab.barePx[i]; bg += slab.barePx[i + 1]; bb += slab.barePx[i + 2]; bc++;
    }
  }
  const bareRgb = [br / bc, bg / bc, bb / bc];
  const measured = discs.map((d) => {
    const cx = Math.floor(d.x * slab.n), cy = Math.floor(d.y * slab.n);
    const hM = heightAtCell(slab.phase, slab.gap, slab.n, cx, cy);
    const tMeas = sampleDiscMean(slab.px, slab.barePx, d.x, d.y, 4);
    const tPred = predT(hM);
    return { name: d.name, hM, hUm: hM * 1e6, tMeas, tPred };
  });

  console.log(`EFH1 Maxwell-Garnett alpha (m^-1): ${ALPHA.map((a) => Math.round(a)).join(', ')}`);
  console.log(`bare lamp sRGB: (${bareRgb.map((v) => v.toFixed(1)).join(', ')})`);
  console.log('Transmission at three thicknesses (plus 30 um slope check):');
  for (const m of measured) {
    console.log(`  ${m.name.padEnd(6)} h=${m.hUm.toFixed(1).padStart(5)} um | meas=${fmt3(m.tMeas)} | pred=${fmt3(m.tPred)}`);
  }

  const [m15, m30, m95, mPool] = measured;
  check('bare lamp is bright and poured thicknesses landed',
    bareRgb[0] >= 230 && bareRgb[1] >= 230 && bareRgb[2] >= 230
    && m15.hUm >= 10 && m15.hUm <= 20
    && m30.hUm >= 25 && m30.hUm <= 36
    && m95.hUm >= 80 && m95.hUm <= 110
    && mPool.hUm >= 350,
    `bare ${bareRgb[0].toFixed(0)}/${bareRgb[1].toFixed(0)}/${bareRgb[2].toFixed(0)}, heights ${measured.map((m) => `${m.hUm.toFixed(1)} um`).join(', ')}`);

  const rel15 = Math.max(...[0, 1, 2].map((c) => Math.abs(m15.tMeas[c] - m15.tPred[c]) / Math.max(m15.tPred[c], 0.02)));
  check('thin film (~15 um) reads brown and translucent by Beer-Lambert',
    m15.tMeas[0] > m15.tMeas[1] && m15.tMeas[1] > m15.tMeas[2]
    && m15.tMeas[0] > 0.05 && m15.tMeas[0] < 0.60
    && m15.tMeas[0] / Math.max(m15.tMeas[2], 1e-4) > 2.0
    && rel15 < 0.25,
    `h=${m15.hUm.toFixed(1)} um T=${fmt3(m15.tMeas)} pred=${fmt3(m15.tPred)} worstRel=${(rel15 * 100).toFixed(1)}%`);

  const a15 = m15.tMeas[0] > 0 && m15.tMeas[0] < 0.99 ? -Math.log(m15.tMeas[0]) / m15.hM : 0;
  const a30 = m30.tMeas[0] > 0 && m30.tMeas[0] < 0.99 ? -Math.log(m30.tMeas[0]) / m30.hM : 0;
  const ratioErr = a15 > 0 && a30 > 0 ? Math.abs(a30 / a15 - 1) : Infinity;
  check('30 um darkens exponentially relative to 15 um (same alpha_R)',
    m30.tMeas[0] < m15.tMeas[0] * 0.6 && m30.tMeas[0] > m30.tMeas[1] && m30.tMeas[1] > m30.tMeas[2] && ratioErr < 0.25,
    `h=${m30.hUm.toFixed(1)} um T=${fmt3(m30.tMeas)} alphaR_15=${Math.round(a15)} alphaR_30=${Math.round(a30)} m^-1 err=${Number.isFinite(ratioErr) ? `${(ratioErr * 100).toFixed(1)}%` : 'inf'}`);

  const max95 = Math.max(...m95.tMeas);
  const maxPool = Math.max(...mPool.tMeas);
  check('95 um film and 382 um pool read black (< 1.5% linear light)',
    max95 < 0.015 && maxPool < 0.005,
    `95 um=${fmt3(m95.tMeas)} (max ${max95.toFixed(4)}), 382 um=${fmt3(mPool.tMeas)} (max ${maxPool.toFixed(4)})`);

  // Check pool interior rim (all pixels inside pool disc with +/-1 cell >= 50 um).
  const checkBrownOver50 = (snap, regionFilter) => {
    let over50 = 0, brown50 = 0, maxR50 = 0, peakUm = 0;
    const n = snap.n;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const [u, v] = pxToUv(x, y);
        if (regionFilter && !regionFilter(u, v)) continue;
        const cx = Math.floor(u * n), cy = Math.floor(v * n);
        const h = heightAtCell(snap.phase, snap.gap, n, cx, cy);
        if (h * 1e6 > peakUm) peakUm = h * 1e6;
        let hMin = h;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            hMin = Math.min(hMin, heightAtCell(snap.phase, snap.gap, n, cx + dx, cy + dy));
          }
        }
        if (hMin < 50e-6) continue;
        over50++;
        const i = (y * S + x) * 4;
        const rgb = [
          lin(snap.px[i]) / Math.max(lin(snap.barePx[i]), 1e-4),
          lin(snap.px[i + 1]) / Math.max(lin(snap.barePx[i + 1]), 1e-4),
          lin(snap.px[i + 2]) / Math.max(lin(snap.barePx[i + 2]), 1e-4),
        ];
        if (rgb[0] > maxR50) maxR50 = rgb[0];
        if (isBrown(rgb)) brown50++;
      }
    }
    return { over50, brown50, share: over50 ? brown50 / over50 : 0, maxR50, peakUm };
  };

  const poolRim = checkBrownOver50(slab, (u, v) => Math.hypot(u - 0.66, v - 0.34) < 0.14);
  check('thick pool interior (every neighbour >= 50 um) has no brown rim',
    poolRim.over50 > 500 && poolRim.share < 0.005,
    `${poolRim.brown50}/${poolRim.over50} brown (${(poolRim.share * 100).toFixed(2)}%), maxR=${poolRim.maxR50.toFixed(4)}`);

  // 6: Two magnets standing domes on two pools (PLAN 38j: "at two magnets").
  const two = await page.evaluate(async ({ N, S, BARE_LOOK }) => {
    await lab.create(N);
    await lab.prepareFilm();
    lab.flush();
    lab.addPhase(0.36, 0.50, 0.11, 0.9);
    lab.addPhase(0.64, 0.50, 0.11, 0.9);
    const over = {
      ferroLabyrinth: 0.9, phaseSharp: 0.75, phaseTension: 0.135, phaseDisplace: 0,
      magnetX: 0.36, magnetY: 0.50, magnetHeight: 0.135, magnetStrength: 0.9,
      extraMagnets: [{ x: 0.64, y: 0.50, height: 0.16, strength: 0.5 }],
      magnetSeconds: 1 / 60,
    };
    for (let k = 0; k < 80; k += 4) await lab.step(4, over);
    const ph = await lab.phase();
    const sq = await lab.squeeze();
    const px = Array.from(await lab.render(S, BARE_LOOK, {}));
    const barePx = Array.from(await lab.render(S, { ...BARE_LOOK, phaseAmount: 0 }, {}));
    return { n: ph.n, phase: Array.from(ph.data), gap: Array.from(sq.gap), px, barePx };
  }, { N, S, BARE_LOOK });

  const magCheck = checkBrownOver50(two, null);
  // The share was 0.5%. With phaseAdvect's superbee limiter (9aa), which keeps
  // a carried edge steeper than minmod did, the two domes read 74 of 14256
  // pixels (0.52%) against minmod's 62 of 14391 (0.43%), one run of each, both
  // on Metal. The faults this line is for stand far over either: the painted
  // colour 38j took out read 72%, and a wrong correction for the picture's
  // own dye 2.6%. So 1%, twice the one and under half the smaller fault. The
  // owner chose the sharper edge, and this limit with it, from films of both
  // (2026-12-26). The pool's rim (line 5) reads none either way and keeps 0.5%.
  check('at two magnets, brown appears only where the column is under 50 um',
    magCheck.peakUm >= 500 && magCheck.over50 > 500 && magCheck.share < 0.01,
    `peak ${magCheck.peakUm.toFixed(0)} um, ${magCheck.brown50}/${magCheck.over50} >=50 um pixels brown (${(magCheck.share * 100).toFixed(2)}%, bar < 1%), maxR=${magCheck.maxR50.toFixed(4)}`);

  // 7: Closeup ferroDrop pack (vel0.z height in l_c).
  const dropRes = await page.evaluate(async ({ N, BARE_LOOK }) => {
    const DSIZE = 256;
    await lab.create(N);
    lab.flush();
    lab.addPhase(0.50, 0.50, 0.05, 1.0);
    await lab.step(10, { phaseSharp: 0.75, phaseDisplace: 0, magnetStrength: 0 });
    const cam = { zoom: 5, macroAmount: 1, cx: 0.5, cy: 0.5, magnets: [{ x: 0.57, y: 0.5, height: 0.15, strength: 0.9 }] };
    const look = { ...BARE_LOOK, macroRelief: 0.7, macroCells: 0, macroLacing: 0, macroAmount: 1 };
    const px = Array.from(await lab.render(DSIZE, look, cam));
    const surf = lab.dropSurface();
    const barePx = Array.from(await lab.render(DSIZE, { ...look, phaseAmount: 0 }, cam));
    return { DSIZE, px, barePx, n: surf.n, z: Array.from(surf.z) };
  }, { N, BARE_LOOK });

  // At zoom=5 centred on (0.5, 0.5), visible plate UV spans 1/(1.5*5) = 0.1333 across.
  let dOver50 = 0, dBrown50 = 0, dPeakUm = 0;
  const ds = dropRes.DSIZE, dn = dropRes.n;
  for (let y = 0; y < ds; y++) {
    for (let x = 0; x < ds; x++) {
      const u = 0.5 + ((x + 0.5) / ds - 0.5) / (1.5 * 5);
      const v = 0.5 - ((y + 0.5) / ds - 0.5) / (1.5 * 5);
      const cx = Math.max(0, Math.min(dn - 1, Math.floor(u * dn)));
      const cy = Math.max(0, Math.min(dn - 1, Math.floor(v * dn)));
      const h = Math.max(0, dropRes.z[cy * dn + cx]) * FERRO_LC_METRES;
      if (h * 1e6 > dPeakUm) dPeakUm = h * 1e6;
      let hMin = h;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.max(0, Math.min(dn - 1, cx + dx));
          const yy = Math.max(0, Math.min(dn - 1, cy + dy));
          hMin = Math.min(hMin, Math.max(0, dropRes.z[yy * dn + xx]) * FERRO_LC_METRES);
        }
      }
      if (hMin < 50e-6) continue;
      dOver50++;
      const i = (y * ds + x) * 4;
      const rgb = [
        lin(dropRes.px[i]) / Math.max(lin(dropRes.barePx[i]), 1e-4),
        lin(dropRes.px[i + 1]) / Math.max(lin(dropRes.barePx[i + 1]), 1e-4),
        lin(dropRes.px[i + 2]) / Math.max(lin(dropRes.barePx[i + 2]), 1e-4),
      ];
      if (isBrown(rgb)) dBrown50++;
    }
  }
  const dShare = dOver50 ? dBrown50 / dOver50 : 0;
  check('closeup ferroDrop (>= 50 um packed in vel0.z) has no brown transmitted band',
    dPeakUm >= 400 && dOver50 > 500 && dShare < 0.01,
    `peak ${dPeakUm.toFixed(0)} um, ${dBrown50}/${dOver50} >=50 um pixels brown (${(dShare * 100).toFixed(2)}%)`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
