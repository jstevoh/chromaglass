/**
 * A pour's volume, told to the oil it lands in (PLAN 53-16a; `npm run oilspeckle`).
 *
 * What was reported (2026-12-24): on the Mac app, Splodascope's freshly landed
 * drops came up dotted, a one-cell checkerboard through the drop, and the same
 * dots spread where a drop of water fell on an oil. Measured in the cloud at
 * the app's 512 grid, one step after the opening's drops: oil laid flat and
 * full (mixSplat) read 0.45 and 0.90 on alternate cells.
 *
 * Why. A pour adds liquid to the thin solve as a source (pourVolume): a share
 * s of the column, up to 0.42 at the middle of a drop. The flow that makes
 * carries s of the column out of the cell, and the oil is carried with it as a
 * share of the column (mixAdvectSub), a cut of s/n in each of its n sub-steps,
 * so full oil came out of the step at (1 − s/n)ⁿ, e^−s where they are many
 * (0.67 measured, e^−0.42 is 0.66): the drop's own oil was thinned by its own
 * volume, as if every bottle poured water. A mixture like that is nothing the conservative phase
 * field knows: its sharpening (faceFlux in wgsl/fluid/oil.ts) pushes ¼ of the
 * edge's flux up any difference between two cells against ½ of that
 * difference, so evenly mixed oil settles into a checkerboard of 0.4 or so.
 *
 * So a pour's volume is given the oil of the cell it goes into just before the
 * carry takes it out again, e^s of what the cell holds: a full cell ends the
 * step full, and poured oil needs no more than that. (Given 1 + s, the volume's
 * own share, a drop's middle still read 0.88 and 0.95 on alternate cells: the
 * carry's first sub-step takes its cut of the given oil too.)
 *
 * A drop of anything else on oil does not mix with it either. It parts the oil
 * and sits in the hole. The hole's area is what makes the oil's total come out
 * right: the oil cut from the middle is the oil the volume round it was given,
 *
 *   u = ∫ (e^s − 1) outside the hole,   so   u = 1 − ln(1 + T)/T,
 *
 * u = (r_hole / r)², T the share at the pour's middle (s = T(1 − d²)). Exact on a body wider than
 * the pour, and even over a body's edge (what one side gains there the other
 * loses). A held stream puts down so little a step that its hole is under a
 * cell; it is drawn HOLE_CELLS wide and cut by the share of it that is due, so
 * it opens over the steps as the stream runs (layGarden does the same).
 */

/** The most pours a step hands the mix: past what any look lays in a step (Splodascope's first lays 13). */
export const MIX_POURS_MOST = 64;
/** The narrowest hole a pour cuts, in cells of radius: under it the grid draws nothing. */
export const HOLE_CELLS = 1.5;

/** Set `out` to the hole a pour of anything but oil opens in oil: [its radius (plate units), the share of the oil in it cut]. */
export function pourHole(radius: number, take: number, n: number, out: Float64Array): Float64Array {
  const t = Math.min(1, Math.max(0, take));
  const u = t > 1e-9 ? 1 - Math.log(1 + t) / t : 0;
  const hole = radius * Math.sqrt(u), least = HOLE_CELLS / n;
  out[0] = Math.max(hole, least);
  out[1] = hole >= least ? 1 : (hole / least) ** 2;
  return out;
}

/** Whether a bottle's liquid is oil to the plate: it will not mix with water (the sim's own rule for laying oil). */
export function poursOil(what: object | null | undefined): boolean {
  const { polarity = 0, magnetic = 0 } = (what ?? {}) as { polarity?: number; magnetic?: number };
  return !(magnetic > 0) && polarity < -0.5;
}
