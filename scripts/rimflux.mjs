#!/usr/bin/env node
/**
 * Counter-current two-phase exchange across the open rim (PLAN 18g-8i).
 *
 *   npm run rimflux
 *
 * What was wrong: since 18g-8e the thin solve gives an open rim face two
 * sub-faces, oil driven to e_o = 2σ_o·sinθ/h − P and water at p = 0. When the
 * glass outweighs the oil's edge (e_o < 0) and the water is drawn back in
 * (p′ < 0), the two phases cross the face in opposite directions: oil leaves
 * at G·c·(p′ − e_o) while water enters at G·(1 − c)·p′ (plus c and 1 − c of
 * the face's star flux). The oil carry moved only the face's NET flux, so on
 * counter-current rim faces it carried about half the oil the solve drove out
 * (1.06 carried against 2.15 driven by step 108 on the 128² edge lens under
 * the standard glass, ratio 0.49, docs/plan/log/2026-12/23-18g-8e-two-edge-rim.md).
 *
 * This steps the edge lens at 128² for 108 steps (the 18g-8e probe), reading
 * the solve's own mobility planes (m, b, J), faces (hsFlow), gap (squeeze)
 * and oil (mix and trough beads) every step to sum the oil the solve drove
 * across open rim faces against the oil the carry took out of the dish.
 *
 * What the solve drove is read from the shares of the face the solve itself
 * opened (hsPrep): s_o to the oil (the mobility's fourth N²), b shut (the
 * second). Its net face velocity is v = ((1 − b)·(star + N·G·p′) − N·G·J)/h
 * with J = s_o·e_o, so the oil's part, s_o·(star + N·G·(p′ − e_o))/h, is
 * s_o/(1 − b)·(v − v_J) + v_J, v_J = −N·G·J/h. Until 18g-8i every open face
 * had s_o = c and b = 0, and this read c·v + (1 − c)·v_J, the same sum with
 * those put in. But c of the face was more than the solve could be given: the
 * cell held less oil than that in a step, and the trough less water than the
 * 1 − c it drew in, so the solve now opens less, and a sum still written in c
 * would count oil it no longer asks for.
 *
 *
 *   1. No GPU validation errors.
 *   2. By step 108, the solve drives real oil out of the dish (driven > 0.5
 *      cells' worth) across counter-current open rim faces, and the oil the
 *      carry takes across the open rim is within 10% of the oil driven out
 *      (|carried / driven − 1| <= 0.10).
 *   3. And it is not by asking for less: at half the time step, over the same
 *      time, where no cell is asked for near what it holds, the dish loses the
 *      same oil within 5% (read at step 54 against 108 half steps).
 *   4. The plate's total liquid is kept to 0.5%: total oil across dish and
 *      trough (including trough beads) and the dish's liquid column Σ h stay
 *      within 0.5% of their starting totals.
 */
import { openLab } from './lab.mjs';
import { OPEN_RIM, DISH_REST_GAP } from '../src/lib/turntable.ts';
import { stepDisplacement } from '../src/lib/detailFlow.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 128;
const R = 0.06;
const THICK = 0.45;
const STEPS = 108;
const REST_GAP = DISH_REST_GAP;
const DT = 0.004;
const ADV = 1;
const DISP = stepDisplacement(DT, ADV, N);

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => {
  if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200));
});

