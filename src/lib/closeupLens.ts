/**
 * The closeup's depth of field, from the lens instead of a drawn mask (PLAN 38q-2).
 *
 * What was there. In the closeup the plate went soft toward the corners of the
 * frame: `plate/layer0.ts` computes `dof` from the pixel's distance to the
 * middle of the screen (nothing under 0.30 of the frame's height, all of it by
 * about 0.92) and the decode answers with five taps on a cross, averaged as
 * stored dye density before the dye is turned into colour. No lens does that.
 * A lens that is focused on a flat sheet holds the whole sheet sharp, corner to
 * corner, and what goes soft is whatever sits at another DEPTH: here the back
 * plate, which hangs up to 75 mm under the front one (lib/backDepth.ts) while
 * the front one's dye is 2 mm deep at most. The mask softened the wrong thing
 * (the edge of the picture) and left the right thing (the far plate) as sharp
 * as the near one, which is why a closeup of two plates read as one flat print.
 *
 * What this is. The thin lens, the same law the specks' discs are sized by
 * (lib/glint.ts `defocusRadiusPx`, PLAN 47d) and the camera pass's depth of
 * field (`thinLensCocRadiusPx` in lens.ts): a point `dz` off the plane the lens
 * is focused on spreads over a disc whose diameter, measured ON THE PLATE, is
 *
 *     c = |dz| * m / (N * (1 + m))
 *
 * with `m` the magnification (sensor width over the width of plate the frame
 * holds, lens.ts `effectiveMagnification`) and `N` the f-number. The plate is
 * `DISH_METRES` across and fluid uv runs 0 to 1 over it, so the disc's RADIUS
 * in fluid uv is `0.5 * c / DISH_METRES`. That is the form the shader wants and
 * the reason this module does not speak in pixels: a radius in fluid uv is the
 * same disc on a phone, a 4K wall and the 384 px lab, where a radius in pixels
 * would have to be told which.
 *
 * Numbers, to judge a reading by. At closeup zoom 6 the frame holds 22 mm of
 * plate on a 36 mm sensor, so m = 1.62 and m / (1 + m) = 0.62. Macro 1:1 at its
 * f/2.8: a sheet 0.5 mm off focus has a disc 0.11 mm across (0.5% of the
 * frame's width, about five pixels of radius at 1920), and a back plate 7.5 mm
 * down (Back Depth 0.1) has one 1.65 mm across, 7.5% of the frame. A back plate
 * at the full 75 mm is a wash wider than the frame, as it is through a real
 * macro lens.
 *
 * Where each layer is. Heights are measured up from the front plate's floor
 * glass. The front plate's dye is taken as one thin sheet halfway up its 2 mm
 * gap; the back plate's as one sheet `backDz` under that (level with the front
 * at Back Depth 0, where the two are one stack). The lens is focused at
 * `projectorFocus` of the way up the gap, the same Focus the specks use (their
 * `U.projectorFocus`), so one lens has one focal plane: at its default of 0.5
 * the front dye is in focus and stays exactly as sharp as with no lens at all.
 *
 * Which stop. An explicit Lens f-number wins. With none, the Lens Type's own
 * f-number, opened or closed by the closeup's Depth dial exactly as the camera
 * pass's Aperture does to its lens (`lensToCameraUniforms`): 0.5 is the lens as
 * marked, 1 a stop faster, and 0 is no depth of field at all, which is what
 * the dial at 0 has always meant.
 *
 * When it applies. Only with the closeup in, a camera lens picked (Classic and
 * every projector lens keep the old picture, bit for bit: `npm run
 * stillcloseup` lines 4, 4b and 4c still measure the mask there), and the
 * camera pass not already doing a physical depth of field of its own (with the
 * camera pass on and a physical lens it blurs the finished picture by each
 * pixel's height, and two blurs for one lens would count the lens twice).
 *
 * Shortcuts, named, each with its plan item in this PR's log:
 *   - Each layer is one thin sheet. The dye really fills the gap, so its blur
 *     is the mean over depth of the transmittance along each slanted ray; over
 *     2 mm that differs from the sheet by under a pixel at any stop the lenses
 *     have, but it is not the same sum.
 *   - The disc is clamped at `CLOSE_LENS_MAX_CELLS` grid cells and drawn with at
 *     most `CLOSE_LENS_MAX_TAPS` taps. Past that a back plate should keep
 *     widening into a wash; it stops. The honest fix is a prefiltered pyramid of
 *     the layer, as the veiling glare has (PLAN 52-2c).
 */
import { DISH_GAP_METRES, DISH_METRES } from './turntable';
import { effectiveMagnification, resolveLensSpec, type LensSpec, type LensTypeId } from './lens';

