/**
 * Physics Lens 1, Schlieren: the law it is to be built by (PLAN 34a-22l). Not built yet.
 *
 * A schlieren bench (Toepler 1864; Settles 2001) sends parallel light through
 * the liquid, brings it to a focus, and puts a knife edge there that cuts half
 * of the source's image. A ray the liquid bends toward the open side clears
 * the knife and its patch goes bright, one bent the other way is cut and goes
 * dark, and a ray bent along the edge changes nothing. So with e the bend
 * (`lensBend`, the gradient of the optical path, radians) and k the unit
 * direction across the knife:
 *
 *     I = clamp(0.5 + gain * dot(e, k), 0, 1)
 *
 * times what the dye lets through on one crossing (`lensThrough`). A level,
 * even dish is flat grey at 0.5. The clamp is the bench's own: once the whole
 * source image is past the knife, or behind it, more bend changes nothing.
 * The gain is the focusing mirror's focal length over the height of source
 * image left uncut, so a longer bench is a higher gain: a real quantity, and
 * the dial may take it past any real bench.
 *
 * The knife stands in the room: on a turning plate it keeps its direction on
 * the screen while the liquid turns under it (`lensRoom` on the bend).
 *
 * Parameters: 0 the gain (the Lens Detail dial scales it), 1 the knife's
 * direction in radians, from +x toward +y on the screen; `detailOnly`, so the
 * dial leaves the knife where it is.
 *
 * While `SCHLIEREN_LENS` is null the lens draws by the formula shader `schlieren-optics` in
 * wgsl/physicsCartridges.ts and its check lines are owed. The build lands
 * here, in this file alone, as a `BuiltInPhysicsCartridge` over
 * LENS_SURFACE_WGSL (see lenses/oobleck.ts for the shape and
 * lenses/index.ts for what the check asks of it), and takes its name out of
 * `--owed` in scripts/checks.json.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

/** The bench: the light of an unbent ray, and the two dials' defaults. */
export const SCHLIEREN_OPTICS = { level: 0.5, gain: 40, knife: 0.6 };

export const SCHLIEREN_LENS: BuiltInPhysicsCartridge | null = null;
