/**
 * Sticky Films (PLAN 47z-6): how deep the glue between two drops is.
 *
 * A crowd of drops held apart by Film Hold only ever pushed. Nothing pulled
 * them together, so a foam lay as loosely as it was poured. In a real emulsion
 * the two faces of a thin film also attract, and where the pull and the push
 * balance the drops rest: they cling, and flatten against each other. How hard
 * they cling is one measurable angle, the contact angle θ the two faces meet at
 * where the film opens, and the energy of it is 2σ(1 − cos θ) for each length of
 * film (the Young-Dupré relation). The dial is that angle, 0 to 90°: 0 is drops
 * that only push, and past about 50° no soap gives, so the top is past nature.
 *
 * The energy is laid as a well in the film's push (`../wgsl/fluid/filmStick.ts`),
 * so the well's depth is the energy over the well's area.
 */

/** The well's depth in σ per cell for a contact angle of `stick` × 90°: 2(1 − cos θ) over its 3.5-cell area. */
export function filmStickDepth(stick: number | undefined): number {
  const theta = Math.max(0, stick ?? 0) * Math.PI / 2;
  return 2 * (1 - Math.cos(theta)) / 3.5;
}
