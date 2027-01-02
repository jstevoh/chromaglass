/**
 * The closeup's fine dye (PLAN 47a-1, 47a): the dye carried over the
 * camera's window at about two screen pixels a texel, through the solver's
 * own velocity, with no diffusion; and the detail it holds below a solver
 * cell, which the plate adds to the grid's dye (`fineDye.ts` says why, and
 * `wgsl/fineWindow.ts` how the plate reads it).
 *
 * Eight kernels, each over a texture of the window (and two over the plate, the edge maps of Fine Edges: `sharpRead`):
 *
 * - `FINE_NOW_WGSL` reads the plate's dye at every texel as a birth would, and
 *   `FINE_RANGE_WGSL` its mean, least and most round each block.
 * - `FINE_ADVECT_WGSL` carries both fine fields one step. Semi-Lagrangian,
 *   as the solver's dye is, but read back through a *clamped* Catmull-Rom
 *   rather than a bilinear: the bilinear read is what smears the grid's dye
 *   a little every step (a numerical diffusion of about a cell's width over
 *   a few hundred steps), and the clamped cubic is sharp without the ringing
 *   an unclamped one adds at every edge. A field due to be born again takes
 *   the grid's dye where it is now; dye carried in from past the window's
 *   edge is the grid's dye there, which is all anyone knows of it.
 * - `FINE_DIFFUSE_WGSL` runs Fick's law at the dye's real molecular
 *   diffusivity (`D_MOLECULAR`, PLAN 47a-2) on both carried fields after
 *   advection, with zero-flux boundaries so mass stays exact and a flat pool
 *   never drifts.
 * - `FINE_REDUCE_WGSL` averages each fine field over blocks a solver cell
 *   across: what the grid could hold of it. `FINE_WIDEN_WGSL` spreads those
 *   means over three blocks each way when the fields are born with their
 *   edges sharp (`sharpRead`, PLAN 47a-3, Fine Edges).
 * - `FINE_HEAL_WGSL` puts a field right where the plate's dye has changed or
 *   moved without the flow.
 * - `FINE_DETAIL_WGSL` scales each fine field so its mean round each cell
 *   has the grid's thickness, blends the two by their weights, and hands the
 *   plate the result as a ratio to the grid's dye: the plate's own dye still
 *   says how much there is at every scale it holds, and the fine dye only
 *   what lies below a cell and what colour it is there.
 */

import { layOut, wgslStruct, type Field } from '../uniforms';

/** What the fine dye's kernels are told. Windows are fluid uv: centre, half size, and the screen-to-fluid turn. */
export const FINE_FIELDS: Field[] = [
  { name: 'newWin', type: 'vec4f', note: 'the window this step writes: centre, half size' },
  { name: 'newTurn', type: 'vec4f', note: 'its cos, sin; and the texture size, texels' },
  { name: 'oldWin', type: 'vec4f', note: 'the window the fields were left in by the step before' },
  { name: 'oldTurn', type: 'vec4f', note: 'its cos, sin; zw unused' },
  { name: 'grid', type: 'f32', note: 'the solver grid edge, cells' },
  { name: 'disp', type: 'f32', note: 'uv a unit of velocity moves the dye this step (stepDisplacement)' },
  { name: 'reseed0', type: 'f32', note: '1 when field 0 is born again from the grid this step' },
  { name: 'reseed1', type: 'f32' },
  { name: 'block', type: 'f32', note: 'window texels a solver cell spans, whole' },
  { name: 'lx', type: 'f32', note: 'the block averages, texels' },
  { name: 'ly', type: 'f32' },
  { name: 'w0', type: 'f32', note: "field 0's weight in the detail" },
  { name: 'w1', type: 'f32' },
  { name: 'diff0', type: 'f32', note: "field 0's diffusion number D*dt/dx² per substep (0 on birth)" },
  { name: 'diff1', type: 'f32', note: "field 1's diffusion number D*dt/dx² per substep (0 on birth)" },
  { name: 'edge', type: 'f32', note: 'Fine Edges: how much of the way to the side it is nearer the dye is moved, 0 to 1 (PLAN 47a-3, edgeDial)' },
  { name: 'edgeMap', type: 'f32', note: "the edge maps' edge, cells" },
  { name: 'edgeBlock', type: 'f32', note: 'grid cells a map cell spans, whole' },
  { name: 'edgeReach', type: 'f32', note: 'the reach each way, map cells, whole' },
];

export const FINE_LAYOUT = layOut(FINE_FIELDS);
const STRUCT = wgslStruct('Fine', FINE_LAYOUT);

/**
 * Catmull-Rom over `textureLoad`, at `q` in the texture's own 0..1, for a
 * texture `n` texels across. Loads, because neither the solver's dye (which
 * may be 32-bit float) nor a storage-written texture needs a filtering
 * sampler that way. `clampIt` holds the answer inside the four nearest
 * texels, which is what keeps a carried edge sharp and never overshooting:
 * an overshoot carried for a few hundred steps grows into a ripple beside
 * every line.
 */
