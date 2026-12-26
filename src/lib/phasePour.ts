/**
 * Where a look pours its ferrofluid when it is laid.
 *
 * This lived inside `LiquidVisualizer`'s layPhase as one shape, a ring of
 * large drops round the middle. It is here, apart from the app, so that the
 * lab (`npm run ferropour`) pours exactly what the app pours rather than a
 * copy of it that drifts, and so that a look can ask for a different shape.
 *
 * Every drop is a soft disc added to the phase (phaseSplat in
 * src/gpu/wgsl/fluid.ts): 1 − d² of its amount at distance d of its radius
 * from the middle, so one drop holds amount · πr²/2 of ferrofluid. When the
 * last is down the sum is settled once into ferrofluid and clear liquid, at
 * the level `phasePourLevel` gives.
 */

/**
 * `ring`: today's pour, and every look's but the ones listed in
 * PRESET_PHASE_POUR (src/presetPlate.ts). A few to two dozen drops on a
 * golden-angle spiral from 0.16 to 0.46 of the plate out, big when Ferrofluid
 * Scale is up. The middle is left clear and the corners bare, which is right
 * for Magnet Garden (a pool for the magnet to stand up) and Ferro Maze (a
 * maze drawn on a white table, the table round it is part of the picture).
 *
 * `scatter`: the ferrofluid over the whole plate, as many small drops.
 * Written for Ferro Paint, after the owner called it underwhelming beside
 * Chemical Bouillon's Colored I and II. In those the ferrofluid is worked
 * through the colour edge to edge: black channels and beads between cells of
 * dye across the whole frame, hundreds of them. Poured as a ring, the maze
 * only ever formed where the ring was, and most of the plate stayed plain
 * soft colour with a few black continents in it (the lab at 512², with Maze
 * Detail 0.55: fine fingers, still only in the ring). Poured this way, every
 * part of the plate has ferrofluid to finger out, and the maze fills it.
 *
 * `onedrop`: a single body near the middle (Ferro Drop, PLAN 29e), thick
 * enough at its heart (DROP_FILL = 0.9) to stay above the solver's half-full
 * separation threshold, with Ferrofluid Scale setting its radius.
 */
export type PhasePourShape = 'ring' | 'scatter' | 'onedrop';

export interface PhaseDrop { x: number; y: number; r: number; amount: number }

/*
  How much ferrofluid the scatter pours, as a share of the plate's area:
  about 180 drops at Ferro Paint's Scale. In the lab at 512² under Ferro
  Paint's field that set into black channels winding through the colour,
  Colored I's labyrinth. At 0.29 (130 drops) it broke up into separate black
  beads and worms on the colour instead: Colored I's spots, but none of its
  channels.

  A constant, and not scaled by Ferrofluid (phaseAmount), for the same reason
  the ring pours the same whatever that is: the pour happens at one moment,
  and at that moment the setting is often on its way somewhere else. A look
  faded in pours when Ferrofluid first passes 0.002 on its way up (the "turned
  up on a bare plate" pour in LiquidVisualizer), and Go pours half way through
  its hand-off, at about half the look's amount. Scaled by the amount, those
  poured 0 or 1 drops and about 80 where the look asks for 180 (measured by
  replaying a fade into Ferro Paint through lookFade's ease). Ferrofluid
  still sets how dark it is drawn, as it always has.
*/
export const SCATTER_COVER = 0.4;
/*
  A splat is 0.9 full at its middle, as the ring's are: under half full it
  would not separate at all, and a full one clamps where drops overlap and
  loses liquid.
*/
const DROP_FILL = 0.9;
/*
  Enough for the finest drop Scale gives (0.02 of the plate, 707 drops), and a
  cap on how many one-off dispatches a pour makes.
*/
const SCATTER_MAX = 800;

/**
 * The drops for a pour, in plate coordinates (0–1).
 *
 * @param scale Ferrofluid Scale (phaseScale), 0–1: bigger and fewer drops.
 *   How much is poured does not depend on Ferrofluid (see SCATTER_COVER).
 */