let r;
try {
  r = await page.evaluate(async ({ N, R, THICK, STEPS, OPEN_RIM, REST_GAP, DT, ADV, DISP }) => {
    const T = { thinGap: 1, gapThickness: THICK, gapSpring: 0, oilTension: 0.9, oilBodies: 1, diff: 0, dt: DT, advection: ADV };
    await lab.create(N, N);
    const s = lab.solver();
    const device = s.device;

    const readBuf = async (buf, floats, label) => {
      const size = floats * 4;
      const dst = device.createBuffer({ label, size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder({ label });
      enc.copyBufferToBuffer(buf, 0, dst, 0, size);
      device.queue.submit([enc.finish()]);
      await dst.mapAsync(GPUMapMode.READ);
      const out = new Float32Array(dst.getMappedRange().slice(0));
      dst.unmap();
      dst.destroy();
      return out;
    };

    const nn = N * N;
    const pastRim = (x, y) => Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) >= OPEN_RIM || x === 0 || y === 0 || x === N - 1 || y === N - 1;
    const rimMask = new Uint8Array(nn);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rimMask[x + y * N] = pastRim(x, y) ? 1 : 0;

    const snapshot = async () => {
      const mix = (await lab.chemistry('mix')).data;
      const sq = await s.readSqueeze();
      const bead = await s.readMixBead();
      let dishOil = 0, troughOil = 0, beadOilSum = 0, dishH = 0, troughH = 0, beadHSum = 0;
      let maxTroughC = 0, minDishC = 0;
      for (let i = 0; i < nn; i++) {
        const c = mix[i * 4];
        const h = sq ? Math.max(sq.gap[i], 0.004) / REST_GAP : 1;
        if (rimMask[i]) {
          troughOil += c * h;
          troughH += h;
          if (bead) {
            beadOilSum += bead.oil[i];
            beadHSum += bead.bead[i];
          }
          if (c > maxTroughC) maxTroughC = c;
        } else {
          dishOil += c * h;
          dishH += h;
          if (c < minDishC) minDishC = c;
        }
      }
      return {
        mix,
        gap: sq ? sq.gap : null,
        dishOil,
        troughOil,
        beadOilSum,
        totalOil: dishOil + troughOil + beadOilSum,
        dishH,
        troughH,
        beadHSum,
        totalLiquid: dishH + troughH + beadHSum,
        maxTroughC,
        minDishC,
      };
    };

    const lensX = 0.5 - (0.5 - R);
    s.addMix(lensX, 0.5, R, { oil: 1 });
    // Ensure thin gap buffers exist before the first snapshot.
    await lab.step(0, T);
    const start = await snapshot();

    let prev = start;
    let driven = 0;
    let drivenNoStar = 0;
    let netOut = 0;
    let carriedFromDish = 0;
    let openFaceSteps = 0;
    let counterFaceSteps = 0;
    let maxFaceOilC = 0;
    let maxFaceNetC = 0;
    let lostHalfway = 0;

    for (let k = 0; k < STEPS; k++) {
      await lab.step(1, T);
      const cur = await snapshot();
      const mob = await readBuf(s.hsMob, 4 * nn, 'rimflux mob');
      const flow = await readBuf(s.hsFlow, 4 * nn, 'rimflux flow');
      // After step k, carried out of the dish this step is prev.dishOil - cur.dishOil.
      carriedFromDish += prev.dishOil - cur.dishOil;

      const gapNow = cur.gap;
      const hOf = (i) => gapNow ? Math.max(gapNow[i], 0.004) / REST_GAP : 1;

      // Every interior face (east and north) crossing the open rim.
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const i = x + y * N;
          for (let ax = 0; ax < 2; ax++) {
            const bx = x + (ax === 0 ? 1 : 0);
            const by = y + (ax === 1 ? 1 : 0);
            if (bx >= N || by >= N) continue;
            const j = bx + by * N;
            const mi = mob[i], mj = mob[j];
            if ((mi < 0) === (mj < 0)) continue;
            const d = mi >= 0 ? i : j;
            const t = mi >= 0 ? j : i;
            const md = mob[d], mt = Math.abs(mob[t]);
            const bd = mob[nn + d];
            const jd = mob[2 * nn + d];
            // The oil's valve is open where the solve opened a share of the face to it (hsPrep).
            const so = mob[3 * nn + d];
            if (so <= 0) continue;

            const sOut = mi >= 0 ? 1 : -1;
            const vOut = sOut * flow[i * 4 + ax];
            const hf = 0.5 * (hOf(d) + hOf(t));
            const G = 2 * md * mt / Math.max(md + mt, 1e-20);
            const vJ = -N * G * jd / Math.max(hf, 1e-9);
            const vOil = so / Math.max(1 - bd, 1e-6) * (vOut - vJ) + vJ;
            const pd = flow[d * 4 + 2];
            const vOilNoStar = N * G * (so * pd - jd) / Math.max(hf, 1e-9);
            const stepScale = hf * DISP * N;

            driven += vOil * stepScale;
            drivenNoStar += vOilNoStar * stepScale;
            netOut += Math.max(vOut, 0) * stepScale;
            openFaceSteps++;
            if (vOil > 0 && vOut < vOil) counterFaceSteps++;
            const faceOilC = Math.abs(vOil) * DISP * N;
            const faceNetC = Math.abs(vOut) * DISP * N;
            if (faceOilC > maxFaceOilC) maxFaceOilC = faceOilC;
            if (faceNetC > maxFaceNetC) maxFaceNetC = faceNetC;
          }
        }
      }
      prev = cur;
      if (2 * (k + 1) === STEPS) lostHalfway = start.dishOil - cur.dishOil;
    }

    const end = prev;
    // 3: the same lens over the first half of that time, at half the step (STEPS halves).
    await lab.create(N, N);
    lab.solver().addMix(lensX, 0.5, R, { oil: 1 });
    const half = { ...T, dt: DT / 2, magnetSeconds: 1 / 120 };
    await lab.step(0, half);
    const dishOilNow = async () => {
      const mix = (await lab.chemistry('mix')).data, sq = await lab.solver().readSqueeze();
      let oil = 0;
      for (let i = 0; i < nn; i++) if (!rimMask[i]) oil += mix[i * 4] * (sq ? Math.max(sq.gap[i], 0.004) / REST_GAP : 1);
      return oil;
    };
    const halfStart = await dishOilNow();
    await lab.step(STEPS, half);
    const lostInHalves = halfStart - await dishOilNow();
    return {
      start: { dishOil: start.dishOil, troughOil: start.troughOil, beadOilSum: start.beadOilSum, totalOil: start.totalOil, dishH: start.dishH, totalLiquid: start.totalLiquid },
      end: { dishOil: end.dishOil, troughOil: end.troughOil, beadOilSum: end.beadOilSum, totalOil: end.totalOil, dishH: end.dishH, totalLiquid: end.totalLiquid, maxTroughC: end.maxTroughC, minDishC: end.minDishC },
      lostHalfway,
      lostInHalves,
      driven,
      drivenNoStar,
      netOut,
      carried: carriedFromDish,
      troughGain: (end.troughOil + end.beadOilSum) - (start.troughOil + start.beadOilSum),
      openFaceSteps,
      counterFaceSteps,
      maxFaceOilC,
      maxFaceNetC,
    };
  }, { N, R, THICK, STEPS, OPEN_RIM, REST_GAP, DT, ADV, DISP });
} finally {
  await close();
}

