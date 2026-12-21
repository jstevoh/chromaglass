#!/usr/bin/env node
/**
 * The Stir bar: a magnetic stir bar turning in the thin gap, winding the
 * colour near it by the flow alone (PLAN 47f, the first step of 53-15). Measured
 * on the GPU solver (scripts/lab.mjs) on the lab's plate at Classic's step,
 * advection and Thickness (the app's grids, 384² under 192), with the bar
 * stepped and laid as the app steps and lays it (lib/stirBar.ts through
 * lib/remoteHands.ts, here `lab.stirBar.step`).
 *
 *   npm run stirflow        (PW_WEBGPU=1 for the Linux box's software WebGPU)
 *
 * What was asked. The plate smeared where real dye folds (53-15): in a 2 mm
 * gap the walls' drag stops a free swirl in about nine steps (47a-4), so a
 * vortex laid by a tool spins down before it has wound the colour more than
 * once, and the detail the owner saw was blur, not threads. Real dye between
 * glass gets its threads from something that keeps turning: a stirrer, a
 * boundary that moves for as long as the motor runs. The bar is that: a
 * rigid rod, 25 mm long and 6 mm across, turning about its middle at the
 * Amount's rate, ramped up and run down as a real stirrer's magnet drags it.
 *
 * What the physics says, and what is asked here.
 *
 *   1. the motor: the bar's spin reaches 63% of the set rate in one ramp
 *      time (a first-order lag, the magnet's coupling against the liquid's
 *      drag) within 2%, and after the hand lets go it keeps turning for the
 *      grace (quietS) and then falls under 5% of the rate by 3.5 ramp times,
 *      and stops (the step says so) within ten. A bar that snapped to its
 *      rate or stopped dead would fling the liquid as no stirrer does.
 *   2. the bar is a solid: the liquid under it turns with it, rigidly. Along
 *      the bar's axis, at 3 to 9 cells from its middle on both sides (inside
 *      its discs, clear of the rounded tips), the velocity across the axis
 *      fits a rate within 10% of the bar's own turn a step, and each point is
 *      within 20% of the bar's own velocity there. This is a Rankine core in
 *      the one sense that applies: solid-body rotation where the solid is.
 *      Beyond it the gap's flow is not a free vortex (see 3).
 *   3. beside the bar the liquid gives way as Darcy says. In a thin gap the
 *      flow round a solid is potential flow (Hele-Shaw: the walls' drag
 *      balances the pressure's push, and the flow has no swirl of its own),
 *      so a turning rod pushes the liquid aside like a turning ellipse in
 *      an ideal fluid (Lamb, Hydrodynamics §72): its far field is a
 *      quadrupole falling as 1/r³, where a free vortex (a rotlet in a thick
 *      layer) would fall as 1/r. Asked: the rms speed on a ring at three
 *      half-lengths over the same on a ring at one and a half is 0.25 or
 *      under (1/r³ gives 0.125, 1/r gives 0.5), and the rms on the near ring
 *      is within 0.6 to 1.6 of Lamb's ellipse's with the bar's half-length
 *      and half-width on the same points (the disc chain is not quite an
 *      ellipse, and the solid's edge is soft over 1.1 cells).
 *   4. it winds the colour near it, and only near it. A thin stripe of
 *      colour across the plate through the bar is turned and drawn out
 *      round it. The measure is the colour's edge per colour, Σ|∇c| / Σc on
 *      the 192 grid, inside two and a half half-lengths of the bar's middle
 *      (the stripe beyond that the bar never reaches, and counting it only
 *      dilutes the number): stretching a thread lengthens its edges while
 *      the colour stays as much, and diffusion alone only lowers it. Asked
 *      after 2.5 s held and a second's run-down: the bar raises it by at
 *      least FOLD, where the same plate left alone does not raise it at all
 *      (≤ 1), and the colour under the bar is kept within 1%.
 *
 *      What the first run found, and why the bar is low. Bar 1.20x, the
 *      app's Finger circled round the same middle at the bar's own tip
 *      speed 1.36x, the plate left alone 1.00x. The bar winds less than a
 *      finger, and that is the physics of the gap, not a fault of the bar:
 *      in a 2 mm gap the walls' drag (12ν/h², about 59 a second at Classic's
 *      Thickness) outweighs the bar's turn (12.6 rad a second at Amount 1),
 *      so the liquid beside the bar gives way as potential flow (3) and the
 *      differential rotation that stretches a thread is about 5% of the
 *      bar's rate a half-length off its tip. And one bar turning steadily in
 *      one place is a steady flow in its own frame, so its stretching grows
 *      only linearly with the turns: the stripe ends S-twisted round the bar,
 *      not folded. Folding (lengths that double each turn, Aref's blinking
 *      vortex) needs the flow to change with time: a bar moved while it
 *      spins, or two bars taking turns (PLAN 47f-3, the real next step of
 *      53-15). The Finger's number is printed beside for that story.
 *
 * What is not asked here. The threads' spacing against the rate: in a
 * periodic stirring flow it is the number of turns, not the rate, that
 * sets how fine the threads are (Aref's blinking vortex), so the spacing at
 * a fixed time does scale with the rate, but measuring it needs a longer run
 * than a cloud session's software GPU gives (PLAN 47f, its ## Found).
 *
 * About forty minutes on the Linux box's software WebGPU (three plates at
 * 384² for 3.5 s each), a few on the Mac's Metal.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  The winding's bar. Set from the first run (bar 1.20x, Finger 1.36x, still
  plate 1.00x, header 4) with room under what the bar did: a bar that is
  not laid, or does not turn, leaves the stripe at 1.00 like the still
  plate and fails it. It was 2 before the first run, a guess at folding
  that one steady bar in a thin gap cannot do (header 4).
*/
const FOLD = 1.1;
const HELD = 150, RUNDOWN = 60, CORE_AT = 45;

