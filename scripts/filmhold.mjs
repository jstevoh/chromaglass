#!/usr/bin/env node
/**
 * Film Hold: drops of oil crowd without merging, as a splodascope's do.
 *
 *   npm run filmhold      (any adapter that computes: scripts/lab.mjs)
 *
 * Asked by the owner from a photograph of a splodascope (2026-10-25): round
 * cells of yellow, green, red and pink oil packed edge to edge in a blue
 * water, some inside others, none merging. Laid on the plate as it was, a
 * crowd like that ran together: 90 drops were 25 bodies after two seconds
 * and 11 after ten, and every merge mixed its colours toward brown. Real
 * drops hold apart because the water film between two of them pushes back
 * as it thins (the disjoining pressure; FILM_WGSL in src/gpu/wgsl/fluid.ts).
 *
 * What this asks is the feature, a crowd that stays a crowd, against a
 * control that shows the plate would have merged it. Plates, 192², laid as
 * the app lays the Splodascope (src/lib/oilLay.ts, seedPreset), stepped
 * SECONDS with the look's own plate settings (its oil, its glass, its diffusion
 * of 0 rather than the lab's 1e-4) and Thin Gap:
 *
 *   hold      the look as it is
 *   control   the same plate with Film Hold at 0
 *
 * A body is a 4-connected region of the oil over a half.
 * A body is counted only from SPECK cells up, so a speck left by the field
 * is not a drop kept. Asked:
 *
 *   1. the crowd is laid: at least LAID bodies on both plates at the start
 *   2. the control merges: at most half its bodies are left at the end, so
 *      that 3 is measuring a hold and not a plate that never merged
 *   3. with the hold at least KEPT of the bodies are still bodies
 *   4. the hold makes and loses no oil: the plate's oil within 1 % of what
 *      it was laid with, read as a volume (Σ c·h over the rest gap, and the
 *      beads' oil), as oilkept reads it. Until 19ak-63 d it summed the share
 *      alone, the oil's area: the crowd's bodies, held apart and pressed by
 *      the glass, spread and thin, so the area fell 9377 → 9042 (−3.6%) on
 *      main while the volume moved +0.04%. The area is not what a plate
 *      keeps (PLAN 2w-d-3d, oilkept's comment); the owner chose the volume
 *      (2026-12-17). The bar is the same 1 %.
 *   5. nor drives the films below empty to do it: 4 sums with its sign, so
 *      oil pushed under zero in the films would balance drops swollen past
 *      full; the oil over zero alone moves no more than the control's does,
 *      and the emptiest cell is within 0.05 of the control's
 *   6. and a lone drop is untouched by it: one drop with nothing near it,
 *      stepped two seconds with the hold and without, differs by under a
 *      hundredth of its oil in any cell (the hold acts only across a film).
 *      Twice it did not: 0.081 while part-oil cells counted as oil, 0.026
 *      while oil cells counted as film (FILM_WGSL says how both were fixed).
 *      Not asked of a body with a notch in it: the water deep in a notch is
 *      thin between oil, and the hold acts there as a real film's would.
 *
 * Measured (SwiftShader, 2026-10-25): held 35 → 31 bodies, the control
 * 35 → 3; oil 9377.6 → 9377.6; over zero 9422.0 → 9378.5 against the
 * control's 9417.9 → 9378.0, emptiest cell −0.014 against −0.000; the lone
 * drop 0 in every cell. At the app's own grids the hold keeps more: 35 of
 * 35 at 384² for four seconds, 33 of 35 at 256² for ten (the lab, not a
 * check). The bars sit between the plates rather than on either.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 192;
/*
  Ten seconds, six until PLAN 47z-2d (2026-11-29). With the oil's pull on a
  semi-implicit step and a wide body's κ read at its edge's middle
  (wgsl/fluid/capFace.ts), an unheld crowd merges more slowly: 35 → 20 in
  six seconds where it was 35 → 11, the carry's κ/(1 − κd) (clamped at two)
  having read a film's concave waist up to twice its middle's, and the
  wider spread the step's bound asks for at 192² calming it further (18
  with the old bound). The waist's pull is the blur's, not a real film's
  (capFace's take-back says so), so the control's merge was partly that.
  Over ten seconds the control reads 35 → 16, under its half, and the held
  crowd 35 → 33: the same bars, the hold held four seconds longer.
*/
const SECONDS = 10;
const LAID = 30;
const KEPT = 0.8;
const SPECK = 6;
// The rest gap a volume is read over (oilkept's REST: the squeeze's gap at rest).
const REST = 0.03;