const SAMPLE = /* wgsl */ `
fn crw(t: f32) -> vec4f {
  return vec4f(t * (-0.5 + t * (1.0 - 0.5 * t)),
               1.0 + t * t * (-2.5 + 1.5 * t),
               t * (0.5 + t * (2.0 - 1.5 * t)),
               t * t * (-0.5 + 0.5 * t));
}
fn cr(tex: texture_2d<f32>, q: vec2f, n: vec2f, clampIt: bool) -> vec4f {
  let p = q * n - 0.5;
  let i = floor(p);
  let f = p - i;
  let wx = crw(f.x);
  let wy = crw(f.y);
  let hi = vec2i(n) - 1;
  var acc = vec4f(0.0);
  var lo4 = vec4f(1e30);
  var hi4 = vec4f(-1e30);
  for (var b = 0; b < 4; b++) {
    var row = vec4f(0.0);
    for (var a = 0; a < 4; a++) {
      let at = clamp(vec2i(i) + vec2i(a - 1, b - 1), vec2i(0), hi);
      let v = textureLoad(tex, at, 0);
      row += v * wx[a];
      if (a >= 1 && a <= 2 && b >= 1 && b <= 2) { lo4 = min(lo4, v); hi4 = max(hi4, v); }
    }
    acc += row * wy[b];
  }
  if (clampIt) { acc = clamp(acc, lo4, hi4); }
  return acc;
}
fn bilerp(t: texture_2d<f32>, uv: vec2f, n: f32) -> vec4f {
  let p = uv * n - 0.5;
  let i = floor(p);
  let f = p - i;
  let lo = vec2i(clamp(i, vec2f(0.0), vec2f(n - 1.0)));
  let hi = vec2i(clamp(i + 1.0, vec2f(0.0), vec2f(n - 1.0)));
  return mix(mix(textureLoad(t, lo, 0), textureLoad(t, vec2i(hi.x, lo.y), 0), f.x),
             mix(textureLoad(t, vec2i(lo.x, hi.y), 0), textureLoad(t, hi, 0), f.x), f.y);
}
/*
  The plate's own read of the grid's dye: plate.ts's bicubicSigned (five
  bilinear taps, the corners dropped and the weights renormalised), with the
  bilinear taps done by loads, clamped at the edge as the plate's sampler is.
  The plate multiplies exactly this by the detail ratio, so the ratio has to
  be taken against exactly this: a fine field seeded from a full sixteen-tap
  Catmull-Rom and divided by it was a different curve from the one the plate
  drew, and the difference showed as a dark rim round every still pool.
*/
fn plateRead(t: texture_2d<f32>, uv: vec2f, n: f32) -> vec4f {
  let samplePos = uv * n;
  let texPos1 = floor(samplePos - 0.5) + 0.5;
  let f = samplePos - texPos1;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2;
  let off12 = w2 / w12;
  let p0 = (texPos1 - 1.0) / n;
  let p3 = (texPos1 + 2.0) / n;
  let p12 = (texPos1 + off12) / n;
  let acc = bilerp(t, vec2f(p12.x, p0.y), n) * (w12.x * w0.y)
          + bilerp(t, vec2f(p0.x, p12.y), n) * (w0.x * w12.y)
          + bilerp(t, vec2f(p12.x, p12.y), n) * (w12.x * w12.y)
          + bilerp(t, vec2f(p3.x, p12.y), n) * (w3.x * w12.y)
          + bilerp(t, vec2f(p12.x, p3.y), n) * (w12.x * w3.y);
  let wsum = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return max(acc / wsum, vec4f(0.0));
}
`;

/**
 * The window's own 0..1 to fluid uv and back, along the screen's axes: the
 * plate shader's `uvToFluid` turn and its inverse (closeupWindow.ts).
 */
const WINDOW = /* wgsl */ `
fn fromWin(q: vec2f, w: vec4f, cs: vec2f) -> vec2f {
  let d = (q - 0.5) * 2.0 * w.zw;
  return w.xy + vec2f(cs.x * d.x - cs.y * d.y, cs.y * d.x + cs.x * d.y);
}
fn toWin(p: vec2f, w: vec4f, cs: vec2f) -> vec2f {
  let d = p - w.xy;
  return vec2f(cs.x * d.x + cs.y * d.y, -cs.y * d.x + cs.x * d.y) / (2.0 * w.zw) + 0.5;
}
`;