/** Under this many grid cells of radius the disc is narrower than the dye's own stored detail: the layer is drawn plain. */
export const CLOSE_LENS_MIN_CELLS = 0.05;
/** The widest disc drawn, in grid cells of radius: where `CLOSE_LENS_MAX_TAPS` taps have thinned to 0.9 of a cell apart, the last spacing at which no cell of the disc goes unread. */
export const CLOSE_LENS_MAX_CELLS = 2.5;
/** The fewest taps a disc is drawn with: four pairs, enough that a narrow disc is round. */
export const CLOSE_LENS_MIN_TAPS = 8;
/** The most taps: each one is a whole decode of the layer, so this is the cost's ceiling. */
export const CLOSE_LENS_MAX_TAPS = 24;
/**
 * How far apart the taps sit, in grid cells, while the ceiling allows it: half a
 * cell, twice across the dye's own stored detail. Measured on the lab's sharp picture
 * (stillcloseup part 5's scene, a disc of 1.06 cells): six taps a cell apart
 * left 22% of the blur's change as error against the whole disc's mean, sixteen
 * half a cell apart 9%.
 */
export const CLOSE_LENS_TAP_CELLS = 0.5;

/** What `closeupLensUniforms` reads. */
export interface CloseupLensInput {
  /** The camera's lens: an id, an own lens's spec, or nothing for Classic. */
  lens?: LensTypeId | Partial<LensSpec>;
  /** Whether the camera pass runs on this frame (it does its own depth of field with a physical lens). */
  cameraOn?: boolean;
  /** How far into the closeup, 0 at the plate to 1 once in: the disc grows with it so the lens eases in. */
  macroAmount: number;
  /** The closeup's zoom (`view.shot.zoom`). */
  zoom: number;
  /** The closeup's Depth dial, 0 to 1 (`macroDepth`). */
  depth?: number;
  /** The explicit Lens f-number, or nothing for the Lens Type's own. */
  fNumber?: number;
  /** Focus, the focal plane's share of the way up the front plate's gap (`projectorFocus`). */
  focus?: number;
  /** The back plate's depth under the front, metres (`backDz(settings.backDepth)`). */
  backDzM: number;
  /** The fluid grid's cells across the plate. */
  grid: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const fin = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * The radius, in fluid uv, of the disc a sheet `dzM` metres off the focal plane
 * spreads over, at magnification `m` and f-number `n`. The thin lens, on the
 * plate: `0.5 * |dz| * m / (n * (1 + m)) / DISH_METRES`.
 */
export function closeupDiscUv(dzM: number, m: number, n: number): number {
  const mag = Math.max(0, fin(m, 0));
  return (0.5 * Math.abs(fin(dzM, 0)) * mag) / (Math.max(0.5, fin(n, 2.8)) * (1 + mag)) / DISH_METRES;
}

/**
 * How many taps a disc of `cells` grid cells of radius is drawn with: its area
 * over the area one tap stands for, between the fewest and the most, and even.
 */
export function closeupDiscTaps(cells: number): number {
  const n = Math.ceil((Math.PI * cells * cells) / (CLOSE_LENS_TAP_CELLS * CLOSE_LENS_TAP_CELLS));
  // Even, because the taps are drawn as pairs across the centre (view.ts).
  return Math.max(CLOSE_LENS_MIN_TAPS, Math.min(CLOSE_LENS_MAX_TAPS, n + (n % 2)));
}

/**
 * The f-number the closeup's lens is at, or 0 when it has no depth of field
 * (the Depth dial at 0 and no explicit stop).
 */
export function closeupStop(spec: Pick<LensSpec, 'fNumber'>, depth: number | undefined, fNumber: number | undefined): number {
  const explicit = fin(fNumber, 0);
  if (explicit > 0) return Math.max(0.5, explicit);
  const d = clamp01(fin(depth, 0.5));
  if (d <= 0.001) return 0;
  return spec.fNumber / Math.max(0.1, 2 * Math.max(0.05, d));
}

/**
 * The plate's `closeLens` uniform, filled in place: the front and the back
 * layer's disc radius in fluid uv, then each one's tap count. All four are 0
 * for a layer that is drawn plain. Returns whether the physical closeup lens is
 * in charge of this frame, which is when the caller takes the old screen-radius
 * mask away (it writes the `macroDepth` uniform as 0): true with a camera lens
 * picked, the closeup in and the camera pass not doing the job, even on a frame
 * where both layers happen to be in focus.
 */
export function closeupLensUniforms(out: Float32Array | number[], input: CloseupLensInput): boolean {
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  const amount = clamp01(fin(input.macroAmount, 0));
  if (amount <= 0 || input.cameraOn) return false;
  const spec = resolveLensSpec(input.lens);
  if (spec.legacy) return false;
  const stop = closeupStop(spec, input.depth, input.fNumber);
  if (stop <= 0) return true;
  const m = effectiveMagnification(spec, input.zoom);
  const grid = Math.max(1, fin(input.grid, 1));
  const focusM = clamp01(fin(input.focus, 0.5)) * DISH_GAP_METRES;
  const frontM = 0.5 * DISH_GAP_METRES;
  const backM = frontM - Math.max(0, fin(input.backDzM, 0));
  for (let layer = 0; layer < 2; layer++) {
    const cells = closeupDiscUv((layer === 0 ? frontM : backM) - focusM, m, stop) * amount * grid;
    if (cells < CLOSE_LENS_MIN_CELLS) continue;
    const drawn = Math.min(CLOSE_LENS_MAX_CELLS, cells);
    out[layer] = drawn / grid;
    out[2 + layer] = closeupDiscTaps(drawn);
  }
  return true;
}
