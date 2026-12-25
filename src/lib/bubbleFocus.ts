/**
 * Bubble Focus: how far from the bubbles' own plane the projector is focused.
 *
 * An air bubble in a liquid is a strong diverging lens. Focused dead on it, a
 * projector shows a clean window with a dark ring, because the ring's light
 * lands exactly where it left. Focus a millimetre or two to either side and
 * that light lands somewhere else: on the lamp's side it gathers into a hard
 * bright line inside the rim, on the wall's side it spreads out through the
 * dark ring and past it. That is the only thing this dial turns.
 *
 * Two real quantities, and nothing else:
 *  - the focus distance, up to FAR_METRES each way at the dial's ends;
 *  - the projector lens's aperture. A real one (NA 0.25) loses every ray a
 *    bubble bends past 14 degrees, which is most of the ring, so the brightest
 *    rims cannot reach the wall at all. Up to half the dial the lens is the
 *    real one; past it the aperture opens to 0.95, a lens no projector has,
 *    and the whole rim's light arrives. That half is the "past real" half.
 *
 * At 0 with the projector in focus the plate is byte for byte the picture it
 * was before the dial existed.
 */


const finite = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The focus shift at the dial's ends, in metres: twice the plate's gap. */
export const FAR_METRES = 0.004;
/** The dial past which the lens opens beyond a real one. */
export const REAL_DIAL = 0.5;
/** The projector's real aperture (wgsl/caustic.ts PROJECTOR_NA) and the widest the dial reaches. */
export const REAL_NA = 0.25;
export const WIDE_NA = 0.95;
/**
 * Racking the projector moves its focus by up to 14 cm, where a bubble's light
 * is spread over the whole plate and the frame's own focus blur
 * (lib/projectorFocus.ts) is already the picture. A bubble's throw levels off
 * here instead, so a racked bubble keeps a shape. A stated shortcut.
 */
export const MOST_METRES = 0.008;

/** The dial, -1 to 1, 0 when unset. */
export const bubbleFocusOf = (v: number | undefined): number => Math.max(-1, Math.min(1, finite(v, 0)));

/** The lens's aperture at the dial. */
export function bubbleNa(dial: number | undefined): number {
  const past = Math.max(0, Math.abs(bubbleFocusOf(dial)) - REAL_DIAL) / (1 - REAL_DIAL);
  return REAL_NA + (WIDE_NA - REAL_NA) * past;
}

/** How far past the bubbles the projector is focused, in metres, with the projector's own rack added: positive toward the wall. */
export function bubbleThrow(dial: number | undefined, rackMetres: number): number {
  const d = bubbleFocusOf(dial) * FAR_METRES + finite(rackMetres, 0);
  return d === 0 ? 0 : MOST_METRES * Math.tanh(d / MOST_METRES);
}
