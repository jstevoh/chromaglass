/**
 * How much of its column a pocket of air fills at each point of its disc
 * (PLAN 38h-16g): the chord of the pocket's own shape, as a share
 * of the gap, at a distance `t` from its centre in units of its plan radius.
 *
 * `voidShare` (lib/bubbles.ts) gave every pocket the right total: a ball
 * under the half-gap fills 2R/3ρ of the column over its disc, a pancake its
 * flat middle and the half-round meniscus round it. But the total was then
 * laid evenly over the disc, the same share at the rim as in the middle, and
 * that is a short cylinder standing in the liquid, which no pocket is. A
 * ball is deepest in the middle and nothing at its edge: its chord at t is
 * 2R√(1 − t²) of a gap 2ρ. A pancake touches both glasses out to r − ρ and
 * its meniscus closes the last ρ as a quarter circle. So the solver took
 * liquid and dye evenly from under a ball whose rim has almost none of
 * either to give.
 *
 * Both shapes come from the share alone, so nothing new is packed: a share
 * of 2/3 or less is a ball (R/ρ = 3·share/2), more is a pancake whose
 * ρ/r is the root of `voidShare`'s own law (`chordRim` below). The solver's
 * splat (gpu/wgsl/air.ts) writes this same profile from these same two
 * constants, and `npm run bubblephysics` holds the mean of it over the disc
 * to the share, which is what keeps the air's volume what `voidShare` says.
 */

/**
 * `voidShare`'s pancake in x = ρ/r: share = 1 − CHORD_B·x + CHORD_A·x².
 * From (1 − x)² (the flat middle) + (π/2)·x·(1 − x) + (2/3)·x² (the
 * half-torus, by Pappus), each over the column's πr²·2ρ.
 */
export const CHORD_A = 5 / 3 - Math.PI / 2;
export const CHORD_B = 2 - Math.PI / 2;

/**
 * ρ/r for a pancake that fills `share` of its column: how much of its radius
 * the meniscus takes. 1 at 2/3 (the ball that just touches both glasses),
 * falling to 0 as the share goes to 1 (all flat middle). The smaller root:
 * the other is past 1, a meniscus wider than the pocket.
 */
export function chordRim(share: number): number {
  const s = Math.max(2 / 3, Math.min(1, share));
  const disc = Math.max(0, CHORD_B * CHORD_B - 4 * CHORD_A * (1 - s));
  return Math.max(0, Math.min(1, (CHORD_B - Math.sqrt(disc)) / (2 * CHORD_A)));
}

/**
 * The share of the column that is air at `t` (0 the centre, 1 the rim) of a
 * pocket whose disc averages `share`. Nothing past the rim.
 */
export function airChord(t: number, share: number): number {
  if (!(share > 0) || !(t < 1)) return 0;
  const u = Math.max(0, t);
  // A ball: R/ρ = 3·share/2 of the gap at its middle, down to nothing at its edge.
  if (share <= 2 / 3) return 1.5 * share * Math.sqrt(1 - u * u);
  const x = chordRim(share);
  if (u <= 1 - x) return 1;
  const m = (u - (1 - x)) / x;
  return Math.sqrt(Math.max(0, 1 - m * m));
}
