/**
 * Physics Lens 7, Odd Visc: not yet rebuilt on real physics (PLAN 34a-20, its own piece).
 *
 * While this is null the lens draws by the formula shader `odd-viscosity` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is the solver's own odd-viscous flow, shown by what it carries.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const ODD_VISCOSITY_LENS: BuiltInPhysicsCartridge | null = null;
