/**
 * The Physics Lenses rebuilt on real physics, by lens type (PLAN 34a-22).
 *
 * The owner asked (2027-01-01) for every Physics Lens to be rebuilt on the
 * liquid the solver simulates, after a review found the ten of them painted
 * by formula. They are rebuilt one at a time. `REBUILT_LENSES[kind]` is the
 * rebuilt lens for a Lens Type, or null while that type still draws by its
 * formula in wgsl/physicsCartridges.ts; the painter (engine/frame/draw.ts)
 * takes the rebuilt one where there is one. Type 10, the Fractal Tunnel, is
 * an effect by design and stays one.
 *
 * One file per lens, so two sessions rebuilding two lenses never edit the
 * same file. What `npm run lensreal` asks of each entry that is not null:
 * its own source names no clock, no sound value, no last frame and no noise
 * (`body`), and on a plate held still its picture does not change by one
 * level when the clock and the sound do. A null entry is an owed line there.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { OOBLECK_LENS, OOBLECK_BODY_WGSL } from './oobleck';
import { MICA_LENS } from './mica';
import { SCHLIEREN_LENS } from './schlieren';
import { POLYMER_LENS, POLYMER_BODY_WGSL } from './polymer';
import { NEMATICS_LENS, NEMATICS_BODY_WGSL } from './nematics';
import { OPAL_LENS } from './opal';
import { PILOT_WAVE_LENS, PILOT_WAVE_BODY_WGSL } from './pilotWave';
import { ODD_VISCOSITY_LENS } from './oddViscosity';
import { PEARLS_LENS } from './pearls';
import { SONOLUMINESCENCE_LENS, SONOLUMINESCENCE_BODY_WGSL } from './sonoluminescence';

/** A rebuilt lens: what the pass compiles, and its own source apart from the shared modules, which the check searches. */
export interface RebuiltLens {
  readonly lens: BuiltInPhysicsCartridge;
  readonly body: string;
}

const own = (lens: BuiltInPhysicsCartridge | null): RebuiltLens | null => (lens ? { lens, body: lens.wgsl } : null);

/** Indexed by `physicsLensType` (lib/physicsLens.ts, PHYSICS_LENS_TYPES). */
export const REBUILT_LENSES: readonly (RebuiltLens | null)[] = [
  own(MICA_LENS),
  own(SCHLIEREN_LENS),
  { lens: POLYMER_LENS, body: POLYMER_BODY_WGSL },
  { lens: OOBLECK_LENS, body: OOBLECK_BODY_WGSL },
  { lens: NEMATICS_LENS, body: NEMATICS_BODY_WGSL },
  own(OPAL_LENS),
  { lens: PILOT_WAVE_LENS, body: PILOT_WAVE_BODY_WGSL },
  own(ODD_VISCOSITY_LENS),
  own(PEARLS_LENS),
  { lens: SONOLUMINESCENCE_LENS, body: SONOLUMINESCENCE_BODY_WGSL },
  null,
];