/**
 * A dye's edge, born sharp (PLAN 47a-3, "Fine Edges").
 *
 * What was reported (the owner on Macro Bead, 2026-12-24: "needs more
 * defined details, it's blurry"; measured the same week at 1.16 on the
 * watch's edge detail where real macro films read 2.2 to 3.1, and no look
 * setting moved it past 1.22): a real dye's edge is far thinner than a
 * solver cell (its diffusion length over ten seconds is an eighth of a cell
 * at 6x), the grid's is wider, and a fine field is born from the grid, so it
 * is born with the grid's edge and only the flow's folding ever thins it. A
 * still pool, a bead, a poured column keep the grid's soft rim for ever.
 *
 * How wide the grid's edge is was measured before this was built, on Macro
 * Bead played at the app's 512²: the threads and bands the flow has drawn
 * out are a cell or two wide, but the rims of the poured bodies are ten to
 * thirteen cells of soft slope (a pour is laid soft and its film spreads it
 * by a diffusion). A first form that reached two cells each way crisped the
 * threads and left the rims as they were. So the reach is a length on the
 * plate, `EDGE_REACH`, about half such a rim, and the dial says how much of
 * the way the dye is moved: at a half a soft rim is about twice as thin, at
 * 1 it is an outline. The dial had two stages at first (up to a half a short
 * reach and only what was plainly an edge, then a longer one and soft rims
 * too), and the first stage is what tore the borders in the films at a half
 * (PLAN 47a-3j): along one soft rim some stretches cleared the bar and some
 * did not, and the rim was thin here, soft there, with a notch between.
 *
 * `sharpRead` is the grid's dye as a fine field takes it at birth, with the
 * edge put back. It asks of each channel what the dye is on either side
 * of here (`lo` and `hi`: the least and the most within the reach, from the
 * maps below, read bilinearly so they change smoothly), where between the
 * two this point lies (`q`, from a smooth read of the grid, -1 to 1), and
 * which way that channel's own slope runs. The point then walks: `EDGE_HOPS`
 * short moves, each the average of the channels' own moves, a channel
 * weighing by the square of how much it changes here, and each slowing as
 * the walk comes near the side it is after (within a sixteenth of the change,
 * `EDGE_LEFT`) or on to a flat (`EDGE_FLAT` of the steepest step near), where
 * a slope's direction is noise. The grid is read where the walk ends: all
 * four channels from the one place. The edge lands on the grid's own
 * half-way contour, so no dye moves further than the grid had spread it, and
 * what is read is dye the grid holds, so nothing overshoots.
 *
 * It was one long move at first, half the edge's width along the slope at the
 * point itself. Macro Bead's plate showed what that misses: its rims bend and
 * its bodies lie a few cells apart, so the slope at a rim's foot does not
 * point at the place the move was meant to land. Four moves drew combs of
 * fine lines where two bodies meet, eight do not. The slowing matters at the
 * foot: the app's film lifts thin dye five times, so the last few hundredths
 * of a rim are the glow the eye sees round a body, and a walk that slowed
 * over the last quarter left that glow where it was.
 *
 * It answered each channel by itself at first (`lo` or `hi`, whichever was
 * nearer), and the films showed green and cyan fringes where two dyes met
 * (PLAN 47a-3i). A channel's half-way contour is its own: where a teal pool
 * laps an amber one the four contours lie apart, and between any two of them
 * the answer was one dye's red with the other's blue, a colour no one
 * poured. On four touching discs in the lab 12% of the picture was a colour
 * the soft picture did not hold within the reach; read from one place it is
 * none (`npm run fineedge`, line 9). The shoulder inside a sharp rim went
 * with it (PLAN 47a-3c: a tenth to nine tenths of a disc's rim 8.75 px,
 * now 1.75 to 2). What it costs: where two dyes' edges really do lie apart
 * within the reach, the one that changes most is drawn sharp and the other
 * keeps some of the grid's softness.
 *
 * Three things it is careful of, each from a failure:
 *
 * - **Teeth.** The first try at this (2026-11-13, a backward heat step on the
 *   seed, clamped) drew a poured column's edge as a row of teeth: the grid's
 *   edge is a staircase at its cells softened by the plate's Catmull-Rom,
 *   and undoing the softening gives back the stairs. So `q` is read
 *   through a cubic B-spline, which does not pass through the cells' values
 *   but smooths them by about half a cell, and its half-way contour runs
 *   straight through a staircase. On a made disc whose grid edge is stairs,
 *   the half-way contour's roughness is 0.33 texels as the grid draws it,
 *   0.20 born this way and 0.40 with the heat step (a toy on the CPU; the
 *   lab's count is `npm run fineedge`).
 * - **A slope is not an edge.** Across the reach a
 *   steady slope's steepest cell-to-cell step is its share of the whole
 *   change, one part in the cells the reach spans; an edge gathers the
 *   change into a few of them. `gathered` is that step times the cells
 *   spanned over the change: 1 for a slope that faces along the grid, down
 *   to 0.71 for one that faces 45 degrees (the reach is a square, and reaches
 *   1.41 times as far along its diagonal), and for an edge the reach over
 *   the edge's own width whichever way it faces, the step being read as a
 *   length over both ways. The bar is `EDGE_FROM` to `EDGE_FULL`, under the
 *   0.71 of a slope facing 45 degrees, so a rim the reach spans is outlined
 *   whichever way it faces (a bar of 0.5 to 0.9 came first and would have
 *   outlined a round body on four sides and left its diagonals soft: a toy of
 *   the maps read 1.00 facing the grid and 0.07 facing 45 degrees on a rim
 *   twenty cells wide at 512). What leaves a pool's own gradient alone is not
 *   the bar but `q`: on a slope steadier and longer than the reach every
 *   point is half-way between what lies to either side of it, so it has no
 *   nearer side and stays (`fineedge`, line 3).
 * - **A conservative compression flux** (the interface compression of a
 *   volume-of-fluid scheme, run on the field every step) was tried first in
 *   the toy and dropped: sharpening by anti-diffusion is ill-posed without a
 *   phase to hold it, and it broke a smooth slope into rows of dots and a
 *   wide edge into fingers within forty steps.
 *
 * **The maps.** The least, the most and the steepest step within the reach
 * are three small textures over the whole plate, at most `EDGE_MAP` cells
 * across whatever the solver's grid, made by two passes each step the dial
 * is up (`FINE_EDGE_ROW_WGSL` along x, `FINE_EDGE_COL_WGSL` along y: a box
 * window is separable for a least and a most). So a texel being born reads
 * them with twelve loads however far the reach, where reading the cells
 * round it directly was thirty-six loads at two cells' reach and three
 * hundred at eight.
 *
 * The sharpened field is then carried by the same clamped Catmull-Rom and
 * the same molecular diffusion as before, so the edge blurs from there as a
 * real one does, by sqrt(2 D t). A texel is born this way, or carried in
 * from past the window; and what the field is held to each step is read this
 * way too (`FINE_DETAIL_WGSL`).
 *
 * A shortcut, named: the dye is not held as a volume fraction per body with
 * its own interface, which is what would carry an edge through a field's
 * rebirth without ever reading the grid's slope. The edge is rebuilt from
 * the grid at each birth, at the grid's half-way contour. And the wide
 * reach is a picture of what a pour with a sharp front would leave, not
 * that pour: the grid's own rim stays soft (PLAN 47a-3b).
 */
/** The edge maps' most cells across: a grid finer than this is read in blocks. */
export const EDGE_MAP = 256;
/** The reach each way, as a share of the plate's width: five cells of a 256² grid, ten of the app's 512². Measured on a Macro Bead plate at 512: at 4/256 a wide rim was outlined on some sides nearly twice as much as on others, at 6/256 the bodies had lost a fifth of the frame's light. */
export const EDGE_REACH = 5 / 256;
/** How gathered a change must be to count as an edge (1 is a steady slope facing along the grid, 0.71 one facing 45 degrees), from none to wholly. */
export const EDGE_FROM = 0.35;
export const EDGE_FULL = 0.65;
/** The tanh's steepness across [lo, hi]: how sharply a point chooses its side at the half-way contour. The edge is about a sixth as wide as the slope it was read from. */
export const EDGE_GAIN = 12;
/** The least change between the two sides that counts as an edge, in the dye's own units (`FINE_EPS` is a thickness too thin to see). */
export const EDGE_LEAST = 0.03;
/** The walk to the side a point is nearer: how many moves, each a share of the reach. Four drew fine lines where bodies meet. */
export const EDGE_HOPS = 8;
/** The walk slows within one part in this of the change from the side it is after. */
export const EDGE_LEFT = 16;
/** And where the slope is under about this share of the steepest step near. */
export const EDGE_FLAT = 0.05;

/**
 * What the kernels are told for Fine Edges at `dial` (0 to 1) on a grid of
 * `grid` cells: how much of the way a point is moved, the maps' size and the
 * grid cells a map cell spans, and the reach in map cells.
 */