const { page, close } = await openLab();
try {
  const crowd = (hold) => page.evaluate(async ({ N, SECONDS, SPECK, hold, REST }) => {
    await lab.create(N, N);
    const { settings: s, dyes } = lab.look('splodascope');
    const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate,
      filmHold: hold === 'look' ? s.filmHold : 0 };
    const discs = lab.splodascopeDiscs(11, dyes.length);
    const sv = lab.solver();
    for (const b of discs) sv.addMix(b.x, b.y, b.r, { oil: b.oil });
    const ab = (c) => [c.r, c.g, c.b].map((v) => -Math.log(Math.max(0.002, v)));
    const d = new Array(N * N * 4).fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const cell = lab.splodascopeCell((i + 0.5) / N, (j + 0.5) / N, N, discs), k = (i + j * N) * 4;
      const put = (amt, a) => { for (let ch = 0; ch < 3; ch++) d[k + ch] += amt * a[ch]; d[k + 3] += amt; };
      if (cell.water > 0) put(cell.water, ab(dyes[0]));
      if (cell.dye > 0) put(cell.dye, ab(dyes[discs[cell.disc].dye]));
    }
    lab.addDye(d); lab.flush();
    const count = async () => {
      const m = await lab.chemistry('mix'), n = m.n, f = m.data;
      const sq = await lab.squeeze(), bd = await lab.mixBead();
      // No squeeze would quietly turn the volume back into area: refuse, as oilkept does.
      if (!sq) throw new Error('filmhold: no squeeze to read the gap from');
      const seen = new Uint8Array(n * n);
      let bodies = 0, oil = 0, vol = 0, pos = 0, least = 0;
      for (let q = 0; q < n * n; q++) {
        const c = f[q * 4], i = q % n, j = (q - i) / n;
        // The oil's volume, as oilkept reads it: the share times the gap
        // over the rest gap at this cell, and the beads' oil.
        const h = sq.gap[Math.min(sq.n - 1, Math.floor((i + 0.5) * sq.n / n)) + Math.min(sq.n - 1, Math.floor((j + 0.5) * sq.n / n)) * sq.n] / REST;
        oil += c; vol += c * h + (bd ? bd.oil[q] : 0); pos += Math.max(0, c); least = Math.min(least, c);
      }
      for (let q = 0; q < n * n; q++) {
        if (seen[q] || f[q * 4] < 0.5) continue;
        const st = [q]; seen[q] = 1;
        let size = 0;
        while (st.length) {
          const v = st.pop(), x = v % n, y = (v - x) / n;
          size++;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
            const r = xx + yy * n;
            if (!seen[r] && f[r * 4] >= 0.5) { seen[r] = 1; st.push(r); }
          }
        }
        // A speck is not a drop: the smallest laid is about ten cells.
        if (size >= SPECK) bodies++;
      }
      return { bodies, oil, vol, pos, least };
    };
    await lab.step(1, over, true);
    const start = await count();
    await lab.step(SECONDS * 60 - 1, over);
    return { start, end: await count() };
  }, { N, SECONDS, SPECK, hold, REST });

  const lone = () => page.evaluate(async () => {
    const n = 128, out = [];
    for (const hold of [0, 1]) {
      await lab.create(n, n);
      lab.solver().addMix(0.5, 0.5, 14 / n, { oil: 1 });
      const s = lab.look('splodascope').settings;
      await lab.step(120, { thinGap: 1, advection: s.advection, oilTension: s.oilTension, oilBodies: 0, diff: s.diffusionRate, filmHold: hold }, true);
      out.push((await lab.chemistry('mix')).data.filter((_, i) => i % 4 === 0));
    }
    let worst = 0, oil = 0;
    for (let i = 0; i < out[0].length; i++) { worst = Math.max(worst, Math.abs(out[0][i] - out[1][i])); oil += out[0][i]; }
    return { worst, oil };
  });

  const held = await crowd('look');
  const control = await crowd('off');
  const one = await lone();
  const fmt = (r) => `${r.start.bodies} → ${r.end.bodies}`;
  console.log(`  bodies in ${SECONDS} s: held ${fmt(held)}, control ${fmt(control)}`);

  check('the crowd is laid', Math.min(held.start.bodies, control.start.bodies) >= LAID,
    `${held.start.bodies} and ${control.start.bodies} bodies at the start (at least ${LAID})`);
  check('without the hold the plate merges the crowd', control.end.bodies <= 0.5 * control.start.bodies,
    `${fmt(control)} (at most half left)`);
  check('with the hold the crowd stays a crowd', held.end.bodies >= KEPT * held.start.bodies,
    `${fmt(held)} (at least ${Math.round(KEPT * 100)}% left)`);
  check('the hold makes and loses no oil', Math.abs(held.end.vol / held.start.vol - 1) < 0.01,
    `volume ${held.start.vol.toFixed(1)} → ${held.end.vol.toFixed(1)} (area ${held.start.oil.toFixed(1)} → ${held.end.oil.toFixed(1)}, which a press may change; control's volume ${control.start.vol.toFixed(1)} → ${control.end.vol.toFixed(1)})`);
  // The sum above has a sign, so oil driven below empty in the films would
  // balance drops swollen past full and pass it: so the oil over zero alone,
  // and the emptiest cell, held to the control's own.
  check('nor drives the films below empty to do it', held.end.pos / held.start.pos - 1 < 0.01 + Math.max(0, control.end.pos / control.start.pos - 1)
    && held.end.least > control.end.least - 0.05,
    `oil over zero ${held.start.pos.toFixed(1)} → ${held.end.pos.toFixed(1)} (control ${control.start.pos.toFixed(1)} → ${control.end.pos.toFixed(1)}), emptiest cell ${held.end.least.toFixed(3)} (control ${control.end.least.toFixed(3)})`);
  check('a lone drop is untouched by the hold', one.worst < 0.01,
    `worst cell ${one.worst.toExponential(2)} of a drop of ${one.oil.toFixed(0)}`);
  // PLAN 53-16m: at 512², a small drop closing into a ring across a 1-cell held film broke the trapped water into beads.
  const closing = await page.evaluate(async () => {
    const N = 512, STEPS = 40, SPECK_MAX = 30, R_BIG = 40 / N, R_IN = 22 / N, R_SMALL = 12 / N, GAP = 1 / N, CX = 0.44, CY = 0.5;
    const { settings: s } = lab.look('splodascope');
    const arm = async (hold) => {
      await lab.create(N, 256);
      const p = { thinGap: 1, advection: s.advection, plateCurve: 0, depthDrag: s.depthDrag,
        platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies,
        diff: s.diffusionRate, filmHold: hold, magnetSeconds: 1 / 60 };
      const sv = lab.solver();
      sv.addMix(CX, CY, R_BIG, { oil: 1 });
      sv.addMix(CX, CY, R_IN, { oil: -1 });
      sv.addMix(CX + R_BIG + GAP + R_SMALL, CY, R_SMALL, { oil: 1 });
      await lab.step(STEPS, p, true);
      const m = await lab.chemistry('mix'), f = m.data;
      let ragged = 0, water = 0, oil = 0;
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        const k = y * N + x;
        if (Math.abs(4 * f[k * 4] - f[(k - 1) * 4] - f[(k + 1) * 4] - f[(k - N) * 4] - f[(k + N) * 4]) > 1) ragged++;
      }
      const seen = new Uint8Array(N * N), st = new Int32Array(N * N);
      for (let i = 0; i < N * N; i++) {
        if (seen[i]) continue;
        const wet = f[i * 4] > 0.5;
        let t = 0, size = 0;
        st[t++] = i; seen[i] = 1;
        while (t) {
          const j = st[--t], x = j % N;
          size++;
          for (const q of [x > 0 ? j - 1 : -1, x < N - 1 ? j + 1 : -1, j - N, j + N]) {
            if (q >= 0 && q < N * N && !seen[q] && (f[q * 4] > 0.5) === wet) { seen[q] = 1; st[t++] = q; }
          }
        }
        if (size <= SPECK_MAX) wet ? oil++ : water++;
      }
      const mid = f[(Math.round(CY * N) * N + Math.round((CX + R_BIG + GAP / 2) * N)) * 4];
      return { water, oil, ragged, mid };
    };
    return { held: await arm(s.filmHold), bare: await arm(0) };
  });
  check('a small drop closing into a ring at 512² leaves no more specks than the drops alone',
    closing.held.mid > 0.5 && closing.held.water + closing.held.oil <= closing.bare.water + closing.bare.oil && closing.held.ragged <= closing.bare.ragged,
    `held: ${closing.held.water} water, ${closing.held.oil} oil, ${closing.held.ragged} ragged, mid ${closing.held.mid.toFixed(2)}; drops alone: ${closing.bare.water} water, ${closing.bare.oil} oil, ${closing.bare.ragged} ragged, mid ${closing.bare.mid.toFixed(2)}`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
