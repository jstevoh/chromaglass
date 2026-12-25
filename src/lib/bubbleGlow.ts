/**
 * Bubble Glow: how far past the bubbles the projector is focused, and how much
 * of their bent light its lens takes in.
 *
 * An air bubble in a liquid is a strong diverging lens. Focused dead on it, a
 * projector shows a clean window with a dark ring, because the ring's light
 * lands exactly where it left. Focus a millimetre or two past it, toward the
 * wall, and that light has spread by the time it is in focus: it fills the dark
 * ring and lands on the dye outside as a rim and a glow.
 *
 * Two real quantities, and nothing else:
 *  - the focus distance, up to FAR_METRES at the dial's end;
 *  - the projector lens's aperture. A real one (NA 0.25) loses every ray a
 *    bubble bends past 14 degrees, which is most of the ring, so the brightest
 *    rims cannot reach the wall at all. Up to half the dial the lens is the
 *    real one; past it the aperture opens to 0.95, a lens no projector has,
 *    and the whole rim's light arrives. That half is the "past real" half.
 *
 * The dial only goes toward the wall. The lamp's side was built and looked at
 * first: there the light gathers inside the window, which is already the
 * brightest thing on the plate, so it showed nothing at half the dial. Projector
 * Focus still racks a bubble to both sides.
 *
 * At 0 with the projector in focus the plate is byte for byte the picture it
 * was before the dial existed.
 */

/** The setting itself, kept here so its reasons sit beside it (types.ts is at its size limit). */
export interface BubbleGlowSettings {
  /**
   * Bubble Glow (PLAN 38h-16ap), 0 to 1, 0 as it was: how many millimetres past
   * the liquid the lens is focused as the bubbles see it, so the light each rim
   * bends fills its dark ring and lands on the dye outside as a rim and a glow.
   * Real for the first half; past it the lens also opens wider than any
   * projector's.
   */
  bubbleGlow?: number;
}

export const BUBBLE_GLOW_DEFAULTS = { bubbleGlow: 0 } satisfies BubbleGlowSettings;

const finite = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The focus shift at the dial's end, in metres: twice the plate's gap. */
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

/** The dial, 0 to 1, 0 when unset. */
export const bubbleGlowOf = (v: number | undefined): number => Math.max(0, Math.min(1, finite(v, 0)));

/** The lens's aperture at the dial. */
export function bubbleNa(dial: number | undefined): number {
  const past = Math.max(0, bubbleGlowOf(dial) - REAL_DIAL) / (1 - REAL_DIAL);
  return REAL_NA + (WIDE_NA - REAL_NA) * past;
}

/** How far past the bubbles the projector is focused, in metres, with the projector's own rack added: positive toward the wall. */
export function bubbleThrow(dial: number | undefined, rackMetres: number): number {
  const d = bubbleGlowOf(dial) * FAR_METRES + finite(rackMetres, 0);
  return d === 0 ? 0 : MOST_METRES * Math.tanh(d / MOST_METRES);
}
