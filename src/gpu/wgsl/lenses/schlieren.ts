/**
 * Physics Lens 1, Schlieren: not yet rebuilt on real physics (PLAN 34a-20, its own piece).
 *
 * While this is null the lens draws by the formula shader `schlieren-optics` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is a knife edge across the gradient of the optical path the plate already derives.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const SCHLIEREN_LENS: BuiltInPhysicsCartridge | null = null;
