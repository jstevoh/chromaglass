/**
 * Real-physics GPU Living Matter settings & helpers (PLAN 34a-21):
 *   1. 65,536 GPU Lagrangian Particle Tracers with RK2 advection and Jeffery-orbit mica glint.
 *   2. 32,768 GPU Physarum polycephalum chemotaxis agents (Jones 2010) on fluid currents.
 *   3. 32,768 GPU Diffusion-Limited Aggregation (Witten–Sander) fractal crystal walkers.
 *
 * Kept beside `src/types.ts` (which sits near its 100 KB ceiling) and imported cleanly by
 * both `types.ts` and `engine/frame/draw.ts`. Zero GPU or DOM dependencies.
 */

export interface LivingMatterSettings {
  /** 0..1: 65,536 GPU Lagrangian RK2 particle tracers with zero Eulerian numerical diffusion. */
  particleTracers?: number;
  /** 0..1: Jeffery-orbit shear-aligned mica/pigment platelet specular shimmer on tracers. */
  tracerShimmer?: number;
  /** 0..1: 32,768 GPU Physarum polycephalum 3-sensor chemotaxis vascular slime network. */
  physarum?: number;
  /** 0..1: Physarum chemoattractant sensor reach (short tight mesh → wide branching veins). */
  physarumSense?: number;
  /** 0..1: 32,768 GPU Diffusion-Limited Aggregation (DLA) fractal crystal growth & shear fracture. */
  dlaGrowth?: number;
  /** 0..1: DLA sticking probability (low = dense coral frost clusters, high = sharp fractal dendrites). */
  dlaBranching?: number;
}

export const LIVING_MATTER_DEFAULTS: Required<LivingMatterSettings> = {
  particleTracers: 0,
  tracerShimmer: 0.5,
  physarum: 0,
  physarumSense: 0.5,
  dlaGrowth: 0,
  dlaBranching: 0.5,
};

/** True when any GPU Living Matter solver is active above threshold. */
export function livingMatterOn(s: Partial<LivingMatterSettings>): boolean {
  return (
    (s.particleTracers ?? 0) > 0.001 ||
    (s.physarum ?? 0) > 0.001 ||
    (s.dlaGrowth ?? 0) > 0.001
  );
}
