#!/usr/bin/env node
/**
 * Real molecular diffusion in the closeup's fine dye window (PLAN 47a-2).
 *
 *   npm run moldiff      (the lab: any adapter that computes)
 *
 * What was missing: `gpu/fineDye.ts` carried the closeup's two fine fields
 * with zero molecular diffusion, so a filament held its edge for the field's
 * whole life. A real food dye in water diffuses at `D_MOLECULAR` (4.0e-10 m²/s),
 * growing a spot's or filament's RMS width by sqrt(2 D t) along each axis
 * (about 0.09 mm in 10 s, ~1.5 texels at 6x on a 0.2 m dish).
 *
 * Measured directly on `FineDye`'s 32-bit field `f0` on a still plate
 * (`vel = 0`, `diff = 0`, `damping = 1`, `evapFactor = 1`), keeping `sumDt`
 * below `FINE_LIFE / 2` (1.5) so neither field reseeds during the window:
 *
 *   1. 0.2 m dish, 6 s (360 steps of 1/60 s): spread in x and y matches
 *      sqrt(2 D t) within 10%, mass kept within 0.1%, coarse dye untouched.
 *   2. 0.025 m dish, 2 s (120 steps of 1/60 s, alpha > 0.25 per FINE_TICK so
 *      substepping runs): spread matches sqrt(2 D t) within 10%, finite and
 *      non-negative, mass kept within 0.1%.
 *   3. Real-time invariance: 0.2 m dish, 180 steps of 1/30 s (same 6 s of real
 *      time) matches sqrt(2 D t) within 10%.
 *   4. Flat pool stays flat: inside a uniform disc, max |f0.a - 1| < 1e-5.
 *   5. Window off: `macroFine: 0` at 6x and `macroFine: 1` at 1x hold no fine
 *      detail, and print SHA-256 hashes of the rendered frames so runs before
 *      and after a change can be checked byte-for-byte.
 */
import { createHash } from 'node:crypto';
import { openLab } from './lab.mjs';

const TOL = 0.10;
const MASS_TOL = 0.001;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const sha = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex').slice(0, 16);

const { page, close } = await openLab({ entry: 'scripts/moldiff-entry.ts' });
try {
  const D = await page.evaluate(() => moldiff.D_MOLECULAR);

  const measure = async ({ dishMetres, steps, magnetSeconds, label }) => {
    const start = await page.evaluate((o) => moldiff.setup(o), { dishMetres, N: 256, size: 768, zoom: 6, spotR: 0.015 });
    const end = await page.evaluate(([n, s]) => moldiff.stepAndRead(n, { magnetSeconds: s, dt: 0.004, diff: 0 }), [steps, magnetSeconds]);
    if (!start.fine.held || !end.fine.held) {
      check(label, false, `fine field not held (start ${start.fine.held}, end ${end.fine.held})`);
      return;
    }
    const t = steps * magnetSeconds;
    const want = Math.sqrt(2 * D * t);
    const dx = end.fine.dxMetres;
    const dvx = end.fine.varX - start.fine.varX;
    const dvy = end.fine.varY - start.fine.varY;
    const sx = Math.sqrt(Math.max(0, dvx)) * dx;
    const sy = Math.sqrt(Math.max(0, dvy)) * dx;
    const ex = Math.abs(sx - want) / want;
    const ey = Math.abs(sy - want) / want;
    const massErr = Math.abs(end.fine.mass - start.fine.mass) / Math.max(1e-9, start.fine.mass);
    const coarseErr = Math.abs(end.coarse.varX - start.coarse.varX);
    const ok = end.fine.nonFinite === 0 && end.fine.minVal >= -1e-7 && dvx > 0 && dvy > 0
      && ex <= TOL && ey <= TOL && massErr <= MASS_TOL && coarseErr < 0.01;
    const um = (m) => (m * 1e6).toFixed(2);
    check(label, ok,
      `sx ${um(sx)} um (${(ex * 100).toFixed(2)}%), sy ${um(sy)} um (${(ey * 100).toFixed(2)}%) vs sqrt(2Dt) ${um(want)} um (dx ${(dx * 1e6).toFixed(2)} um, ${(sx / dx).toFixed(2)} tex), mass ${(massErr * 100).toFixed(4)}%, coarse dvar ${coarseErr.toExponential(2)}, min ${end.fine.minVal.toExponential(2)}, nonFinite ${end.fine.nonFinite}`);
  };

  await measure({
    dishMetres: 0.2, steps: 360, magnetSeconds: 1 / 60,
    label: '1. 0.2 m dish, 6 s: spread matches sqrt(2Dt) within 10%',
  });
  await measure({
    dishMetres: 0.025, steps: 120, magnetSeconds: 1 / 60,
    label: '2. 0.025 m dish, 2 s (substepped): spread matches sqrt(2Dt) within 10%',
  });
  await measure({
    dishMetres: 0.2, steps: 180, magnetSeconds: 1 / 30,
    label: '3. 0.2 m dish, 180 steps x 1/30 s (6 s): real-time invariance within 10%',
  });

  // 4. Flat pool stays flat inside its uniform disc.
  await page.evaluate(() => moldiff.setup({ dishMetres: 0.2, N: 256, size: 768, zoom: 6, spotR: 0.04, flat: true }));
  const flatEnd = await page.evaluate(() => moldiff.stepAndRead(60, { magnetSeconds: 1 / 60, dt: 0.004, diff: 0 }, 30));
  check('4. flat pool stays flat: max |f0.a - 1| under 1e-5',
    flatEnd.fine.held && flatEnd.fine.nonFinite === 0 && flatEnd.fine.maxDiffFrom1 < 1e-5,
    `max |f0.a - 1| = ${flatEnd.fine.maxDiffFrom1.toExponential(3)}`);

  // 5. Window off: no fine detail held; print SHA-256 of rendered frames.
  await page.evaluate(() => moldiff.setup({ dishMetres: 0.2, N: 256, size: 768, zoom: 6, spotR: 0.015, macroFine: 0 }));
  const off6x = await page.evaluate(() => moldiff.renderFrame(0, 6));
  const off1x = await page.evaluate(() => moldiff.renderFrame(1, 1));
  const zero1x = await page.evaluate(() => moldiff.renderFrame(0, 1));
  const a1 = Buffer.from(off1x.b64, 'base64'), b1 = Buffer.from(zero1x.b64, 'base64');
  let diff1x = 0; for (let i = 0; i < a1.length; i++) if (a1[i] !== b1[i]) diff1x++;
  check('5. window off holds no detail and 1x Fine 1 == Fine 0',
    !off6x.held && !off1x.held && !zero1x.held && diff1x === 0,
    `held 6x=${off6x.held} 1x=${off1x.held}, 1x diff=${diff1x}, sha6xOff=${sha(off6x.b64)} sha1xOn=${sha(off1x.b64)}`);

  await page.evaluate(() => moldiff.dispose());
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
