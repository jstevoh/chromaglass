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
 *
 *   npm run layerpull
 */
import { openLab } from './lab.mjs';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const N = 128;
const STEP = 0.05;
const R0 = 0.04;
const TIMES = [0.25, 0.5, 1, 2];
const DEPTH_MM = 0.5;
const THIN = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };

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
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