/*
  Lamb's turning ellipse (Hydrodynamics §72): semi-axes a (along) and b
  (across), turning at ω. With c² = a² − b² and z the point in the
  ellipse's own frame, e^ζ = (z + √(z² − c²)) / c on the branch outside
  the ellipse (|e^ζ| > 1), the complex potential is w = A e^{−2ζ} with
  |A| = ¼ ω (a + b)², and the speed is |dw/dz| = 2|A| |e^{−2ζ}| / |√(z² − c²)|.
  Far off it falls to ω (a + b)² c² / (8 r³).
*/
function lambSpeed(x, y, a, b, omega) {
  const c = Math.sqrt(a * a - b * b);
  const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const sqrtC = (p) => { const m = Math.hypot(p[0], p[1]), r = Math.sqrt((m + p[0]) / 2), i = Math.sign(p[1] || 1) * Math.sqrt(Math.max(0, (m - p[0]) / 2)); return [r, i]; };
  const z = [x, y];
  const z2 = mul(z, z);
  let s = sqrtC([z2[0] - c * c, z2[1]]);
  if (Math.hypot(z[0] + s[0], z[1] + s[1]) < Math.hypot(z[0] - s[0], z[1] - s[1])) s = [-s[0], -s[1]];
  const e = [(z[0] + s[0]) / c, (z[1] + s[1]) / c];
  const e2 = Math.hypot(e[0], e[1]) ** 2;
  const A = 0.25 * omega * (a + b) * (a + b);
  return (2 * A / e2) / Math.hypot(s[0], s[1]);
}

