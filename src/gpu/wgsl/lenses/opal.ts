/**
 * Physics Lens 5, Opal: the law it is to be built by (PLAN 34a-22l). Not built yet.
 *
 * A cholesteric liquid crystal is a stack of molecules, each sheet turned a
 * little from the one below. Where a whole turn is P long it gives back one
 * colour, by Bragg's law: n P cos(t), t the angle of the light from the
 * helix's axis inside the liquid. The axis stands square to the surface, so a
 * tilt of the surface moves the colour toward blue, which is the play of an opal.
 *
 * What stands for the pitch. The solver has no helix, so something it does
 * have must say how tight one is. Two things set it in a real cholesteric:
 * how warm it is, and how much chiral dopant is stirred in. The plate has
 * both, a heat field and the dye, and the dye was chosen. Heat on the plate is
 * a kelvin or two, in a hot pour, and is gone when that cools; Black Opal has
 * no heater, so its whole dish would go to one colour and stay there. The dye
 * is what every pour and hand lays down and the flow draws out, and the law is
 * as real: a dopant tightens the helix in step with how much of it there is
 * (its helical twisting power, 1 / P = c times a constant). So each dye is
 * taken as carrying the dopant, and
 *
 *     1 / P = (1 + twist * c) / P0,   c the dye's density (`lensDye`, .a)
 *     nm = hostNm * cos(t) / (1 + twist * c),   sin(t) = sin(tilt) / n
 *
 * hostNm = n P0 is the undyed liquid's colour, past the red end of what an eye
 * sees: clear liquid is black by physics, a little dye brings up red, more
 * goes through green to violet, and the thick of a drop goes dark again past
 * it. So a drop's soft edge is a rainbow in order, as a real dopant's is.
 *
 * The light. The band is as wide as the two indices a sheet has are apart: dn
 * times P, taken as a bell of that full width at half height. Half the light
 * at most comes back (one hand of circular polarisation), and the room is lit
 * evenly all round, so a tilt moves the colour and not the brightness:
 *
 *     I = light / 2 * sum over the optics' bands of exp(-((band - nm) / s)^2 / 2) * rgb
 *     s = dn * nm / (n cos(t)) / 2.3548
 *
 * The tilt is the surface's real slope, parameter 0 times over. The dye takes
 * no light of its own here: it is the dopant.
 *
 * Parameters: 0 the slope's lift, 1 the twist per unit of dye (the Lens Detail
 * dial scales both). Later, in the plan as 34a-22o: the heat as well.
 *
 * While `OPAL_LENS` is null the lens draws by the formula shader `cholesteric-opal` in
 * wgsl/physicsCartridges.ts and its check lines are owed. The build lands
 * here, in this file alone, as a `BuiltInPhysicsCartridge` over
 * LENS_SURFACE_WGSL (see lenses/oobleck.ts for the shape and
 * lenses/index.ts for what the check asks of it), and takes its name out of
 * `--owed` in scripts/checks.json.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

/** The liquid crystal: its mean index, how far apart its two are, the colour of the undyed helix seen square on (nm), the light, and the dials' defaults. */
export const OPAL_OPTICS = { n: 1.6, dn: 0.17, hostNm: 780, light: 5, lift: 1, twist: 1 };

export const OPAL_LENS: BuiltInPhysicsCartridge | null = null;
