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
 * And one stated shortcut: a bubble narrower than the gap, a ball with liquid
 * over and under it, takes only a share of the focus distance, the fourth power
 * of its radius in half gaps (wgsl/bubbleCaustic.ts). A real projector has one
 * focal plane for every bubble on the glass. But a throw of two millimetres is
 * the whole width of a ball under a millimetre, so nearly all its light left its
 * own disc and the smallest bubbles stood as dark specks, a third as bright as
 * the liquid round them, which is what the dial was meant to get rid of. A
 * bubble that touches both glasses still gets the whole throw. Most of what was
 * missing in those specks has since been found: the light that comes in from
 * round a small ball at that focus (wgsl/bubbleShade.ts, 38h-16cu), which is drawn
 * at the true distance for every size. With it the shortcut leaves a ball
 * up to 0.1 too bright, bunched in its middle, and taking it out is PLAN 38h-16cw.
 *
 * The dial only goes toward the wall. The lamp's side was built and looked at
 * first: there the light gathers inside the window, which is already the
 * brightest thing on the plate, so it showed nothing at half the dial. Projector
 * Focus still racks a bubble to both sides.
 *
 * The setting itself (`bubbleGlow`) is declared with the other bubble dials, in
 * `bubbleDials.ts`.
 *
 * At 0 with the projector in focus the plate is byte for byte the picture it
 * was before the dial existed.
 */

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
