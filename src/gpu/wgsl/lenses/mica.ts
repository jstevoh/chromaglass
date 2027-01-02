/**
 * Physics Lens 0, Mica: not yet rebuilt on real physics (PLAN 34a-20, its own piece).
 *
 * While this is null the lens draws by the formula shader `rheoscopic-mica` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is flakes that turn in the flow by Jeffery's orbits, each glinting when its face throws the lamp at the eye.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const MICA_LENS: BuiltInPhysicsCartridge | null = null;