export function edgeDial(dial: number, grid: number): { edge: number; map: number; block: number; reach: number } {
  const block = Math.max(1, Math.ceil(grid / EDGE_MAP));
  const map = Math.ceil(grid / block);
  return { edge: Math.max(0, Math.min(1, dial || 0)), map, block, reach: Math.max(1, Math.round(EDGE_REACH * map)) };
}

const SHARP = /* wgsl */ `
const EDGE_GAIN: f32 = ${EDGE_GAIN.toFixed(1)};
const EDGE_LEAST: f32 = ${EDGE_LEAST};
const EDGE_FROM: f32 = ${EDGE_FROM};
const EDGE_FULL: f32 = ${EDGE_FULL};
const EDGE_HOPS: i32 = ${EDGE_HOPS};
const EDGE_LEFT: f32 = ${EDGE_LEFT.toFixed(1)};
const EDGE_FLAT: f32 = ${EDGE_FLAT};
fn bsw(t: f32) -> vec4f {
  let u = 1.0 - t;
  return vec4f(u * u * u, 3.0 * t * t * t - 6.0 * t * t + 4.0, -3.0 * t * t * t + 3.0 * t * t + 3.0 * t + 1.0, t * t * t) / 6.0;
}
fn bsd(t: f32) -> vec4f {
  let u = 1.0 - t;
  return vec4f(-u * u, 3.0 * t * t - 4.0 * t, -3.0 * t * t + 2.0 * t + 1.0, t * t) / 2.0;
}
/* The dye through a cubic B-spline, and its slope each way a grid cell. */
struct Smooth { v: vec4f, gx: vec4f, gy: vec4f };
fn smoothAt(t: texture_2d<f32>, uv: vec2f, n: f32) -> Smooth {
  let g = uv * n - 0.5;
  let i = vec2i(floor(g));
  let f = g - floor(g);
  let top = vec2i(i32(n) - 1);
  let wx = bsw(f.x);
  let wy = bsw(f.y);
  let dx = bsd(f.x);
  let dy = bsd(f.y);
  var o = Smooth(vec4f(0.0), vec4f(0.0), vec4f(0.0));
  for (var b = 0; b < 4; b++) {
    var row = vec4f(0.0);
    var slope = vec4f(0.0);
    for (var a = 0; a < 4; a++) {
      let v = textureLoad(t, clamp(i + vec2i(a - 1, b - 1), vec2i(0), top), 0);
      row += v * wx[a];
      slope += v * dx[a];
    }
    o.v += row * wy[b];
    o.gx += slope * wy[b];
    o.gy += row * dy[b];
  }
  return o;
}
fn sharpRead(t: texture_2d<f32>, loMap: texture_2d<f32>, hiMap: texture_2d<f32>, steepMap: texture_2d<f32>, uv: vec2f, n: f32) -> vec4f {
  let c = plateRead(t, uv, n);
  if (!(U.edge > 0.0)) { return c; }
  var at = smoothAt(t, uv, n);
  let s = at.v;
  let lo = bilerp(loMap, uv, U.edgeMap);
  let hi = bilerp(hiMap, uv, U.edgeMap);
  let steep = bilerp(steepMap, uv, U.edgeMap);
  let range = max(hi - lo, vec4f(1e-6));
  // The steps between grid cells the reach really spans here, the fewer of across and down: the maps stop at the
  // plate's border, so a point within the reach of it has about half the cells under it, and counting the whole
  // reach there read a pool's plain slope as twice as gathered as it is (an edge, at half the dial).
  let mp = clamp(uv * U.edgeMap - 0.5, vec2f(0.0), vec2f(U.edgeMap - 1.0));
  let across = min(mp + U.edgeReach, vec2f(U.edgeMap - 1.0)) - max(mp - U.edgeReach, vec2f(0.0)) + 1.0;
  let steps = max(min(across.x, across.y) * U.edgeBlock - 1.0, 1.0);
  let gathered = steep * steps / range;
  let isEdge = smoothstep(vec4f(EDGE_FROM), vec4f(EDGE_FULL), gathered) * smoothstep(vec4f(EDGE_LEAST), vec4f(3.0 * EDGE_LEAST), range);
  // Nothing near changes enough to be an edge: most of a plate, and the walk below is most of what this costs.
  if (all(isEdge < vec4f(1e-3))) { return c; }
  // How far up its own edge each dye is here, -1 at the ground to 1 at the top, and so which side it is nearer.
  let q = clamp((s - lo) / range, vec4f(0.0), vec4f(1.0)) * 2.0 - 1.0;
  let side = tanh(0.5 * EDGE_GAIN * q) * isEdge;
  let w = range * range;
  let share = side * w / dot(w, vec4f(1.0));
  let hop = U.edgeReach * U.edgeBlock / f32(EDGE_HOPS) * U.edge / n;
  var p = uv;
  for (var k = 0; k < EDGE_HOPS; k++) {
    if (k > 0) { at = smoothAt(t, p, n); }
    let left = clamp(select(at.v - lo, hi - at.v, q > vec4f(0.0)) / range * EDGE_LEFT, vec4f(0.0), vec4f(1.0));
    let go = share * left / (sqrt(at.gx * at.gx + at.gy * at.gy) + EDGE_FLAT * steep + vec4f(1e-6));
    p = clamp(p + vec2f(dot(go, at.gx), dot(go, at.gy)) * hop, vec2f(0.0), vec2f(1.0));
  }
  return plateRead(t, p, n);
}
`;

export const HEAD = `${STRUCT}${SAMPLE}${SHARP}${WINDOW}
@group(0) @binding(0) var<uniform> U: Fine;
`;

/**
 * The plate's dye as a birth would read it now, at every texel of the window
 * (`sharpRead`, which is the plate's own read with the dial at 0). A birth
 * takes it, the detail fills in from it and the healing works towards it, so
 * the dear read is made once a texel and not once in each kernel.
 */
