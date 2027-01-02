/**
 * Physics Lens 7, Odd Viscosity: the law it is to be built by (PLAN 34a-22l). Not built yet.
 *
 * A liquid has odd viscosity when it is full of things that all spin one way
 * (Avron 1998; Banerjee and others 2017); the ones made on a bench are tiny
 * magnets spun by a field (Soni and others 2019). The solver has the flow such
 * a liquid makes (`oddViscosity`, lib/rheology.ts): a press runs out in a
 * spiral, and the edge carries a current one way round. What no eye sees is
 * which way the liquid turns, so this lens shows that, by polarised light.
 *
 * A body of magnets that turns is magnetised by its turning (Barnett 1915),
 * and a magnetised liquid turns the plane of polarised light that crosses it
 * (Faraday 1845), by more for blue than for red, as 1 / wavelength^2
 * (Becquerel 1897). So with V the vorticity (`lensFlow`: dv/dx - du/dy, per
 * second) and d the liquid's depth over its depth at rest,
 *
 *     turn(nm) = gain * V * d * (550 / nm)^2           radians
 *     I(nm) = (1 + sin(2 turn)) / 2
 *
 * which is Malus's law between two polarisers set 45 degrees apart: that
 * setting is the one where a liquid that does not turn is an even grey, one
 * way brightens, and the other darkens by exactly as much. Summed over the
 * optics' bands (`optBandNm`, `optBandRgb`), a strong turn goes through the
 * colours sugar shows between polarisers, in opposite order for the two hands.
 * Then once through the dye (`lensThrough`).
 *
 * The chain of effects is real and the size is not: Barnett's magnetism in a
 * stirred dish is far too small to see, and the gain is how many times past
 * it this is, as the owner's rule lets a dial go.
 *
 * Nothing here reads the Odd Viscosity dial. At 0 an even press makes no
 * vorticity and the lens is grey; the dial's sign turns the flow's hand over
 * and the light with it. A stir has vorticity at any setting, and shows.
 *
 * Parameter 0: the gain, radians at 550 nm for 1 per second over the depth at
 * rest (the Lens Detail dial scales it).
 *
 * While `ODD_VISCOSITY_LENS` is null the lens draws by the formula shader `odd-viscosity` in
 * wgsl/physicsCartridges.ts and its check lines are owed. The build lands
 * here, in this file alone, as a `BuiltInPhysicsCartridge` over
 * LENS_SURFACE_WGSL (see lenses/oobleck.ts for the shape and
 * lenses/index.ts for what the check asks of it), and takes its name out of
 * `--owed` in scripts/checks.json.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

/** The turn at `nm` for a vorticity of 1 per second over the liquid's depth at rest, radians. */
export const ODD_OPTICS = { gain: 0.25, nm: 550 };

export const ODD_VISCOSITY_LENS: BuiltInPhysicsCartridge | null = null;
