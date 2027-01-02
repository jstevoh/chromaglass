/**
 * Physics Lens 6, Pilot Wave: not yet rebuilt on real physics (PLAN 34a-20, its own piece).
 *
 * While this is null the lens draws by the formula shader `pilot-wave` in
 * wgsl/physicsCartridges.ts, and `npm run lensreal` carries it as an owed
 * line. The rebuild is drops that bounce and walk on the shaken dish's real wave, each stepped as a body the wave pushes.
 * It lands here, in this file alone, as a `BuiltInPhysicsCartridge` whose
 * source reads no clock and no sound (see lenses/oobleck.ts for the shape
 * and lenses/index.ts for what the check asks of it).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';

export const PILOT_WAVE_LENS: BuiltInPhysicsCartridge | null = null;
