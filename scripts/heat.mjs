#!/usr/bin/env node
/**
 * Heat and lamp physics audit (PLAN 18f):
 *
 *   npm run heat
 *
 * Checks:
 *   1. Beer-Lambert absorption: dark dye heats up under the lamp, clear water stays cold
 *   2. Lamp dimmer: dimmer at 0 produces no heat, scales linearly at 0.5
 *   3. Newton cooling: decay is per-second (dt-independent), so 60 steps of 1/60 s
 *      and 120 steps of 1/120 s cool to the same temperature (within 5%, vs 336% per-step)
 *   4. Thermal buoyancy: on a level plate in-plane buoyancy is zero; on an upright
 *      plate warm liquid forms an upward plume along S.up
 *   5. Linear Boussinesq: thermal buoyancy is linear in temperature (tanh removed),
 *      doubling temperature doubles the plume acceleration
 *   6. Temperature-dependent viscosity: the gap's drag (read off a kick's decay) falls
 *      with heat by the poured liquid's own law, water's Vogel and a carrier's own
 *   7. Oil density: mix layer (oil, rho ~ 0.85) is lighter than water, so oil experiences
 *      upward buoyancy on an upright plate while heavy wax sinks, and level plate has zero
 *   8. Per-channel spectral absorption: dark dye absorbs significantly more heat than pale dye
 *      of equal volume/density (Beer-Lambert decode via lampThrough)
 *   9. The heat rides the liquid on a thin gap (PLAN 38f): a warm heavy blob sinking down a
 *      standing plate takes its heat with its colour (carryHeat)
 *  10. The lamp warms dye at I·a/C in real seconds, at the lab's dt and the app's (PLAN 38f-3)
 *  11. Heat Decay is the air: ten kelvin cools by the law's drop in ten real seconds at the
 *      app's step, at 0.98 and 0.995 (it never cooled: the half float rounded it back)
 *  12. A warm dark pool keeps warming under the lamp by the law (heatRound)
 *  13. Mixing makes no new temperature: an evenly warm plate, pressed, bubbled and blown
 *      through, stays at its temperature (PLAN 34a-9g, the site films' white flood)
 *
 * Owed line (PLAN 36e-6), red until built, run as `npm run heat -- --owed=once`:
 *   once  the lamp's heat diffuses once: a 50 K spot on a level plate spreads as
 *         4·κ·t with the sandwich's κ, and the same at Double Diffusion 0 and 1
 */
import { openLab } from './lab.mjs';
import { DISH_GAP_FIELD_METRES } from '../src/lib/turntable.ts';
import { WATER_NU, glycerineThermalViscRatio, waterThermalViscRatio } from '../src/lib/liquidProps.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  The owed lines (the convention of scripts/gap.mjs). A line named in
  --owed=<ids> is excused while the code is in main's state, and only then:
  if it passes it is no longer owed and the run says to take its id out; if
  it misses while the code has left main's state (half built, or built and
  wrong) it is a FAIL, so a build cannot hide behind the excuse.
*/
const IDS = ['once'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `mainState`: what the line is owed for is absent, which is the only state an owed line is excused in. */
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => {
  if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200));
});

