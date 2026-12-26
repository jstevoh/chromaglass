#!/usr/bin/env node
/**
 * `npm run sheetgap`: the rhythm sheet's suction reads the plate's own gap (PLAN 38l-3).
 *
 *   npm run sheetgap
 *
 * On `main`, `RhythmSheet.step` and `applySprungSheetHold` compute Stefan's
 * suction share `(1 − s)^((h/h_s)³)` at `rest − w/G` (rest less the sheet's
 * own dent), ignoring any hand press on the same cells. Where a hand has
 * thinned the film to `gap`, the plate actually springs at `(gap/h_s)³` while
 * the sheet thinks it is lifting at `((rest − d_sheet)/h_s)³` — up to ~15× too
 * fast on a deep press, and completely invariant to the plate's gap (ratio 1.00
 * between two hand-pressed gaps instead of `(gap2/gap1)³`).
 *
 * Checks:
 *   1. (Node, flat plate) Two hand-pressed plate gaps on the same cells as a
 *      released kick (0.020 and 0.010 on a 0.030 gap): suction rates on both
 *      `held` and the solve's `toSpace()` match Stefan's law at each plate gap
 *      to 1%, and their ratio matches `(gap2/gap1)³` to 1%.
 *   2. (Node, domed plate, off-centre) Same law at `(0.37, 0.58)` on Plate
 *      Shape `−0.5`, proving asymmetric coordinates and local rest.
 *   3. (Node, held finger + overlapping released dent + hand press) The unheld
 *      dent relaxes at the plate's gap rate while the held finger balances its
 *      own deflection.
 *   4. (Lab WebGPU) `solver.readGapAsync()` returns `squeeze.read.r` to 1e-6.
 *   5. (Lab WebGPU) Two real GPU plates with a hand pressed to ~0.020 and
 *      ~0.010 on a kick's cells: the sheet's `held` and `toSpace()` suction
 *      rates match Stefan's law at each real plate gap (and the GPU's own
 *      opening rate) to 2%, and their ratio matches `(gap2/gap1)³` to 2%.
 *   6. (Lab WebGPU) `SheetGapSync` matches a 3-step-lagged readback with its
 *      issued `held` snapshot, leaving zero phantom hand dent on a lone sheet.
 *   7. No GPU validation errors.
 */
import { build } from 'esbuild';
import { existsSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const out = 'node_modules/.cache/sheetgap-lib.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/sheet.ts'; export { kickPress, KICK_HOLD } from './src/lib/squish.ts';",
    resolveDir: '.',
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'warning',
});
const { RhythmSheet, stampedVolume, plateRest, STEFAN_FILM, GAP_FLOOR, kickPress, KICK_HOLD } = await import(`../${out}`);

const NU = 1e-4;
const SP = 0.01;
const K = -Math.log(1 - SP);
const LAW = (gap, rest) => K * (Math.min(2, Math.max(GAP_FLOOR, gap) / rest) / STEFAN_FILM) ** 3;

function buildHandPlateGap(L, restAt, dent, cx, cy, targetGap) {
  const plateGap = new Float32Array(L * L);
  const ci = Math.min(L - 1, Math.max(0, Math.floor(cx * L)));
  const cj = Math.min(L - 1, Math.max(0, Math.floor(cy * L)));
  const cIdx = ci + cj * L;
  const handPeak = restAt(ci, cj) - dent[cIdx] - targetGap;
  if (!(handPeak > 0.0005)) {
    throw new Error(`targetGap ${targetGap} is not below rest-dent (${(restAt(ci, cj) - dent[cIdx]).toFixed(4)}) at (${cx}, ${cy})`);
  }
  const sigma2 = 0.12 * 0.12;
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const idx = i + j * L;
    const dx = (i + 0.5) / L - (ci + 0.5) / L;
    const dy = (j + 0.5) / L - (cj + 0.5) / L;
    const hand = handPeak * Math.exp(-0.5 * (dx * dx + dy * dy) / sigma2);
    plateGap[idx] = Math.max(GAP_FLOOR, restAt(i, j) - dent[idx] - hand);
  }
  return { plateGap, ci, cj, cIdx };
}

