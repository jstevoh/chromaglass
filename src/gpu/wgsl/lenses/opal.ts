/**
 * Physics Lens 5, Opal: not yet rebuilt on real physics (PLAN 34a-22, its own piece).
 *
 * While this is null the lens draws by the formula shader `cholesteric-opal` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is Bragg's law on a cholesteric pitch the solver carries and the flow and heat change.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const OPAL_LENS: BuiltInPhysicsCartridge | null = null;
