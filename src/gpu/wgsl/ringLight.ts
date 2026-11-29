/**
 * The ring light round a macro lens, reflected in the ferrofluid's domes
 * (PLAN 9e-2).
 *
 * What was wrong. The white point the plate draws on each dome (plate.ts, the
 * film's domes, after the key's glint) was full wherever the surface's lean
 * (the slope of the liquid's height, in capillary lengths over capillary
 * lengths) was under 0.1, and faded out by 0.35: the reflection of an overhead
 * light about 75° across. At the liquid's real onset (9t-2 + 38k-7) the domes
 * are bumps along the ridges of a heap, and a light that size lit every crest
 * from end to end: 17.1% of the pixels over ferrofluid past one and a half
 * times full drew past 182 of 255 in the cloud lab (`npm run spikes`, line
 * 3b), silver ridges, where the references (Chemical Bouillon's Magnetic Pattern, Colored
 * I and II) are black ridges with a fine line along each crest and a point on
 * each peak.
 *
 * The light in those photographs is the one a macro photographer puts on a
 * gloss: a ring of LEDs round the lens, about 12 cm across, at about 30 cm.
 * Its inner edge is the lens barrel, about 6.5 cm across, black. Seen from
 * the liquid it is an annulus of directions round the lens's axis, between
 * atan(3.25 / 30) = 6.2° and atan(6 / 30) = 11.3° off it. The ferrofluid sits
 * under water (the dish's), so each direction is bent toward the normal at
 * the water's flat top: sin θw = sin θ / 1.333, 4.6° and 8.5°. A surface
 * sends that light back up the lens's axis when its normal is tipped half
 * that from vertical (the mirror law), 2.3° and 4.2°, which is a lean of
 * tan(2.3°) = 0.040 to tan(4.2°) = 0.074. Inside 0.040 the surface reflects
 * the lens itself, and is black: a mirror held flat under a ring light shows
 * the camera, not the light. So a round top under it is a tiny ring, and a
 * long crest two lines with a dark one between, which on the plate's pixels
 * is a point and a line.
 *
 * The plate cannot see a ring 0.0009 of the plate across (0.15 capillary
 * lengths at a dome's curvature) at the pixel it falls in, and a test of the
 * pixel's one lean against the annulus would light a dome only if a sample
 * happened to land on it. So the pixel is taken as what it is: a little
 * patch of surface whose normals spread over a disc in lean space, centred on
 * the lean at the pixel, its radius half the change of lean across the pixel
 * (the curvature times the pixel's width, in capillary lengths). The light
 * the pixel sends to the camera is the share of that disc that lands on the
 * annulus: the overlap of two circles, taken for the ring's outer edge and
 * its inner one and subtracted, which is the projector's pupil overlap
 * (`pupilPass`, lampField.ts) and the dark field's ring (plateDarkField.ts)
 * over again. A pixel that is wholly ring is full; a flat pixel with every
 * normal on the lens is black; a dome's top whose normals spread past the
 * ring sees part of it.
 *
 * Brightness. The ring's radiance is far above the dye's and the room's, and
 * a black gloss under water reflects only 0.45% of it (ferroDrop.ts,
 * N_FERRO / N_WATER), so the point is drawn as the photographs draw it, flat
 * white where it clips: RING_EXPOSURE is how far past the ring's share a
 * pixel clips, so a dome whose pixel holds more than 1 / RING_EXPOSURE of the
 * ring reads at the same 0.9 the old top light did. That is the same opening
 * up the dark field takes for its ring (DARK_EXPOSURE), for the same reason.
 *
 * Where it is drawn (moved here from plate.ts with the light). Only on a
 * curved top: on the flat top of a mound the magnet gathers (or a pool
 * deeper than full) the slope runs out everywhere, and the sky-sized light
 * drew the whole top white; the ring reflects the lens there (black), but a
 * top tipped evenly by a lean inside the ring would still light all over,
 * where a real camera's rays, spreading across it, would see a band. A dome
 * 1.5 l_c high and 2.5 across the base has a curvature of about 0.5; the
 * light comes in from 0.05 and is full by 0.2. And lit from a half of full
 * above the pool, fully by 1.2: the film's domes stand 1.5 to 3.2 times full
 * under the hand's Magnet (the spikes check's pool), and drawn from 1 to 2.5
 * above it, as for the lab's taller domes, the dot reached a third of its
 * light on the tallest and none on half of them.
 *
 * Shortcuts, named: the camera is taken as looking straight down at every
 * point (the frame is a few centimetres at 30 cm, so the view tilts under
 * 3° at its corners, less than the ring's width); the curvature is the
 * Laplacian of the height, which is the larger curvature across a ridge and
 * twice a round dome's, so a dome's spread is taken a little wide; the ring
 * is uniformly bright across its width.
 */

