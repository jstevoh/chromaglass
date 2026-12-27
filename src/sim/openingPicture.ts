/**
 * A look's opening picture, set down a little differently each time (PLAN 59-55).
 *
 * What was asked. The owner, 2026-12-24: "can we add some randomness and range
 * into each of the intro images for each look on the presets. You should be
 * able to always use the same image but also have it vary at startup so it
 * stays fresh."
 *
 * What was there. A look's opening is written in `FluidSimulation.layLook` as
 * blobs of dye at places typed into the code: Fillmore Wash's three pools sit
 * at the same three offsets from the middle, Roy's shapes at the same
 * fractions of the plate, a look with areas at its areas. The show's seed
 * (lib/rng.ts, a new one each time the page loads) already moves what the
 * code draws by dice: the dish's angle on a look without areas, the scatter of
 * small drops, which of a look's dyes are out. It cannot move a place that is
 * a number in the source, so the composition was the same every night: the
 * same pools the same distance apart, only turned.
 *
 * What this does. Every blob a lay puts down goes through one map of the
 * plate, drawn once per lay from a stream of its own, and the map is smooth,
 * so the picture is moved the way a hand sets a slide down slightly off, not
 * shaken blob by blob:
 *
 *   slide   the whole picture a little off centre,
 *   zoom    a little larger or smaller about the middle,
 *   bend    a slow wave across the plate, about one cycle wide, so pools move
 *           relative to each other while a line of drops stays a line,
 *   swell   pools a little bigger in one part of the plate, smaller in another.
 *
 * Why a smooth map and not a nudge per blob: many looks draw a line, an arm or
 * a ring as a chain of hundreds of small blobs (Galaxy's arms, Roy's strokes,
 * Aurora's bands). Moving each on its own dice roughens the line into grain,
 * and the looks were judged on those lines. Under a map with a wavelength of
 * the plate, neighbours move together.
 *
 * Why not a mirror or a turn. The dish's angle is already drawn each night for
 * a look without areas (lib/plateAreas.ts `layAngle`). A mirror would have to
 * flip the stirs a lay sets beside its dye (Galaxy's spin, Lace Run's bands)
 * and those are written straight to the velocity field, not through here.
 *
 * A look with areas keeps its places. Its areas are where the music acts and
 * where its liquids are poured (lib/plateAreas.ts), and its words name them
 * ("the acid well on the left"), so such a look is not slid or zoomed, and its
 * bend is sized from its own smallest area: AREA_SHARE of that radius each
 * way at the full dial, and never more than AREA_BEND of the plate. Measured
 * with one bend for all of them (0.03 of the plate), Jellyfish Bloom kept
 * 0.49 of its dye on its areas and Cell Bloom 0.78: their areas are the
 * smallest (0.05 and 0.07 of the plate), and a bell moved by half its own
 * width is off the place the music plays it. Sized this way every look
 * keeps `npm run opening`'s (d).
 *
 * The dye a blob carries is divided by how much it was widened, not by the
 * square: its peak falls as it spreads and its mass rises, each by the same
 * factor, so neither the brightest point nor the dish's fill moves by more
 * than SWELL x ZOOM at the full dial (`npm run opening` prints both).
 *
 * At 0 nothing is drawn and `splat` is the lay's old blob to the cell, which
 * `npm run opening` holds for every look. The solver's own lays (a harness
 * calling `seedPreset` without a variety) are therefore what they were.
 */
import { GRID_SCALE } from './constants';
import { stream } from '../lib/rng';

/** At the full dial: how far the picture slides, each way, as a share of the plate. */
export const OPENING_SLIDE = 0.08;
/** At the full dial: how much larger or smaller the picture is laid. */
export const OPENING_ZOOM = 0.14;
/** At the full dial: the height of the slow wave, as a share of the plate. */
export const OPENING_BEND = 0.05;
/** The most a look with areas is bent, whose pools must stay on their areas. */
export const AREA_BEND = 0.03;
/** And the most as a share of the look's smallest area's radius, each way. */
export const AREA_SHARE = 0.25;
/** At the full dial: how much wider or narrower a pool is laid, by where it stands. */
export const OPENING_SWELL = 0.22;

/** One wave across the plate: its direction and pitch (cycles per plate) and where it starts. */
type Wave = { kx: number; ky: number; at: number };

/** The map one lay is set down through. */
export interface Opening {
  slideX: number; slideY: number; zoom: number;
  bend: number; swell: number;
  wx: Wave; wy: Wave; ws: Wave;
}

