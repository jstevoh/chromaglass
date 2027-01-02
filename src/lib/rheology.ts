/**
 * A liquid that thins the faster it is sheared (PLAN 53-17, from 48u).
 *
 * What was there. Every liquid on the plate was Newtonian: one viscosity a
 * cell, whatever the flow did to it. Water, glycerine and mineral oil are
 * like that. The liquids a light show is actually made of often are not:
 * a paint, a polymer ink, a gum or starch thickener is a tangle of long
 * chains or a crowd of particles in a thin solvent, thick while it rests
 * because the tangle resists, and thinner the faster it is sheared because
 * the flow combs the chains out along itself. Stirred, it runs like its
 * solvent; left alone, it stands. That is why paint stays on a brush and
 * still spreads under it.
 *
 * The law is Carreau's (1972), the standard one for such liquids because it
 * has both ends a real liquid has, where a bare power law has neither:
 *
 *   μ(γ̇) = μ_∞ + (μ_0 − μ_∞) · (1 + (λ γ̇)²)^((n − 1) / 2)
 *
 *   γ̇    the shear rate, 1/s
 *   μ_0  the viscosity at rest: the plate's own, the look's Thickness
 *   μ_∞  the viscosity it cannot thin below: its solvent's, here water's
 *   λ    the liquid's time, s: it starts to thin where λ γ̇ passes 1
 *   n    the index: 1 is Newtonian, and the slope of the thinning on a
 *        log-log plot is n − 1
 *
 * Between two glasses the flow is Poiseuille's, and the rate that matters
 * is the one at the walls, where the drag is made: for a mean speed U in a
 * gap h a Newtonian profile shears at 6U/h there. The plate takes that one
 * rate for the cell (SHEAR_WALL). It is the closure of Kondic, Shelley and
 * Palffy-Muhoray's Darcy law for such liquids (Phys. Rev. Lett. 80, 1998):
 * the viscosity in u = −h²/(12 μ) ∇p read at a rate set by |u|/h. The exact
 * mobility is an integral of the law across the gap with no closed form; a
 * thinning liquid's profile is blunter than a parabola and its wall rate a
 * little higher than 6U/h (for a power law, (4n + 2)/n · U/h), so this
 * closure thins a little less than the integral would. PLAN 53-17a is the
 * integral, as a table.
 *
 * What it does to a show (Lindner, Bonn and Meunier, Phys. Fluids 12, 2000):
 * where a finger of thin liquid pushes into a thinning one, the liquid
 * ahead of the tip is sheared most and so is thinnest there, the tip runs
 * on where it is already fastest, and the finger comes out narrower than
 * Saffman and Taylor's half a channel, and sheds side branches.
 */

/**
 * Carreau's time λ, in seconds. A tenth of a second, inside what is measured
 * for real ones (a few hundredths for a latex house paint, seconds for a
 * few-tenths-of-a-percent xanthan gum, the food thickener Lindner's fingers
 * were made in): the liquid starts to thin near 10 /s, which between glasses
 * 2 mm apart is a flow of 3 mm a second. The first try was one second, and
 * it left no plate to speak of: a pool sinking under the gentlest Rain Drip
 * the lab has moves 7 mm a second, 21 /s at the wall, so every cell that
 * moved at all was already far down the power law and the dial only made
 * the whole plate runnier (that pool, 4.1 times as fast at half the dial).
 * At a tenth, a slow drift stays as thick as the look's Thickness says and
 * a pour or a finger's tip thins, and that difference between the two is
 * what narrows a finger.
 */
export const SHEAR_TIME_S = 0.1;

/**
 * The index n with the dial at its top. Paints and inks run 0.3 to 0.7,
 * strong gums 0.2; a tenth is past any of them, and still above 0, where
 * the Darcy law stops having one answer (the stress u·μ(u) must rise with
 * u, and it rises as uⁿ).
 */
export const SHEAR_INDEX_LEAST = 0.1;

/** The wall's shear rate under a Poiseuille profile, in mean speeds per gap: 6U/h. */
export const SHEAR_WALL = 6;

/**
 * How long a cell's thinning takes to follow its flow, in seconds.
 *
 * The viscosity a step uses is read from the flow of the step before
 * (lagged), because the step's own flow is what the viscosity decides.
 * For a steady push that walk closes by itself: u ∝ 1/μ and μ ∝ u^(n−1)
 * give u_next ∝ u^(1−n), a slope under 1 for any n above 0, so each step
 * lands nearer and on the same side. What it does not survive unhelped is
 * one step's jolt (a hand's poke, a kick): the cell reads as fully thinned
 * for exactly one step after a spike it did not flow through. So the
 * thinning is also eased toward its target over this time (damped), three
 * steps at sixty a second, the same whatever the step is. A real tangle
 * takes about its own λ to comb out and to tangle again (thixotropy), far
 * longer than this: PLAN 53-17b is that memory, with its own dial.
 */
export const SHEAR_SETTLE_S = 0.05;

