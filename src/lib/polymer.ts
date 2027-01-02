/**
 * The elastic liquid behind Physics Lens 2 (PLAN 34a-22-polymer): its
 * measured numbers, and the closed forms the solver and its check are held to.
 *
 * What the liquid is. A dish of soap whose molecules have joined into long
 * threads ("wormlike micelles"), which is the liquid laboratories use when
 * they want to see stress: it pours, it springs back, and between crossed
 * polarizers it lights up in colours where it is pulled. CTAB and sodium
 * salicylate, 75 mM of each in water at 25 C, was measured by Bhardwaj,
 * Miller and Rothstein (J. Rheol. 51, 693, 2007, table I): a plateau modulus
 * of 26.2 Pa and one relaxation time of 2.1 s, so a resting viscosity of
 * 55 Pa s. Its stress-optical coefficient is about -3.5e-7 per pascal
 * (Muto et al., arXiv 2404.17643). Stirred fast enough such a liquid goes
 * turbulent with no inertia at all, from its elasticity alone: Groisman and
 * Steinberg found it in a polymer solution (Nature 405, 53, 2000), Fardin
 * and others in micelles (Phys. Rev. Lett. 104, 178303, 2010).
 *
 * What the solver carries. The threads are described by one symmetric
 * tensor C, their mean square stretch in each direction, which is the
 * identity at rest. The flow carries it, turns it and stretches it, and it
 * forgets at the rate 1/lambda: Giesekus's model (1982), whose one further
 * number, the mobility alpha, says that threads already lined up slide past
 * each other more easily. It is the usual model for micelles and the
 * simplest that shear-thins, which matters here: a linear one (Oldroyd's)
 * would reach a hundred times the stress at a hand's speed, and every colour
 * of the picture would wash into white. Alpha is 0.3: below 0.5 the stress
 * goes on rising with the shear, so the liquid does not split into bands,
 * which a field one layer deep could not show.
 *
 * The stress is G (C - I). Its push on the liquid is the divergence of that,
 * and what the eye sees between polarizers is the difference of its two
 * principal values in the plane of the dish, times the depth.
 *
 * One layer for the whole depth. In a gap of depth h the speed is a
 * parabola and the shear runs from zero in the middle to its most at the
 * glass. C is carried for the layer at h / sqrt(12) from the middle, where
 * the shear is its root mean square, sqrt(12) U / h: for the quadratic
 * stresses, which are the ones that push and the ones that are seen, that
 * layer's value is the depth's mean exactly in the linear model, and close
 * to it in this one.
 */
/** The Lens Type that draws it (lib/physicsLens.ts, PHYSICS_LENS_TYPES). */
export const POLYMER_LENS_TYPE = 2;
/** Plateau modulus, Pa. */
export const POLYMER_MODULUS = 26.2;
/** Relaxation time, seconds. */
export const POLYMER_LAMBDA = 2.1;
/** Giesekus's mobility factor. */
export const POLYMER_ALPHA = 0.3;
/** Stress-optical coefficient, 1/Pa (its size; the sign only says which axis is slow). */
export const POLYMER_STRESS_OPTIC = 3.5e-7;
/** The water the threads are in, Pa s: what is left of the viscosity when they are all lined up. */
export const POLYMER_SOLVENT = 1e-3;
/** The stress field's cells across the dish: about a millimetre each, half the depth of the liquid. */
export const POLYMER_N = 192;
/** Root mean square shear of a parabolic profile, times depth over mean speed. */
export const POLYMER_RMS_SHEAR = Math.sqrt(12);

export interface PolymerShear {
  /** In-plane normal stress difference over G: what the polarizers see. */
  n1: number;
  /** Shear component of C: the drag on the glass, over G. */
  shear: number;
  /** C through the depth. */
  czz: number;
}

/**
 * Giesekus's own solution for steady shear (J. Non-Newt. Fluid Mech. 11, 69,
 * 1982), at the Weissenberg number Wi (shear rate times lambda). Nothing in
 * the app draws from it: it is the answer `npm run polymerstress` holds the
 * solver's field to, worked out without a time step.
 */
export function polymerSteadyShear(wi: number, alpha = POLYMER_ALPHA): PolymerShear {
  if (!(wi > 1e-6)) return { n1: 0, shear: 0, czz: 1 };
  const b = 8 * alpha * (1 - alpha) * wi * wi;
  const chi = Math.sqrt((Math.sqrt(1 + 2 * b) - 1) / b);
  const f = (1 - chi) / (1 + (1 - 2 * alpha) * chi);
  return {
    n1: 2 * f * (1 - alpha * f) / (alpha * (1 - f)) - f,
    shear: wi * (1 - f) ** 2 / (1 + (1 - 2 * alpha) * f),
    czz: 1 - f,
  };
}

/** Retardance in nanometres of a layer `depth` metres deep whose in-plane stretch differs by `n1`. */
export const polymerRetardance = (n1: number, depth: number) => POLYMER_STRESS_OPTIC * POLYMER_MODULUS * n1 * depth * 1e9;
