#!/usr/bin/env node
/**
 * The logo and title pad thins under shear by Carreau's law (PLAN 37x-12a, 53-17e).
 *
 * WHAT WAS WRONG. The pad poured under a logo reveal or ink title (src/lib/
 * inkTitle.ts, inkTitleCarrier and inkTitlePad) was a Newtonian liquid twenty
 * times the plate's viscosity (INK_TITLE_THICK). A real gum-thickened ink
 * (xanthan, guar) is thick at rest and thins where it is sheared, a power law
 * with index n near 0.3. With 53-17's Shear Thinning dial at 0 (every look's
 * default), the pad held the logo against the look's flow and held it just as
 * hard against the release's rods.
 *
 * WHAT THIS MEASURES. Lab, 128^2, software WebGPU, Shear Thinning dial at 0
 * throughout. Reads the drag hsPrep actually hands the pressure solve through
 * readGapMobility() — never a stored share buffer alone, because the 53-17
 * review caught a kernel whose stored share was right while the drag it
 * applied was wrong:
 *
 *  a. Pad at rest (poured, nothing pushing): drag in pure pad cells is within
 *     2% of INK_TITLE_THICK times the plate's drag.
 *  b. Pad sheared (a steady stream-function push with the real inkTitleCarrier
 *     and dial at 0): in pure pad cells the drag ratio over the Newtonian drag
 *     equals Carreau's law at 6 U / h with n = 0.3 and floor mu_water / mu_pad
 *     (written out here, not read from src/lib/rheology.ts), eased one step
 *     over 0.05 s, worst cell within 1e-3. Measured both early (step 4, still
 *     easing) and settled (step 21, near steady state). Prints how far the
 *     drag fell.
 *  c. Control on the old path: the same push on a pad poured with shearIndex 1
 *     reads the full Newtonian drag (ratio 1) in every pure pad cell.
 *  d. No leak into the plate: cells with no pad in them read the exact same
 *     mobility bits as the identical run poured with no shearIndex.
 *  e. Stability and validation: no GPU validation errors, and all fields
 *     (vel, dye, species, mobility) finite after 40 steps under the hardest
 *     push.
 *  f. After clearChemistry(): pad poured, clearChemistry(), one step, then a
 *     thick Newtonian liquid (lnNu 6, index 1.47) poured both with volume and
 *     in place and pushed 5 steps; every cell's mobility matches the same run
 *     with no pad ever laid bit for bit.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f = (x, d = 4) => Number(x).toFixed(d);

const gpuErrors = [];
const listen = (page) => page.on('console', (m) => {
  if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200));
});

mkdirSync('node_modules/.cache', { recursive: true });
const entry = 'node_modules/.cache/padthin-entry.ts';
writeFileSync(entry, [
  "import '../../scripts/lab-entry.ts';",
  "import * as ink from '../../src/lib/inkTitle.ts';",
  '(window as unknown as { ink: typeof ink }).ink = ink;',
  '',
].join('\n'));

const { page, close } = await openLab({ entry, software: true });
listen(page);

try {
  const r = await page.evaluate(async () => {
    const N = 128, TH = 0.45, PAD_R = 0.22;
    const S = lab.shear;
    const law = (rate, n, floor) => floor + (1 - floor) * (1 + (0.1 * rate) ** 2) ** ((n - 1) / 2);

    const makePadMask = () => {
      const m = new Float32Array(N * N);
      for (let j = 0; j < N; j++) {
        const y = (j + 0.5) / N - 0.5;
        for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N - 0.5;
          if (x * x + y * y <= PAD_R * PAD_R) m[i + j * N] = 1;
        }
      }
      return m;
    };

    const padMask = makePadMask();
    const inkMask = new Float32Array(padMask);
    // `inertia: 0` skips carryMomentum so velForced equals hsPrev (the exact u0 hsPrep reads);
    // `dimmer: 0` shuts off decayDye's stochastic lamp-heat rounding into vel.z so non-pad
    // cells compare bit for bit without dye drift altering fClear via heatRound.
    // Line e runs with the app's real inertia and dimmer enabled.
    const over = (drip = 0, full = false) => full
      ? { thinGap: 1, gapThickness: TH, gapSpring: 0, drip, plateUpright: 0, shearThinning: 0 }
      : { thinGap: 1, gapThickness: TH, gapSpring: 0, drip, plateUpright: 0, shearThinning: 0, inertia: 0, dimmer: 0 };

    const pushVel = (amp) => {
      const vel = new Float32Array(N * N * 4);
      const k = Math.PI / (N / 4);
      for (let j = 0; j < N; j++) {
        const yy = j + 0.5, sy = Math.sin(k * yy), cy = Math.cos(k * yy);
        for (let i = 0; i < N; i++) {
          const xx = i + 0.5, sx = Math.sin(k * xx), cx = Math.cos(k * xx);
          const o = (i + j * N) * 4;
          vel[o] = amp * sx * cy;
          vel[o + 1] = -amp * cx * sy;
        }
      }
      return vel;
    };

    const buildCarrier = (mode) => {
      const plateNu = lab.thinGapViscosity(TH);
      const base = ink.inkTitleCarrier(plateNu, padMask);
      if (mode === 'app') return base;
      if (mode === 'one') return { ...base, shearIndex: 1 };
      return { share: base.share, lnNu: base.lnNu, index: base.index, mask: base.mask };
    };

    const pourAndPrime = async (mode) => {
      await lab.create(N, N);
      const o = over(0);
      await lab.step(1, o, true);
      const carrier = buildCarrier(mode);
      const ok = lab.solver().pourInk(inkMask, N, [0.5, 0.2, 0.1], 1, carrier);
      if (!ok) throw new Error(`pourInk returned false for mode ${mode}`);
      await lab.step(1, o, true);
      const mob = await lab.solver().readGapMobility();
      const sp = await lab.field('species');
      return { mob: mob.data, sp, carrier };
    };

    // a. Pad at rest.
    const rest = await pourAndPrime('app');
    let padDragSum = 0, padN = 0, plateDragSum = 0, plateN = 0;
    for (let c = 0; c < N * N; c++) {
      const m = rest.mob[c], sr = rest.sp[c * 4];
      if (!(m > 0)) continue;
      const d = 1 / m - 1;
      if (sr > 0.999) { padDragSum += d; padN++; }
      else if (sr === 0) { plateDragSum += d; plateN++; }
    }
    const padMean = padDragSum / Math.max(1, padN);
    const plateMean = plateDragSum / Math.max(1, plateN);
    const restRatio = padMean / plateMean;

    // b. Pad sheared (early step 4 and settled step 21) with the app's carrier, dial at 0.
    const plateNu = lab.thinGapViscosity(TH);
    const lnClear = Math.log(plateNu / 1e-6);
    const floor = 1e-6 / (plateNu * ink.INK_TITLE_THICK);
    const dish = lab.solver().dishMetres, disp = lab.stepDisplacement(N), secs = lab.stepSeconds;
    const easeK = 1 - Math.exp(-secs / 0.05);
    const PUSH = 350 * secs;
    const velPush = pushVel(PUSH);
    const cellNewtDrag = (sp, c, g) => plateMean * Math.exp(sp[c * 4 + 1] - Math.min(1, Math.max(0, sp[c * 4])) * lnClear) * (0.03 / g) ** 2;
    const runSheared = async (mode, at) => {
      await pourAndPrime(mode);
      const o = over(0);
      let spPrev = null, sqPrev = null;
      for (let s = 0; s < at; s++) {
        lab.addVel(velPush); lab.flush();
        if (s === at - 1) { spPrev = await lab.field('species'); sqPrev = (await lab.squeeze()).gap; }
        await lab.step(1, o, true);
      }
      const mBefore = (await lab.solver().readGapMobility()).data;
      const v = await lab.field('vel');
      const sq = await lab.squeeze();
      const sp0 = await lab.field('species');
      await lab.step(1, o, false);
      const mAfter = (await lab.solver().readGapMobility()).data;
      const sp1 = await lab.field('species');
      return { mBefore, mAfter, v, sq: sq.gap, sqPrev, spPrev, sp0, sp1 };
    };

    const libCheck = {
      wall: S.SHEAR_WALL,
      time: S.SHEAR_TIME_S,
      settle: S.SHEAR_SETTLE_S,
      off: Math.abs(S.carreau(40, 0.3, floor) - law(40, 0.3, floor)),
    };

    const sheared = [];
    let noPadCompare = null;
    for (const AT of [3, 20]) {
      const a = await runSheared('app', AT);
      const noIdx = AT === 20 ? await runSheared('none', AT) : null;
      let worst = 0, worstInfo = null, sum = 0, count = 0, minRatio = 1, maxRate = 0, worstUnEased = 0, worstNewt = 0, worstHalf = 0;
      for (let c = 0; c < N * N; c++) {
        const srP = a.spPrev[c * 4], sr0 = a.sp0[c * 4], sr1 = a.sp1[c * 4];
        const mb = a.mBefore[c], ma = a.mAfter[c];
        if (!(srP > 0.999 && sr0 > 0.999 && sr1 > 0.999 && mb > 0 && ma > 0)) continue;
        const gPrev = Math.max(a.sqPrev[c], 0.004);
        const g = Math.max(a.sq[c], 0.004);
        const kPrev = cellNewtDrag(a.spPrev, c, gPrev);
        const kCell = cellNewtDrag(a.sp0, c, g);
        const U = Math.hypot(a.v[c * 4], a.v[c * 4 + 1]) * dish * disp / secs;
        const rate = 6 * U / (g * S.GAP_FIELD_METRES);
        const srPc = Math.min(1, srP), sr0c = Math.min(1, sr0);
        const beforeRatio = (1 / mb - 1) / kPrev;
        const sBefore = 1 - Math.pow(Math.max(beforeRatio, 1e-6), 1 / srPc);
        const wantRatio = law(rate, 0.3, floor);
        const wantShare = 1 - wantRatio;
        const expectRatio = Math.pow(Math.max(1 - (sBefore + (wantShare - sBefore) * easeK), 1e-6), sr0c);
        const gotRatio = (1 / ma - 1) / kCell;
        const e = Math.abs(gotRatio - expectRatio);
        if (e > worst) { worst = e; worstInfo = { c, x: c % N, y: Math.floor(c / N), srP, sr0, gPrev, g, rate, mb, ma, sBefore, gotRatio, expectRatio }; }
        sum += e;
        count++;
        minRatio = Math.min(minRatio, gotRatio);
        maxRate = Math.max(maxRate, rate);
        worstUnEased = Math.max(worstUnEased, Math.abs(gotRatio - Math.pow(wantRatio, sr0c)));
        worstNewt = Math.max(worstNewt, Math.abs(1 - expectRatio));
        const halfRatio = Math.pow(Math.max(1 - (sBefore + ((1 - law(rate, 0.55, floor)) - sBefore) * easeK), 1e-6), sr0c);
        worstHalf = Math.max(worstHalf, Math.abs(gotRatio - halfRatio));
      }
      sheared.push({
        at: AT, count, worst, worstInfo, mean: sum / Math.max(1, count),
        minRatio, maxRate, worstUnEased, worstNewt, worstHalf,
      });

      if (noIdx) {
        const ba = new Uint32Array(Float32Array.from(a.mAfter).buffer);
        const bn = new Uint32Array(Float32Array.from(noIdx.mAfter).buffer);
        let cells = 0, diffs = 0, gResid = 0, firstDiff = null;
        for (let c = 0; c < N * N; c++) {
          const rZero = a.sp0[c * 4] === 0 && a.sp1[c * 4] === 0 && noIdx.sp0[c * 4] === 0 && noIdx.sp1[c * 4] === 0;
          if (!(rZero && a.mAfter[c] > 0 && noIdx.mAfter[c] > 0)) continue;
          const gZero = a.sp0[c * 4 + 1] === 0 && noIdx.sp0[c * 4 + 1] === 0;
          if (!gZero) { if (ba[c] !== bn[c]) gResid++; continue; }
          cells++;
          if (ba[c] !== bn[c]) {
            diffs++;
            if (!firstDiff) firstDiff = {
              c, x: c % N, y: Math.floor(c / N),
              a: a.mAfter[c], b: noIdx.mAfter[c],
              va2: a.v[c * 4 + 2], vb2: noIdx.v[c * 4 + 2],
              spa: [a.sp0[c * 4], a.sp0[c * 4 + 1], a.sp0[c * 4 + 2], a.sp0[c * 4 + 3]],
              spb: [noIdx.sp0[c * 4], noIdx.sp0[c * 4 + 1], noIdx.sp0[c * 4 + 2], noIdx.sp0[c * 4 + 3]],
              sqa: a.sq[c], sqb: noIdx.sq[c],
              mba: a.mBefore[c], mbb: noIdx.mBefore[c],
            };
          }
        }
        noPadCompare = { cells, diffs, gResid, firstDiff };
      }
    }

    // c. Control with shearIndex = 1: full Newtonian drag in every pure pad cell.
    const ctl = await runSheared('one', 20);
    let ctlCells = 0, ctlWorst = 0, ctlMin = 1;
    for (let c = 0; c < N * N; c++) {
      if (!(ctl.sp0[c * 4] > 0.999 && ctl.sp1[c * 4] > 0.999 && ctl.mAfter[c] > 0)) continue;
      const g = Math.max(ctl.sq[c], 0.004);
      const ratio = (1 / ctl.mAfter[c] - 1) / cellNewtDrag(ctl.sp0, c, g);
      ctlCells++;
      ctlWorst = Math.max(ctlWorst, Math.abs(ratio - 1));
      ctlMin = Math.min(ctlMin, ratio);
    }

    // e. Forty steps under the hardest push, all fields finite.
    await pourAndPrime('app');
    const hardVel = pushVel(600 * secs);
    const hardOver = over(2, true);
    let bad = 0, vmax = 0;
    for (let s = 0; s < 40; s++) {
      lab.addVel(hardVel); lab.flush();
      await lab.step(1, hardOver, true);
      const v = await lab.field('vel');
      const d = await lab.field('dye');
      const sp = await lab.field('species');
      const mob = (await lab.solver().readGapMobility()).data;
      for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) bad++;
      for (let i = 0; i < d.length; i++) if (!Number.isFinite(d[i])) bad++;
      for (let i = 0; i < sp.length; i++) if (!Number.isFinite(sp[i])) bad++;
      for (let i = 0; i < mob.length; i++) if (!Number.isFinite(mob[i])) bad++;
      for (let c = 0; c < N * N; c++) {
        const speed = Math.hypot(v[c * 4], v[c * 4 + 1]);
        if (Number.isFinite(speed)) vmax = Math.max(vmax, speed);
      }
    }

    // f. After clearChemistry(), a thick Newtonian pour matches a run with no pad bit for bit.
    const runAfterClear = async (withPad, volume) => {
      await lab.create(N, N);
      const o = over(0);
      await lab.step(1, o, true);
      const sv = lab.solver();
      if (withPad) {
        const ok = sv.pourInk(inkMask, N, [0.5, 0.2, 0.1], 1, buildCarrier('app'));
        if (!ok) throw new Error('pourInk returned false for clearChemistry check');
        await lab.step(1, o, true);
      }
      sv.clearChemistry();
      await lab.step(1, o, true);
      sv.pour(0.5, 0.5, 0.2, 1, { lnNu: 6, density: 1.26, index: 1.47 }, volume);
      for (let s = 0; s < 5; s++) {
        lab.addVel(velPush); lab.flush();
        await lab.step(1, o, true);
      }
      return (await sv.readGapMobility()).data;
    };
    const afterClear = [];
    for (const volume of [true, false]) {
      const ref = await runAfterClear(false, volume);
      const got = await runAfterClear(true, volume);
      const br = new Uint32Array(Float32Array.from(ref).buffer);
      const bg = new Uint32Array(Float32Array.from(got).buffer);
      let diffs = 0, over2 = 0, worst = 0, firstDiff = null;
      for (let c = 0; c < N * N; c++) {
        if (br[c] !== bg[c]) {
          diffs++;
          if (!firstDiff) firstDiff = { c, x: c % N, y: Math.floor(c / N), ref: ref[c], got: got[c] };
        }
        const a = 1 / ref[c] - 1, b = 1 / got[c] - 1;
        const e = ref[c] > 0 && got[c] > 0 ? Math.abs(b - a) / Math.max(a, 1e-6) : (br[c] !== bg[c] ? Infinity : 0);
        if (e > 0.02) over2++;
        if (e > worst) worst = e;
      }
      afterClear.push({ volume, cells: N * N, diffs, over2, worst, firstDiff });
    }

    return {
      adapter: lab.adapter(),
      thick: ink.INK_TITLE_THICK,
      floor,
      rest: { padN, plateN, padMean, plateMean, restRatio },
      libCheck,
      sheared,
      ctl: { cells: ctlCells, worst: ctlWorst, min: ctlMin },
      noPadCompare,
      hard: { bad, vmax },
      afterClear,
      carrierHasIndex: 'shearIndex' in buildCarrier('app'),
      carrierIndex: buildCarrier('app').shearIndex,
    };
  });

  const who = r.adapter ? `${r.adapter.vendor} ${r.adapter.architecture}`.trim() : 'no adapter';

  // a.
  check('pad at rest has drag within 2% of INK_TITLE_THICK times the plate\'s',
    r.rest.padN >= 500 && r.rest.plateN >= 2000 && Math.abs(r.rest.restRatio - r.thick) / r.thick < 0.02,
    `ratio ${f(r.rest.restRatio, 3)} against ${r.thick} (within 2%; pad ${r.rest.padN} cells, drag ${f(r.rest.padMean)}; plate ${r.rest.plateN} cells, drag ${f(r.rest.plateMean)}; ${who})`);

  // b.
  const BAR = 1e-3;
  const [early, settled] = r.sheared;
  check('sheared pad drag follows Carreau\'s law at n = 0.3, eased one step (dial 0)',
    r.sheared.every((x) => x.count >= 500 && x.worst < BAR && x.minRatio < 0.7 && x.worstNewt > 0.1 && x.worstHalf > 0.02)
      && early.worstUnEased > 0.01
      && r.libCheck.wall === 6 && r.libCheck.time === 0.1 && r.libCheck.settle === 0.05 && r.libCheck.off < 1e-12,
    `worst cell off by ${r.sheared.map((x) => `${x.worst.toExponential(2)} at step ${x.at + 1} (${x.count} cells, mean ${x.mean.toExponential(1)}, info ${JSON.stringify(x.worstInfo)})`).join(' and ')} (bar ${BAR}); drag fell to ${f(early.minRatio, 3)} (step 4) and ${f(settled.minRatio, 3)} (step 21) of Newtonian (peak shear ${f(settled.maxRate, 1)} /s, floor ${f(r.floor, 4)}, carrier.shearIndex ${r.carrierIndex}); un-eased would read ${f(early.worstUnEased, 3)} / ${f(settled.worstUnEased, 3)}, Newtonian ${f(early.worstNewt, 3)} / ${f(settled.worstNewt, 3)}, n=0.55 ${f(early.worstHalf, 3)} / ${f(settled.worstHalf, 3)}`);

  // c.
  check('control: same push on a pad poured with shearIndex 1 reads full Newtonian drag',
    r.ctl.cells >= 500 && r.ctl.worst < BAR,
    `worst cell off from 1.0 by ${r.ctl.worst.toExponential(2)} (min ${f(r.ctl.min, 6)}, ${r.ctl.cells} pure pad cells)`);

  // d.
  const np = r.noPadCompare;
  check('cells with no pad read the exact same mobility bits as the run with no index',
    np && np.cells >= 2000 && np.diffs === 0,
    `${np?.diffs ?? -1} differing cells of ${np?.cells ?? 0} non-pad cells (${np?.gResid ?? 0} edge cells with r=0 and residual sp.g)${np?.firstDiff ? ` (first ${JSON.stringify(np.firstDiff)})` : ''}`);

  // e.
  check('no GPU pass failed validation and all fields stay finite after 40 steps under the hardest push',
    gpuErrors.length === 0 && r.hard.bad === 0 && Number.isFinite(r.hard.vmax),
    `non-finite values ${r.hard.bad}, peak speed ${f(r.hard.vmax, 3)}, GPU errors ${gpuErrors.length}${gpuErrors.length ? ` (${gpuErrors.slice(0, 3).join(' | ')})` : ''}`);

  // f.
  check('after clearChemistry(), a thick Newtonian pour matches the run with no pad bit for bit',
    gpuErrors.length === 0 && r.afterClear.every((x) => x.diffs === 0),
    r.afterClear.map((x) => `${x.volume ? 'with volume' : 'in place'}: ${x.diffs} differing bits of ${x.cells} cells (${x.over2} off by >2%, worst drag ${(x.worst * 100).toFixed(2)}%${x.firstDiff ? `, first ${JSON.stringify(x.firstDiff)}` : ''})`).join('; '));
} catch (e) {
  check('the lab ran', false, e.message.slice(0, 300));
}

await close();
const failed = checks.filter((c) => !c.ok);
console.log(failed.length ? `\n${failed.length} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
