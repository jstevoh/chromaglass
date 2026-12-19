import { hypot } from './hypot.ts';
/*
  Clock Glass's water ink, laid as pours (PLAN 12-tv-loops-5w): moved beside
  oilLay.ts, which was past 40 KB, and read through it (`layCrowd` and
  `clockGlassCell` lay with it). Imports nothing, so the two never import
  each other in a ring.
*/

/** The water's wash's Gaussian sigma, as a share of the plate (oilLay.ts WASH_AMOUNT). */
export const WASH_SIGMA = 34 / 128;

/*
  The water's ink, poured (the owner, 2026-12-18: "not a lot of contrast and
  variation" in the violet water, where the brown frames had it). The wash
  was one smooth Gaussian of one strength, and the look's water never mixes
  further (Diffusion 0, and a dye molecule in water spreads about a
  millimetre in half an hour: D ~ 5e-10 m^2/s), so the purple stayed one
  even purple from the first frame to the last. A clock-glass dish is not
  laid that way: the water goes in clear and the ink is dropped into it in
  a few places while the dish turns, each drop drawn out by the turn into an
  arc, and nothing evens them out but the stirring. So the dish holds the
  same purple at different strengths, deep where a drop of ink went in and
  pale between, and by Beer-Lambert the strength alone moves both how dark
  and what hue it reads (at three times the dye the purple goes deep blue
  violet as its red absorbance rises; at a third, pale pink lilac).

  CLOCK_GLASS_POURS arcs of ink, each let in at a radius drawn a little
  inward of even by area (out to POUR_REACH; a drop of ink goes in away from
  the wall), WIDTH across and ARC long (radians, a Gaussian's sigma along
  the circle), strength log-normal (POUR_SIGMA) on top of POUR_FLOOR, the
  faint tint the clear water takes from the first drops.

  Each arc is a piece of a spiral, not of a circle: its radius moves by up
  to POUR_TWIST of the plate per radian along it. That is what a turning
  dish does to a drop. The glass drags the water round, but the water near
  the wall and the floor keeps up with it and the water farther in lags, so
  the dish's turn is a shear, and a shear draws a drop out into an arc whose
  far end has drifted in or out of where it started: an ink trail in a
  stirred cup is a spiral for the same reason. The arc is summed once round
  either way (da and da +- 2 pi), so a long trail that wraps past the far
  side carries on along its spiral instead of stopping at a seam.

  Scaled so the dish holds the dye the even wash did (the look's budget and
  its feeds' target are unchanged): `scale` is the even wash's sum over the
  poured wash's, measured on a coarse grid. Drawn after the bodies, so the
  bodies of a seed are where they were.
*/
export const CLOCK_GLASS_POURS = 12;
export const POUR_REACH = 0.36, POUR_WIDTH = [0.012, 0.035], POUR_ARC = [0.5, 1.6];
export const POUR_TWIST = 0.07, POUR_SIGMA = 0.6, POUR_FLOOR = 0.35;

/*
  The feeds' water drops on Clock Glass (Keep Full, the resting feed, Evolve,
  marked by sim/dropSplash.ts feedDrops; a performer's own dropper, a phone's
  drop and the music's keep their full dye) are inked in turn at these strengths of the water's own purple: twice the
  house strength, the house strength, then clear water. An artist working a
  dish does the same with a dropper, loading it full, half or not at all, and
  it is what keeps a dish's water from settling to one even tint: a strong
  drop lands as a deep blue-violet patch the flow draws out, a clear one as a
  pale lilac hole in it (Beer-Lambert again: the hue walks with the
  concentration). The mean is 1, so the feed's long-run dye per drop, and so
  its target, are what they were. Kept to 2 at most: a drop three or four
  times the house strength reads as a dark disc in a still gel, which 38w-17
  took out of Classic's pours for that reason. A counter, not dice, so a lay
  plays the same every time (sim/dropSplash.ts waterInk).
*/
export const CLOCK_GLASS_INKS: readonly number[] = [2, 1, 0];

const INK_CUT = 16;

export interface InkPour { r: number; a: number; width: number; arc: number; twist: number; s: number }
export interface ClockGlassInk { pours: InkPour[]; scale: number }

/** The water's ink pours for one lay, drawn from `float` after the bodies. */
export function clockGlassPours(float: () => number): ClockGlassInk {
  const pours: InkPour[] = [];
  for (let i = 0; i < CLOCK_GLASS_POURS; i++) {
    const r = 0.04 + POUR_REACH * Math.pow(float(), 0.7);
    const a = float() * Math.PI * 2;
    const width = POUR_WIDTH[0] + (POUR_WIDTH[1] - POUR_WIDTH[0]) * float();
    const arc = POUR_ARC[0] + (POUR_ARC[1] - POUR_ARC[0]) * float();
    const twist = POUR_TWIST * (2 * float() - 1);
    const z = Math.sqrt(-2 * Math.log(1 - float())) * Math.cos(2 * Math.PI * float());
    pours.push({ r, a, width, arc, twist, s: Math.exp(POUR_SIGMA * z) });
  }
  const ink = { pours, scale: 1 };
  let even = 0, poured = 0;
  for (let j = 0; j < 96; j++) for (let i = 0; i < 96; i++) {
    const x = (i + 0.5) / 96, y = (j + 0.5) / 96, w = washAt(x, y);
    even += w; poured += w * inkAt(x, y, ink);
  }
  ink.scale = poured > 0 ? even / poured : 1;
  return ink;
}

export function washAt(x: number, y: number): number {
  const w = Math.exp(-((x - 0.5) ** 2 + (y - 0.5) ** 2) / (2 * WASH_SIGMA * WASH_SIGMA));
  return w >= 0.01 ? w : 0;
}

/** How strong the water's ink is at (x, y), 1 the even wash's, before `scale`. */
export function inkAt(x: number, y: number, ink: ClockGlassInk): number {
  const r = hypot(x - 0.5, y - 0.5), a = Math.atan2(y - 0.5, x - 0.5);
  let k = POUR_FLOOR;
  for (const p of ink.pours) {
    let d0 = (a - p.a) % (2 * Math.PI);
    if (d0 > Math.PI) d0 -= 2 * Math.PI;
    if (d0 < -Math.PI) d0 += 2 * Math.PI;
    for (let m = -1; m <= 1; m++) {
      const da = d0 + m * 2 * Math.PI, rr = p.r + p.twist * da;
      // Past e^-16 a pour adds under a millionth of the floor: left out, it
      // spares most of the 36 exps a cell asked: the ink of a 512² dish took
      // 216 ms, now 120 (its sum the same to 1e-7).
      const e = ((r - rr) ** 2) / (2 * p.width * p.width) + (da * da) / (2 * p.arc * p.arc);
      if (e < INK_CUT) k += p.s * Math.exp(-e);
    }
  }
  return k;
}