const { page, close } = await openLab();
const got = {};
try {
  /*
    1. The motor alone, laying nothing: held at 2 turns a second for three
    seconds, read at one ramp time, then let go.
  */
  got.motor = await page.evaluate(() => {
    const S = lab.stirBar, rampS = S.STIR_BAR.rampS, quietS = S.STIR_BAR.quietS;
    const bar = S.create(96, 96), target = 2 * Math.PI * 2;
    let atTau = 0, t = 0;
    for (let k = 0; k < 180; k++) {
      S.hold(bar, 96, 96, 2);
      S.stepBare(bar, 1 / 60, 960);
      t += 1 / 60;
      if (Math.abs(t - rampS) < 1e-6 || (atTau === 0 && t >= rampS - 1e-9)) atTau = atTau || bar.omega / target;
    }
    const held = bar.omega / target;
    let afterGrace = 0, stoppedAt = 0; t = 0;
    for (let k = 0; k < 600; k++) {
      const on = S.stepBare(bar, 1 / 60, 960);
      t += 1 / 60;
      if (!afterGrace && t >= quietS + 3.5 * rampS - 1e-9) afterGrace = bar.omega / target;
      if (!on) { stoppedAt = t; break; }
    }
    return { atTau, held, afterGrace, stoppedAt, rampS, quietS };
  });

  /*
    2–4. One plate per stirrer: a stripe of colour 0.03 of the plate across
    and 0.8 long, through the middle, where the bar turns (or the Finger
    circles, or nothing does).
  */
  const run = (mode) => page.evaluate(async ({ mode, HELD, RUNDOWN, CORE_AT }) => {
    const N = 384, L = 192;
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection };
    await lab.create(N, L);
    const lay = new Array(L * L * 4).fill(0);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const x = (i + 0.5) / L, y = (j + 0.5) / L;
      if (Math.abs(y - 0.5) < 0.015 && Math.abs(x - 0.5) < 0.4) { const k = (i + j * L) * 4; lay[k] = 1; lay[k + 3] = 1; }
    }
    lab.addDye(lay); lab.flush(DT);
    await lab.step(2, over);
    const S = lab.stirBar, cx = L / 2, cy = L / 2, cpm = 960;
    const hl = S.halfLength(cpm), br = S.radius(cpm), R = 2.5 * hl;
    const fold = async (keep) => {
      const d = await lab.field('dye'), n = Math.round(Math.sqrt(d.length / 4));
      let tv = 0, m = 0, wtv = 0, wm = 0;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const k = (i + j * n) * 4, c = d[k], e = Math.hypot(d[k + 4] - c, d[k + n * 4] - c);
        tv += e; m += c;
        if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) < R) { wtv += e; wm += c; }
      }
      const pic = keep ? Array.from({ length: n * n }, (_, q) => Math.max(0, Math.min(255, Math.round(d[q * 4] * 255)))) : null;
      return { tv, m, ratio: tv / m, win: wtv / wm, n, pic };
    };
    const f0 = await fold(false);
    const bar = S.create(cx, cy), pace = S.create(cx, cy);
    const fr = Math.round(7 * (L / 128));
    const disp = DT * look.advection * (N - 2) / N;
    let fa = 0, fx = cx + hl, fy = cy, core = null;
    const sample = (vel, x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (a, b, c) => vel[((a) + (b) * L) * 4 + c];
      const lerp = (c) => (1 - u) * (1 - v) * at(i, j, c) + u * (1 - v) * at(i + 1, j, c) + (1 - u) * v * at(i, j + 1, c) + u * v * at(i + 1, j + 1, c);
      return [lerp(0) * disp * L, lerp(1) * disp * L];
    };
    for (let k = 0; k < HELD + RUNDOWN; k++) {
      if (k < HELD) { S.hold(bar, cx, cy, 2); S.hold(pace, cx, cy, 2); }
      S.stepBare(pace, 1 / 60, cpm);
      if (mode === 'bar') S.step(bar, 1 / 60, cpm);
      else if (mode === 'finger') {
        // The Finger circled at the bar's tip, at the bar's own spin (its ramp and run-down too).
        fa += pace.omega / 60;
        const nx = cx + hl * Math.cos(fa), ny = cy + hl * Math.sin(fa);
        lab.finger(nx, ny, fr, nx - fx, ny - fy); fx = nx; fy = ny;
      }
      lab.flush(DT);
      await lab.step(1, over, true);
      if (mode === 'bar' && k === CORE_AT - 1) {
        const vel = await lab.field('vel');
        const ux = Math.cos(bar.angle), uy = Math.sin(bar.angle), turn = bar.omega / 60;
        const axis = [];
        for (let s = -9; s <= 9; s++) {
          if (Math.abs(s) < 3) continue;
          const [vx, vy] = sample(vel, cx + s * ux, cy + s * uy);
          axis.push({ s, across: -vx * uy + vy * ux, along: vx * ux + vy * uy });
        }
        const ring = (R) => { const out = [];
          for (let q = 0; q < 64; q++) { const th = (q / 64) * 2 * Math.PI, x = R * Math.cos(th), y = R * Math.sin(th);
            const [vx, vy] = sample(vel, cx + x, cy + y);
            out.push({ x: x * ux + y * uy, y: -x * uy + y * ux, speed: Math.hypot(vx, vy) }); }
          return out; };
        core = { turn, hl, br, axis, near: ring(1.5 * hl), far: ring(3 * hl) };
      }
    }
    const f1 = await fold(true);
    return { f0, f1, core };
  }, { mode, HELD, RUNDOWN, CORE_AT });

  mkdirSync('scratch', { recursive: true });
  for (const mode of ['bar', 'finger', 'none']) {
    got[mode] = await run(mode);
    // The colour at the end, as a grey picture in scratch/ (git-ignored), to look at beside the numbers.
    const { n, pic } = got[mode].f1;
    writeFileSync(`scratch/stirflow-${mode}.pgm`, Buffer.concat([Buffer.from(`P5 ${n} ${n} 255\n`), Buffer.from(pic)]));
    console.log(`   ran ${mode}: edge per colour ${got[mode].f0.ratio.toFixed(3)} → ${got[mode].f1.ratio.toFixed(3)} on the plate, ${got[mode].f0.win.toFixed(3)} → ${got[mode].f1.win.toFixed(3)} near the bar`);
  }
} finally {
  await close();
}