export const FINE_NOW_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var edgeLo: texture_2d<f32>;
@group(0) @binding(3) var edgeHi: texture_2d<f32>;
@group(0) @binding(4) var edgeSteep: texture_2d<f32>;
@group(0) @binding(5) var nowOut: texture_storage_2d<rgba32float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = U.newTurn.zw;
  if (f32(id.x) >= size.x || f32(id.y) >= size.y) { return; }
  let p = clamp(fromWin((vec2f(id.xy) + 0.5) / size, U.newWin, U.newTurn.xy), vec2f(0.0), vec2f(1.0));
  textureStore(nowOut, id.xy, sharpRead(dye, edgeLo, edgeHi, edgeSteep, p, U.grid));
}`;

/**
 * That read's mean over each block, and the least and most of it over the
 * block and those beside it: what a carried field may hold there
 * (`FINE_HEAL_WGSL`).
 */
export const FINE_RANGE_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var nowTex: texture_2d<f32>;
@group(0) @binding(2) var least: texture_storage_2d<rgba16float, write>;
@group(0) @binding(3) var most: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var lc: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= U.lx || f32(id.y) >= U.ly) { return; }
  let b = i32(U.block);
  let size = vec2i(U.newTurn.zw);
  let base = vec2i(id.xy) * b;
  let start = max(base - b, vec2i(0));
  let to = min(base + 2 * b, size);
  let top = min(base + b, size);
  var lo = vec4f(1e9);
  var hi = vec4f(0.0);
  var sum = vec4f(0.0);
  var n = 0.0;
  for (var y = start.y; y < to.y; y++) {
    for (var x = start.x; x < to.x; x++) {
      let v = textureLoad(nowTex, vec2i(x, y), 0);
      lo = min(lo, v);
      hi = max(hi, v);
      if (x >= base.x && y >= base.y && x < top.x && y < top.y) { sum += v; n += 1.0; }
    }
  }
  textureStore(least, id.xy, lo);
  textureStore(most, id.xy, hi);
  textureStore(lc, id.xy, sum / max(n, 1.0));
}`;

/**
 * One step of both fields. The texel's own point in the plate is traced back
 * through the solver's velocity by the displacement the solver's dye moved
 * this step (midpoint, two reads of the velocity, as the particles were), and
 * read where it came from in the window the fields were left in, which is
 * the last step's: a camera that pans, turns or zooms between steps is the
 * same remap as the flow, and costs nothing more.
 */
export const FINE_ADVECT_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var src0: texture_2d<f32>;
@group(0) @binding(2) var src1: texture_2d<f32>;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var vel: texture_2d<f32>;
@group(0) @binding(5) var dst0: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var dst1: texture_storage_2d<rgba32float, write>;
@group(0) @binding(7) var edgeLo: texture_2d<f32>;
@group(0) @binding(8) var edgeHi: texture_2d<f32>;
@group(0) @binding(9) var edgeSteep: texture_2d<f32>;
@group(0) @binding(10) var nowTex: texture_2d<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = U.newTurn.zw;
  if (f32(id.x) >= size.x || f32(id.y) >= size.y) { return; }
  let q = (vec2f(id.xy) + 0.5) / size;
  let p = clamp(fromWin(q, U.newWin, U.newTurn.xy), vec2f(0.0), vec2f(1.0));
  let v0 = bilerp(vel, p, U.grid).xy;
  let mid = clamp(p - v0 * (U.disp * 0.5), vec2f(0.0), vec2f(1.0));
  let v1 = bilerp(vel, mid, U.grid).xy;
  let back = clamp(p - v1 * U.disp, vec2f(0.0), vec2f(1.0));
  let sq = toWin(back, U.oldWin, U.oldTurn.xy);
  let inside = all(sq >= vec2f(0.0)) && all(sq <= vec2f(1.0));
  // Carried in from past the window: the grid's dye where it came from.
  var a: vec4f;
  var b: vec4f;
  if (inside) { a = cr(src0, sq, size, true); b = cr(src1, sq, size, true); } else { a = sharpRead(dye, edgeLo, edgeHi, edgeSteep, back, U.grid); b = a; }
  let now = textureLoad(nowTex, vec2i(id.xy), 0);
  a = select(a, now, U.reseed0 > 0.5);
  b = select(b, now, U.reseed1 > 0.5);
  textureStore(dst0, id.xy, a);
  textureStore(dst1, id.xy, b);
}`;

/**
 * The edge maps, along x (PLAN 47a-3, `sharpRead`): for each map cell, the
 * least and the most of the grid's dye over the map cells within the reach
 * to either side in its own row, and the steepest step between two grid
 * cells that touch there. A map cell is `edgeBlock` grid cells each way, all
 * of them read, so a thread one grid cell wide is in the least and the most
 * whatever the block.
 */
export const FINE_EDGE_ROW_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var rowLo: texture_storage_2d<rgba16float, write>;
@group(0) @binding(3) var rowHi: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var rowSteep: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(U.edgeMap);
  if (i32(id.x) >= m || i32(id.y) >= m) { return; }
  let k = i32(U.edgeBlock);
  let r = i32(U.edgeReach);
  let top = vec2i(i32(U.grid) - 1);
  var l = vec4f(1e30);
  var h = vec4f(-1e30);
  var st = vec4f(0.0);
  for (var a = -r; a <= r; a++) {
    let cx = clamp(i32(id.x) + a, 0, m - 1);
    for (var y = 0; y < k; y++) {
      for (var x = 0; x < k; x++) {
        let at = min(vec2i(cx * k + x, i32(id.y) * k + y), top);
        let v = textureLoad(dye, at, 0);
        l = min(l, v);
        h = max(h, v);
        // The step's length over both ways, each dye by itself: the larger of the two alone read an edge facing 45 degrees as 0.71 of itself.
        let dx = textureLoad(dye, min(at + vec2i(1, 0), top), 0) - v;
        let dy = textureLoad(dye, min(at + vec2i(0, 1), top), 0) - v;
        st = max(st, sqrt(dx * dx + dy * dy));
      }
    }
  }
  textureStore(rowLo, id.xy, l);
  textureStore(rowHi, id.xy, h);
  textureStore(rowSteep, id.xy, st);
}`;

