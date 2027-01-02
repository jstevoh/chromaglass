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
  'Pilot Wave',
  'Odd Visc',
  'Pearls',
  'Sonolum',
  'Fractal Tunnel',
] as const;

export const PHYSICS_LENS_IDS = [
  'rheoscopic-mica',
  'schlieren-optics',
  'elastic-turbulence',
  'oobleck-fingers',
  'active-nematics',
  'cholesteric-opal',
  'pilot-wave',
  'odd-viscosity',
  'contact-pearls',
  'sonoluminescence',
  'fractal-tunnel',
] as const;

export const PHYSICS_LENS_HINTS = [
  'Rheoscopic mica: pearlescent suspended flakes aligned by local shear and vortex currents',
  'Schlieren optics: knife-edge refractive plumes revealing invisible density and heat gradients',
  'Elastic turbulence: a liquid of long threads the flow pulls taut and that pulls back, its stress seen as colour between crossed polarizers and dark at rest',
  'Oobleck fingers: the dish seen as a pool of wet cornstarch under one lamp, its relief and glints the liquid\'s own surface (its standing waves today; fingers once the liquid grows them)',
  'Active nematics: the dish\'s living liquid crystal between crossed polarizers, dark where its rods lie along either one, its colors the depth and order of the rods',
  'Cholesteric opal: helical Bragg iridescence snapping across emerald, violet and gold',
  'Pilot-wave walkers: drops of silicone oil bouncing on a shaken bath, each pushed along by the wave its own landings leave; turn Shaker on',
  'Odd viscosity: strictly unidirectional emerald-and-gold chiral waves gliding around boundaries with zero back-scatter',
  'Contact-line pearls: wetting hysteresis and Plateau–Rayleigh capillary necking snapping into refracting glass pearls',
  'Sonoluminescence: tiny bubbles in a dish on a sounder, each one flashing blue-white as the sound crushes it, drifting into threads and tinted by the dye they cross; Lens Detail is how loud the sound is',
  'Kaleidoscopic fractal tunnel: 3D raymarched triangular-prism KIFS corridor and morphing sacred-geometry mandala fed by live fluid dyes',
] as const;

export interface PhysicsLensSettings {
  /** Blend of the active physics lens over the fluid plate: 0 off (no-op), 1 full lens. */
  physicsLens: number;
  /** Which built-in liquid physics lens runs (index into `PHYSICS_LENS_TYPES`, 0..9). */
  physicsLensType: number;
  /** Primary material tuning (0..1): flake scale, knife angle, polymer stretch, lock threshold, defect density, Bragg pitch, wave memory, chirality, hysteresis, or cavitation gain. */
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
