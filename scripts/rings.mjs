#!/usr/bin/env node
/**
 * The Rings tool's ring is a vortex pair, and it travels as one (PLAN 56-1a).
 * Measured on the GPU solver (scripts/lab.mjs) on the lab's plate, a thin gap
 * of water (Thickness 0, the drag time 0.33 s) at Classic's step, 384² under
 * 192, with the pair laid as the app lays it (lib/vortexPair.ts layPair, the
 * tool's default ring from sim/ringsLay.ts: half-spacing b = 0.035 of the
 * plate, cores 0.45 b, fired at 0.3 of the plate a second).
 *
 *   npm run rings
 *
 * What a pair is. Two cores of opposite spin, each carried by the other's
 * flow, so the pair goes straight ahead at U = Γ/(4πb) (Lamb §155). Between
 * two glasses that is the gap-averaged law: the flow across the gap is a
 * parabola, its momentum flux 6/5 of its mean's, so the spin rides the flow
 * at 6/5 of it and U = (6/5) Γ/(4πb); and the glass drags the spin down at
 * the drag time τ = h²/12ν, so Γ(t) = Γ₀ e^(−t/τ) and the pair goes
 * (6/5) U₀ τ (1 − e^(−t/τ)) in all, then stops.
 *
 * What was there. The thin gap carried no momentum at all: the inertial term
 * had been dropped as a shortcut for the step's time (wgsl/thinGap.ts), so a
 * pair laid on it stood where it was laid and faded. That is check 3, the
 * control: the same pair with `inertia: 0`.
 *
 *   1. The lone pair's first tenth of a second, from its first step: it goes
 *      the law's distance within 10% (measured 0.99 of it). And over a whole
 *      second, between 0.75 and 1.1 of it (measured 0.87): the solver's
 *      first-order carry spreads the cores a little each step (the pair's
 *      half-spacing grows 7% in a second), which slows it.
 *   2. Its spin fades at the gap's drag time: the circulation on one side of
 *      the pair from 0.1 to 0.5 s falls as e^(−0.4/τ), within 15%.
 *   3. The control, the step before (no momentum carried): the pair goes
 *      under 5% of the law's distance.
 *   4. Two pairs head on, 0.16 of the plate apart: they swap partners. Each
 *      side's two cores (one from each pair) leave sideways, outward by at
 *      least 0.02 of the plate after they meet, at 70° or more to the line
 *      they came in on (measured 79° from 0.3 s on, the sideways run of the
 *      textbook's partner exchange, 90°, slowed as the glass drags it).
 *
 * About four minutes on SwiftShader (cloud, 2026-12-06).
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab();
try {
  /*
    One run on a fresh plate: the pairs laid (each { y, dir }), stepped
    `steps` steps with momentum carried or not, read every `every` steps.
    Each reading is the vorticity of the read velocity (centred
    differences on the lab's 192 grid) and, over the cells above a fifth of
    its peak, each side's (x < 0.5, x > 0.5) weighted centre and its total,
    the circulation there.
  */
  const run = (pairs, inertia, steps, every) => page.evaluate(async ({ pairs, inertia, steps, every }) => {
    const N = 384, L = 192;
    await lab.create(N, L);
    const DT = lab.look('classic').settings.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: 0, dt: DT, advection: 1, inertia };
    const perPS = DT * ((N - 2) / N) / lab.stepSeconds;   // plates a second per unit of velocity
    const { b, core, speed } = lab.ring;
    const gamma = 4 * Math.PI * b * (speed / perPS);
    await lab.step(2, over);
    for (const p of pairs) lab.pair({ x: 0.5, y: p.y, dirX: 0, dirY: p.dir, b, a: core * b, gamma });
    lab.flush(DT);
    const read = async () => {
      const v = await lab.field('vel'), h = 1 / L, w = new Float32Array(L * L);
      let peak = 0;
      for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
        const k = (i + j * L) * 4;
        const o = ((v[k + 5] - v[k - 3]) - (v[k + L * 4] - v[k - L * 4])) / (2 * h);
        w[i + j * L] = o;
        if (Math.abs(o) > peak) peak = Math.abs(o);
      }
      const side = [{ m: 0, x: 0, y: 0, ay: 0, circ: 0 }, { m: 0, x: 0, y: 0, ay: 0, circ: 0 }];
      for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
        const o = w[i + j * L], x = (i + 0.5) / L, y = (j + 0.5) / L, s = side[x < 0.5 ? 0 : 1];
        s.circ += o * h * h;
        const a = Math.abs(o);
        if (a < 0.2 * peak) continue;
        s.m += a; s.x += a * x; s.y += a * y; s.ay += a * Math.abs(y - 0.5);
      }
      return side.map((s) => ({ x: s.x / s.m, y: s.y / s.m, ay: s.ay / s.m, circ: s.circ }));
    };
    const out = [];
    for (let s = 0; s < steps; s += every) { await lab.step(every, over); out.push({ t: (s + every) * lab.stepSeconds, sides: await read() }); }
    return { tau: lab.dragSeconds(0), speed, out };
  }, { pairs, inertia, steps, every });

  // 1 and 2: a lone pair fired up the plate from 0.3.
  const lone = await run([{ y: 0.3, dir: 1 }], 1, 60, 6);
  const mid = (r) => (r.sides[0].y + r.sides[1].y) / 2;
  const law = (t) => 1.2 * lone.speed * lone.tau * (1 - Math.exp(-t / lone.tau));
  const r0 = lone.out[0], r1 = lone.out[1], rEnd = lone.out[lone.out.length - 1];
  // The first tenth of a second from the first reading: steps 6 to 12.
  const early = (mid(r1) - mid(r0)) / (law(r1.t) - law(r0.t));
  const whole = (mid(rEnd) - mid(r0)) / (law(rEnd.t) - law(r0.t));
  check('1. a lone ring goes the gap-averaged law\'s distance over its first tenth of a second', Math.abs(early - 1) <= 0.1,
    `${(mid(r1) - mid(r0)).toFixed(4)} of the plate against ${(law(r1.t) - law(r0.t)).toFixed(4)}: ${early.toFixed(3)} of it`);
  check('1. and over a whole second, 0.75 to 1.1 of it', whole >= 0.75 && whole <= 1.1,
    `${(mid(rEnd) - mid(r0)).toFixed(4)} against ${(law(rEnd.t) - law(r0.t)).toFixed(4)}: ${whole.toFixed(3)} of it`);
  const r5 = lone.out.find((r) => Math.abs(r.t - 0.5) < 1e-6);
  const fade = Math.abs(r5.sides[0].circ) / Math.abs(r0.sides[0].circ), want = Math.exp(-(r5.t - r0.t) / lone.tau);
  check('2. its spin fades at the gap\'s drag time', Math.abs(fade / want - 1) <= 0.15,
    `circulation on one side ${fade.toFixed(3)} of itself from ${r0.t.toFixed(2)} to ${r5.t.toFixed(2)} s, e^(−t/τ) ${want.toFixed(3)} (τ ${lone.tau.toFixed(3)} s)`);

  // 3: the control, the step before.
  const still = await run([{ y: 0.3, dir: 1 }], 0, 60, 6);
  const sEnd = still.out[still.out.length - 1], s0 = still.out[0];
  const moved = (mid(sEnd) - mid(s0)) / (law(sEnd.t) - law(s0.t));
  check('3. control: without the momentum carried the ring stands where it was laid', Math.abs(moved) < 0.05,
    `${(mid(sEnd) - mid(s0)).toFixed(4)} of the plate, ${moved.toFixed(3)} of the law's`);

  // 4: two pairs head on.
  const head = await run([{ y: 0.42, dir: 1 }, { y: 0.58, dir: -1 }], 1, 90, 6);
  const h3 = head.out.find((r) => Math.abs(r.t - 0.3) < 1e-6), hEnd = head.out[head.out.length - 1];
  for (const [k, name] of [[0, 'left'], [1, 'right']]) {
    const dx = Math.abs(hEnd.sides[k].x - h3.sides[k].x), dy = Math.abs(hEnd.sides[k].ay - h3.sides[k].ay);
    const out = k === 0 ? h3.sides[k].x - hEnd.sides[k].x : hEnd.sides[k].x - h3.sides[k].x;
    const angle = Math.atan2(dx, dy) * 180 / Math.PI;
    check(`4. head on, the ${name} side's new pair leaves sideways`, out >= 0.02 && angle >= 70,
      `outward ${out.toFixed(4)} of the plate from 0.3 s to ${hEnd.t.toFixed(1)} s, at ${angle.toFixed(0)}° to the way the pairs came`);
  }
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