/** The edge maps, along y: the rows' least, most and steepest over the map cells within the reach above and below. */
export const FINE_EDGE_COL_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var rowLo: texture_2d<f32>;
@group(0) @binding(2) var rowHi: texture_2d<f32>;
@group(0) @binding(3) var rowSteep: texture_2d<f32>;
@group(0) @binding(4) var edgeLo: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var edgeHi: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var edgeSteep: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(U.edgeMap);
  if (i32(id.x) >= m || i32(id.y) >= m) { return; }
  let r = i32(U.edgeReach);
  var l = vec4f(1e30);
  var h = vec4f(-1e30);
  var st = vec4f(0.0);
  for (var b = -r; b <= r; b++) {
    let at = vec2i(i32(id.x), clamp(i32(id.y) + b, 0, m - 1));
    l = min(l, textureLoad(rowLo, at, 0));
    h = max(h, textureLoad(rowHi, at, 0));
    st = max(st, textureLoad(rowSteep, at, 0));
  }
  textureStore(edgeLo, id.xy, l);
  textureStore(edgeHi, id.xy, h);
  textureStore(edgeSteep, id.xy, st);
}`;

/**
 * One explicit conservative 5-point molecular diffusion substep on both fine
 * fields (PLAN 47a-2). Zero-flux Neumann clamping at the window edges keeps
 * total mass conserved and writes the exact input value back inside a flat
 * pool (`l + r + d + u - 4*c == 0`). `FineDye.step` substeps whenever
 * `D * dt / dx²` exceeds `FINE_DIFF_LIMIT` (0.2, inside the 2D stability
 * limit 0.25), so weights stay positive and each axis's variance grows by
 * exactly `2 * D * dt / dx²`. A field born this step carries `diff = 0` so
 * its birth snapshot is not diffused before its first step of real time.
 */
export const FINE_DIFFUSE_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var src0: texture_2d<f32>;
@group(0) @binding(2) var src1: texture_2d<f32>;
@group(0) @binding(3) var dst0: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var dst1: texture_storage_2d<rgba32float, write>;

fn diffuseStep(t: texture_2d<f32>, p: vec2i, hi: vec2i, alpha: f32) -> vec4f {
  let c = textureLoad(t, p, 0);
  if (!(alpha > 0.0)) { return c; }
  let l = textureLoad(t, clamp(p + vec2i(-1, 0), vec2i(0), hi), 0);
  let r = textureLoad(t, clamp(p + vec2i(1, 0), vec2i(0), hi), 0);
  let d = textureLoad(t, clamp(p + vec2i(0, -1), vec2i(0), hi), 0);
  let u = textureLoad(t, clamp(p + vec2i(0, 1), vec2i(0), hi), 0);
  return max(c + alpha * (l + r + d + u - 4.0 * c), vec4f(0.0));
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = U.newTurn.zw;
  if (f32(id.x) >= size.x || f32(id.y) >= size.y) { return; }
  let p = vec2i(id.xy);
  let hi = vec2i(size) - 1;
  textureStore(dst0, id.xy, diffuseStep(src0, p, hi, U.diff0));
  textureStore(dst1, id.xy, diffuseStep(src1, p, hi, U.diff1));
}`;

