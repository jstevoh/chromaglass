/**
 * Real-physics optical post-passes and spatial field envelopes (PLAN 34a-20).
 *
 * All three physical light-transport passes run lazily inside `WebGPUPostChain`
 * (`src/gpu/opticsPass.ts`) directly on the live HDR plate and Layer-0 Hele-Shaw
 * solver fields (`derived`, `vel`, `dye`, `mix`, `surfaceHeight`) before film
 * stocks and finish:
 *   1. Screen-Space Fluid Rendering (SSFR): curvature-flow smoothed 3D meniscus
 *      domes with Snell refraction, Beer-Lambert absorption, and Schlick Fresnel
 *      + GGX specular reflections (`ssfrDroplets`, `ssfrGloss`).
 *   2. Forward Chromatic Photon Caustics: 65,536-ray energy-conserving photon
 *      splatting through the optical-path gradient with Cauchy R/G/B dispersion
 *      (`photonCaustics`, `causticDispersion`).
 *   3. Spectral Dipole Subsurface Scattering: wavelength-separated scattering
 *      mean free paths (red > green > blue) modulated by fluid turbidity
 *      (`subsurfaceGlow`).
 *   4. Physical Spatial Falloffs: optical bench field envelopes (`falloffMode`,
 *      `falloffRadius`, `falloffSoftness`) localizing effects to a condenser iris,
 *      audio standing-wave ring, fluid shear/meniscus zones, or knife-edge split.
 *
 * When `ssfrDroplets`, `photonCaustics`, and `subsurfaceGlow` are all 0 (default),
 * nothing is allocated and every existing look renders identically.
 */

export const FALLOFF_MODES = [
  'Whole Dish',
  'Condenser Iris',
  'Audio Ring',
  'Shear Meniscus',
  'Knife Split',
] as const;

export const FALLOFF_MODE_HINTS = [
  'Uniform optical bench illumination across the entire plate',
  'Radial Kohler condenser iris focusing optical effects toward the dish centre',
  'Bessel-like acoustic node ring whose radius breathes with live bass and beat energy',
  'Locks optics strictly onto high-shear vortex filaments and oil/water meniscus edges',
  'Half-plate optical knife-edge split with adjustable boundary and soft penumbra',
] as const;

export interface OpticsFxSettings {
  /** Curvature-flow 3D screen-space fluid droplets: Snell refraction, Beer-Lambert depth absorption & Fresnel specular (0..1, 0 = off). */
  ssfrDroplets: number;
  /** Surface Fresnel & microfacet gloss for 3D droplets: 0.04 oil/glass up to liquid mercury mirror (0..1). */
  ssfrGloss: number;
  /** True 65,536-ray forward photon-splatted refractive caustics from live optical-path slopes (0..1, 0 = off). */
  photonCaustics: number;
  /** Cauchy spectral dispersion separating R/G/B refracted caustic rays into prismatic fringes (0..1). */
  causticDispersion: number;
  /** Spectral dipole subsurface scattering with wavelength-separated mean free paths in turbid emulsions (0..1, 0 = off). */
  subsurfaceGlow: number;
  /** Spatial optical falloff envelope: 0 Whole Dish, 1 Condenser Iris, 2 Audio Ring, 3 Shear Meniscus, 4 Knife Split. */
  falloffMode: number;
  /** Radius or threshold position of the active spatial falloff field (0..1). */
  falloffRadius: number;
  /** Penumbra softness of the spatial falloff boundary (0..1). */
  falloffSoftness: number;
}

export const OPTICS_FX_DEFAULTS: OpticsFxSettings = {
  ssfrDroplets: 0,
  ssfrGloss: 0.65,
  photonCaustics: 0,
  causticDispersion: 0.45,
  subsurfaceGlow: 0,
  falloffMode: 0,
  falloffRadius: 0.55,
  falloffSoftness: 0.35,
};

/** Whether any real-physics optical pass is active on this frame. */
export function opticsFxOn(s: Partial<OpticsFxSettings>): boolean {
  return (s.ssfrDroplets ?? 0) > 0.001
    || (s.photonCaustics ?? 0) > 0.001
    || (s.subsurfaceGlow ?? 0) > 0.001;
}

/** Clamp a falloff mode index safely into `0 .. FALLOFF_MODES.length - 1`. */
export function falloffModeOf(mode: number | undefined): number {
  return Math.max(0, Math.min(FALLOFF_MODES.length - 1, Math.round(mode ?? 0)));
}
