/**
 * Axial colour: each colour comes to focus at its own depth (PLAN 52-9d).
 *
 * Glass bends blue more than red, so one simple lens has a shorter focal length for blue than for
 * red. The lateral half of that, colours landing at slightly different places toward the corner, is
 * `abbeLateralShift` in lens.ts. This is the other half: colours in focus at different heights over
 * the glass, so a bright spot above the focal plane wears a purple rim (red and blue spread wider than
 * green) and one below it a green rim, in the middle of the frame as well as at its edge.
 *
 * Which glass. A camera lens has not been one piece of glass since the 1840s: it is a crown and a
 * flint cemented so that two colours share a focus, an achromat, and what is left over is the
 * secondary spectrum, about 1/2000 of the focal length. A bare singlet would be 1/V, some
 * thirty-five times more, which is a magnifying glass and not any camera lens on the Lens Type list
 * (the Vintage singlet there is the projector's, which does not go through the camera pass). The
 * figures below are worked from Schott's published dispersion formulas for the textbook pair, N-BK7
 * (V 64.17) with F2 (V 36.37), brought together at the C and F lines: both land 1/2002 of the focal
 * length behind d, the 1/2000 every optics text gives. They are then read at the three colours the
 * picture is made of, the sRGB primaries' dominant wavelengths (611.4, 549.1 and 464.2 nm), against
 * green, because the focus dial is set by eye and the eye focuses on green.
 *
 * Both are positive: green is at the achromat's shortest focus, so red and blue both focus farther
 * from the lens, below the green plane, blue nearly six times as far as red.
 */

/** Focal length in red over green, less one (N-BK7 + F2 achromat, 611.4 nm against 549.1 nm). */
export const AXIAL_RED = 1.94e-4;
/** Focal length in blue over green, less one (464.2 nm against 549.1 nm). */
export const AXIAL_BLUE = 1.11e-3;

/**
 * How far above green's focal plane red and blue focus, in millimetres over the glass (so both are
 * negative: they focus below it).
 *
 * The sensor sits still, so for a colour whose focal length is longer by δf the object distance that
 * is sharp grows by δf·((1 + m)/m)²: from 1/f = 1/so + 1/si at fixed si, δso = δf·(so/f)², and
 * so = f(1 + 1/m). A wide view (small m) therefore spreads the colours over far more depth than a
 * macro one. The picture hardly shows it: the same shift read at the sensor is δf·(1 + m)², and its
 * blur circle δf·(1 + m)/N, so at a given aperture the rim only doubles from a far view to life size.
 *
 * `chromatic` is the Chromatic Aberration dial on the lateral half's own scale: 0.5 is the glass as
 * made, 0 is none, above 0.5 is past real.
 */
export function axialFocusShiftMm(chromatic: number, focalLengthMm: number, magnification: number): [number, number] {
  const m = Math.max(1e-4, magnification);
  const objectSide = ((1 + m) / m) ** 2;
  const k = -2 * Math.max(0, chromatic) * Math.max(1, focalLengthMm) * objectSide;
  return [k * AXIAL_RED, k * AXIAL_BLUE];
}