export function phasePour(shape: PhasePourShape, scale: number): PhaseDrop[] {
  const s = Math.max(0, Math.min(1, scale));
  const drops: PhaseDrop[] = [];
  if (shape === 'onedrop') {
    // Wet radius at half full is (2/3) * r with DROP_FILL = 0.9: about 0.049
    // at Scale 0.1 up to 0.124 at Scale 0.9, so the whole dial stays a single
    // clear drop with room to walk.
    const r = 0.06 + s * 0.14;
    return [{ x: 0.5, y: 0.5, r, amount: DROP_FILL }];
  }
  if (shape === 'scatter') {
    // 0.02 to 0.086 of the plate: Ferro Paint's Scale 0.3 gives 0.04, drops
    // about a third the width of the ring's at the same Scale, which is what
    // lets the maze start everywhere at once rather than from a few edges.
    const r = 0.02 + s * 0.066;
    const count = Math.min(SCATTER_MAX, Math.round(SCATTER_COVER / (DROP_FILL * Math.PI * r * r / 2)));
    for (let k = 0; k < count; k++) {
      // The R2 sequence (the plastic number's powers): even without a grid,
      // so there are no rows for the eye to find and no clumps or bare
      // patches for the maze to inherit. Deterministic, as the ring is: the
      // same look laid twice is the same plate twice, which rendering a song
      // depends on.
      drops.push({
        x: 0.03 + 0.94 * ((0.5 + k * 0.7548776662466927) % 1),
        y: 0.03 + 0.94 * ((0.5 + k * 0.5698402909980532) % 1),
        r, amount: DROP_FILL,
      });
    }
    return drops;
  }
  const count = Math.round(3 + (1 - s) * 22);
  const r = 0.04 + s * 0.16;
  for (let k = 0; k < count; k++) {
    const a = k * 2.399963229728653;
    const rad = 0.16 + 0.3 * ((k * 0.6180339887) % 1);
    drops.push({ x: 0.5 + Math.cos(a) * rad, y: 0.5 + Math.sin(a) * rad, r, amount: DROP_FILL });
  }
  return drops;
}

/**
 * The level of the poured sum that is the ferrofluid's edge: everything above
 * it is ferrofluid, everything below it clear (the solver's settlePhase, PLAN
 * 9aa).
 *
 * Ferrofluid does not mix with the liquid it is poured on, so what a pour
 * leaves is two liquids with a line between them. The sum of soft discs is
 * not that: at Ferro Paint's Scale the overlapping skirts lay a film, a fifth
 * to a half full, over 32% of the plate, too thin for the solver's separation
 * to pick up, and it stayed there for the life of the look.
 *
 * The level is the one that keeps the volume. The sum is laid out here as the
 * plate lays it (each cell clamped at full), its cells are ranked, and the
 * line goes where the area above it, filled right up, holds exactly what was
 * poured. A single drop of 0.9 comes out 0.671 of its radius across; its
 * half-full line, which is what was drawn before, is at 0.667, so a look's
 * bodies stay where they were and only the film between them goes.
 *
 * Worked out on the CPU because it is one number from two hundred known discs
 * (a few milliseconds, once a lay); on the GPU it would be a histogram and a
 * readback in the middle of laying a plate.
 *
 * @param n The side of the grid it is summed on. The answer is a share of the
 *   plate's area, so it does not need to be the solver's own grid.
 */
export function phasePourLevel(drops: readonly PhaseDrop[], n = 256): number {
  const full = new Float32Array(n * n);
  for (const { x, y, r, amount } of drops) {
    const lo = (v: number) => Math.max(0, Math.floor((v - r) * n)), hi = (v: number) => Math.min(n - 1, Math.ceil((v + r) * n));
    for (let j = lo(y); j <= hi(y); j++) for (let i = lo(x); i <= hi(x); i++) {
      const d2 = (((i + 0.5) / n - x) ** 2 + ((j + 0.5) / n - y) ** 2) / (r * r);
      if (d2 < 1) full[j * n + i] = Math.min(1, full[j * n + i] + (1 - d2) * amount);
    }
  }
  let poured = 0;
  for (const v of full) poured += v;
  const ranked = full.sort();
  return Math.max(0.02, ranked[Math.min(n * n - 1, Math.max(0, n * n - Math.round(poured)))]);
}