const ratio = r.carried / Math.max(r.driven, 1e-9);
const oilDrift = r.end.totalOil / Math.max(r.start.totalOil, 1e-9) - 1;
const dishHDrift = r.end.dishH / Math.max(r.start.dishH, 1e-9) - 1;
const plateLiqDrift = r.end.totalLiquid / Math.max(r.start.totalLiquid, 1e-9) - 1;
const pct = (v) => `${(100 * v).toFixed(3)}%`;

check('no GPU pass failed validation', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
check('by step 108 on the 128² edge lens, the carry takes across the open rim within 10% of the oil the solve drives out there',
  r.driven > 0.5 && r.counterFaceSteps > 0 && Math.abs(ratio - 1) <= 0.10,
  `carried ${r.carried.toFixed(3)} against driven ${r.driven.toFixed(3)} (ratio ${ratio.toFixed(3)}; G·c·(p′ − e_o) alone ${r.drivenNoStar.toFixed(3)}, net outward ${r.netOut.toFixed(3)}, trough gain ${r.troughGain.toFixed(3)}); dish oil ${r.start.dishOil.toFixed(3)} → ${r.end.dishOil.toFixed(3)}; ${r.openFaceSteps} open face-steps (${r.counterFaceSteps} counter-current); peak face C oil ${r.maxFaceOilC.toFixed(4)} net ${r.maxFaceNetC.toFixed(4)}`);
check('at half the time step the dish loses the same oil over the same time, within 5% (the solve asks for no less to agree)',
  r.lostInHalves > 0.5 && Math.abs(r.lostHalfway / r.lostInHalves - 1) <= 0.05,
  `${r.lostHalfway.toFixed(3)} in ${STEPS / 2} steps against ${r.lostInHalves.toFixed(3)} in ${STEPS} halves (${pct(r.lostHalfway / Math.max(r.lostInHalves, 1e-9) - 1)})`);
check('total liquid and total oil on the plate are kept to 0.5%',
  Math.abs(oilDrift) <= 0.005 && Math.abs(dishHDrift) <= 0.005,
  `total oil ${r.start.totalOil.toFixed(3)} → ${r.end.totalOil.toFixed(3)} (${pct(oilDrift)}), dish Σh ${r.start.dishH.toFixed(1)} → ${r.end.dishH.toFixed(1)} (${pct(dishHDrift)}), plate liquid ${r.start.totalLiquid.toFixed(1)} → ${r.end.totalLiquid.toFixed(1)} (${pct(plateLiqDrift)}); min dish c ${r.end.minDishC.toFixed(4)}, max trough c ${r.end.maxTroughC.toFixed(4)}`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
