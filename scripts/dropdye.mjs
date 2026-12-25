#!/usr/bin/env node
/**
 * Dye on a ferrofluid drop (PLAN §29b): carried with the drop, thinned by
 * the water column over it, and shed at its rear stagnation point as a trail.
 *
 *   npm run dropdye
 *
 * What was wrong on main: `phaseDisplace` treated the ferrofluid drop as if it
 * filled the entire gap (smoothstep(0.3, 0.6, phase) -> water column 0) and
 * pushed all dye out down to zero regardless of the actual water column
 * gap - h above the drop. Measured on main with Ferro Pushes Dye at 1 (the
 * setting of Ferro Paint): a drop dragged through a yellow pool exited nearly
 * bare black (core 0.031 at t=120, 0.005 at t=180), dye poured onto the drop
 * lost 99% of its crown (1.175 -> 0.012), and even on a uniform dye plate the
 * drop's middle stayed stripped down to 0.080-0.127 instead of matching the
 * real water column (gap - h) / gap.
 *
 * What this holds, on a 256² thin-gap plate with a drop (R = 0.03) dragged
 * from x = 0.36 to x = 0.66 in 180 steps under a magnet (height 0.2,
 * strength 0.4, phaseSharp 0.75, phaseDisplace 1):
 *
 *   1. The drop tracks the magnet (centroid travels >= 0.24 toward 0.66, lag < 2R).
 *   2. Total dye is conserved within 1% across all three scenes (pool, onDrop, uniform).
 *   3. Yellow pool in the drop's path (x = 0.45, r = 0.06): dye rides over the
 *      drop while moving out of the pool (t = 120: drop mean >= 0.10 and core
 *      >= 0.06), and tints the closeup render (blue channel absorbed relative
 *      to the same drag on a clear plate: blue_dyed / blue_clear < 0.90).
 *   4. Dye poured onto the drop (x = 0.36, r = 0.06): dye both travels forward
 *      past x = 0.56 (> 10% of the initial dye mass) and stays present on the
 *      drop while leaving a trail behind it (t = 120: drop >= 0.15, trail >= 0.25).
 *   5. Uniform dye (1.0 everywhere): the water column over the drop thins
 *      where the drop is tall rather than going to 0 or staying at 1.0
 *      (0.18 <= drop mean <= 0.75 at t = 120 and t = 180, shoulder > core).
 *   6. At phaseDisplace 0, the plate is unchanged to the bit compared with
 *      absent phaseDisplace, and differs from phaseDisplace 1.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256;
const R = 0.03;
const STEPS = 180;
const SIZE = 128;

const runDrag = (page, { mode, displace, withRender = false }) => page.evaluate(
  async ({ mode, displace, withRender, N, R, STEPS, SIZE }) => {
    await lab.create(N);
    await lab.prepareFilm();
    if (mode === 'pool') {
      lab.dye(0.45, 0.5, 0.06, lab.dyeOf([1.0, 0.85, 0.05]), 1.2);
    } else if (mode === 'onDrop') {
      lab.dye(0.36, 0.5, 0.06, lab.dyeOf([1.0, 0.85, 0.05]), 1.2);
    } else if (mode === 'uniform') {
      lab.dye(0.5, 0.5, 3, lab.dyeOf([1.0, 0.85, 0.05]), 1.0);
    }
    lab.flush();
    lab.addPhase(0.36, 0.5, R, 1);

    const stepOpts = (magX, magStrength, pd) => ({
      phaseSharp: 0.75,
      ...(pd === undefined ? {} : { phaseDisplace: pd }),
      thinGap: 1,
      magnetX: magX,
      magnetY: 0.5,
      magnetHeight: 0.2,
      magnetStrength: magStrength,
      magnetSeconds: 1 / 60,
    });

    const stats = async () => {
      const p = await lab.phase();
      const d = await lab.field('dye');
      const L = Math.round(Math.sqrt(d.length / 4));
      const s = p.n / L;
      const ph = new Float32Array(L * L);
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        let sp = 0, cnt = 0;
        const y0 = Math.floor(y * s), y1 = Math.floor((y + 1) * s);
        const x0 = Math.floor(x * s), x1 = Math.floor((x + 1) * s);
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
          sp += p.data[xx + yy * p.n];
          cnt++;
        }
        ph[x + y * L] = sp / Math.max(1, cnt);
      }
      let totalDye = 0, totalPhase = 0, px = 0, py = 0;
      let overDrop = 0, dropArea = 0, coreDye = 0, coreArea = 0, rimDye = 0, rimArea = 0;
      let ahead = 0;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        const i = x + y * L;
        const a = d[i * 4 + 3];
        const phi = ph[i];
        const ux = (x + 0.5) / L, uy = (y + 0.5) / L;
        totalDye += a;
        if (phi > 0.05) { totalPhase += phi; px += phi * ux; py += phi * uy; }
        if (phi > 0.5) { overDrop += a; dropArea++; }
        if (phi > 0.85) { coreDye += a; coreArea++; }
        else if (phi > 0.3 && phi <= 0.85) { rimDye += a; rimArea++; }
        if (ux > 0.56) ahead += a;
      }
      const cx = totalPhase > 0 ? px / totalPhase : 0;
      const cy = totalPhase > 0 ? py / totalPhase : 0;
      let trail = 0, trailArea = 0;
      for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
        const i = x + y * L;
        const ux = (x + 0.5) / L, uy = (y + 0.5) / L;
        if (ph[i] < 0.3 && ux >= cx - 4 * R && ux <= cx - 1.2 * R && Math.abs(uy - cy) < R) {
          trail += d[i * 4 + 3];
          trailArea++;
        }
      }
      let dyeSum = 0;
      for (let i = 0; i < d.length; i++) dyeSum += d[i] * ((i % 97) + 1);
      return {
        totalDye,
        dyeSum,
        cx,
        cy,
        drop: dropArea ? overDrop / dropArea : 0,
        core: coreArea ? coreDye / coreArea : 0,
        rim: rimArea ? rimDye / rimArea : 0,
        trail: trailArea ? trail / trailArea : 0,
        ahead,
        dropArea,
        coreArea,
        rimArea,
      };
    };

    for (let k = 0; k < 20; k++) await lab.step(1, stepOpts(0.36, 0, 0));
    const t0 = await stats();
    let t60 = null, t120 = null, dropRgb = null;
    for (let k = 1; k <= STEPS; k++) {
      const magX = 0.36 + 0.3 * (k / STEPS);
      await lab.step(1, stepOpts(magX, 0.4, displace));
      if (k === 60) t60 = await stats();
      if (k === 120) {
        t120 = await stats();
        if (withRender) {
          const settings = {
            ...lab.look('ferro-paint').settings,
            ferroLabyrinth: 0,
            macroCells: 0,
            macroLacing: 0,
            macroRelief: 0.7,
            phaseDisplace: displace ?? 0,
          };
          const cam = {
            zoom: 5,
            macroAmount: 1,
            cx: t120.cx,
            cy: t120.cy,
            magnets: [{ x: magX, y: 0.5, height: 0.2, strength: 0.4 }],
          };
          const px = await lab.render(SIZE, settings, cam);
          const p = await lab.phase();
          // Sample the central drop disc on the rendered closeup (phase > 0.5 inside the view span 1/zoom).
          const span = 1 / cam.zoom;
          const samples = [];
          for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
            const u = cam.cx + ((x + 0.5) / SIZE - 0.5) * span;
            const v = cam.cy + ((y + 0.5) / SIZE - 0.5) * span;
            const pi = Math.max(0, Math.min(p.n - 1, Math.floor(u * p.n)));
            const pj = Math.max(0, Math.min(p.n - 1, Math.floor(v * p.n)));
            if (p.data[pj * p.n + pi] > 0.5) {
              const o = (y * SIZE + x) * 4;
              const l = 0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2];
              const hi = Math.max(px[o], px[o + 1], px[o + 2]);
              // Sample lit reflection pixels below clipping so yellow's blue absorption is visible.
              if (l > 15 && hi < 245) samples.push([px[o], px[o + 1], px[o + 2]]);
            }
          }
          // Fall back to all lit pixels on the drop if everything clipped.
          let r = 0, g = 0, b = 0, cnt = samples.length;
          if (cnt > 0) {
            for (const s of samples) { r += s[0]; g += s[1]; b += s[2]; }
            dropRgb = [r / cnt, g / cnt, b / cnt];
          } else {
            dropRgb = [0, 0, 0];
          }
        }
      }
    }
    const t180 = await stats();
    return { t0, t60, t120, t180, dropRgb };
  },
  { mode, displace, withRender, N, R, STEPS, SIZE },
);

const { page, close } = await openLab();
try {
  const pool = await runDrag(page, { mode: 'pool', displace: 1, withRender: true });
  const clear = await runDrag(page, { mode: 'clear', displace: 1, withRender: true });
  const onDrop = await runDrag(page, { mode: 'onDrop', displace: 1 });
  const uniform = await runDrag(page, { mode: 'uniform', displace: 1 });
  const zero = await runDrag(page, { mode: 'onDrop', displace: 0 });
  const absent = await runDrag(page, { mode: 'onDrop', displace: undefined });

  const fmt = (label, r) => {
    console.log(
      `  ${label}: mass ${(r.t180.totalDye / r.t0.totalDye * 100).toFixed(2)}% `
      + `cx ${r.t0.cx.toFixed(3)}→${r.t120.cx.toFixed(3)}→${r.t180.cx.toFixed(3)} `
      + `t120(drop=${r.t120.drop.toFixed(3)} core=${r.t120.core.toFixed(3)} rim=${r.t120.rim.toFixed(3)} trail=${r.t120.trail.toFixed(3)}) `
      + `t180(drop=${r.t180.drop.toFixed(3)} core=${r.t180.core.toFixed(3)} rim=${r.t180.rim.toFixed(3)} trail=${r.t180.trail.toFixed(3)} ahead=${r.t180.ahead.toFixed(1)})`
    );
  };
  fmt('pool    pd=1', pool);
  fmt('onDrop  pd=1', onDrop);
  fmt('onDrop  pd=0', zero);
  fmt('uniform pd=1', uniform);
  console.log(`  closeup drop highlight rgb (t=120): clear [${clear.dropRgb.map((v) => v.toFixed(1)).join(', ')}], pool [${pool.dropRgb.map((v) => v.toFixed(1)).join(', ')}]`);
  console.log('');

  const moved = pool.t180.cx - pool.t0.cx;
  const lag = Math.abs(pool.t180.cx - 0.66);
  check(
    'the drop moves with the magnet',
    moved >= 0.24 && lag < 2 * R,
    `cx ${pool.t0.cx.toFixed(3)} → ${pool.t180.cx.toFixed(3)} (moved ${moved.toFixed(3)}, lag ${(lag / R).toFixed(2)}R vs magnet 0.660)`,
  );

  const drift = [
    ['pool', pool],
    ['onDrop', onDrop],
    ['uniform', uniform],
  ].map(([name, r]) => [name, Math.abs(r.t180.totalDye / r.t0.totalDye - 1), Math.abs(r.t120.totalDye / r.t0.totalDye - 1)]);
  check(
    'total dye is conserved within 1%',
    drift.every(([, d180, d120]) => d180 < 0.01 && d120 < 0.01),
    drift.map(([name, d180, d120]) => `${name} Δt120=${(d120 * 100).toFixed(2)}% Δt180=${(d180 * 100).toFixed(2)}%`).join(', '),
  );

  const blueRatio = pool.dropRgb[2] / Math.max(1e-3, clear.dropRgb[2]);
  const redRatio = pool.dropRgb[0] / Math.max(1e-3, clear.dropRgb[0]);
  check(
    'dye rides over the drop exiting the yellow pool and tints its reflection',
    pool.t120.drop >= 0.12 && pool.t120.core >= 0.06 && blueRatio < 0.9 && redRatio > blueRatio + 0.05,
    `t120 drop=${pool.t120.drop.toFixed(3)} core=${pool.t120.core.toFixed(3)}; closeup blue ${clear.dropRgb[2].toFixed(1)}→${pool.dropRgb[2].toFixed(1)} (${blueRatio.toFixed(3)}), red ${clear.dropRgb[0].toFixed(1)}→${pool.dropRgb[0].toFixed(1)} (${redRatio.toFixed(3)})`,
  );

  const carriedShare = onDrop.t180.ahead / Math.max(1e-6, onDrop.t0.totalDye);
  check(
    'dye laid on the drop travels with it and sheds a trail behind it',
    carriedShare > 0.10 && onDrop.t120.drop >= 0.15 && onDrop.t120.trail >= 0.25,
    `ahead share ${(carriedShare * 100).toFixed(1)}% (${onDrop.t180.ahead.toFixed(1)} / ${onDrop.t0.totalDye.toFixed(1)}), t120 drop=${onDrop.t120.drop.toFixed(3)} trail=${onDrop.t120.trail.toFixed(3)}`,
  );

  check(
    'uniform dye over the drop thins to the water column without emptying to zero',
    uniform.t120.drop >= 0.18 && uniform.t120.drop <= 0.75
      && uniform.t180.drop >= 0.18 && uniform.t180.drop <= 0.75
      && uniform.t120.rim > uniform.t120.core,
    `t120 drop=${uniform.t120.drop.toFixed(3)} (core=${uniform.t120.core.toFixed(3)} rim=${uniform.t120.rim.toFixed(3)}), t180 drop=${uniform.t180.drop.toFixed(3)} (core=${uniform.t180.core.toFixed(3)} rim=${uniform.t180.rim.toFixed(3)})`,
  );

  check(
    'at phaseDisplace 0 the plate is unchanged and differs from 1',
    zero.t180.dyeSum === absent.t180.dyeSum && onDrop.t180.dyeSum !== zero.t180.dyeSum,
    `sum at 0=${zero.t180.dyeSum.toFixed(3)}, absent=${absent.t180.dyeSum.toFixed(3)}, at 1=${onDrop.t180.dyeSum.toFixed(3)}`,
  );
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