function measureNode(curve, cx, cy, g1, g2, amount = 0.08) {
  const L = 64;
  const R = kickPress(NU, 0).radii[0] / 128;
  const restAt = (i, j) => plateRest((i + 0.5) / L, (j + 0.5) / L, curve);
  const run = (targetGap) => {
    const a = new RhythmSheet(), b = new RhythmSheet();
    a.setLiquid(NU); b.setLiquid(NU);
    const vol = stampedVolume(amount, R);
    const room = Math.max(0, restAt(Math.floor(cx * L), Math.floor(cy * L)) - GAP_FLOOR - 0.002);
    a.pressVolume(cx, cy, vol, R, KICK_HOLD, room);
    b.pressVolume(cx, cy, vol, R, KICK_HOLD, room);
    a.step(L, KICK_HOLD, 0, new Float32Array(L * L), curve);
    b.step(L, KICK_HOLD, 0, new Float32Array(L * L), curve);
    const d0 = a.heldNow();
    const { plateGap, ci, cj, cIdx } = buildHandPlateGap(L, restAt, d0, cx, cy, targetGap);
    const gapBefore = plateGap[cIdx];
    a.step(L, 1 / 60, SP, new Float32Array(L * L), curve, plateGap);
    b.step(L, 1 / 60, 0, new Float32Array(L * L), curve);
    const ha = a.heldNow()[cIdx], hb = b.heldNow()[cIdx];
    const rest = restAt(ci, cj);
    const gapAt = Math.max(GAP_FLOOR, gapBefore - (hb - d0[cIdx]));
    const rateHeld = -Math.log(ha / hb);
    const lawHeld = LAW(gapAt, rest);
    const shortcutHeld = LAW(rest - hb, rest);

    // Closest sheet node to the cell centre (ci+0.5)/L, (cj+0.5)/L.
    const n = a.n, h = n / 2;
    const ni = Math.round(((ci + 0.5) / L) * h), nj = Math.round(((cj + 0.5) / L) * h);
    const u = ni / h, v = nj / h;
    const nIdx = ni + nj * n;
    const wa = a.toSpace()[nIdx] / a.gapMetres;
    const wb = b.toSpace()[nIdx] / b.gapMetres;
    const otherAt = (() => {
      const fx = Math.max(0, Math.min(L - 1, u * L - 0.5));
      const fy = Math.max(0, Math.min(L - 1, v * L - 0.5));
      const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(L - 1, i0 + 1), j1 = Math.min(L - 1, j0 + 1);
      const tx = fx - i0, ty = fy - j0;
      const o = (ii, jj) => Math.max(0, restAt(ii, jj) - plateGap[ii + jj * L] - d0[ii + jj * L]);
      return (1 - ty) * ((1 - tx) * o(i0, j0) + tx * o(i1, j0)) + ty * ((1 - tx) * o(i0, j1) + tx * o(i1, j1));
    })();
    const restN = plateRest(u, v, curve);
    const gapNode = Math.max(GAP_FLOOR, restN - otherAt - wb);
    const rateNode = -Math.log(wa / wb);
    const lawNode = LAW(gapNode, restN);
    return { gapAt, gapNode, rateHeld, lawHeld, shortcutHeld, rateNode, lawNode };
  };
  return [run(g1), run(g2)];
}

// 1. Flat plate, two hand-pressed gaps on the same cells as the kick.
{
  const [a, b] = measureNode(0, 0.5, 0.5, 0.020, 0.010, 0.004);
  const ratioGot = b.rateHeld / a.rateHeld;
  const ratioWant = (b.gapAt / a.gapAt) ** 3;
  const nodeRatioGot = b.rateNode / a.rateNode;
  const nodeRatioWant = (b.gapNode / a.gapNode) ** 3;
  check('node flat plate: sheet suction scales with plate gap cubed at two gaps (held and solve)',
    Math.abs(a.rateHeld / a.lawHeld - 1) < 0.01
    && Math.abs(b.rateHeld / b.lawHeld - 1) < 0.01
    && Math.abs(ratioGot / ratioWant - 1) < 0.01
    && Math.abs(a.rateNode / a.lawNode - 1) < 0.01
    && Math.abs(b.rateNode / b.lawNode - 1) < 0.01
    && Math.abs(nodeRatioGot / nodeRatioWant - 1) < 0.01,
    `gap1=${a.gapAt.toFixed(4)} rate=${a.rateHeld.toExponential(3)} (law ${a.lawHeld.toExponential(3)}, shortcut ${a.shortcutHeld.toExponential(3)}), `
    + `gap2=${b.gapAt.toFixed(4)} rate=${b.rateHeld.toExponential(3)} (law ${b.lawHeld.toExponential(3)}, shortcut ${b.shortcutHeld.toExponential(3)}); `
    + `ratio ${ratioGot.toFixed(4)} vs ${ratioWant.toFixed(4)}; node ratio ${nodeRatioGot.toFixed(4)} vs ${nodeRatioWant.toFixed(4)}`);
}

