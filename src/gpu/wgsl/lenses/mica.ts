/**
 * Physics Lens 0, Mica: the law it is to be built by (PLAN 34a-22l). Not built yet.
 *
 * Flakes of mica in a liquid (a rheoscopic fluid) show a flow because the flow
 * turns them, and a turned flake throws the lamp at the eye or does not. A
 * thin flake's normal turns by Jeffery's equation (1922): carried round with
 * the liquid's own spin and pulled toward the axis the flow squeezes along.
 * For the flow across the plate, with e the rate of the stretch, 2a the angle
 * of twice its stretching axis, w the spin (half the vorticity) and L =
 * (1 - r^2) / (1 + r^2) for a flake r times as thick as it is wide, the
 * normal's angle p obeys
 *
 *     dp/dt = w + L e sin(2 p - 2a)
 *
 *   Where the stretch wins (|w| <= L e) the flake stops, at 2 p = 2a + pi +
 *   asin(w / (L e)): on the squeezing axis where there is no spin, and turned
 *   on by the spin up to 45 degrees more.
 *   Where the spin wins the flake tumbles, slowest near that last angle. Over
 *   many flakes the mean of exp(2ip) still points there, with the length
 *   (|w| - sqrt(w^2 - (L e)^2)) / (L e): 1 where it just starts to tumble, 0
 *   in a flow that only turns.
 *
 * In plain shear a mica flake (L near 1) ends with its normal along the
 * gradient, its face lying in the stream's own sheets, which is what Savas
 * (1985) and Goto and Kida (2011) describe. The first brief for this lens said
 * 45 degrees there, which is the squeezing axis with the spin left out.
 *
 * How much of the liquid's mica is lined up is that length times g / (g + g0),
 * g = 2 e times the first dial: g0 is how fast the flakes forget (they knock
 * into each other and settle), so a still dish goes back to no order. The rest
 * point every way alike.
 *
 * The light. The eye is straight above and one lamp stands at an elevation, so
 * the flake that throws the lamp at the eye leans halfway between them, h from
 * upright, toward the lamp's bearing. Flakes stand at every lean (the shear
 * between floor and top lays them flat at the glass and stands them up in
 * mid-depth), so what the flow decides is the bearing they lean along: with c
 * the cosine between it and the lamp's bearing (a flake has two faces, so its
 * size only), the mirror's miss is m with cos m = 1 - (1 - c) sin^2 h, and
 *
 *     glint(c) = exp(-(1 - c) sin^2 h / (1 - cos(spread)))
 *     I = grey * mix(1, glint(c) / mean glint, order)
 *
 * with the mean taken over every bearing, so flakes pointing every way give
 * back the even grey and the same light is only moved about. Then twice
 * through the dye (`lensThrough` with 2 passes). The lamp keeps its bearing in
 * the room as the plate turns (`lensPlateWard`).
 *
 * Parameter 0: how hard the flow turns the flakes (the Lens Detail dial
 * scales it). Shortcuts, in the plan as 34a-22m: the flakes answer the flow
 * of this moment and not the path they came by (Goto and Kida), and the lean
 * is taken as even over the depth, not worked out from the shear there.
 *
 * While `MICA_LENS` is null the lens draws by the formula shader `rheoscopic-mica` in
 * wgsl/physicsCartridges.ts and its check lines are owed. The build lands
 * here, in this file alone, as a `BuiltInPhysicsCartridge` over
 * LENS_SURFACE_WGSL (see lenses/oobleck.ts for the shape and
 * lenses/index.ts for what the check asks of it), and takes its name out of
 * `--owed` in scripts/checks.json.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

/** Parameter 0 at rest; the flakes (thickness over width, how fast they forget per second) and the lamp (elevation, bearing and spread, radians); the even grey of flakes pointing every way. */
export const MICA_OPTICS = {
  gain: 1, aspect: 1 / 40, forget: 0.08, grey: 0.3,
  elevation: 35 * Math.PI / 180, bearing: -2.2, spread: 12 * Math.PI / 180,
};

/** The glint's exponent: sin^2 of half the angle from the lamp to overhead, over how wide the flakes and the lamp spread it. */
export const MICA_SHARP = Math.sin((Math.PI / 2 - MICA_OPTICS.elevation) / 2) ** 2 / (1 - Math.cos(MICA_OPTICS.spread));

/** The glint's mean over every bearing. */
export const MICA_MEAN_GLINT = (() => {
  let sum = 0;
  const n = 4096;
  for (let i = 0; i < n; i++) sum += Math.exp(-MICA_SHARP * (1 - Math.abs(Math.cos(2 * Math.PI * (i + 0.5) / n))));
  return sum / n;
})();

export const MICA_LENS: BuiltInPhysicsCartridge | null = null;