import { SPIKE_PITCH } from './spikes';

/** The ring light, in centimetres: its LEDs' outer diameter, the lens barrel inside it, and how far it is from the liquid. */
export const RING_OUTER_CM = 12;
export const RING_INNER_CM = 6.5;
export const RING_DISTANCE_CM = 30;
/** Water's index, which the ring's light crosses at the dish's flat top. */
export const RING_N_WATER = 1.333;

/** The lean (slope of the height, in capillary lengths) at which a surface reflects a ring of `diameterCm` up the lens's axis. */
export function ringLean(diameterCm: number): number {
  const inAir = Math.atan(diameterCm / 2 / RING_DISTANCE_CM);
  const inWater = Math.asin(Math.sin(inAir) / RING_N_WATER);
  return Math.tan(inWater / 2);
}

export const RING_LEAN_IN = ringLean(RING_INNER_CM);
export const RING_LEAN_OUT = ringLean(RING_OUTER_CM);
/** How far past the ring's share of a pixel's normals the point clips (see above). */
export const RING_EXPOSURE = 2.5;

/**
 * The CPU's twin of the shader's `ringLit`, for the check (scripts/ringlight.mjs):
 * the light a pixel sends the camera from the ring, 0 to 1, for the lean at
 * its centre and the spread of its normals round it (both in lean units).
 * `pupilPass` is lampField.ts's circle overlap.
 */
export function ringLit(lean: number, spread: number, pupilPass: (d: number, r: number) => number): number {
  const s = Math.max(spread, 1e-3);
  const share = pupilPass(lean / RING_LEAN_OUT, s / RING_LEAN_OUT) - pupilPass(lean / RING_LEAN_IN, s / RING_LEAN_IN);
  return Math.min(1, Math.max(0, share) * RING_EXPOSURE);
}

const f = (v: number) => v.toFixed(6);
/** Capillary lengths per plate unit: SPIKE_PITCH is 2π of them. */
const LC_PER_PLATE = 2 * Math.PI / SPIKE_PITCH;

/*
  The shader's side, built into the display after LAMP_FIELD_WGSL, whose
  three-channel pupilPass it uses: .x the share of the pixel's normals inside
  the ring's outer edge, .y inside its inner edge (.z unused). ringTop is the
  dome's whole top light, 0 to 1: the lean (vec2, in l_c over l_c), the
  layer's curvature (in l_c), how far the cell stands past full, and the
  pixel's width in plate units.
*/
export const RING_LIGHT_WGSL = /* wgsl */ `
fn ringLit(lean: f32, spread: f32) -> f32 {
  let s = max(spread, 1e-3);
  let p = pupilPass(vec3f(lean / ${f(RING_LEAN_OUT)}, lean / ${f(RING_LEAN_IN)}, 0.0),
                    vec3f(s / ${f(RING_LEAN_OUT)}, s / ${f(RING_LEAN_IN)}, 1.0));
  return clamp((p.x - p.y) * ${f(RING_EXPOSURE)}, 0.0, 1.0);
}

fn ringTop(lean: vec2f, curv: f32, rise: f32, pixel: f32) -> f32 {
  let spread = 0.5 * abs(curv) * pixel * ${f(LC_PER_PLATE)};
  return ringLit(length(lean), spread) * smoothstep(0.5, 1.2, rise) * smoothstep(0.05, 0.2, curv);
}
`;
