/**
 * Solver-driven liquid physics lenses (PLAN 34a-11, built on 34a-10's WebGPU Cartridge bridge).
 *
 * Each lens reads the live Hele-Shaw fluid solver's `fluidVel`, `fluidDye`, `fluidField`, and
 * `plateTex` textures inside `WebGPUPostChain` right before `stock` and `finish`.
 * When `physicsLens` is 0 (the default), nothing is built and every existing look renders identically.
 */

export const PHYSICS_LENS_TYPES = [
  'Mica',
  'Schlieren',
  'Polymer',
  'Oobleck',
  'Nematics',
  'Opal',
] as const;

export const PHYSICS_LENS_IDS = [
  'rheoscopic-mica',
  'schlieren-optics',
  'elastic-turbulence',
  'oobleck-fingers',
  'active-nematics',
  'cholesteric-opal',
] as const;

export const PHYSICS_LENS_HINTS = [
  'Rheoscopic mica: pearlescent suspended flakes aligned by local shear and vortex currents',
  'Schlieren optics: knife-edge refractive plumes revealing invisible density and heat gradients',
  'Elastic turbulence: viscoelastic polymer filaments that stretch and snap back with the beat',
  'Oobleck fingers: smooth when quiet, locking into sculptural ridges on heavy bass transients',
  'Active nematics: self-propelled liquid-crystal defects that crawl and braid even in silence',
  'Cholesteric opal: helical Bragg iridescence snapping across emerald, violet and gold',
] as const;

export interface PhysicsLensSettings {
  /** Blend of the active physics lens over the fluid plate: 0 off (no-op), 1 full lens. */
  physicsLens: number;
  /** Which built-in liquid physics lens runs (index into `PHYSICS_LENS_TYPES`, 0..5). */
  physicsLensType: number;
  /** Primary material tuning (0..1): flake scale, knife angle, polymer stretch, lock threshold, defect density, or Bragg pitch. */
  physicsLensDetail: number;
}

export const PHYSICS_LENS_DEFAULTS: PhysicsLensSettings = {
  physicsLens: 0,
  physicsLensType: 0,
  physicsLensDetail: 0.5,
};

/** Whether a look or live control asks the WebGPU post chain to run a built-in Physics Lens pass. */
export function physicsLensOn(s: Partial<PhysicsLensSettings>): boolean {
  return (s.physicsLens ?? 0) > 0.001;
}

/** Resolve a `physicsLensType` index to its built-in Cartridge ID in `BUILTIN_PHYSICS_CARTRIDGES`. */
export function physicsLensIdOf(typeIndex: number | undefined): (typeof PHYSICS_LENS_IDS)[number] {
  const idx = Math.max(0, Math.min(PHYSICS_LENS_IDS.length - 1, Math.round(typeIndex ?? 0)));
  return PHYSICS_LENS_IDS[idx];
}
