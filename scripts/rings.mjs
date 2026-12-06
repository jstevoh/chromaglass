#!/usr/bin/env node
/**
 * The Rings tool's ring is a vortex pair, and it travels as one (PLAN 56-1a).
 * Measured on the GPU solver (scripts/lab.mjs) on the lab's plate, a thin gap
 * of water (Thickness 0, the drag time 0.33 s) at Classic's step, 384² under
 * 192, with the pair laid as the app lays it (lib/vortexPair.ts layPair, the
 * tool's default ring from sim/ringsLay.ts: half-spacing b = 0.05 of the
 * plate, cores 0.5 b, fired at 0.2 of the plate a second).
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
 *   0. First, what was laid: after its first step the pair is where it was
 *      fired, within a cell and a half, and its left core holds the
 *      circulation it was fired with, less a step of the drag, within 15%
 *      (0.89 of it measured: the window's taper and the lay on the 192 grid).
 *      With and without the carry, so no claim below rests on a pair that
 *      was laid weak or in the wrong place.
 *   1. The lone pair over the tenth of a second after its first step goes
 *      the law's distance within 10% (0.96 measured), and over a whole
 *      second 0.80 to 0.95 of it (0.91 measured): the carry is first order
 *      and spreads the cores a little each step, which slows the pair (PLAN
 *      56-1d). A carry without the 6/5 would read near 0.8 and 0.75.
 *   2. The glass drags the spin down at its drag time: in the control, the
 *      circulation on one side over half a second falls as e^(−t/τ) within
 *      10% (0.234 against 0.223). And the carry keeps the spin it moves, to
 *      10% of what the glass alone leaves (0.225 against 0.234): an
 *      advection may move circulation, not make or lose it.
 *   3. The control, the step before (no momentum carried): the pair goes
 *      under 5% of the law's distance (0.002 measured).
 *   4. Two pairs head on, 0.16 of the plate apart: they swap partners, and
 *      each side's new pair (one core from each) leaves sideways at 0.45
 *      to 1.2 of its own law, read with its own spin and spacing (0.56
 *      measured, at 72° to the line they came in on; the block at the check
 *      says why under 1), while without the carry the four cores stand.
 *
 * About seven minutes on SwiftShader with a second lab running beside it
 * (cloud, 2026-12-06), four runs of 60 and 90 steps.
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
    One run on a fresh plate: the pairs laid (each { y, dir }), stepped with
    momentum carried or not, read after the first step and then every six
    steps to `steps`. Each reading is the vorticity of the read velocity
    (centred differences on the lab's 192 grid; the velocity read is the
    flow the dye rides, which a step writes, so nothing is read before one)
    and, over the cells above a fifth of its peak, each side's (x < 0.5,
    x > 0.5) weighted centre, and over every cell each side's circulation.
  */
  const run = (pairs, inertia, steps) => page.evaluate(async ({ pairs, inertia, steps }) => {
    const N = 384, L = 192;
    await lab.create(N, L);
    const DT = lab.look('classic').settings.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: 0, dt: DT, advection: 1, inertia };
    const perPS = lab.perPlateSecond(DT, over.advection, N);   // as the tool sizes its ring (sim/ringsLay.ts)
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
      const side = [{ m: 0, x: 0, y: 0, ay: 0, circ: 0, pos: 0 }, { m: 0, x: 0, y: 0, ay: 0, circ: 0, pos: 0 }];
      for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
        const o = w[i + j * L], x = (i + 0.5) / L, y = (j + 0.5) / L, s = side[x < 0.5 ? 0 : 1];
        s.circ += o * h * h;
        if (o > 0) s.pos += o * h * h;
        const a = Math.abs(o);
        if (a < 0.2 * peak) continue;
        s.m += a; s.x += a * x; s.y += a * y; s.ay += a * Math.abs(y - 0.5);
      }
      return side.map((s) => ({ x: s.x / s.m, y: s.y / s.m, ay: s.ay / s.m, circ: s.circ, pos: s.pos }));
    };
    const out = [];
    for (let s = 0; s < steps;) { const n = s === 0 ? 1 : 6; await lab.step(n, over); s += n; out.push({ step: s, t: s * lab.stepSeconds, sides: await read() }); }
    return { tau: lab.dragSeconds(0), speed, gamma, perPS, out };
  }, { pairs, inertia, steps });
  const at = (r, step) => {
    const o = r.out.find((x) => x.step === step);
    if (!o) throw new Error(`no reading at step ${step}`);
    return o;
  };
  const mid = (o) => (o.sides[0].y + o.sides[1].y) / 2;
  const law = (r, t) => 1.2 * r.speed * r.tau * (1 - Math.exp(-t / r.tau));

  // 1, 2 and 3: a lone pair fired up the plate from 0.3, with the carry and without it.
  const lone = await run([{ y: 0.3, dir: 1 }], 1, 61);
  const still = await run([{ y: 0.3, dir: 1 }], 0, 61);
  for (const [r, name] of [[lone, 'with the carry'], [still, 'the control']]) {
    // What was laid, before any claim about where it went: on its first step the pair is
    // where it was laid, a step's travel on at most, and its left core holds the laid
    // circulation, less one step of the drag (anticlockwise, so positive).
    const o = at(r, 1), want = r.gamma * Math.exp(-o.t / r.tau);
    check(`0. ${name}: the ring is laid where and as strong as it was fired`, Math.abs(mid(o) - 0.3) <= 1.5 / 192 && Math.abs(o.sides[0].circ / want - 1) <= 0.15,
      `middle ${mid(o).toFixed(4)} (laid at 0.3), left core's circulation ${o.sides[0].circ.toFixed(4)} against ${want.toFixed(4)}`);
  }
  const a1 = at(lone, 1), a7 = at(lone, 7), a61 = at(lone, 61);
  const early = (mid(a7) - mid(a1)) / (law(lone, a7.t) - law(lone, a1.t));
  const whole = (mid(a61) - mid(a1)) / (law(lone, a61.t) - law(lone, a1.t));
  check('1. a lone ring goes the gap-averaged law\'s distance over the tenth of a second after its first step', Math.abs(early - 1) <= 0.1,
    `${(mid(a7) - mid(a1)).toFixed(4)} of the plate against ${(law(lone, a7.t) - law(lone, a1.t)).toFixed(4)}: ${early.toFixed(3)} of it`);
  check('1. and over a whole second, 0.80 to 0.95 of it', whole >= 0.8 && whole <= 0.95,
    `${(mid(a61) - mid(a1)).toFixed(4)} against ${(law(lone, a61.t) - law(lone, a1.t)).toFixed(4)}: ${whole.toFixed(3)} of it`);
  // 2: the carry moves the spin and keeps it; the glass alone takes it, at its drag time.
  const fadeOf = (r) => at(r, 31).sides[0].circ / at(r, 1).sides[0].circ;
  const t31 = at(still, 31).t - at(still, 1).t, want = Math.exp(-t31 / still.tau);
  check('2. the glass drags the spin down at the gap\'s drag time (the control)', Math.abs(fadeOf(still) / want - 1) <= 0.1,
    `circulation on one side ${fadeOf(still).toFixed(3)} of itself over ${t31.toFixed(2)} s, e^(−t/τ) ${want.toFixed(3)} (τ ${still.tau.toFixed(3)} s)`);
  check('2. and the carry keeps the spin it moves', Math.abs(fadeOf(lone) / fadeOf(still) - 1) <= 0.1,
    `${fadeOf(lone).toFixed(3)} of it kept with the carry, ${fadeOf(still).toFixed(3)} without`);
  // 3: the control stands still.
  const s1 = at(still, 1), s61 = at(still, 61);
  const moved = (mid(s61) - mid(s1)) / (law(still, s61.t) - law(still, s1.t));
  check('3. control: without the momentum carried the ring stands where it was laid', Math.abs(moved) < 0.05,
    `${(mid(s61) - mid(s1)).toFixed(4)} of the plate, ${moved.toFixed(3)} of the law's`);

  // 4: two pairs head on, with the carry and, as the control, without.
  const headOn = [{ y: 0.42, dir: 1 }, { y: 0.58, dir: -1 }];
  const head = await run(headOn, 1, 91), stand = await run(headOn, 0, 91);
  /*
    After the swap each side holds a new pair: one core from each of the old
    ones, its half-spacing the cores' distance from the middle line (ay) and
    its circulation the side's spin of one sign (pos). So the law says how
    far that pair goes from the reading at 0.32 s, when the swap is done, to
    the last: (6/5) Γ/(4π ay) τ (1 − e^(−Δt/τ)), read with its own Γ and ay
    at 0.32 s. Measured, 0.56 of it: at 0.32 s the new pairs are still
    turning the corner (their first stretch goes at 72° to the line, not
    90°) and their fat cores, half of b each, sit 0.04 from the middle and
    overlap, so some of each side's spin cancels the other's. Held to 0.45
    to 1.2 of it, at 70° or more to the line the pairs came in on, with no
    drift along that line; the control's cores move under a fortieth of it.
  */
  const sideways = (r) => [0, 1].map((k) => {
    const o = at(r, 19), e = at(r, 91), dt = e.t - o.t;
    const out = k === 0 ? o.sides[k].x - e.sides[k].x : e.sides[k].x - o.sides[k].x;
    const law = 1.2 * o.sides[k].pos / (4 * Math.PI * o.sides[k].ay) * r.tau * (1 - Math.exp(-dt / r.tau)) * r.perPS;
    const angle = Math.atan2(Math.abs(e.sides[k].x - o.sides[k].x), Math.abs(e.sides[k].ay - o.sides[k].ay)) * 180 / Math.PI;
    return { out, law, angle, drift: Math.abs(e.sides[k].y - o.sides[k].y) };
  });
  const hs = sideways(head), cs = sideways(stand);
  check('4. head on, the two pairs swap partners and the new pairs leave sideways at their own law', hs.every((s) => s.out / s.law >= 0.45 && s.out / s.law <= 1.2 && s.angle >= 70 && s.drift < 0.01),
    hs.map((s, k) => `${k ? 'right' : 'left'} outward ${s.out.toFixed(4)} (its law ${s.law.toFixed(4)}: ${(s.out / s.law).toFixed(2)}) at ${s.angle.toFixed(0)}°, along the line ${s.drift.toFixed(4)}`).join('; ') + ` (from ${at(head, 19).t.toFixed(2)} s to ${at(head, 91).t.toFixed(2)} s)`);
  check('4. control: without the carry the four cores stand', cs.every((s) => Math.abs(s.out) < 0.005),
    cs.map((s, k) => `${k ? 'right' : 'left'} ${s.out.toFixed(4)}`).join('; '));
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);