/** The Carreau index for the Shear Thinning dial: 1 (Newtonian) at 0, SHEAR_INDEX_LEAST at 1. */
export function carreauIndex(dial: number): number {
  const d = Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
  return 1 - (1 - SHEAR_INDEX_LEAST) * d;
}

/**
 * Carreau's law as a share of the viscosity at rest: μ(γ̇)/μ_0, for `rate`
 * γ̇ in 1/s, index `n`, and `floor` μ_∞/μ_0. Written as 1 less what the
 * shear took, so n = 1 is 1 exactly, not 1 to rounding.
 */
export function carreau(rate: number, n: number, floor: number): number {
  const f = Math.max(0, Math.min(1, floor));
  return 1 - (1 - f) * (1 - Math.pow(1 + (SHEAR_TIME_S * rate) ** 2, (n - 1) / 2));
}

/**
 * Carreau's exponent (n − 1)/2 for a poured liquid's own index `n` (PLAN
 * 37x-12a): 0 at n = 1 (Newtonian), clamped down to SHEAR_INDEX_LEAST.
 */
export function indexPower(n: number): number {
  const c = Number.isFinite(n) ? Math.max(SHEAR_INDEX_LEAST, Math.min(1, n)) : 1;
  return (c - 1) / 2;
}

/**
 * What hsPrep needs of the dial (src/gpu/wgsl/thinShear.ts): the law's
 * exponent (n − 1)/2, 0 with the dial off, which is what the kernel tests.
 */
export function shearPower(dial: number): number {
  return (carreauIndex(dial) - 1) / 2;
}

/**
 * λ times the wall rate per unit of the solver's own velocity over gap,
 * times a second: the kernel divides by the step's seconds and the cell's
 * gap to have λγ̇. A solver velocity is `disp` dish widths a step, the gap
 * is `gapMetres` a gap unit. Two functions and not one pair, since the
 * solver asks every step and a pair would be one more object in the frame.
 */
export function shearScale(dishMetres: number, disp: number, gapMetres: number): number {
  return SHEAR_TIME_S * SHEAR_WALL * dishMetres * disp / gapMetres;
}

/*
  Two-way solver coupling for discontinuous shear thickening and odd/Hall
  viscosity (PLAN 34a-15).

  1. Discontinuous Shear Thickening (Wyart & Cates, PRL 112, 2014): dense
     suspensions like cornstarch-in-water (Oobleck) stay runny under gentle
     drift and lock into a frictional solid once wall shear exceeds a
     critical rate γ̇_c. In the thin gap's dimensionless rate λ γ̇ (with
     λ = SHEAR_TIME_S = 0.1 s), JAM_RATE_CRIT = 2.6 sets γ̇_c = 26 /s —
     matching dense cornstarch suspensions — so gentle drift stays fluid
     while a brisk press, kick, or fast stream crosses the jamming knee
     across high-shear lobes. The steep frictional contact fraction
     f_jam = r⁶ / (1 + r⁶) (r = λ γ̇ / JAM_RATE_CRIT) scales the cell's drag
     k·Δt by 1 + jamGain · f_jam up to (1 + JAM_MAX_GAIN) = 221×, shrinking
     local mobility c = 1 / (1 + k·Δt) so the elliptic pressure solve routes
     surrounding flow around the jammed solid plug.

  2. Odd / Hall Viscosity (Avron, J. Stat. Phys. 92, 1998; Banerjee et al.,
     Nat. Commun. 8, 2017): a chiral active fluid of spinning constituents
     breaks parity without adding dissipation, contributing a perpendicular
     momentum stress ν_o ∇² u⊥ and a divergence-free Darcy–Hall transverse
     pressure flux q_Hall = α_H ∇⊥(M p) in Hele-Shaw flow. ODD_VISC_MAX =
     1.65 gives a Hall ratio α_H = ν_o / ν_e up to ±1.65 (±59° spiral
     deflection of radial squeeze flow, flipping handedness with sign).
*/

/** Dimensionless λ γ̇ jamming threshold (γ̇_c = 26 /s at λ = 0.1 s). */
export const JAM_RATE_CRIT = 2.6;

/** Peak Wyart–Cates drag gain at full Shear Thickening dial (221× peak drag). */
export const JAM_MAX_GAIN = 220;

/** Peak dimensionless Darcy–Hall ratio α_H = ν_o / ν_e at ±1 Odd Viscosity dial. */
export const ODD_VISC_MAX = 1.65;

/** Wyart–Cates jamming gain packed into `shearLaw.z`: 0 at dial 0, quadratic up to JAM_MAX_GAIN. */
export function jamGain(dial: number): number {
  const d = Number.isFinite(dial) ? Math.max(0, Math.min(1, dial)) : 0;
  return d > 0 ? JAM_MAX_GAIN * d * d : 0;
}

/** Signed Darcy–Hall odd viscosity coefficient packed into `shearLaw.w`: 0 at dial 0, linear to ±ODD_VISC_MAX. */
export function oddViscCoeff(dial: number): number {
  const d = Number.isFinite(dial) ? Math.max(-1, Math.min(1, dial)) : 0;
  return Math.abs(d) > 1e-5 ? ODD_VISC_MAX * d : 0;
}
