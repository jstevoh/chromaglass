#!/usr/bin/env node
/**
 * The rim's pinned meniscus in the thin-gap pressure solve (PLAN 38r-16b):
 *
 *   npm run rimpin
 *
 * What was wrong on main. With air standing at the cover's rim (wet < A),
 * `wetAdvect` refused liquid out past the cover's edge so the field kept the
 * ledger's volume, but the pressure solve still treated every rim face as an
 * open Dirichlet boundary with the rim's white roughness (±0.6 of 2σ cosθ/h).
 * Where that roughness outweighed a gentle pull's suction, the solve asked
 * for outward liquid flow across rim faces (`v_out > 0`), and because the
 * carry refused to let it out, liquid stacked in the rim's cells (`w` well
 * above 1, 1.62 at Thickness 0.6, hand −0.15, seed 1, and up to 2.10 on the
 * rim run after the bead empties) until `wetRelax` smeared it back in.
 *
 * The real phenomenon is Gibbs's inequality at a sharp edge: a contact line
 * pinned at the cover's lip is a no-flux face while the meniscus sits between
 * the two faces' contact angles, opening only to draw air in (or bead liquid
 * back in) below the receding jump, or to release liquid past the rim once
 * pressure exceeds the advancing pinning limit P_hold = 2σ sinθ / h.
 *
 * What this checks:
 *   1. Gentle pull with air at the rim (Thickness 0.6, full cover, hand −0.15,
 *      seed 1, 20 steps): the pressure solve asks for no outward rim flux
 *      (outFaces = 0, maxOutV <= 0.01), step 1 (pure liquid-to-rim faces, no
 *      interior air pockets yet) does not stack liquid (maxW <= 1.05), and
 *      field liquid volume matches the ledger to 0.5%.
 *   2. Gentler pull (Thickness 0.6, full cover, hand −0.10, seed 3, 20 steps),
 *      where roughness outweighs suction across an even larger share of the rim.
 *   3. Harder pull before the 4 mm ceiling (Thickness 0.6, full cover,
 *      hand −0.40, seed 1, steps while wet > 0.55 A).
 *   4. Critical-force pinning and release on a full cover at water's 2 mm gap
 *      (P_hold = 2σ sin60° / 2 mm = 62.35 Pa): stays pinned below P_hold
 *      (hand 0 → 49.05 Pa and hand +0.01 → 59.05 Pa, bead = 0), releases above
 *      P_hold (hand +0.02 → 69.05 Pa, bead > 0 and h falls), volume kept to 0.5%.
 *
 * Across steps 2–20 we also print maxLiqW and maxAirW separately: once air
 * invades cells right beside the rim, interior liquid-to-air capillary surge
 * (not rim outflow) can still overfill those dead-end air cells in wetAdvect.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  ok ? passed++ : failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const libOut = 'node_modules/.cache/rimpin-lib.mjs';
await build({
  stdin: { contents: "export * from './src/lib/cover.ts'; export { thicknessViscosity, OPEN_RIM } from './src/lib/turntable.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: libOut, logLevel: 'warning',
});
const C = await import(`../${libOut}`);
const A = C.COVER_AREA;
const N = 192;
const STILL = { thinGap: 1, gapSpring: 0 };
const OUT_VEL_BAR = 0.01;
const RIM_W_BAR = 1.05;
const VOL_BAR = 0.005;

async function measurePull(page, { th, ml, hand, seed, maxSteps, minWetShare = 0 }) {
  await page.evaluate(async ([n, over]) => {
    await lab.create(n, n);
    await lab.step(1, over);
  }, [N, { ...STILL, gapThickness: th, liquidMl: ml, coverHand: 0, airSeed: seed }]);

  const cellArea = ((2 * C.COVER_RADIUS) / N) ** 2;
  let maxOutV = 0, maxOutStep = 0, totalOutFaces = 0, stepsWithOut = 0;
  let step1OutFaces = 0, step1MaxW = 0, step1Over1 = 0;
  let maxLiqW = 0, maxAirW = 0, maxVolErr = 0, maxVolStep = 0;
  let stepsRun = 0, endWet = 1;

  for (let k = 0; k < maxSteps; k++) {
    const r = await page.evaluate(async ([over, n]) => {
      await lab.step(1, over);
      const s = lab.coverState();
      const w = await lab.wet();
      const solver = lab.solver();
      const device = solver.device;
      const readBuf = async (buf, count) => {
        if (!buf || buf.size < count * 4) return null;
        const b = device.createBuffer({ size: count * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = device.createCommandEncoder();
        enc.copyBufferToBuffer(buf, 0, b, 0, count * 4);
        device.queue.submit([enc.finish()]);
        await b.mapAsync(GPUMapMode.READ);
        const arr = Array.from(new Float32Array(b.getMappedRange().slice(0)));
        b.unmap();
        b.destroy();
        return arr;
      };
      const mob = await readBuf(solver.hsMob, n * n);
      const flow = await readBuf(solver.hsFlow, n * n * 4);
      return { s, w, mob, flow, rimIsAir: solver.rimIsAir };
    }, [{ ...STILL, gapThickness: th, liquidMl: ml, coverHand: hand, airSeed: seed }, N]);

    if (minWetShare > 0 && r.s.wet <= minWetShare * A) break;
    stepsRun++;
    endWet = r.s.wet / A;

    let stepOutFaces = 0;
    let sumW = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const rUv = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5);
        const isRim = rUv >= C.OPEN_RIM || x === 0 || y === 0 || x === N - 1 || y === N - 1;
        const wi = r.w[i];
        if (!isRim) {
          sumW += wi;
          const isLiq = !r.mob || r.mob[i] >= 0;
          if (isLiq) { if (wi > maxLiqW) maxLiqW = wi; }
          else if (wi > maxAirW) maxAirW = wi;
          if (k === 0) {
            if (wi > step1MaxW) step1MaxW = wi;
            if (wi > 1.001) step1Over1++;
          }
        }
        if (r.rimIsAir && r.mob && r.mob[i] >= 0 && r.flow) {
          const east = r.flow[4 * i], north = r.flow[4 * i + 1];
          const west = x > 0 ? r.flow[4 * (i - 1)] : 0;
          const south = y > 0 ? r.flow[4 * (i - N) + 1] : 0;
          for (const [dx, dy, vout] of [[1, 0, east], [-1, 0, -west], [0, 1, north], [0, -1, -south]]) {
            const nx = x + dx, ny = y + dy;
            const oob = nx < 0 || ny < 0 || nx >= N || ny >= N;
            const nRim = oob || Math.hypot((nx + 0.5) / N - 0.5, (ny + 0.5) / N - 0.5) >= C.OPEN_RIM;
            if (nRim && vout > OUT_VEL_BAR) {
              stepOutFaces++;
              if (vout > maxOutV) { maxOutV = vout; maxOutStep = k + 1; }
            }
          }
        }
      }
    }
    if (k === 0) step1OutFaces = stepOutFaces;
    if (stepOutFaces > 0) stepsWithOut++;
    totalOutFaces += stepOutFaces;

    const fieldVol = sumW * cellArea * r.s.h;
    const volErr = Math.abs(fieldVol - r.s.plate) / Math.max(r.s.plate, 1e-12);
    if (volErr > maxVolErr) { maxVolErr = volErr; maxVolStep = k + 1; }
  }

  return { stepsRun, endWet, maxOutV, maxOutStep, totalOutFaces, stepsWithOut, step1OutFaces, step1MaxW, step1Over1, maxLiqW, maxAirW, maxVolErr, maxVolStep };
}

const { page, close } = await openLab();
try {
  // 1–3: air at the rim under gentle, gentler, and harder lifts (before the 4 mm ceiling).
  for (const [label, cfg] of [
    ['gentle pull (Thickness 0.6, hand −0.15, seed 1)', { th: 0.6, ml: C.COVER_FULL_ML, hand: -0.15, seed: 1, maxSteps: 20 }],
    ['gentler pull (Thickness 0.6, hand −0.10, seed 3)', { th: 0.6, ml: C.COVER_FULL_ML, hand: -0.10, seed: 3, maxSteps: 20 }],
    ['hard pull before ceiling (Thickness 0.6, hand −0.40, seed 1)', { th: 0.6, ml: C.COVER_FULL_ML, hand: -0.40, seed: 1, maxSteps: 12, minWetShare: 0.55 }],
  ]) {
    const m = await measurePull(page, cfg);
    const ok = m.totalOutFaces === 0 && m.maxOutV <= OUT_VEL_BAR && m.step1MaxW <= RIM_W_BAR && m.maxVolErr <= VOL_BAR;
    check(
      `${label}: no outward rim flux, no step-1 rim w stacking, volume kept to 0.5%`,
      ok,
      `${m.stepsRun} steps (wet→${m.endWet.toFixed(3)} A), outFaces=${m.totalOutFaces} (${m.stepsWithOut} steps, step1=${m.step1OutFaces}), maxOutV=${m.maxOutV.toFixed(4)} (step ${m.maxOutStep}), step1MaxW=${m.step1MaxW.toFixed(4)} (${m.step1Over1} cells >1.001), maxLiqW=${m.maxLiqW.toFixed(4)}, maxAirW=${m.maxAirW.toFixed(4)}, volErr=${(m.maxVolErr * 100).toFixed(3)}% (step ${m.maxVolStep})`,
    );
  }

  // 4: critical-force Gibbs pin/release threshold on a full cover of water (P_hold = 62.35 Pa).
  {
    const sigma = C.carrierTension(C.thicknessViscosity(0));
    const h0 = C.COVER_FULL_ML * 1e-6 / A;
    const pHold = C.holdPressure(sigma, h0);
    const runForce = async (hand) => {
      await page.evaluate(async ([n, over]) => {
        await lab.create(n, n);
        await lab.step(30, over);
      }, [N, { ...STILL, gapThickness: 0, liquidMl: C.COVER_FULL_ML, coverHand: hand }]);
      return page.evaluate(() => lab.coverState());
    };
    const rest = await runForce(0);
    const below = await runForce(0.01);
    const above = await runForce(0.02);
    const pRest = C.weightPressure(C.COVER_GLASS_G);
    const pBelow = pRest + 0.01 * C.HAND_PA;
    const pAbove = pRest + 0.02 * C.HAND_PA;
    const cons = (s) => Math.abs(s.plate + s.bead + s.off - s.added) / Math.max(s.added, 1e-12);
    const ok = pRest < pHold && pBelow < pHold && pAbove > pHold
      && rest.bead === 0 && Math.abs(rest.h - h0) / h0 < 1e-6 && cons(rest) <= VOL_BAR
      && below.bead === 0 && Math.abs(below.h - h0) / h0 < 1e-6 && cons(below) <= VOL_BAR
      && above.bead > 0 && above.h < h0 && cons(above) <= VOL_BAR;
    check(
      'critical force at the rim: pinned below P_hold, releases above P_hold, volume kept to 0.5%',
      ok,
      `P_hold=${pHold.toFixed(2)} Pa; at ${pRest.toFixed(2)} Pa bead=${(rest.bead * 1e6).toFixed(4)} mL dh=${((rest.h - h0) * 1e6).toFixed(3)} µm err=${(cons(rest) * 100).toFixed(4)}%; at ${pBelow.toFixed(2)} Pa bead=${(below.bead * 1e6).toFixed(4)} mL dh=${((below.h - h0) * 1e6).toFixed(3)} µm err=${(cons(below) * 100).toFixed(4)}%; at ${pAbove.toFixed(2)} Pa bead=${(above.bead * 1e6).toFixed(4)} mL dh=${((above.h - h0) * 1e6).toFixed(3)} µm err=${(cons(above) * 100).toFixed(4)}%`,
    );
  }
} finally {
  await close();
}

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
