/**
 * Physics Lens 4, Nematics: not yet rebuilt on real physics (PLAN 34a-22, its own piece).
 *
 * While this is null the lens draws by the formula shader `active-nematics` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is the solver's Q-tensor between crossed polarisers, by the retardation the director and the depth give.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const NEMATICS_LENS: BuiltInPhysicsCartridge | null = null;
