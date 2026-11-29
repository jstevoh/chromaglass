#!/usr/bin/env node
/**
 * A Blow's wind on a thin gap is air on the film: the breath's stress on the
 * surface is a force the solve takes in for as long as the breath goes on,
 * and the flow it drives carries the colour, the oil and the ferrofluid,
 * with no hand-written carry (PLAN.md §15g, lib/breath.ts). Measured on the
 * GPU solver (scripts/lab.mjs) on the lab's plate at Classic's step,
 * advection and Thickness (the app's grids, 384² under 192), with the breath
 * laid as the app's blowWind lays it.
 *
 *   npm run airblow
 *
 * What was there. A moving Blow added a disc of velocity along the stroke
 * and moved the colour, the oil and the ferrofluid by a take from under the
 * hand and a put a hop ahead (blowDye, blowOil, blowCarry), once a reading
 * of the dye. On a thin gap the disc is mostly the divergent part of a flow,
 * which the solve takes back out: measured here as the before, the push
 * blowDirected laid, swirl and all, drawn through the same pool.
 *
 * The stroke is drawn as the pointer draws one in `npm run tools`: thirty
 * moves in a second and a half, 0.16 of the plate, the breath laid on every
 * step along the way the hand last went (the app holds it 150 ms, longer
 * than the step between moves). The checks:
 *
 *   1. Under a breath held in one place the liquid goes the breath's way at
 *      the speed the physics gives it, τh/2μ (lib/breath.ts) times the
 *      share of a disc of force a rigid film lets through, which is a half
 *      for a uniform disc in an unbounded layer (the rest is the divergent
 *      part, the pressure's to take), and more for the jet's long patch
 *      (PLAN.md 15g-11), whose liquid has further to go to come back
 *      round: read between 0.46 and 0.76 of τh₀/2μ (0.61 measured in
 *      software; 0.37 while the stress landed in a disc under the hand).
 *      And on a liquid ten times as thick (Thickness 0.45 → 0.783), a
 *      tenth as fast, within a fifth, and under a held Press that has
 *      closed the gap, slower as the gap is: the stress is the air's and
 *      the speed is the liquid's answer to it, τh/2μ, where the old push
 *      moved every liquid alike.
 *   2. And it stops when the breath stops: half a second on, the liquid
 *      under it goes at under twice what the gap's drag time leaves,
 *      e^(−0.5/τ) of what it went at.
 *   3. A pool of colour the wind is drawn across goes the wind's way, out
 *      to the right and out to the left, its centre of mass at least 0.5% of
 *      the plate, where left alone it moves under 0.1%. Measured in software
 *      +13.07% and +13.93% with the breath a jet (PLAN.md 15g-11; +2.72%
 *      and +2.82% while its stress landed in a disc under the hand, and the
 *      carries before that moved a pool 1.06% in `npm run wind`), and the
 *      old push alone +0.02%: the bar is twenty-five times what the push
 *      did.
 *   4. And keeps its colour to 0.5% (the carries kept 99.4% of a puff's;
 *      the old eraser lost 21%), the pool left alone to 0.1%.
 *   5. A pool of ferrofluid and a drop of oil under the same wind are
 *      carried along by the flow alone, each at least half as far as the
 *      colour, none of either made or lost (0.5%). The drop is an oil as
 *      thin as the clear liquid round it (λ = 1, check 8 says why).
 *   6. The Amount's range (PLAN.md QA-20): a gentle breath (Amount 0.25, a
 *      sixteenth of the stress) moves the pool under a tenth of what the
 *      default does, the default less far than the hand went, and a gale
 *      (Amount 2.5) on ahead of the hand, further than the whole stroke.
 *   7. The breath runs on along the surface (PLAN.md 15g-11): a palm ahead
 *      of where a held breath lands the liquid goes its way at 0.15 or
 *      more of the speed under the landing, and at least four times what
 *      goes as far behind it.
 *   8. And a drop of the looks' own oil, about twice as thick as the clear
 *      liquid since PLAN 27f-7, lags it as a Hele-Shaw drop does: under a
 *      held breath on its middle it goes 2/(1 + λ) as fast as the same drop
 *      at λ = 1, within a fifth (Taylor & Saffman 1959).
 *
 * The old push is run and printed as the before, as `npm run fingerflow`
 * prints the Finger's.
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal in CI, a
 * Linux box's software WebGPU anywhere else (PW_WEBGPU=1).
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

/*
  The oil's viscosity against the clear liquid's, λ (hsPrep's oilBody, PLAN
  27f-7), from the solver's own constants, and the Oil Thickness that makes
  it one: the clear liquid's ν over the oil's density share, on Oil
  Thickness's scale (thicknessViscosity, 10^(3t) mm²/s).
*/
const lawLib = 'node_modules/.cache/airblow-oil-law.mjs';
await build({
  stdin: { contents: "export { oilBodyLn, SPIN_OIL_LIGHT } from './src/gpu/fluid/constants.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawLib, logLevel: 'warning',
});
const LAW = await import(`../${lawLib}`);
const thinOil = (nu) => Math.log10(nu / (1 - LAW.SPIN_OIL_LIGHT) / 1e-6) / 3;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab();
try {
  /*
    A stroke on a fresh plate. `wind` is 'air' (the breath as it is now),
    'push' (blowDirected's velocity, the before) or 'none'; `sign` the way
    it goes along x; `liquid` what is in the pool besides the colour.
  */
  const stroke = (wind, sign, liquid, share = 1, from = 0.5) => page.evaluate(async ({ wind, sign, liquid, share, from, light }) => {
    const N = 384, L = 192;
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, oilTension: liquid === 'oil' ? 0.5 : 0 };
    // The drop as thin as the clear liquid round it (check 8 has the looks' own oil).
    if (liquid === 'oil') over.oilThickness = Math.log10(lab.thinGapViscosity(over.gapThickness) / (1 - light) / 1e-6) / 3;
    await lab.create(N, L);
    const s = lab.solver();
    const POOL = { x: from, y: 0.5, r: 0.06 };
    lab.dye(POOL.x, POOL.y, POOL.r, [0.2, 0.5, 0.9], 1);
    lab.flush(DT);
    if (liquid === 'ferro') lab.addPhase(POOL.x, POOL.y, POOL.r, 0.9);
    if (liquid === 'oil') s.addMix(POOL.x, POOL.y, POOL.r, { oil: 1 });
    await lab.step(30, over);
    const read = async () => {
      const d = await lab.field('dye');
      let t = 0, mx = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const v = d[(i + j * L) * 4 + 3]; t += v; mx += v * (i + 0.5) / L; }
      let m = 0, fx = 0;
      if (liquid !== 'none') {
        const f = liquid === 'oil' ? await s.readChemistry('mix') : await lab.phase();
        const n = f.n, stride = liquid === 'oil' ? 4 : 1;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = f.data[(x + y * n) * stride]; m += v; fx += v * (x + 0.5) / n; }
        if (!(m > 0)) throw new Error(`no ${liquid} on the plate to measure`);
      }
      return { dye: t, cx: mx / t, mass: m, fx: m > 0 ? fx / m : 0 };
    };
    const t0 = await read();
    const R = lab.BLOW_RADIUS * L / 128;
    let hx = POOL.x * L;
    const hy = POOL.y * L;
    let laid = 0;
    for (let k = 0; k < 90; k++) {
      if (k % 3 === 0) hx += sign * 0.16 * L / 30;
      if (wind === 'air') { if (lab.breath(hx, hy, R, sign, 0, share) > 0) laid++; }
      else if (wind === 'push') {
        // blowDirected's velocity, as it laid it (the mouse's strength, its swirl).
        const v = new Array(L * L * 4).fill(0), r = Math.round(R), st = lab.BLOW_STRENGTH;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          const d2 = i * i + j * j; if (d2 >= r * r) continue;
          const idx = (Math.round(hx) + i) + (Math.round(hy) + j) * L, w = 1 - Math.sqrt(d2) / r, rr = Math.sqrt(d2) || 1;
          const sgn = (j * sign) >= 0 ? 1 : -1;
          v[idx * 4] += (sign + (-j / rr) * sgn * 0.5) * st * w;
          v[idx * 4 + 1] += ((i / rr) * sgn * 0.5) * st * w;
        }
        lab.addVel(v);
      }
      lab.flush(DT);
      await lab.step(1, over, true);
    }
    await lab.step(30, over);
    const t1 = await read();
    return { t0, t1, laid };
  }, { wind, sign, liquid, share, from, light: LAW.SPIN_OIL_LIGHT });

  /*
    A breath held in one place, blowing along +x, on a fresh plate of clear
    liquid at `thickness`: the liquid's mean speed along x under the
    breath's middle (within half its radius) once it has blown a second,
    and half a second after it stops, in m/s; and τh₀/2μ for the breath's
    middle on this liquid.
  */
  const held = (thickness, press = false) => page.evaluate(async ({ thickness, press, palm }) => {
    const N = 384, L = 192;
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: thickness, dt: DT, advection: look.advection };
    await lab.create(N, L);
    await lab.step(2, over);
    const R = lab.BLOW_RADIUS * L / 128, cx = L / 2, cy = L / 2;
    /*
      Pressed: a palm sixteen times the breath's footprint held down on the middle
      of the plate as the app's Press lays it (lib/squish.ts), until the
      gap has stopped closing, and held on while the breath blows, so what
      flows under it is the breath's and not the press squeezing out.

      Eight, not the four it was. τh/2μ is the speed where the gap is the
      same all round, and the breath's flow comes back round it through
      the film beside it: where that film is wider than under the breath
      the way back is easier and the middle runs faster than its own gap
      says. Since the glass lifts against the film's suction (PLAN 38l) a
      held press settles at a dent in proportion to its push, so the
      palm's bowl shows in the gap (before, every press sank to much the
      same depth and the bottom was flat), and a palm four breaths wide
      read 0.55 as fast at 0.43 of the gap, against 0.38 at 0.33 on the
      old spring. Eight wide, the way back is under the palm too: 0.47 as
      fast at 0.43 of the gap (software WebGPU).

      Sixteen, not eight, since the breath is a jet (PLAN.md 15g-11): its
      plume runs 22 footprints on from where it lands, so most of its
      stress fell on the unpressed film past a palm of eight and drove the
      liquid under the landing from there, and the line read the palm's
      size more than the gap: 0.50 as fast at 0.42 of the gap, 1.17 of
      what the gap gives against a bar of a fifth over. A palm of twelve
      read 0.47 (1.11), and one of sixteen, which is the dish's own radius,
      so the whole plume blows on pressed film, 0.46 (1.08).
    */
    const pressDown = () => { if (press) lab.squish(cx, cy, palm * R, 0.004, 0, 'press', 0, true); };
    if (press) for (let k = 0; k < 120; k++) { pressDown(); lab.flush(DT); await lab.step(1, over, true); }
    const disp = DT * look.advection * (N - 2) / N;
    // Metres a second from the flow's units: plate widths a step over disp, 0.2 m plates, 60 steps a second.
    const mps = (v) => v * disp * 0.2 / lab.stepSeconds;
    const mean = (vel, ox = 0, oy = 0) => { let a = 0, n = 0; const rr = Math.floor(R / 2);
      for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) { if (i * i + j * j > rr * rr) continue; a += vel[((cx + ox + i) + (cy + oy + j) * L) * 4]; n++; }
      return mps(a / n); };
    // The press alone, as long as the breath will blow: what the gap's own settling moves under it.
    let still = 0;
    if (press) { for (let k = 0; k < 60; k++) { pressDown(); lab.flush(DT); await lab.step(1, over, true); } still = mean(await lab.field('vel')); }
    for (let k = 0; k < 60; k++) { pressDown(); lab.breath(cx, cy, R, 1, 0); lab.flush(DT); await lab.step(1, over, true); }
    const blown = await lab.field('vel');
    const blowing = mean(blown);
    // The same a palm on (ten of the breath's footprints, 60 mm), as far behind where it lands, and five footprints to one side (check 7).
    const ahead = mean(blown, 10 * R), behind = mean(blown, -10 * R), beside = mean(blown, 0, 5 * R);
    // The gap under the breath's middle, in metres (the field is in gap units: lib/turntable.ts DISH_GAP_FIELD_METRES a unit, PLAN 38r).
    const sq = await lab.squeeze();
    let hs = 0, hn = 0;
    for (let j = 0; j < sq.n; j++) for (let i = 0; i < sq.n; i++) if (Math.hypot((i + 0.5) / sq.n - 0.5, (j + 0.5) / sq.n - 0.5) < 0.5 * R / L) { hs += sq.gap[i + j * sq.n]; hn++; }
    const h = (hs / hn) * lab.GAP_METRES;
    await lab.step(30, over);
    const after = mean(await lab.field('vel'));
    const nu = lab.thinGapViscosity(thickness);
    return { blowing, ahead, behind, beside, after, still, h, theory: lab.breathStress * h / (2 * 1000 * nu), tau: h * h / (12 * nu), half: 30 * lab.stepSeconds };
  }, { thickness, press, palm: PALM });

  /*
    A drop of oil under a breath held on its middle (check 8): its mean speed
    along the breath, weighted by its oil, a fifth of a second on, at Oil
    Thickness `ot` (null: the looks' own oil), and the clear liquid's ν.
    A fifth of a second is twelve drag times of the gap and twelve steps of
    the breath: the flow has long settled, and the drop, which moves under
    a tenth of its radius in that time, is still the round drop it was laid.
  */
  const heldDrop = (ot) => page.evaluate(async ({ ot }) => {
    const N = 384, L = 192;
    const look = lab.look('classic').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection, oilTension: 0.5 };
    if (ot != null) over.oilThickness = ot;
    await lab.create(N, L);
    const s = lab.solver();
    s.addMix(0.5, 0.5, 0.06, { oil: 1 });
    await lab.step(30, over);
    const R = lab.BLOW_RADIUS * L / 128;
    for (let k = 0; k < 12; k++) { lab.breath(L / 2, L / 2, R, 1, 0); lab.flush(DT); await lab.step(1, over, true); }
    const v = await lab.field('vel');
    const m = await s.readChemistry('mix');
    let a = 0, w = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const c = Math.max(0, Math.min(1, m.data[(Math.floor(i * m.n / L) + Math.floor(j * m.n / L) * m.n) * 4]));
      a += c * v[(i + j * L) * 4]; w += c;
    }
    if (!(w > 0)) throw new Error('no oil on the plate to measure');
    return { speed: a / w, nu: lab.thinGapViscosity(over.gapThickness) };
  }, { ot });

  /*
    Where the gale's pool starts, as a share of the plate along the breath:
    0.2, where every other stroke starts in the middle. The jet's plume
    reaches 0.68 of the plate ahead of the hand, the dish's rim is open
    (wgsl/fluid/dye.ts: colour carried past it leaves the plate), and a
    gale from the middle blew 36.17% of the pool over it in software, so
    whether the breath itself kept the colour could not be told from what
    the rim took. From 0.2 the rim is 0.8 of the plate ahead.
  */
  const GALE_FROM = 0.2;
  // The held Press's size, in the breath's footprints (the story is at pressDown).
  const PALM = 16;
  const only = process.env.AB_RUNS ? process.env.AB_RUNS.split(',') : null;
  const want = (k) => !only || only.includes(k);
  const got = {};
  const pc = (v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)}%`;
  for (const [name, th, press] of [['held', 0.45, false], ['held thick', 0.783, false], ['held pressed', 0.45, true]]) {
    if (!want(name)) continue;
    const t = Date.now();
    const m = got[name] = await held(th, press);
    console.log(`  ${name} (Thickness ${th}, gap ${(m.h * 1000).toFixed(2)} mm${press ? `, the press alone ${(m.still * 1000).toFixed(3)} mm/s` : ''}): ${(m.blowing * 1000).toFixed(2)} mm/s under the breath against τh/2μ ${(m.theory * 1000).toFixed(2)} (${(m.blowing / m.theory).toFixed(2)} of it); a palm on ${(m.ahead * 1000).toFixed(2)}, as far behind ${(m.behind * 1000).toFixed(2)}, beside ${(m.beside * 1000).toFixed(2)}; ${(m.after * 1000).toFixed(3)} mm/s half a second after it stopped, drag time ${m.tau.toFixed(3)} s (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  }
  // 8. The looks' oil and an oil as thin as the clear liquid, under the same held breath.
  if (want('drop')) {
    const t = Date.now();
    const own = await heldDrop(null);
    const thin = await heldDrop(thinOil(own.nu));
    const lambda = Math.exp(LAW.oilBodyLn(own.nu));
    got.drop = { own, thin, lambda };
    console.log(`  drop: the looks' oil (λ ${lambda.toFixed(2)}) ${own.speed.toExponential(3)} under a held breath, an oil as thin as the clear liquid ${thin.speed.toExponential(3)}, ${(own.speed / thin.speed).toFixed(3)} as fast against 2/(1 + λ) ${(2 / (1 + lambda)).toFixed(3)} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  }
  // The Amount's range (6): a gentle breath at Amount 0.25 and a gale at 2.5, share Amount².
  for (const [name, wind, sign, liquid, share, from] of [['right', 'air', 1, 'none'], ['left', 'air', -1, 'none'], ['alone', 'none', 1, 'none'], ['push', 'push', 1, 'none'], ['ferro', 'air', 1, 'ferro'], ['oil', 'air', 1, 'oil'],
    ['gentle', 'air', 1, 'none', 0.0625], ['gale', 'air', 1, 'none', 6.25, GALE_FROM]]) {
    if (!want(name)) continue;
    const t = Date.now();
    const m = got[name] = await stroke(wind, sign, liquid, share, from);
    console.log(`  ${name}: colour ${m.t0.dye.toFixed(1)} → ${m.t1.dye.toFixed(1)} (${pc(m.t1.dye / m.t0.dye - 1)}), its middle ${pc((m.t1.cx - m.t0.cx) * sign)} of the plate the wind's way${liquid !== 'none' ? `; the ${liquid} ${pc((m.t1.fx - m.t0.fx) * sign)}, ${pc(m.t1.mass / m.t0.mass - 1)} of it made or lost` : ''}${wind === 'air' ? `; breath laid on ${m.laid} of 90 steps` : ''} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  }
  console.log('');
  const need = (...ks) => ks.every((k) => got[k]);
  const along = (k) => (got[k].t1.cx - got[k].t0.cx) * (k === 'left' ? -1 : 1);
  // 1.
  {
    const a = got.held, b = got['held thick'], c = got['held pressed'];
    /*
      The share is held to a quarter either side of what software measured
      (0.61 since the breath's stress lands as a jet along the surface, PLAN
      15g-11; 0.37 while it landed in a disc under the hand: τh/2μ is the
      speed where nothing pushes back, the liquid under a patch of stress is
      held back by the pressure that sends it round again, and the jet's
      long patch has a longer way round than the disc had, so its middle
      runs nearer the whole), not to the 0.3 to 0.8 a first version took: `theory` repeats
      the breath's own formula, so this band is the only guard on the
      constant that turns pascals into the flow's speed, and a breath twice
      as strong (a 2 dropped from 2μ) read 0.74 inside the wide one.
      Pressed: the speed under the breath, less what the held press moves
      there on its own, against the unpressed speed, as the gap against the
      rest gap, within a fifth; the press has to have closed the gap to
      under three quarters of its rest for it to say anything.
    */
    const share = a ? a.blowing / a.theory : 0;
    const gapRatio = a && c ? c.h / a.h : 1, speedRatio = a && c ? (c.blowing - c.still) / a.blowing : 0;
    check('under a held breath the liquid goes its way at the speed the air\'s stress gives it, τh/2μ: a tenth as fast in a liquid ten times as thick, slower where the gap is pressed',
      need('held', 'held thick', 'held pressed') && share > 0.46 && share < 0.76 && Math.abs((b.blowing / a.blowing) / (b.theory / a.theory) - 1) < 0.2 &&
        gapRatio < 0.75 && Math.abs(speedRatio / gapRatio - 1) < 0.2,
      need('held', 'held thick', 'held pressed') ? `${share.toFixed(2)} of τh₀/2μ; the thick liquid ${(b.blowing / a.blowing).toFixed(3)} as fast, against ${(b.theory / a.theory).toFixed(3)} from its viscosity; pressed to ${gapRatio.toFixed(2)} of the gap, ${speedRatio.toFixed(2)} as fast` : 'not run');
  }
  // 2.
  {
    const a = got.held;
    const decay = a ? Math.exp(-a.half / a.tau) : 0;
    check('and it stops when the breath stops, as the gap\'s drag says',
      !!a && Math.abs(a.after) < 2 * decay * Math.abs(a.blowing) + 1e-5,
      a ? `${(a.after * 1000).toFixed(3)} mm/s half a second on, against e^(−0.5/τ) of ${(a.blowing * 1000).toFixed(2)}, ${(decay * a.blowing * 1000).toFixed(3)}` : 'not run');
  }
  // 7.
  {
    /*
      The breath runs on along the surface (PLAN.md 15g-11; lib/breath.ts
      has the jet). Reported: blowing "doesn't blow across the surface like
      I would expect". While the stress landed in a disc under the hand, a
      palm ahead of a held breath (ten of its footprints, 60 mm) the liquid
      went 0.12 mm/s, 0.006 of the 19.62 under it, and the same as far
      behind: the far flow of any patch of force, the same fore and aft.
      The jet's stress there is 0.16 of its middle's, and the liquid goes
      8.82 mm/s, 0.28 of the 31.84 under the landing, against 0.86 behind
      (software WebGPU). So: at least 0.15 of the landing's speed a palm
      on, and at least four times what goes as far behind, in the thin
      liquid and in the thick one (the flow is the stress's to scale, so
      the two shares agree: 0.28 and 0.27). A disc fails both by a factor of
      twenty and of four; a plume laid the wrong way round fails the second.
    */
    const a = got.held, b = got['held thick'];
    const on = (m) => m.ahead / m.blowing, fore = (m) => m.ahead / Math.max(Math.abs(m.behind), 1e-9);
    check('the breath runs on along the surface: a palm ahead of where it lands the liquid still goes its way, and far less as far behind',
      need('held', 'held thick') && a.ahead > 0 && b.ahead > 0 && on(a) >= 0.15 && on(b) >= 0.15 && fore(a) >= 4 && fore(b) >= 4 && Math.abs(on(b) / on(a) - 1) < 0.2,
      need('held', 'held thick') ? `a palm on ${on(a).toFixed(2)} of the speed under the landing (${(a.ahead * 1000).toFixed(2)} mm/s), ${fore(a).toFixed(1)} times what goes as far behind (${(a.behind * 1000).toFixed(2)}); in the thick liquid ${on(b).toFixed(2)} and ${fore(b).toFixed(1)} times` : 'not run');
  }
  // 8.
  {
    /*
      A drop of the looks' oil under the wind (PLAN 27f-7, Taylor & Saffman
      1959). Since the oil has its own viscosity in the gap, about twice the
      default clear liquid's (λ 1.97 at Thickness 0.45), a drop of it is a
      Hele-Shaw drop: the gap's drag in it is λ times the water's, and a
      round inclusion of mobility M/λ in liquid of mobility M, driven by the
      same stress, goes 2/(1 + λ) as fast as an inclusion of the liquid
      itself would (the pressure's jump across the edge sends the rest of
      the flow round it). That is the physics, and it is what line 5 read
      as a failure from the day the oil got its viscosity (2026-11-23): the
      drop of the looks' oil went +4.6% of the plate against the colour's
      +13.05% (bar a half), every run since, on Metal and in software. The
      same drop as thin as the clear liquid goes +10.2%, so line 5 now
      carries that drop, as the carry it is about, and the lag is held here
      to its law. Measured in software: 0.603 as fast against the law's
      0.675; an oil four times the clear liquid's 0.34 against 0.40. Within
      a fifth, so a drop with no viscosity of its own (1.0) fails, as does
      one twice as stiff as the law (0.5 against 0.675 reads 0.74).
    */
    const d = got.drop;
    const law = d ? 2 / (1 + d.lambda) : 0, read = d ? d.own.speed / d.thin.speed : 0;
    check('a drop of the looks\' own oil, twice as thick as the clear liquid, lags it as a Hele-Shaw drop does: 2/(1 + λ) as fast as an oil as thin as the water round it',
      !!d && d.lambda > 1.2 && d.thin.speed > 0 && Math.abs(read / law - 1) < 0.2,
      d ? `${read.toFixed(3)} as fast against 2/(1 + λ) ${law.toFixed(3)}, λ ${d.lambda.toFixed(2)}` : 'not run');
  }
  console.log(`  before (blowDirected's push on a thin gap, no carry): the pool's middle ${need('push') ? pc(along('push')) : 'not run'} the wind's way`);
  // 3.
  check('a pool of colour the wind is drawn across goes the wind\'s way, whichever way it blows, where left alone it stays',
    need('right', 'left', 'alone') && got.right.laid === 90 && got.left.laid === 90 && along('right') >= 0.005 && along('left') >= 0.005 && Math.abs(along('alone')) < 0.001,
    need('right', 'left', 'alone') ? `out to the right ${pc(along('right'))}, out to the left ${pc(along('left'))}; left alone ${pc(along('alone'))}` : 'not run');
  // 4.
  {
    const off = (k) => got[k].t1.dye / got[k].t0.dye - 1;
    check('and keeps all its colour',
      need('right', 'left', 'alone') && Math.abs(off('right')) < 0.005 && Math.abs(off('left')) < 0.005 && Math.abs(off('alone')) < 0.001,
      need('right', 'left', 'alone') ? `out to the right ${pc(off('right'))}, to the left ${pc(off('left'))}; left alone ${pc(off('alone'))}` : 'not run');
  }
  // 5.
  {
    const moved = (k) => got[k].t1.fx - got[k].t0.fx;
    const kept = (k) => Math.abs(got[k].t1.mass / got[k].t0.mass - 1) < 0.005;
    check('a pool of ferrofluid and a drop of oil under the same wind are carried along by the flow, none made or lost',
      need('ferro', 'oil', 'right') && moved('ferro') >= 0.5 * along('right') && moved('oil') >= 0.5 * along('right') && kept('ferro') && kept('oil'),
      need('ferro', 'oil', 'right') ? `the ferrofluid ${pc(moved('ferro'))} (${pc(got.ferro.t1.mass / got.ferro.t0.mass - 1)} made or lost), the oil ${pc(moved('oil'))} (${pc(got.oil.t1.mass / got.oil.t0.mass - 1)}), against the colour's ${pc(along('right'))}` : 'not run');
  }
  // 6.
  {
    /*
      The Amount is the breath's speed against a firm one's, so its stress,
      and the flow it drives, goes as its square (PLAN.md QA-20). Measured
      in software along this stroke since the breath is a jet (PLAN.md
      15g-11): Amount 0.25 moved the pool 0.27% of the plate, 1 13.07% and
      2.5 37.06%, its colour kept (+0.00%), from where the gale starts
      (0.085%, 2.72% and 14.6% while the stress landed in a disc under the
      hand; a gale from the middle 30.90% with 36.17% gone over the rim). The stroke is 16% long. So a gentle breath has to
      move the pool under a tenth of what a firm one does; a firm one moves
      it, but less far than the hand went; and a gale sends it on ahead of
      the hand, further than the whole stroke and at least half as far
      again as the firm one. (The bar was three times the firm breath's.
      The firm breath now takes the pool most of the way the hand goes, and
      three times that is past the dish's rim.)

      The colour is kept to 0.5% by all three. The gale's pool starts
      further back than the others' (GALE_FROM, above) so that it stays on
      the plate: what is held here is the breath's own keeping of the
      colour at its strongest, not the rim's.
    */
    const off = (k) => got[k].t1.dye / got[k].t0.dye - 1;
    const STROKE = 0.16;
    check('the Amount runs from a breath that barely moves the colour, through one that moves it less far than the hand went, to a gale that sends it on ahead of the hand',
      need('gentle', 'gale', 'right') && along('right') >= 0.005 && along('gentle') < 0.1 * along('right') && along('right') < STROKE &&
        along('gale') > STROKE && along('gale') >= 1.5 * along('right') &&
        got.gentle.laid === 90 && got.gale.laid === 90 && Math.abs(off('gentle')) < 0.005 && Math.abs(off('right')) < 0.005 && Math.abs(off('gale')) < 0.005,
      need('gentle', 'gale', 'right') ? `Amount 0.25 ${pc(along('gentle'))}, 1 ${pc(along('right'))}, 2.5 ${pc(along('gale'))} of the plate, the stroke ${pc(STROKE)}; colour ${pc(off('gentle'))}, ${pc(off('right'))}, ${pc(off('gale'))}` : 'not run');
  }
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