try {
  // ── 1, 2: Beer-Lambert absorption & lamp dimmer ──
  const heating = await page.evaluate(async () => {
    const N = 128;
    // Test A: Lamp on (dimmer: 1), pool of dark dye in center
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 1.0, dt: 1 / 60 });
    const vA = await lab.field('vel');
    const midIdx = (Math.floor(N * 0.5) + Math.floor(N * 0.5) * N) * 4;
    const cornerIdx = (Math.floor(N * 0.1) + Math.floor(N * 0.1) * N) * 4;
    const tempCenterA = vA[midIdx + 2];
    const tempCornerA = vA[cornerIdx + 2];

    // Test B: Lamp off (dimmer: 0), pool of dark dye in center
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 0.0, dt: 1 / 60 });
    const vB = await lab.field('vel');
    const tempCenterB = vB[midIdx + 2];

    // Test C: Dimmer at half (dimmer: 0.5)
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 0.5, dt: 1 / 60 });
    const vC = await lab.field('vel');
    const tempCenterC = vC[midIdx + 2];

    return { tempCenterA, tempCornerA, tempCenterB, tempCenterC };
  });

  check(
    'Beer-Lambert absorption: dark dye heats under lamp while clear water stays cold',
    heating.tempCenterA > 0.03 && heating.tempCornerA < 0.0001,
    `dark dye ${heating.tempCenterA.toFixed(4)} K, clear water ${heating.tempCornerA.toFixed(4)} K`
  );

  check(
    'lamp dimmer at zero produces no heat and scales linearly at 0.5',
    heating.tempCenterB === 0 && Math.abs(heating.tempCenterC / Math.max(heating.tempCenterA, 1e-6) - 0.5) < 0.05,
    `dimmer 0: ${heating.tempCenterB.toFixed(4)} K, dimmer 0.5: ${heating.tempCenterC.toFixed(4)} K (${(heating.tempCenterC / Math.max(heating.tempCenterA, 1e-6)).toFixed(3)}x of dimmer 1)`
  );

  // ── 2b: The stage is lit evenly (PLAN 38a) ──
  /*
    The condenser lights the liquid evenly; the hot-spot is light the lens's
    aperture turns away after the liquid (src/gpu/wgsl/lampField.ts). So two
    equal dark pools, one on the axis and two off it, warm alike. The old
    1 / (1 + 2.5 r²), centred on the plate, warmed the one at (0.25, 0.25)
    to 0.77 of the middle one; the control is that they warm at all.
  */
  const even = await page.evaluate(async () => {
    const N = 128;
    const at = (x, y) => (Math.floor(N * x) + Math.floor(N * y) * N) * 4 + 2;
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.08, [1, 1, 1], 1.0);
    lab.dye(0.25, 0.25, 0.08, [1, 1, 1], 1.0);
    lab.dye(0.12, 0.5, 0.08, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 1.0, dt: 1 / 60 });
    const v = await lab.field('vel');
    return { mid: v[at(0.5, 0.5)], off: v[at(0.25, 0.25)], rim: v[at(0.12, 0.5)] };
  });
  check(
    'the lamp lights the liquid evenly: a dark pool off the axis warms as one on it does',
    even.mid > 0.03 && Math.abs(even.off / even.mid - 1) < 0.03 && Math.abs(even.rim / even.mid - 1) < 0.03,
    `on the axis ${even.mid.toFixed(4)} K, at (0.25, 0.25) ${even.off.toFixed(4)} K (${(even.off / Math.max(even.mid, 1e-6)).toFixed(3)}x), at (0.12, 0.5) near the rim ${even.rim.toFixed(4)} K (${(even.rim / Math.max(even.mid, 1e-6)).toFixed(3)}x)`
  );

  // ── 3: Newton cooling is per-second, not per-step ──
  const cooling = await page.evaluate(async () => {
    const N = 128;
    const mid = (Math.floor(N * 0.5) + Math.floor(N * 0.5) * N) * 4;

    // Run A: 60 steps at dt = 1/60 (total time = 1.0s)
    await lab.create(N, N);
    lab.vel(0.5, 0.5, 0.25, [0, 0, 10.0, 0]);
    lab.flush();
    await lab.step(60, { thinGap: 1, dimmer: 0.0, heatDecay: 0.98, dt: 1 / 60, magnetSeconds: 1 / 60, diff: 0, nu: 0, advection: 0 });
    const vA = await lab.field('vel');
    const tempA = vA[mid + 2];

    // Run B: 120 steps at dt = 1/120 (total time = 1.0s)
    await lab.create(N, N);
    lab.vel(0.5, 0.5, 0.25, [0, 0, 10.0, 0]);
    lab.flush();
    await lab.step(120, { thinGap: 1, dimmer: 0.0, heatDecay: 0.98, dt: 1 / 120, magnetSeconds: 1 / 120, diff: 0, nu: 0, advection: 0 });
    const vB = await lab.field('vel');
    const tempB = vB[mid + 2];

    // The law's one second (PLAN 38f-3, lines 10–12): the air at 0.98 and the radiation linearised at the room.
    const theory = 9.9765625 * Math.exp(-(2 * (5 + 7200 * -Math.log(0.98)) + 8 * 0.9 * 5.670e-8 * 293.15 ** 3) / (4.18e6 * 0.002 + 2 * 2500 * 840 * 0.002));
    return { tempA, tempB, theory, ratio: tempA / Math.max(tempB, 1e-6) };
  });

  check(
    'Newton cooling is per second (dt-independent)',
    Math.abs(cooling.ratio - 1.0) < 0.05,
    `60 steps at 1/60s: ${cooling.tempA.toFixed(4)}, 120 steps at 1/120s: ${cooling.tempB.toFixed(4)}, theory ${cooling.theory.toFixed(4)}, ratio ${cooling.ratio.toFixed(4)} (per-step would be 3.36x)`
  );

  // ── 4: Thermal buoyancy is zero on level plate, active on upright plate ──
  const buoyancy = await page.evaluate(async () => {
    const N = 128;
    const probe = (Math.floor(N * 0.5) + Math.floor(N * 0.4) * N) * 4;

    // Case Level: plateUpright = 0
    await lab.create(N, N);
    lab.vel(0.5, 0.35, 0.12, [0, 0, 8.0, 0]);
    lab.flush();
    await lab.step(20, { plateUpright: 0, currentBuoy: 0.3, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const vLevel = await lab.field('vel');
    const vyLevel = vLevel[probe + 1];

    // Case Upright: plateUpright = 1
    await lab.create(N, N);
    lab.vel(0.5, 0.35, 0.12, [0, 0, 8.0, 0]);
    lab.flush();
    await lab.step(20, { plateUpright: 1, currentBuoy: 0.3, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const vUpright = await lab.field('vel');
    const vyUpright = vUpright[probe + 1];

    return { vyLevel, vyUpright };
  });

  check(
    'in-plane thermal buoyancy is zero on a level plate, active when upright',
    Math.abs(buoyancy.vyLevel) < 1e-6 && buoyancy.vyUpright > 0.0003,
    `level vy ${buoyancy.vyLevel.toFixed(6)}, upright vy ${buoyancy.vyUpright.toFixed(6)}`
  );

  // ── 5: Linear Boussinesq (tanh removed) ──
  const linearity = await page.evaluate(async () => {
    const N = 128;
    const probe = (Math.floor(N * 0.5) + Math.floor(N * 0.4) * N) * 4;

    // Moderate heat T = 15
    await lab.create(N, N);
    lab.vel(0.5, 0.35, 0.12, [0, 0, 15.0, 0]);
    lab.flush();
    await lab.step(15, { plateUpright: 1, currentBuoy: 0.3, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const v1 = await lab.field('vel');
    const vy1 = v1[probe + 1];

    // Double heat T = 30
    await lab.create(N, N);
    lab.vel(0.5, 0.35, 0.12, [0, 0, 30.0, 0]);
    lab.flush();
    await lab.step(15, { plateUpright: 1, currentBuoy: 0.3, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const v2 = await lab.field('vel');
    const vy2 = v2[probe + 1];

    return { vy1, vy2, ratio: vy2 / Math.max(vy1, 1e-6) };
  });

  check(
    'thermal buoyancy is linear with temperature (tanh removed)',
    Math.abs(linearity.ratio - 2.0) < 0.25,
    `T=15 vy ${linearity.vy1.toFixed(5)}, T=30 vy ${linearity.vy2.toFixed(5)}, ratio ${linearity.ratio.toFixed(3)} (tanh would be 1.10)`
  );

  // ── 6: Heat thins the poured liquid by its own law, read off the gap's drag ──
  /*
    What this asks: between two glasses the liquid's mobility is the gap's
    drag, k = 12ν/h² (Darcy), and warming the liquid lowers its viscosity,
    so a warm plate's drag is lower by the liquid's own law, μ(T)/μ(20 °C):
    water's by Vogel's equation, a glycerine–water carrier's by its own,
    steeper one (PLAN 18f-4, 38v; lib/liquidProps.ts).

    What it read before (PLAN 19ak-43i), and why that read was wrong: the
    speed at the middle 30 steps after a dye was laid, cold against warm, on
    Thickness 0.45, with a bar of 1.4 to 1.8 written for water's 2% a
    kelvin. Thickness 0.45 is a carrier 22 times water's viscosity, whose law
    since #1258 mixes toward glycerine's (+30 °C thins it 3.7 times, not
    1.8), and with plain water poured the same read gave 1.29, under
    water's own 1.84, because 30 steps of water are not drag-limited (its
    drag time at the 2 mm gap is a third of a second, 20 steps): the speed
    read was the push's history, not the drag.

    The read now is the drag itself. A kick laid once and left alone is
    taken back by the drag alone (a flow of one viscosity everywhere: the
    pressure that keeps it free of divergence does not depend on k), and
    the step takes it implicitly, u ← u/(1 + kΔt), so each step's speed at
    the middle over the one before, r, gives kΔt = 1/r − 1 exactly. Read
    after the first two steps (the kick's own divergence taken out) over
    the next eight. Asked, for water and for the 0.45 carrier:
      a. cold, the drag is the gap's 12ν/h² at the rest gap (the drag time
         lab.dragSeconds gives) within 3%: the read is the drag, absolutely;
      b. warm (30 K at the middle, Heat Decay 1 so it stays), cold drag
         over warm is the liquid's own μ(20)/μ(20 + ΔT) at the probe's
         temperature within 5%;
      c. and water's law agrees with the tables (μ 1.0016 mPa·s at 20 °C,
         0.5465 at 50 °C, CRC Handbook) within 1% at +30 K, so the law the
         solver is held to is water's, not only the code's.
    Measured while writing it (lab, 128²): water's drag time 0.333 s,
    cold/warm 1.829 against Vogel's 1.84 (tables 1.833); the 0.45 carrier
    3.649 against its law's 3.66. The bar (5% of the law, in place of 1.4 to
    1.8) is the owner's call.
  */
  const DT6 = 1 / 60, WARM6 = 30;
  const tempVisc = await page.evaluate(async ({ DT6, WARM6 }) => {
    const N = 128;
    const probe = (Math.floor(N * 0.5) + Math.floor(N * 0.5) * N) * 4;
    const drag = async (thick, T) => {
      await lab.create(N, N);
      const o = { thinGap: 1, gapThickness: thick, plateUpright: 0, dt: DT6, heatDecay: 1.0 };
      if (T) { lab.vel(0.5, 0.5, 2.0, [0, 0, T, 0]); lab.flush(); }
      await lab.step(2, o);
      lab.vel(0.5, 0.5, 0.15, [0, 0.2, 0, 0]);
      lab.flush();
      const s = [];
      let temp = 0;
      for (let k = 0; k < 10; k++) {
        await lab.step(1, o);
        const v = await lab.field('vel');
        s.push(v[probe + 1]);
        temp = v[probe + 2];
      }
      const r = Math.pow(s[9] / s[1], 1 / 8);
      return { kdt: 1 / r - 1, temp, first: s[1] };
    };
    const out = {};
    for (const th of [0, 0.45]) out[th] = { cold: await drag(th, 0), warm: await drag(th, WARM6), seconds: lab.dragSeconds(th) };
    return out;
  }, { DT6, WARM6 });
  {
    const glyc = Math.log(1000);
    // The poured liquid's own law: water's at Thickness 0, a carrier's mixing water's and glycerine's by its ln ν over glycerine's 1000 (as hsPrep's fClear).
    const lawOf = (th, dT) => {
      const t = Math.min(1, Math.log(1e-6 * 10 ** (3 * th) / WATER_NU) / glyc);
      return Math.exp((1 - t) * Math.log(waterThermalViscRatio(dT)) + t * Math.log(glycerineThermalViscRatio(dT)));
    };
    const tables = 1.0016 / 0.5465;
    const vogel = 1 / waterThermalViscRatio(30);
    const parts = [], oks = [];
    for (const th of ['0', '0.45']) {
      const r = tempVisc[th];
      const absolute = (DT6 / r.seconds) / r.cold.kdt;
      const ratio = r.cold.kdt / r.warm.kdt, law = 1 / lawOf(Number(th), r.warm.temp);
      oks.push(Math.abs(absolute - 1) < 0.03 && Math.abs(ratio / law - 1) < 0.05 && r.cold.first > 1e-4);
      parts.push(`Thickness ${th}: drag time ${(DT6 / r.cold.kdt).toFixed(4)} s (the gap's ${r.seconds.toFixed(4)}), cold/warm ${ratio.toFixed(3)} against its law's ${law.toFixed(3)} at ${r.warm.temp.toFixed(1)} K`);
    }
    oks.push(Math.abs(vogel / tables - 1) < 0.01);
    check(
      'heat thins the poured liquid by its own law: the gap\'s drag falls with water\'s Vogel law and the carrier\'s own',
      oks.every(Boolean),
      `${parts.join('; ')}; water's law +30 K ${vogel.toFixed(3)} against the tables' ${tables.toFixed(3)}`
    );
  }

  // ── 7: Oil density (rho_oil ~ 0.85 < rho_water = 1.0) ──
  const oilForces = await page.evaluate(async () => {
    const N = 128;
    const midIdx = (Math.floor(N * 0.5) + Math.floor(N * 0.4) * N) * 4;

    // 1. Oil droplet on upright plate: floats upward (+y)
    await lab.create(N, N);
    lab.solver().addMix(0.5, 0.4, 0.12, { oil: 1 });
    lab.flush();
    await lab.step(20, { plateUpright: 1, solutalBuoyancy: 0.5, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const vyOil = (await lab.field('vel'))[midIdx + 1];

    // 2. Heavy wax droplet on upright plate: sinks downward (-y)
    await lab.create(N, N);
    lab.dye(0.5, 0.4, 0.12, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(20, { plateUpright: 1, solutalBuoyancy: 0.5, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const vyWax = (await lab.field('vel'))[midIdx + 1];

    // 3. Oil droplet on level plate: in-plane buoyancy is zero
    await lab.create(N, N);
    lab.solver().addMix(0.5, 0.4, 0.12, { oil: 1 });
    lab.flush();
    await lab.step(20, { plateUpright: 0, solutalBuoyancy: 0.5, dt: 1 / 60, gravityX: 0, gravityY: -1 });
    const vyLevel = (await lab.field('vel'))[midIdx + 1];

    return { vyOil, vyWax, vyLevel };
  });

  check(
    'oil is less dense than water (rho_oil ~ 0.85): oil rises on upright plate while wax sinks',
    oilForces.vyOil > 0.005 && oilForces.vyWax < -0.02 && Math.abs(oilForces.vyLevel) < 1e-6,
    `oil vy +${oilForces.vyOil.toFixed(5)}, wax vy ${oilForces.vyWax.toFixed(5)}, level vy ${oilForces.vyLevel.toFixed(6)}`
  );

  // ── 8: Per-channel spectral absorption (Beer-Lambert decode via lampThrough) ──
  const spectralHeating = await page.evaluate(async () => {
    const N = 128;
    const midIdx = (Math.floor(N * 0.5) + Math.floor(N * 0.5) * N) * 4;

    // Dark black dye: absorbances [1, 1, 1], density 1.0
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [1, 1, 1], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 1.0, dt: 1 / 60 });
    const tempDark = (await lab.field('vel'))[midIdx + 2];

    // Pale dye: absorbances [0.05, 0.05, 0.05], same density 1.0
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [0.05, 0.05, 0.05], 1.0);
    lab.flush();
    await lab.step(60, { dimmer: 1.0, dt: 1 / 60 });
    const tempPale = (await lab.field('vel'))[midIdx + 2];

    // The dark colour at half the amount (PLAN 38f-3b): at amount 1 a decode that divides the stored
    // colour by the density reads the same as the right one; at 0.5 it takes 1 − e^−2 where the light's
    // own law takes 1 − e^−0.5, so only here does the decode show.
    await lab.create(N, N);
    lab.dye(0.5, 0.5, 0.25, [1, 1, 1], 0.5);
    lab.flush();
    await lab.step(60, { dimmer: 1.0, dt: 1 / 60 });
    const tempHalf = (await lab.field('vel'))[midIdx + 2];

    return { tempDark, tempPale, tempHalf, ratio: tempDark / Math.max(tempPale, 1e-6) };
  });

  /*
    And the pale dye warms by its own share, not by none (PLAN 38f-3): Beer–Lambert
    gives it 1 − e^−0.05 of the light where the dark takes 1 − e^−1, 0.077 of the
    dark's warmth. The ratio alone passed with the pale dye at 0.0000 K, when
    the random rounding sent its 5e-5 K a step, under the least normal half
    float, to zero every step (heatRound, wgsl/fluid/dye.ts); main reads 0.077.
  */
  const paleShare = (1 - Math.exp(-0.05)) / (1 - Math.exp(-1));
  check(
    'per-channel spectral absorption: dark dye absorbs significantly more heat than pale dye, and the pale its Beer–Lambert share',
    spectralHeating.ratio > 8.0 && Math.abs(spectralHeating.tempPale / Math.max(spectralHeating.tempDark, 1e-9) / paleShare - 1) < 0.15,
    `dark dye ${spectralHeating.tempDark.toFixed(4)} K, pale dye ${spectralHeating.tempPale.toFixed(4)} K, ratio ${spectralHeating.ratio.toFixed(2)} (total density alone would give 1.00x); pale over dark ${(spectralHeating.tempPale / Math.max(spectralHeating.tempDark, 1e-9)).toFixed(3)}, Beer–Lambert ${paleShare.toFixed(3)} (bar ±15%)`
  );

  const halfShare = (1 - Math.exp(-0.5)) / (1 - Math.exp(-1));
  check(
    'the same dark dye at half the amount takes its own Beer–Lambert share of the lamp, not the dark amount\'s (PLAN 38f-3b)',
    Math.abs(spectralHeating.tempHalf / Math.max(spectralHeating.tempDark, 1e-9) / halfShare - 1) < 0.1,
    `amount 0.5 ${spectralHeating.tempHalf.toFixed(4)} K, amount 1 ${spectralHeating.tempDark.toFixed(4)} K, ratio ${(spectralHeating.tempHalf / Math.max(spectralHeating.tempDark, 1e-9)).toFixed(3)}, the law ${halfShare.toFixed(3)} (a decode by the density would read ${((1 - Math.exp(-2)) / (1 - Math.exp(-1))).toFixed(3)}; bar ±10%)`
  );

  // ── 9: The heat rides the liquid on a thin gap (PLAN 38f) ──
  /*
    A thin gap never self-advects the velocity, and the temperature lives in
    its z, so until 38f the lamp's heat stayed in the cell it was laid in
    while the flow moved the liquid out from under it: Lava Lamp's warmed wax
    rose out of its own heat. Here a heavy dyed blob, a little warm, sinks
    down a standing plate by its own weight, and its heat has to go down
    with it, as far: the line asks the heat's centre to follow the colour's
    to within a fifth of the distance, where without the carry the heat
    stays where it was laid (a shift of 0). No lamp and no cooling, so the
    heat in the dish is kept too: Heat Decay 1, the lamp dimmed, and the blob
    laid in the lower half (0.40, its top at 0.48), where a standing plate's
    glass rides the warm liquid, not in the upper half, whose cool glass
    takes the heat (PLAN 27f-9e: laid at 0.62 it kept 69.6% of its heat
    there, the cooling working, not the carry failing). The blob is barely warm (half a unit), so
    its heat's lift is small beside its colour's weight. Measured with the
    carry switched off: colour -2.82 cells, heat 0.00.
  */
  const rides = await page.evaluate(async () => {
    const N = 128;
    const over = { thinGap: 1, gapThickness: 0.45, plateUpright: 1, gravityX: 0, gravityY: -1, solutalBuoyancy: 0.5,
      dimmer: 0, heatDecay: 1, currentBuoy: 0, dt: 1 / 60 };
    const inDish = (i, j) => ((i + 0.5) / N - 0.5) ** 2 + ((j + 0.5) / N - 0.5) ** 2 < 0.45 * 0.45;
    const gapAt = (sq, i, j) => sq.gap[Math.floor(j * sq.n / N) * sq.n + Math.floor(i * sq.n / N)];
    const heatOf = (v, sq) => {
      let h = 0, hy = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (!inDish(i, j)) continue;
        const t = v[(j * N + i) * 4 + 2] * gapAt(sq, i, j);
        h += t; hy += t * (j + 0.5) / N;
      }
      return { h, y: hy / Math.max(h, 1e-9) };
    };
    const dyeY = (d) => {
      let a = 0, ay = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const w = d[(j * N + i) * 4 + 3]; a += w; ay += w * (j + 0.5) / N; }
      return ay / Math.max(a, 1e-9);
    };
    // The sealed bottle's kernels first, as the app builds them before a standing plate (PLAN 27f-9).
    await lab.create(N, N);
    for (let k = 0; k < 40 && !lab.solver().sealReady(); k++) await new Promise((q) => setTimeout(q, 250));
    lab.dye(0.5, 0.40, 0.08, [1, 1, 1], 1.0);
    lab.vel(0.5, 0.40, 0.08, [0, 0, 0.5, 0]);
    lab.flush();
    await lab.step(1, over);
    const dye0 = dyeY(await lab.field('dye'));
    const heat0 = heatOf(await lab.field('vel'), await lab.squeeze());
    await lab.step(90, over);
    const dye1 = dyeY(await lab.field('dye'));
    const heat1 = heatOf(await lab.field('vel'), await lab.squeeze());
    return { dyeShift: (dye1 - dye0) * N, heatShift: (heat1.y - heat0.y) * N, kept: heat1.h / heat0.h };
  });

  check(
    'the heat rides the liquid on a thin gap: a sinking warm blob takes its heat down with its colour (PLAN 38f)',
    rides.dyeShift < -1 && rides.heatShift < 0.8 * rides.dyeShift && rides.heatShift > 1.2 * rides.dyeShift && Math.abs(rides.kept - 1) < 0.03,
    `colour moved ${rides.dyeShift.toFixed(2)} cells, heat ${rides.heatShift.toFixed(2)} (0 without the carry), heat kept ${(rides.kept * 100).toFixed(1)}%`
  );

  // ── 10–12: the lamp's heat in watts and real seconds (PLAN 38f-3) ──
  /*
    The law, worked here in SI and not read from the shader (fluid/constants.ts
    has the same numbers, HEAT_ROOM's note):

      C dΔT/dt = I·dimmer·a − 2·h_air·ΔT − 2εσ((T₀ + ΔT)⁴ − T₀⁴)

    C = 4.18e6 × 2 mm + 2 × 2.1e6 × 2 mm (water across the cover's gap, two
    glasses), I = 1000 W/m², a the share of the lamp the cell's dye takes
    (Beer–Lambert on the dye read back, the shader's own decode), h_air = 5 +
    7200·(−ln Heat Decay) a face, ε 0.9, T₀ 293.15 K; integrated by RK4 at a
    millisecond over the run's real seconds.

    What main does instead, measured on main before the build: the lamp warms
    at 0.24 K/s on the look's clock, so the same real second warms 0.152 K at
    dt 1/60 and 0.018 K at the app's dt of 0.002 (line 10 red both ways); and
    Heat Decay's heatDecay^(4·dt) at the app's dt takes under half the half
    float's last bit a step, so ten kelvin is 9.977 after ten seconds at 0.98
    and at 0.995 alike (line 11), and a dark pool five kelvin warm under the
    lamp does not warm at all (line 12): the store rounds every step's change
    back off.

    Each line reads the mean over a disc of cells in the middle of the laid
    pool (radius 0.1 of the plate, inside the pool's 0.25), against the mean
    of the law run from each cell's own start: the random rounding (heatRound,
    dye.ts) is right on average, and one cell is off by up to a bit a step.
    The plate is level and still (advection 0), so nothing but the lamp, the
    air and the radiation moves the heat in a disc that far from the pool's
    edge, and the dish is the thin gap the looks run on.
  */
  {
    /*
      The water's depth is a number of the case (PLAN 38f-3b): the cell's own gap, as the
      squeeze film reads it back (field units times the field's metres), less the air
      pocket's share of it, because air carries none of water's heat. Both glasses stay.
    */
    const law = (t0, a, dimmer, v, seconds, gapM = 0.002, air = 0) => {
      const C = 4.18e6 * gapM * (1 - air) + 2 * 2500 * 840 * 0.002, T0 = 293.15, h = 5 + 7200 * -Math.log(v);
      const f = (t) => (1000 * dimmer * a - 2 * h * t - 2 * 0.9 * 5.670e-8 * ((T0 + t) ** 4 - T0 ** 4)) / C;
      let t = t0;
      const dt = 1e-3, n = Math.round(seconds / dt);
      for (let k = 0; k < n; k++) {
        const k1 = f(t), k2 = f(t + 0.5 * dt * k1), k3 = f(t + 0.5 * dt * k2), k4 = f(t + dt * k3);
        t += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      }
      return t;
    };
    const run = (over, steps, warm, dyed, extra = {}) => page.evaluate(async ({ over, steps, warm, dyed, extra }) => {
      const N = 128;
      const { amount = 1, press = 1, bubble = 0 } = extra;
      const cells = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (((i + 0.5) / N - 0.5) ** 2 + ((j + 0.5) / N - 0.5) ** 2 < 0.1 * 0.1) cells.push(j * N + i);
      await lab.create(N, N);
      if (dyed) lab.dye(0.5, 0.5, 0.25, [1, 1, 1], amount);
      if (warm) lab.vel(0.5, 0.5, 0.25, [0, 0, warm, 0]);
      lab.flush();
      const p = { thinGap: 1, plateUpright: 0, advection: 0, diff: 0, nu: 0, ...over };
      // One step with the lamp off and no air lays the start (the flush's own rounding) without changing it.
      const off = { ...p, dimmer: 0, heatDecay: 1, magnetSeconds: 0 };
      await lab.step(1, off);
      // A cover at another gap (the liquid poured under it) takes a few steps to settle at its own height.
      if (over.liquidMl) await lab.step(3, { ...off, magnetSeconds: 1 / 60 });
      const coverStart = lab.coverMetres();
      // The glass pressed down to a fraction of its gap, laid straight into the film's texture and held there (no spring).
      if (press !== 1) {
        const sq = await lab.squeeze();
        const f = new Float32Array(N * N * 4);
        for (let i = 0; i < N * N; i++) f[i * 4] = sq.gap[i] * press;
        const s = lab.solver();
        s.device.queue.writeTexture({ texture: s.squeeze.read }, f, { bytesPerRow: N * 16 }, [N, N]);
        p.gapSpring = 0;
      }
      // An air pocket bigger than the disc read, stamped by a step with the lamp off; its share of the cell is the look's Bubble Clear.
      if (bubble > 0) {
        lab.solver().setBubbles(new Float32Array([0.5, 0.5, 0.2, 1]), 1, 0.05, new Float32Array(4));
        await lab.step(1, off);
        p.bubbleClear = bubble;
      }
      const v0 = await lab.field('vel');
      const d = await lab.field('dye');
      const sq0 = await lab.squeeze();
      await lab.step(steps, p);
      const v1 = await lab.field('vel');
      const sq1 = await lab.squeeze();
      const coverEnd = lab.coverMetres();
      const rows = cells.map((c) => {
        // Beer–Lambert in its plain form, 1 − mean e^(−d_k), not the shader's decode retyped (the check-skeptic's pass).
        let s = 0;
        for (let k = 0; k < 3; k++) s += Math.exp(-Math.max(d[c * 4 + k], 0));
        const absorbed = d[c * 4 + 3] > 1e-4 ? 1 - s / 3 : 0;
        return [v0[c * 4 + 2], v1[c * 4 + 2], absorbed, sq0.gap[c], sq1.gap[c]];
      });
      return { rows, coverStart, coverEnd };
    }, { over, steps, warm, dyed, extra });
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    // gapOf turns a cell's film gap (field units) into metres of water; the old lines (no extras) read 2 mm.
    const against = (res, dimmer, v, seconds, air = 0, local = false) => ({
      got: mean(res.rows.map((r) => r[1] - r[0])),
      want: mean(res.rows.map((r) => law(r[0], r[2], dimmer, v, seconds, local ? r[3] * DISH_GAP_FIELD_METRES : 0.002, air) - r[0])),
    });

    // 10: one real second under the lamp warms the dye by the law's amount, at the lab's dt and at the app's.
    const atLab = against(await run({ dimmer: 1, heatDecay: 1, dt: 1 / 60, magnetSeconds: 1 / 60 }, 60, 0, true), 1, 1, 1);
    const atApp = against(await run({ dimmer: 1, heatDecay: 1, dt: 0.002, magnetSeconds: 1 / 60 }, 60, 0, true), 1, 1, 1);
    // And the same second in 120 steps of 1/120 s (a 120 Hz screen): heat laid per step, not per real second, reads twice.
    const at120 = against(await run({ dimmer: 1, heatDecay: 1, dt: 0.001, magnetSeconds: 1 / 120 }, 120, 0, true), 1, 1, 1);
    // PLAN 38f-3b: the same second where the cell's C is not the cover's mean. Each case reads the gap back from the
    // film's own texture, so the law is run on what the shader's cell had, not on what the case meant to lay.
    const gapLines = [];
    const lamp = { dimmer: 1, heatDecay: 1, dt: 0.002, magnetSeconds: 1 / 60, gapSpring: 0 };
    const cases = [
      ['glass pressed to half its gap (cover stays 2 mm, C ≈ 3/4 of the mean)', { press: 0.5 }, 0],
      ['a thicker cover, 85 ml under it', { liquidMl: 85 }, 0],
      ['a thinner cover, 30 ml under it', { liquidMl: 30 }, 0],
      ['an air pocket filling the cell (Bubble Clear 1)', { bubble: 1 }, 1],
      ['an air pocket half filling the cell (Bubble Clear 0.5)', { bubble: 0.5 }, 0.5],
    ];
    // The cover's height is the liquid over the dish's area (src/lib/cover.ts: 62.83 ml is a full 2 mm), read back
    // from the lab before this line was written: 85 ml 2.69 mm, 30 ml 0.95 mm (60 ml is 1.91 mm, only 2.3% off the plain
    // 2 mm, inside the ±8% bar, so it could not fail and is not used). Each liquid case must show that gap in the
    // film's own texture (within 15%) and be more than 25% off 2 mm, or the cover was never moved and the law and the
    // shader both read 2 mm and agree on nothing.
    const wantGapM = { 85: 0.00269, 30: 0.00095 };
    let coverMoved = true, coverNote = [];
    for (const [name, extra, air] of cases) {
      const res = await run(extra.liquidMl ? { ...lamp, liquidMl: extra.liquidMl } : lamp, 60, 0, true, extra);
      const r = against(res, 1, 1, 1, air, true);
      const gaps = mean(res.rows.map((x) => x[3]));
      gapLines.push({ name, r, gaps, cover: res.coverEnd });
      if (extra.liquidMl) {
        const gm = gaps * DISH_GAP_FIELD_METRES, w = wantGapM[extra.liquidMl];
        coverMoved = coverMoved && Math.abs(gm / w - 1) < 0.15 && Math.abs(gm / 0.002 - 1) > 0.25;
        coverNote.push(`${extra.liquidMl} ml read a ${(gm * 1000).toFixed(2)} mm gap (expected ${(w * 1000).toFixed(2)})`);
      }
    }
    // The control: the same law with the cell's C taken as the plain 2 mm, which main's cMean-only heat would have read.
    const plain = await run(lamp, 60, 0, true, { press: 0.5 });
    const asMean = against(plain, 1, 1, 1, 0, false);
    const pressed = gapLines[0].r;
    check(
      'the lamp warms a cell at I·a/C of its own gap, whatever the glass pressed it to, the cover\'s height or an air pocket (PLAN 38f-3b)',
      gapLines.every((g) => Math.abs(g.r.got / g.r.want - 1) < 0.08) && Math.abs(asMean.got / asMean.want - 1) > 0.15 && coverMoved,
      gapLines.map((g) => `${g.name}: ${g.r.got.toFixed(4)} K, the law ${g.r.want.toFixed(4)} K (gap ${g.gaps.toFixed(4)})`).join('; ') + `; control, the pressed case read at the plain 2 mm: ${asMean.got.toFixed(4)} K against ${asMean.want.toFixed(4)} K (bar: cases ±8%, control off by more than 15%); the cover moved: ${coverNote.join(', ')}`
    );

    check(
      'the lamp warms the dye at I·a/C in real seconds, whatever the look\'s clock or the step (PLAN 38f-3)',
      [atLab, atApp, at120].every((r) => Math.abs(r.got / r.want - 1) < 0.05),
      `one second at dt 1/60: ${atLab.got.toFixed(4)} K, at the app's dt 0.002: ${atApp.got.toFixed(4)} K, in 120 steps of 1/120 s: ${at120.got.toFixed(4)} K; the law ${atLab.want.toFixed(4)} K (bar ±5%)`
    );

    // 11: ten real seconds of cooling at the app's step, at two Heat Decays: the law's drop, so the dial is the air.
    const cool = {};
    for (const v of [0.98, 0.995]) cool[v] = against(await run({ dimmer: 0, heatDecay: v, dt: 0.002, magnetSeconds: 1 / 60 }, 600, 10, false), 0, v, 10);
    check(
      'Heat Decay cools in watts and real seconds at the app\'s step: ten kelvin drops by the law\'s amount, at 0.98 and 0.995 (PLAN 38f-3)',
      [0.98, 0.995].every((v) => cool[v].want < 0 && Math.abs(cool[v].got / cool[v].want - 1) < 0.1),
      [0.98, 0.995].map((v) => `${v}: dropped ${(-cool[v].got).toFixed(3)} K in 10 s, the law ${(-cool[v].want).toFixed(3)} K`).join('; ') + ' (bar ±10%)'
    );

    // 12: a dark pool already five kelvin warm still takes the lamp's heat, a step's worth far under the half float's last bit.
    const lit = against(await run({ dimmer: 1, heatDecay: 0.995, dt: 0.002, magnetSeconds: 1 / 60 }, 600, 5, true), 1, 0.995, 10);
    check(
      'a warm dark pool keeps warming by the law under the lamp, though each step\'s warmth is under the half float\'s last bit (PLAN 38f-3)',
      lit.want > 0 && Math.abs(lit.got / lit.want - 1) < 0.1,
      `five kelvin plus ${lit.got.toFixed(3)} K in 10 s, the law ${lit.want.toFixed(3)} K (bar ±10%)`
    );
  }

  // ── 36e-6 (lift): not a line yet, and why ──
  /*
    The item also asks that warm water rise at the Hele-Shaw speed of its own
    lift, (ρ(20 °C) − ρ(T))·g·h²/(12·μ(T)) with water's μ at the patch's T. A
    line for it was written (an 80 °C patch, dyed, low on a standing water
    gap, its dye's rise between 2.5 and 3 s held to a Darcy solve on the
    plate's own temperature field, bar 0.85 to 1.15), and a review of it
    measured on main (2026-11-21) that building 36e-6 alone cannot pass it,
    so it is not owed here: an owed line has to be one the item's build can
    turn green. Main's numbers:

      as written                         dye rises 11.61 mm/s
      Buoyancy 0                                    9.65 mm/s
      no heat patch at all                         16.56 mm/s
      boil off                    about 143 mm/s in 0.5 s
      plate level                                   0.00 mm/s
      heat kept on the standing plate     0.20 / 0.09 (0.09 after 3 s)

    Two things the line does not own move the water. The dye climbs a
    standing plate with no heat laid at all, faster than with it: most
    likely the lamp-floor kick of the capillary pass reading the dye as wax
    (src/gpu/wgsl/fluid/capillary.ts, around line 426), a lift that has
    nothing to do with temperature. And the heat is gone too soon to lift
    anything: with the boil live on a standing plate, 9% of it is left after
    3 s, where air cooling the two faces of a 2 mm water gap between two
    1 mm glasses takes minutes: the sandwich holds ρc·d ≈ 1.26e4 J/(m²·K)
    (water 4.18e6 × 2 mm, glass 2.1e6 × 2 mm), so at h = 10 W/(m²·K) a face
    (still air and radiation) it falls to 1/e in ρc·d / 2h ≈ 630 s, and even
    a generous 50 a face leaves two minutes; main's falls to 1/e in about
    1.2 s (9% left at 3 s is e to the −2.4). So lift
    waits on two other fixes, the dye's own climb and the boil's heat loss
    on a standing plate, and comes back as a line after them, with its
    prediction (Kell's density and Vogel's viscosity for water, a Darcy
    solve with harmonic-mean face mobilities on the sealed dish) as the
    draft had it.
  */

  // ── owed 36e-6 (once): the lamp's heat diffuses once ──
  /*
    What the audit found: with the boil running, the boil's own conduction
    spreads the heat (water and glass together, lampBoil.ts), and the
    solver's older heat diffusion (fluid.ts, at water's κ, 1.4e-7 m²/s,
    times 1 + 99·Double Diffusion) runs as well, because it is gated on
    nothing; the heat carry beside it is gated off while the boil runs, the
    diffusion was not. So the heat spreads twice, and at Double Diffusion 1
    a hundred times too fast.

    The real law. Heat in a plate of water between two glasses spreads
    sideways by conduction through all three layers at once, so its
    diffusivity is the sandwich's: κ = (k_w·d + k_g·2t_g)/(ρc_w·d + ρc_g·2t_g)
    with water's k 0.6 W/(m·K) and ρc 4.18e6 J/(m³·K), glass's k 1.0 and
    ρc 2.1e6 (2500 kg/m³ times 840 J/(kg·K)), a water gap d of 2 mm and two
    1 mm glasses (the boil's GLASS_THICK of 2 mm in all): 2.6e-7 m²/s, a
    little under twice water's alone because glass conducts better and holds
    less. In two dimensions a conserved spot's second moment about its centre
    grows by exactly 4κt whatever its shape (and a uniform cooling would not
    change it), so over t = 10 s the spot's ⟨r²⟩ grows by 10.2 mm², 4.18
    cells² at the 128 grid's 1.5625 mm cells. Diffusing once at water's κ
    alone would give 2.3; diffusing once by the sandwich and again at
    water's κ gives about 6.5.

    The line lays a 50 K spot in still water on a level plate (no flow, so
    the moment is conduction alone), the boil running with the lamp dimmed,
    and steps 100 steps of 0.1 s at Double Diffusion 0 and again at 1. Bar:
    the growth at 0 within 15% of 4κt with the sandwich's κ, and the growth
    at 1 within 10% of the growth at 0, since the boil's conduction is the
    plate's one diffusion and Double Diffusion (a show's knob for the older
    diffusion) has nothing left to scale while it runs.

    Why a look cannot pass. The moment is a number with no picture in it: a
    build that blurs the heat less to look right passes only if what is left
    is one conduction at the sandwich's κ, and turning down one of the two
    diffusions until 0 matches still fails at 1 unless the gated one is the
    older one. What the build must add: the older heat diffusion (fluid.ts,
    heatVisc) skipped while the boil runs, as the heat carry already is.

    mainState: both halves in main's state, the growth at 0 over 1.3 of
    4κt (main 1.53) and the growth at 1 over three times that at 0 (main
    about 28): a build that gates the diffusion at one setting and not the
    other leaves main's state and is red.
  */
  {
    const N = 128, dx = 0.2 / N, t = 10;
    const kappa = (0.6 * 0.002 + 1.0 * 0.002) / (4.18e6 * 0.002 + 2500 * 840 * 0.002);
    const expected = (4 * kappa * t) / (dx * dx);
    const grow = await page.evaluate(async (N) => {
      const inDish = (i, j) => ((i + 0.5) / N - 0.5) ** 2 + ((j + 0.5) / N - 0.5) ** 2 < 0.45 * 0.45;
      const r2 = (v) => {
        let h = 0, x = 0, y = 0, m = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          if (!inDish(i, j)) continue;
          const t = Math.max(0, v[(j * N + i) * 4 + 2]);
          h += t; x += t * (i + 0.5); y += t * (j + 0.5);
        }
        x /= h; y /= h;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          if (!inDish(i, j)) continue;
          const t = Math.max(0, v[(j * N + i) * 4 + 2]);
          m += t * ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2);
        }
        return { h, r2: m / h };
      };
      const out = {};
      for (const dd of [0, 1]) {
        await lab.create(N, N);
        lab.vel(0.5, 0.5, 0.05, [0, 0, 50, 0]);
        lab.flush();
        const over = { thinGap: 1, plateUpright: 0, heat: 0.001, dimmer: 0, heatDecay: 1, doubleDiffusion: dd, dt: 1 / 60, magnetSeconds: 0.1 };
        await lab.step(1, over);
        const a = r2(await lab.field('vel'));
        await lab.step(100, over);
        const b = r2(await lab.field('vel'));
        out[dd] = { grow: b.r2 - a.r2, kept: b.h / a.h };
      }
      return out;
    }, N);
    const r0 = grow[0].grow / expected, r1 = grow[1].grow / grow[0].grow;
    line('once',
      'the lamp\'s heat diffuses once, at the water-and-glass sandwich\'s κ, whatever Double Diffusion says (PLAN 36e-6)',
      Math.abs(r0 - 1) < 0.15 && Math.abs(r1 - 1) < 0.1,
      `⟨r²⟩ grew ${grow[0].grow.toFixed(2)} cells² in 10 s at Double Diffusion 0, 4κt is ${expected.toFixed(2)} (κ ${kappa.toExponential(2)} m²/s), ratio ${r0.toFixed(2)}, bar 0.85–1.15; at 1 it grew ${grow[1].grow.toFixed(1)}, ${r1.toFixed(2)} times, bar 0.9–1.1; heat kept ${grow[0].kept.toFixed(2)}`,
      r0 > 1.3 && r1 > 3);
  }

  /*
    13. Mixing makes no new temperature (PLAN 34a-9g). The liquid in a cell
    after a step is parcels of the liquid it began with, so its temperature
    is between theirs; a plate the same temperature everywhere stays it,
    however it is pressed and whatever air goes through it. What broke it:
    the carry takes h·T and h as two amounts, each through its own limiter,
    floor and half float, and their ratio where the liquid has nearly gone
    (a bubble's core, the open rim's drained strip) was anything. On the
    Mac a strip at Splodascope's rim read 240 K over the room with music
    playing, and the presses brought it in until the dish ran dry (the site
    films' white flood after 2:25, `scripts/floodprobe.mjs`). Here, at 2 K
    on Splodascope's plate, a kick's glass press every half second, six
    bubbles going round and a breath through the liquid, 240 steps, no lamp,
    still air: before the fix the warmest cell read 2.05 to 2.18 and the
    coldest 1.46, after it 2.000 and 1.974 (still air cooling it). Bar:
    nothing warmer than 2 K and one half float's step (2^-9 at 2), nothing
    colder than the still air's cooling allows (1.9; it takes 0.03 here).
  */
  {
    const T0 = 2;
    const r = await page.evaluate(async (T0) => {
      await lab.create(256, 192);
      const { settings: s } = lab.look('splodascope');
      const L = 192;
      const v = new Array(L * L * 4).fill(0);
      for (let k = 0; k < L * L; k++) v[k * 4 + 2] = T0;
      lab.addVel(v);
      // A checker of the look's blue water, dark and pale, so the liquid's colour varies as a plate's does.
      const d = new Array(L * L * 4).fill(0);
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const k = (i + j * L) * 4, w = ((i >> 4) + (j >> 4)) % 2 ? 1 : 0.2; d[k] = 0.3 * w; d[k + 1] = 0.6 * w; d[k + 2] = 1.5 * w; d[k + 3] = w; }
      lab.addDye(d);
      lab.flush();
      const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure, oilTension: 0, filmHold: 0, heatDecay: 1, dimmer: 0 };
      let hi = -1e9, lo = 1e9, moved = 0;
      for (let blk = 0; blk < 8; blk++) {
        for (let k = 0; k < 30; k++) {
          if (k === 0) lab.glassPress(0.5, 0.5, 0.9);
          lab.breath(96 + 40 * Math.cos(blk), 96 + 40 * Math.sin(blk), 12, Math.cos(blk + k * 0.1), Math.sin(blk + k * 0.1), 3);
          const t = (blk * 30 + k) / 60, list = [];
          for (let b = 0; b < 6; b++) { const a = b * 1.05 + t * 0.8; list.push(0.5 + 0.3 * Math.cos(a), 0.5 + 0.3 * Math.sin(a), 0.035, 1); }
          lab.solver().setBubbles(new Float32Array(list), 6, 0.25, new Float32Array(24));
          lab.glassStep();
          lab.flush(); await lab.step(1, over, true);
        }
        const f = await lab.field('vel');
        for (let q = 2; q < f.length; q += 4) if (Number.isFinite(f[q])) { hi = Math.max(hi, f[q]); lo = Math.min(lo, f[q]); }
        // That the liquid moved at all: the fastest cell, in cells a step.
        for (let q = 0; q < f.length; q += 4) moved = Math.max(moved, Math.hypot(f[q], f[q + 1]));
      }
      return { hi, lo, moved };
    }, T0);
    check(
      '13. mixing makes no new temperature: an evenly warm plate, pressed, bubbled and blown through, stays at its temperature (PLAN 34a-9g)',
      r.hi <= T0 + 2 ** -9 && r.lo >= 1.9 && r.moved > 0.05,
      `warmest ${r.hi.toFixed(4)} K, coldest ${r.lo.toFixed(4)} K of ${T0} (bars ≤ ${(T0 + 2 ** -9).toFixed(4)}, ≥ 1.9); fastest cell ${r.moved.toFixed(3)} (> 0.05, or nothing was carried)`,
    );
  }

  check('no GPU pass failed validation', gpuErrors.length === 0, gpuErrors.join(', '));
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed\n`);
if (failed.length) process.exit(1);
