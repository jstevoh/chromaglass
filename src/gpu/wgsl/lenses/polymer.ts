/**
 * Physics Lens 2, Polymer: not yet rebuilt on real physics (PLAN 34a-22, its own piece).
 *
 * While this is null the lens draws by the formula shader `elastic-turbulence` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is a stress the solver carries for the dissolved polymer (its conformation tensor), seen by the birefringence that stress makes.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const POLYMER_LENS: BuiltInPhysicsCartridge | null = null;