// 2. Domed plate (−0.25), off-centre press (rest ≈ 0.024 at (0.37, 0.58)).
{
  const [a, b] = measureNode(-0.25, 0.37, 0.58, 0.016, 0.008, 0.003);
  const ratioGot = b.rateHeld / a.rateHeld;
  const ratioWant = (b.gapAt / a.gapAt) ** 3;
  const nodeRatioGot = b.rateNode / a.rateNode;
  const nodeRatioWant = (b.gapNode / a.gapNode) ** 3;
  check('node domed plate (-0.25, off-centre): sheet suction reads local plate gap at two gaps',
    Math.abs(a.rateHeld / a.lawHeld - 1) < 0.01
    && Math.abs(b.rateHeld / b.lawHeld - 1) < 0.01
    && Math.abs(ratioGot / ratioWant - 1) < 0.01
    && Math.abs(a.rateNode / a.lawNode - 1) < 0.01
    && Math.abs(b.rateNode / b.lawNode - 1) < 0.01
    && Math.abs(nodeRatioGot / nodeRatioWant - 1) < 0.01,
    `gap1=${a.gapAt.toFixed(4)} rate=${a.rateHeld.toExponential(3)} (law ${a.lawHeld.toExponential(3)}), `
    + `gap2=${b.gapAt.toFixed(4)} rate=${b.rateHeld.toExponential(3)} (law ${b.lawHeld.toExponential(3)}); `
    + `ratio ${ratioGot.toFixed(4)} vs ${ratioWant.toFixed(4)}; node ratio ${nodeRatioGot.toFixed(4)} vs ${nodeRatioWant.toFixed(4)}`);
}

// 3. Held finger + overlapping released dent + hand press on the same cells.
{
  const L = 64, R = kickPress(NU, 0).radii[0] / 128;
  const restAt = () => 0.03;
  const run = (targetGap) => {
    const a = new RhythmSheet(), b = new RhythmSheet(), hOnly = new RhythmSheet();
    for (const s of [a, b, hOnly]) s.setLiquid(NU);
    const vol = stampedVolume(0.001, R);
    // Released dent at (0.45, 0.50).
    for (const s of [a, b]) { s.pressVolume(0.45, 0.50, vol, R, 1 / 60); s.step(L, 1 / 60, 0, new Float32Array(L * L), 0); }
    // Held finger overlapping at (0.52, 0.50) (held for 1 s).
    for (const s of [a, b, hOnly]) s.pressVolume(0.52, 0.50, vol, R, 1);
    const d0 = a.heldNow();
    const { plateGap, cIdx } = buildHandPlateGap(L, restAt, d0, 0.45, 0.50, targetGap);
    a.step(L, 1 / 60, SP, new Float32Array(L * L), 0, plateGap);
    b.step(L, 1 / 60, 0, new Float32Array(L * L), 0);
    hOnly.step(L, 1 / 60, 0, new Float32Array(L * L), 0);
    // At node (29, 32) -> (0.453, 0.50): unheld residual is (w_total - w_held).
    const n = a.n, h = n / 2;
    const ni = Math.round(0.45 * h), nj = Math.round(0.50 * h), nIdx = ni + nj * n;
    const wa = a.toSpace()[nIdx] / a.gapMetres;
    const wb = b.toSpace()[nIdx] / b.gapMetres;
    const wh = hOnly.toSpace()[nIdx] / hOnly.gapMetres;
    const fx = Math.max(0, Math.min(L - 1, (ni / h) * L - 0.5));
    const fy = Math.max(0, Math.min(L - 1, (nj / h) * L - 0.5));
    const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(L - 1, i0 + 1), j1 = Math.min(L - 1, j0 + 1);
    const tx = fx - i0, ty = fy - j0;
    const o = (ii, jj) => Math.max(0, 0.03 - plateGap[ii + jj * L] - d0[ii + jj * L]);
    const otherAt = (1 - ty) * ((1 - tx) * o(i0, j0) + tx * o(i1, j0)) + ty * ((1 - tx) * o(i0, j1) + tx * o(i1, j1));
    const gapNode = Math.max(GAP_FLOOR, 0.03 - otherAt - wb);
    return { gapNode, rate: -Math.log((wa - wh) / (wb - wh)), law: LAW(gapNode, 0.03), cIdx };
  };
  const r1 = run(0.020), r2 = run(0.010);
  check('node held finger + overlapping dent: unheld residual relaxes at the plate gap rate',
    Math.abs(r1.rate / r1.law - 1) < 0.01 && Math.abs(r2.rate / r2.law - 1) < 0.01
    && Math.abs((r2.rate / r1.rate) / ((r2.gapNode / r1.gapNode) ** 3) - 1) < 0.01,
    `gap1=${r1.gapNode.toFixed(4)} rate=${r1.rate.toExponential(3)} (law ${r1.law.toExponential(3)}), `
    + `gap2=${r2.gapNode.toFixed(4)} rate=${r2.rate.toExponential(3)} (law ${r2.law.toExponential(3)}), `
    + `ratio ${(r2.rate / r1.rate).toFixed(4)} vs ${((r2.gapNode / r1.gapNode) ** 3).toFixed(4)}`);
}

