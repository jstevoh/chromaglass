/**
 * The back plate as a second layer of the same scene, lying deeper under
 * the same lamp (PLAN 47b-11): its depth, and when the plate can draw it.
 *
 * What was asked. The owner's macro films of soap foam (Cosmodernism's,
 * 2026-11-28) have layers ours lack: through every black cell of the sharp
 * foam on top, the next foam down shows as a softer net of glowing borders.
 * That is a foam a cell deep seen through a lens focused on its top layer,
 * and nothing about it is a filter: the deeper borders bend the ring's light
 * into the lens exactly as the top ones do, and the lens draws them soft
 * because they lie off the plane it is focused on.
 *
 * Why the two lights add. Under Dark Field (wgsl/plateDarkField.ts) the lamp
 * is a ring outside the lens's cone, so a level column sends all of it past
 * the lens and only light some surface bends reaches the wall. Through two
 * layers the ring's light meets the deep layer first: where a border there
 * bends it into the cone it carries on through the top layer's level cell
 * and reaches the wall; where the deep layer is level it carries on outside
 * the cone, and only a border in the top layer can turn it in. So each
 * layer's bent light reaches the wall by its own path, and the wall is the
 * sum of the two (the back's through the top's dye, which a clear foam does
 * not have). Under the bulb (bright field) the two would be filters on one
 * beam, which multiply, and a defocus of the back's filter would have to be
 * worked out before the top's multiplies it: one pass cannot do that, so the
 * depth is drawn only while the ring is lit (PLAN 47b-11c is the bulb's half).
 * Where a top border lies over a back one the back's light is bent again by
 * the top's slope and mostly lost; the sum keeps it. That is named, not
 * hidden: those pixels are already the brightest on the wall (the top
 * border's own light), and PLAN 47b-11b is the pass that would take it out.
 *
 * The depth's law is the projector's own lens (lib/projectorFocus.ts, PLAN
 * 51b): a point Δz off the plane in focus spreads into the lamp's image, a
 * bar Δz × pupil / lens height across, uniform, in linear light. That is the
 * same law the Focus knobs use, so the two meet: the back layer lies Δz
 * below the front, and racking projector A's head down by Δz (Focus A,
 * Down) brings the back layer sharp and sends the front soft by the same
 * amount, which is the rack between layers Liquid Light Lab's players ride.
 *
 * How deep. A foam's next layer down lies about a cell below the top one;
 * on the overhead's stage that is a dish stacked under another, a few
 * centimetres at most. The dial is the rack's real range (RACK_M, 75 mm),
 * which blurs 2.3% of the frame along the lamp's bar, a foam border's own
 * width: past that the back foam would be one glow, not a foam.
 */

import { LENS_HEIGHT_M, PUPIL_LONG_M, PUPIL_SHORT_M, RACK_M, STAGE_M, focusDz } from './projectorFocus';

/** The dial's end: the back layer this far below the front, metres. */
export const BACK_DEPTH_M = RACK_M;

const finite = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The dial (0 to 1) to the back layer's depth below the front, metres. */
export const backDz = (v: number | undefined): number => Math.min(1, Math.max(0, finite(v, 0))) * BACK_DEPTH_M;

/**
 * Where the back plate is a deeper layer of one beam whose light adds: Dark
 * Field up, two plates on a lamp ground, laid by its own blend (the Blend
 * Mode, not a mixer row's), and not two projectors (those add already, each
 * through its own lens). The shader's branch is the same test (U.backRing).
 */
export function backRingOn(s: { darkField?: number }, plates: number, lampGround: number, two: boolean, ownBlend: boolean): boolean {
  return !two && plates > 1 && lampGround > 0.001 && finite(s.darkField, 0) > 0.001 && ownBlend;
}

/**
 * The back layer's distance from the plane in focus, metres, when it lies
 * `depth` below the front and projector A's head is racked by `knobA`
 * (Focus A: up is positive, the plane in focus rising with the head; down
 * lowers it toward the back layer). Down by the depth brings it sharp.
 */
export function backFocusDz(knobA: number | undefined, depth: number): number {
  const k = finite(knobA, 0);
  const up = Math.sign(k) * focusDz(k);
  return Math.abs(up + depth);
}

/**
 * The back layer's box in B's half of focusBoxPx's array (B's x and y half-
 * widths, pixels), for a frame `longPx` on its long side seen at `zoom`, as
 * focusBoxPx works out a projector's. While a focus dissolve racks A out
 * (`rackA`, focusBoxPx's A distance this frame), the back goes no sharper
 * than the dissolve has the lens: the rack moves the plane, and a layer
 * already further off than the dissolve reaches keeps its own distance.
 */
export function backBoxPx(out: Float32Array | number[], knobA: number | undefined, depthDial: number | undefined, longPx: number, zoom: number, rackA = 0): void {
  const scale = 0.5 * longPx * Math.max(1, finite(zoom, 1)) / LENS_HEIGHT_M / STAGE_M;
  const dz = Math.max(backFocusDz(knobA, backDz(depthDial)), rackA);
  out[2] = dz * PUPIL_LONG_M * scale; out[3] = dz * PUPIL_SHORT_M * scale;
}