const pc = (v) => `${(v * 100).toFixed(1)}%`;
{
  const m = got.motor;
  check('the bar spins up as a stirrer\'s magnet drags it: 63% of the rate in one ramp time, the rate held, and it runs down when let go',
    Math.abs(m.atTau - (1 - Math.exp(-1))) < 0.02 && m.held > 0.99 && m.afterGrace > 0 && m.afterGrace < 0.05 && m.stoppedAt > m.quietS + 3.5 * m.rampS && m.stoppedAt < m.quietS + 10 * m.rampS,
    `${pc(m.atTau)} at ${m.rampS} s (63.2% asked), ${pc(m.held)} held; ${pc(m.afterGrace)} at ${(m.quietS + 3.5 * m.rampS).toFixed(2)} s after letting go, still at ${m.stoppedAt.toFixed(2)} s`);
}
{
  const c = got.bar.core;
  let sv = 0, ss = 0, worst = 0;
  for (const p of c.axis) { sv += p.across * p.s; ss += p.s * p.s; worst = Math.max(worst, Math.abs(p.across - c.turn * p.s) / Math.abs(c.turn * p.s)); }
  const rate = sv / ss;
  check('the liquid under the bar turns with it as a solid body',
    Math.abs(rate / c.turn - 1) < 0.1 && worst < 0.2,
    `${rate.toFixed(4)} rad a step fitted against the bar's ${c.turn.toFixed(4)} (${pc(rate / c.turn - 1)}), worst point ${pc(worst)} off`);
  const rms = (ring) => Math.sqrt(ring.reduce((a, p) => a + p.speed * p.speed, 0) / ring.length);
  const lamb = Math.sqrt(c.near.reduce((a, p) => a + lambSpeed(p.x, p.y, c.hl, c.br, c.turn) ** 2, 0) / c.near.length);
  const near = rms(c.near), far = rms(c.far);
  check('beside the bar the liquid gives way as a thin gap\'s flow does, falling as 1/r³ (Lamb\'s turning ellipse), not as a free vortex\'s 1/r',
    far / near <= 0.25 && near / lamb >= 0.6 && near / lamb <= 1.6,
    `rms ${near.toFixed(4)} cells a step at ${(1.5 * c.hl).toFixed(0)} cells, ${far.toFixed(4)} at ${(3 * c.hl).toFixed(0)}: ${far / near < 1 ? (far / near).toFixed(3) : 'grew'} (1/r³ 0.125, 1/r 0.5); Lamb's ellipse ${lamb.toFixed(4)} on the near ring, ${(near / lamb).toFixed(2)}x`);
}
{
  const g = (r) => r.f1.win / r.f0.win;
  const bar = g(got.bar), finger = g(got.finger), still = g(got.none);
  const kept = got.bar.f1.m / got.bar.f0.m;
  check(`the bar winds the colour near it: its edge per colour within 2.5 half-lengths grows ${FOLD}x or more in 2.5 s held and a second's run-down, where left alone it does not grow`,
    bar >= FOLD && still <= 1 && Math.abs(kept - 1) < 0.01,
    `bar ${bar.toFixed(2)}x, the Finger circled at the bar's tip speed ${finger.toFixed(2)}x, left alone ${still.toFixed(2)}x; colour kept under the bar ${pc(kept - 1)}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