// 4–7. Real WebGPU lab checks (skipped only if SHEETGAP_NODE=1).
if (!process.env.SHEETGAP_NODE) {
  // On `main`, `src/sim/sheetGapSync.ts` does not exist yet: build the entry stub only if present.
  const entry = existsSync('scripts/sheetgap-entry.ts') && existsSync('src/sim/sheetGapSync.ts')
    ? 'scripts/sheetgap-entry.ts' : null;
  if (!entry) {
    check('lab WebGPU: src/sim/sheetGapSync.ts exists for async plate gap sync', false, 'src/sim/sheetGapSync.ts missing on main');
  } else {
    const { openLab } = await import('./lab.mjs');
    const { page, close } = await openLab({ entry });
    const gpuErrors = [];
    page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
    try {
      const ar = await page.evaluate(() => window.sheetgapLab.checkAsyncReadback(128, 128));
      check('lab WebGPU: solver.readGapAsync() returns squeeze.read.r within 1e-6',
        ar.supported && ar.ok && ar.worst < 1e-6 && ar.minG < ar.maxG - 0.005,
        ar.supported ? (ar.ok ? `worst=${ar.worst.toExponential(2)} min=${ar.minG.toFixed(4)} max=${ar.maxG.toFixed(4)}` : ar.reason) : 'readGapAsync missing');

      const g1 = await page.evaluate(() => window.sheetgapLab.measureAtGap({ targetGap: 0.020 }));
      const g2 = await page.evaluate(() => window.sheetgapLab.measureAtGap({ targetGap: 0.010 }));
      const rGot = g2.rateHeld / g1.rateHeld;
      const rWant = (g2.gapAt / g1.gapAt) ** 3;
      const nGot = g2.rateNode / g1.rateNode;
      const nWant = (g2.gapAt / g1.gapAt) ** 3;
      check('lab WebGPU: at two real hand-pressed gaps on a kick\'s cells, sheet suction matches GPU gap law',
        Math.abs(g1.rateHeld / g1.lawPlate - 1) < 0.02
        && Math.abs(g2.rateHeld / g2.lawPlate - 1) < 0.02
        && Math.abs(g1.rateHeld / g1.gpuRate - 1) < 0.02
        && Math.abs(g2.rateHeld / g2.gpuRate - 1) < 0.02
        && Math.abs(rGot / rWant - 1) < 0.02
        && Math.abs(g1.rateNode / g1.lawPlate - 1) < 0.02
        && Math.abs(g2.rateNode / g2.lawPlate - 1) < 0.02
        && Math.abs(nGot / nWant - 1) < 0.02,
        `gap1=${g1.gapAt.toFixed(4)} sheet=${g1.rateHeld.toExponential(3)} gpu=${g1.gpuRate.toExponential(3)} law=${g1.lawPlate.toExponential(3)} (shortcut ${g1.lawShortcut.toExponential(3)}); `
        + `gap2=${g2.gapAt.toFixed(4)} sheet=${g2.rateHeld.toExponential(3)} gpu=${g2.gpuRate.toExponential(3)} law=${g2.lawPlate.toExponential(3)} (shortcut ${g2.lawShortcut.toExponential(3)}); `
        + `ratio ${rGot.toFixed(4)} vs ${rWant.toFixed(4)}; node ratio ${nGot.toFixed(4)} vs ${nWant.toFixed(4)}`);

      const ls = await page.evaluate(() => window.sheetgapLab.checkLaggedSync({}));
      check('lab WebGPU: lagged async readback leaves zero phantom hand dent on a lone sheet',
        ls.supported && ls.landed && ls.worst < 1e-5 * Math.max(ls.peak, 1e-6),
        ls.supported ? `landed=${ls.landed} worst=${ls.worst?.toExponential(2)} peak=${ls.peak?.toExponential(2)}` : 'missing');
    } finally {
      await close();
    }
    check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 2).join(' | '));
  }
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
