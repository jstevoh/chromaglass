/**
 * Physics Lens 8, Pearls: the law it is to be built by (PLAN 34a-22l). Not built yet.
 *
 * A cap of oil on the liquid is a small lens. With R the radius of its dome
 * and n the oil's index it brings straight light to a point R / (n - 1) below
 * it, and that bright middle, with the dark round it that the light was taken
 * from, is what makes a drop on a lit plate look like a pearl.
 *
 * The plate's picture is taken as paint on a floor the dish stands over,
 * `throw` metres down, lit through the liquid by a lamp straight overhead,
 * beside the eye. A ray down this pixel leaves the liquid tilted by e
 * (`lensBend`) and lands throw * e away along the plate. Lamp and eye share
 * that path, so the paint seen and the light on it are at the same place:
 *
 *     I = plate(x + throw * e) * min(1 / |det J|, limit)
 *
 * J = 1 + throw * grad e is how the liquid spreads a patch of light (its 2 by
 * 2 determinant, from `lensBend` one surface cell either side), so a cap's
 * middle reads 1 / (1 - throw / f)^2. The limit is the lamp's own width, which
 * stops a focus being endlessly bright. An even film of oil is the plate and
 * nothing more. What a tilted top throws back before the light gets in is left
 * out: up to a slope of a half it is less than one part in a thousand more
 * than a level top's.
 *
 * Only where there is oil (thicker than `skin`): no oil, no pearls, and the
 * lens is the plate to the bit.
 *
 * Parameter 0: the throw in metres (the Lens Detail dial scales it). Shortcut,
 * in the plan as 34a-22n: where the light has crossed itself past the focus,
 * several rays land on one place and only this pixel's is counted.
 *
 * While `PEARLS_LENS` is null the lens draws by the formula shader `contact-pearls` in
 * wgsl/physicsCartridges.ts and its check lines are owed. The build lands
 * here, in this file alone, as a `BuiltInPhysicsCartridge` over
 * LENS_SURFACE_WGSL (see lenses/oobleck.ts for the shape and
 * lenses/index.ts for what the check asks of it), and takes its name out of
 * `--owed` in scripts/checks.json.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

/** The dish above the painted floor (metres), the most a focus brightens, and the oil that counts as a drop (metres). */
export const PEARLS_OPTICS = { throw: 0.006, limit: 8, skin: 1e-7 };

export const PEARLS_LENS: BuiltInPhysicsCartridge | null = null;