/**
 * The map for one lay: `variety` 0 to 1 (the look's Opening Variety), `areaR`
 * the radius of the look's smallest area as a share of the plate (0 for a
 * look with none, `smallestArea`), `layer` the plate. Null at 0,
 * and then nothing is drawn, so a look that does not vary takes nothing from
 * any stream. `seedPreset` given null instead keeps the plate's last map,
 * for a lay that repeats the picture on the glass in other dyes. The stream is a `plate.` one, so laying a look starts it again
 * from (seed, look): the same seed lays the same opening, as `npm run seed`
 * asks of everything else on the plate.
 */
export function drawOpening(variety: number, areaR: number, layer = 0): Opening | null {
  const v = Math.min(1, Math.max(0, variety || 0));
  if (!(v > 0)) return null;
  const dice = stream(`plate.opening.${layer}`);
  const wave = (): Wave => {
    const a = dice.angle(), pitch = 0.7 + dice.float() * 0.6;
    return { kx: Math.cos(a) * pitch, ky: Math.sin(a) * pitch, at: dice.angle() };
  };
  // Drawn in one order whatever the look, so a look gaining areas does not move the rest.
  const slideX = dice.signed() * OPENING_SLIDE * v, slideY = dice.signed() * OPENING_SLIDE * v;
  const zoom = 1 + dice.signed() * OPENING_ZOOM * v;
  const wx = wave(), wy = wave(), ws = wave();
  return areaR > 0
    ? { slideX: 0, slideY: 0, zoom: 1, bend: Math.min(AREA_BEND, AREA_SHARE * areaR) * v, swell: OPENING_SWELL * v, wx, wy, ws }
    : { slideX, slideY, zoom, bend: OPENING_BEND * v, swell: OPENING_SWELL * v, wx, wy, ws };
}

/** The radius of a look's smallest area, 0 when it has none: what `drawOpening` sizes the bend from. */
export const smallestArea = (areas: readonly { r: number }[] | null | undefined): number =>
  (areas?.length ? Math.min(...areas.map(a => a.r)) : 0);

const TAU = Math.PI * 2;
const wave = (w: Wave, u: number, v: number): number => Math.sin(TAU * (w.kx * u + w.ky * v) + w.at);

/** Where a blob at (x, y) cells lands, and how much wider it is laid: [x, y, widening]. Written into `out`. */
export function placeBlob(o: Opening, S: number, x: number, y: number, out: Float64Array | number[]): void {
  const u = x / S - 0.5, v = y / S - 0.5;
  out[0] = S * (0.5 + o.slideX + o.zoom * u + o.bend * wave(o.wx, u, v));
  out[1] = S * (0.5 + o.slideY + o.zoom * v + o.bend * wave(o.wy, u, v));
  out[2] = o.zoom * (1 + o.swell * wave(o.ws, u, v));
}

/** What `splat` needs of a plate. */
export interface SplatPlate {
  size: number;
  opening: Opening | null;
  addDensity(x: number, y: number, amount: number, r?: number, g?: number, b?: number): void;
}

const PLACED = new Float64Array(3);

/**
 * One soft round blob of dye, the unit every opening picture is made of
 * (moved here from `FluidSimulation.splatBlob`, whose file may not grow).
 * `radius` is in 128-grid units. Through the plate's opening map when it has
 * one; otherwise exactly the blob the lay always put down.
 */
export function splat(sim: SplatPlate, cx: number, cy: number, radius: number, amount: number, r: number, g: number, b: number): void {
  if (sim.opening) {
    placeBlob(sim.opening, sim.size, cx, cy, PLACED);
    cx = PLACED[0]; cy = PLACED[1]; radius *= PLACED[2]; amount /= PLACED[2];
  }
  radius *= GRID_SCALE; // caller radii are in 128-grid units
  // A round window, wide enough that the Gaussian has died away at its
  // edge: the old square window cut the blob off where it was still 14%
  // strong, and seeded plates showed square blobs with soft middles.
  const rCeil = Math.ceil(radius * 2.6);
  const rLimit2 = rCeil * rCeil;
  for (let dy = -rCeil; dy <= rCeil; dy++) {
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      const dist2 = dx * dx + dy * dy;
      if (dist2 > rLimit2) continue;
      const nx = Math.floor(cx) + dx, ny = Math.floor(cy) + dy;
      if (nx < 1 || nx >= sim.size - 1 || ny < 1 || ny >= sim.size - 1) continue;
      const w = Math.exp(-dist2 / (2 * radius * radius));
      if (w < 0.01) continue;
      sim.addDensity(nx, ny, amount * w, r, g, b);
    }
  }
}