/** Each field's mean over a block a solver cell across (the last row and column hold what is left). */
export const FINE_REDUCE_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var f0: texture_2d<f32>;
@group(0) @binding(2) var f1: texture_2d<f32>;
@group(0) @binding(3) var l0: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var l1: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= U.lx || f32(id.y) >= U.ly) { return; }
  let b = i32(U.block);
  let base = vec2i(id.xy) * b;
  let top = min(base + b, vec2i(U.newTurn.zw));
  var s0 = vec4f(0.0);
  var s1 = vec4f(0.0);
  var n = 0.0;
  for (var y = base.y; y < top.y; y++) {
    for (var x = base.x; x < top.x; x++) {
      n += 1.0;
      s0 += textureLoad(f0, vec2i(x, y), 0);
      s1 += textureLoad(f1, vec2i(x, y), 0);
    }
  }
  n = max(n, 1.0);
  textureStore(l0, id.xy, s0 / n);
  textureStore(l1, id.xy, s1 / n);
}`;

/**
 * The carried fields put right where the plate has moved on without them.
 *
 * A field knows only the flow. Dye that changes where it lies (a colour
 * turned, a wash that clears it), or a body that is moved by anything but the
 * flow, goes on in the field as it was until the field is born again, up to
 * three seconds on. Only the thickness was held to the plate's: Macro Bead's
 * film kept its dark opening dye two seconds after the plate had cleared, and
 * a bead that moved tore at its rim. Worked round first in the detail, by not
 * trusting a block whose mean colour was off: the patch went and its border
 * stayed, a thin line where a block's mean was half old dye and half new.
 * The old dye has to go from the field itself.
 *
 * Two holds. A texel stays within the least and the most of the plate's dye
 * over the blocks round it, which clears old dye out of flat dye whole; by
 * itself it leaves a body lagging by blocks at a soft rim, where the range is
 * wide (`fineedge`, line 14, 8% of the frame wrong). And where a field's mean
 * over three blocks each way is off the plate's by more than
 * `FINE_HEAL_FROM` of the strongest channel there, the field is taken towards
 * the plate's dye, wholly at `FINE_HEAL_FULL`. A mean and not the texel, since
 * what the flow folds below a cell averages out over a few and what lags does
 * not: nudging texel by texel is what lost the detail in 47a-1.
 *
 * The two bars are where the lines are gone and the flow's detail is not.
 * Below 0.05 the healing takes the detail (`finedye`'s spread 0.048 from 0.03,
 * 0.038 from 0.02 to 0.1, bar 0.05); to 0.2 it leaves a faint line (0.27% of
 * line 14's frame); 0.05 to 0.1 draws bumps along a stirred rim, block by
 * block. A quarter of the way a step falls behind a moving body (7%).
 *
 * Off by a share of what: `FINE_HEAL_NEAR` of the way from the dye at the
 * texel to the most round it. Of the dye there alone, the thin foot of a spot
 * that spreads by itself (`FINE_DIFFUSE_WGSL`) read as far off and was put
 * back, and it spread a third too little (`moldiff`, line 2); of the most
 * alone, a thread left in a dark gap was never far off and stayed as a bright
 * fleck (`finedye`'s worst cell 0.54 off the grid's thickness; 0.39 at a half,
 * 0.28 at 0.4, where that spot loses 0.11% of its dye against a bar of 0.1).
 */
export const FINE_EPS = 0.01;
export const FINE_HEAL_FROM = 0.05;
export const FINE_HEAL_FULL = 0.15;
export const FINE_HEAL_NEAR = 0.5;
export const FINE_HEAL_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var f0: texture_2d<f32>;
@group(0) @binding(2) var f1: texture_2d<f32>;
@group(0) @binding(3) var dst0: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var dst1: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var l0: texture_2d<f32>;
@group(0) @binding(6) var l1: texture_2d<f32>;
@group(0) @binding(7) var lc: texture_2d<f32>;
@group(0) @binding(8) var nowTex: texture_2d<f32>;
@group(0) @binding(9) var least: texture_2d<f32>;
@group(0) @binding(10) var most: texture_2d<f32>;

/* A block's texture between its blocks' centres. */
fn blockRead(t: texture_2d<f32>, at: vec2f) -> vec4f {
  let g = at / U.block - 0.5;
  let i = vec2i(floor(g));
  let f = g - floor(g);
  let hi = vec2i(i32(U.lx) - 1, i32(U.ly) - 1);
  let lo = clamp(i, vec2i(0), hi);
  let up = clamp(i + 1, vec2i(0), hi);
  return mix(mix(textureLoad(t, lo, 0), textureLoad(t, vec2i(up.x, lo.y), 0), f.x),
             mix(textureLoad(t, vec2i(lo.x, up.y), 0), textureLoad(t, up, 0), f.x), f.y);
}

fn drifted(off: vec4f, near: vec4f) -> f32 {
  let d = abs(off);
  let far = max(max(d.r, d.g), max(d.b, d.a)) / (max(max(near.r, near.g), max(near.b, near.a)) + ${FINE_EPS});
  return smoothstep(${FINE_HEAL_FROM}, ${FINE_HEAL_FULL}, far);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = U.newTurn.zw;
  if (f32(id.x) >= size.x || f32(id.y) >= size.y) { return; }
  let at = vec2f(id.xy) + 0.5;
  // How far each field's mean is off the plate's over three blocks each way, by a quadratic B-spline's weights.
  let g = at / U.block;
  let i = vec2i(floor(g));
  let f = g - floor(g);
  let wx = vec3f(0.5 * (1.0 - f.x) * (1.0 - f.x), 0.75 - (f.x - 0.5) * (f.x - 0.5), 0.5 * f.x * f.x);
  let wy = vec3f(0.5 * (1.0 - f.y) * (1.0 - f.y), 0.75 - (f.y - 0.5) * (f.y - 0.5), 0.5 * f.y * f.y);
  let top = vec2i(i32(U.lx) - 1, i32(U.ly) - 1);
  var o0 = vec4f(0.0);
  var o1 = vec4f(0.0);
  for (var b = 0; b < 3; b++) {
    for (var a = 0; a < 3; a++) {
      let k = clamp(i + vec2i(a - 1, b - 1), vec2i(0), top);
      let w = wx[a] * wy[b];
      let c = textureLoad(lc, k, 0);
      o0 += (textureLoad(l0, k, 0) - c) * w;
      o1 += (textureLoad(l1, k, 0) - c) * w;
    }
  }
  let now = textureLoad(nowTex, vec2i(id.xy), 0);
  let lo = min(blockRead(least, at), now);
  let hi = max(blockRead(most, at), now);
  textureStore(dst0, id.xy, mix(clamp(textureLoad(f0, vec2i(id.xy), 0), lo, hi), now, drifted(o0, mix(now, hi, ${FINE_HEAL_NEAR}))));
  textureStore(dst1, id.xy, mix(clamp(textureLoad(f1, vec2i(id.xy), 0), lo, hi), now, drifted(o1, mix(now, hi, ${FINE_HEAL_NEAR}))));
}`;

/**
 * The block means over three blocks each way, for a field born with its
 * edges sharp (PLAN 47a-3). A sharp field carried for a while has its edges a
 * little off where the grid's now are, and held cell by cell that shows as a
 * bright and a dark cell side by side; over three cells the two agree.
 *
 * It was first what let an edge be sharp at all, while the field was held to
 * the grid's own soft dye. It is not now that the field is held to the grid
 * read sharp (`FINE_DETAIL_WGSL`): with the means over one block every line
 * of `npm run fineedge` reads the same but the soft blob's rim at 1, which
 * changes by 81 of 255 where it changes by 96 with them over three. `U.edge`
 * crosses from the one block to the three over its first quarter, so the dial
 * has no step in it.
 */
export const FINE_WIDEN_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var l0: texture_2d<f32>;
@group(0) @binding(2) var l1: texture_2d<f32>;
@group(0) @binding(3) var w0: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var w1: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var lc: texture_2d<f32>;
@group(0) @binding(6) var wc: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= U.lx || f32(id.y) >= U.ly) { return; }
  let hi = vec2i(i32(U.lx) - 1, i32(U.ly) - 1);
  var s0 = vec4f(0.0);
  var s1 = vec4f(0.0);
  var sc = vec4f(0.0);
  for (var b = -1; b <= 1; b++) {
    for (var a = -1; a <= 1; a++) {
      let at = clamp(vec2i(id.xy) + vec2i(a, b), vec2i(0), hi);
      s0 += textureLoad(l0, at, 0);
      s1 += textureLoad(l1, at, 0);
      sc += textureLoad(lc, at, 0);
    }
  }
  let wide = clamp(U.edge * 4.0, 0.0, 1.0);
  textureStore(w0, id.xy, mix(textureLoad(l0, vec2i(id.xy), 0), s0 / 9.0, wide));
  textureStore(w1, id.xy, mix(textureLoad(l1, vec2i(id.xy), 0), s1 / 9.0, wide));
  textureStore(wc, id.xy, mix(textureLoad(lc, vec2i(id.xy), 0), sc / 9.0, wide));
}`;

/**
 * The detail: what each fine field says the dye is here, blended by the two
 * fields' weights, handed to the plate as a ratio to the grid's dye at the
 * same point, channel by channel, which the plate multiplies the grid's dye
 * by (`wgsl/fineWindow.ts`). So the plate draws the fine dye wherever it
 * reads the grid's, through its own warp, defocus and gooey blur.
 *
 * What a field says: its own dye, scaled so that its mean round each solver
 * cell has the grid's thickness there (the grid has the pours, the drains,
 * the evaporation the field does not know), with the colour the field
 * carried. Where the field holds less dye round a cell than the grid does (a
 * pour since it was born, dye carried in from past the window), it is
 * trusted that much less and the grid's own dye fills the rest.
 *
 * With Fine Edges up, "what the grid has" is the grid read as the dial draws
 * it: `sharpRead` of it now, both in the block means and where the grid fills
 * in. Held to the grid's own dye, which is soft, the detail put the blur back
 * at every rim wider than the means: outside a body the grid's soft foot
 * holds dye where the sharp field holds none, so the field was not trusted
 * there and the foot was drawn. That was most of Macro Bead, whose rims are
 * ten cells wide, and it read as a dial that did nothing: on one of its plates
 * at 512 the frame's mean gradient went from 1.07 to 1.08 with the dial at 1,
 * and to 1.18 this way (`fineedge`, line 10, is that rim). The film lifts a rim's
 * foot, so with the foot gone a frame of a few bodies on bare glass is
 * darker, by a fifth on that plate: the glow round each body, not the bodies. The read is made once a
 * texel, in `FINE_NOW_WGSL`, for the means and the fill alike.
 *
 * Two forms came first and were dropped on what the lab showed. A
 * difference added (fine less its mean) drew black beads along the thin arms
 * of a stirred spiral: where it took the thickness to nothing and left some
 * colour, the decode divided that colour by a thickness near zero. A ratio
 * channel by channel (fine over its mean) scaled the colours unevenly where
 * the dye was thin and drew pale wisps in the dark gaps. Scaling the whole
 * fine dye by one number keeps its colour its own, a colour it carried from
 * the grid, and its thickness the grid's.
 *
 * The block means' texture is bigger than this window needs (it is made for
 * the smallest block), so it is read as `lx × ly` of its texels, by loads,
 * Catmull-Rom held inside the nearest four. Bilinear came first and was
 * dropped on the finedye check: its creases at every block centre are a
 * screen-aligned grid in the scale, which the check's per-cell mass line
 * read as a spread of 0.27 at the p90 against 0.13 for this.
 *
 * With Fine Edges up the ratio is handed over as its square root (PLAN
 * 47a-3i). The fields and the solver's dye are thicknesses, and the ratio is
 * of thicknesses; but what the plate multiplies by it is the packed dye,
 * `sqrt(d / DENSITY_SCALE)` (wgsl/pack.ts), which the decode then squares, so
 * a ratio r was drawn as r squared. Where a sharp edge put twice the dye the
 * plate drew four times, and a colour's share of the thickness was squared
 * with it: more dye and purer dye than the plate holds, at every edge
 * (`fineedge`'s line 4 read on what is drawn: nine in ten within 6.4% of the
 * grid's, 2.9% now). It is as wrong with the dial at 0, where only what the
 * flow has folded shows it, but every closeup look was tuned to that picture
 * and changing it is the owner's to see first (PLAN 47a-3k). So it comes in
 * with the dial, over its first quarter, as the wider means do.
 *
 * `FINE_EPS` is a thickness too thin to see; `FINE_MOST` holds the scale and
 * the ratio, so a thread in a cell the grid holds almost empty is not drawn
 * as thick as a pool.
 */
export const FINE_MOST = 4;
export const FINE_DETAIL_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var f0: texture_2d<f32>;
@group(0) @binding(2) var f1: texture_2d<f32>;
@group(0) @binding(3) var l0: texture_2d<f32>;
@group(0) @binding(4) var l1: texture_2d<f32>;
@group(0) @binding(5) var dye: texture_2d<f32>;
@group(0) @binding(6) var detail: texture_storage_2d<rgba16float, write>;
@group(0) @binding(7) var nowTex: texture_2d<f32>;
@group(0) @binding(8) var lc: texture_2d<f32>;

const EPS: f32 = ${FINE_EPS};
const MOST: f32 = ${FINE_MOST.toFixed(1)};

/*
  m is the field's mean over the block round this texel and h the plate's
  over the same block (dye in rgb, thickness in a): the same texels, both
  read the plate's way.
  Mean against mean is what keeps the cell's dye the grid's and lets the
  field only move it about inside the cell. The scale was once the plate's
  value at this texel over the field's mean, which is not 1 even for a field
  that is the plate's dye exactly: inside a block that straddles a pool's
  edge it dimmed the pool side and lifted the dark side, block by block, and
  that was the grid of squares and the toothed rims on still pools.
*/
fn says(f: vec4f, m: vec4f, h: vec4f, c: vec4f) -> vec4f {
  let mf = max(m.a, 0.0);
  let mc = max(h.a, 0.0);
  let k = clamp((mc + EPS) / (mf + EPS), 1.0 / MOST, MOST);
  let trust = clamp(mf / max(mc, EPS), 0.0, 1.0);
  return mix(c, max(f, vec4f(0.0)) * k, trust);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = U.newTurn.zw;
  if (f32(id.x) >= size.x || f32(id.y) >= size.y) { return; }
  let q = (vec2f(id.xy) + 0.5) / size;
  let p = clamp(fromWin(q, U.newWin, U.newTurn.xy), vec2f(0.0), vec2f(1.0));
  let c = plateRead(dye, p, U.grid);
  let ln = vec2f(U.lx, U.ly);
  let lq = (vec2f(id.xy) + 0.5) / U.block / ln;
  let m0 = cr(l0, lq, ln, true);
  let m1 = cr(l1, lq, ln, true);
  let h = cr(lc, lq, ln, true);
  // What fills in where a field holds too little: the plate's dye, with its edges as thin as the field's.
  let g = textureLoad(nowTex, vec2i(id.xy), 0);
  let t0 = says(textureLoad(f0, vec2i(id.xy), 0), m0, h, g);
  let t1 = says(textureLoad(f1, vec2i(id.xy), 0), m1, h, g);
  let want = t0 * U.w0 + t1 * U.w1;
  let ratio = clamp((want + EPS) / (c + EPS), vec4f(0.0), vec4f(MOST));
  textureStore(detail, id.xy, mix(ratio, sqrt(ratio), clamp(U.edge * 4.0, 0.0, 1.0)));
}`;
