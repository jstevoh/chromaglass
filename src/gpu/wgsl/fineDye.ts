/**
 * The closeup's fine dye (PLAN 47a-1, 47a): the dye carried over the
 * camera's window at about two screen pixels a texel, through the solver's
 * own velocity, with no diffusion; and the detail it holds below a solver
 * cell, which the plate adds to the grid's dye (`fineDye.ts` says why, and
 * `wgsl/fineWindow.ts` how the plate reads it).
 *
 * Five kernels, each over a texture of the window (and two over the plate, the edge maps of Fine Edges: `sharpRead`):
 *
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
  { name: 'edge', type: 'f32', note: 'Fine Edges: how much of the sharp read a born texel takes, 0 to 1 (PLAN 47a-3, edgeDial)' },
  { name: 'edgeMap', type: 'f32', note: "the edge maps' edge, cells" },
  { name: 'edgeBlock', type: 'f32', note: 'grid cells a map cell spans, whole' },
  { name: 'edgeReach', type: 'f32', note: 'the reach each way, map cells, whole' },
  { name: 'edgeFrom', type: 'f32', note: 'how gathered a change must be to begin to count as an edge' },
  { name: 'edgeFull', type: 'f32', note: 'and to count wholly' },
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
 * plate and the dial sets it: up to half, `EDGE_NEAR` of the plate (two
 * cells of a 256² grid) and only what is plainly an edge; from half to full
 * it grows to `EDGE_FAR` and takes a soft rim as the edge of a body.
 *
 * `sharpRead` is the grid's dye as a fine field takes it at birth, with the
 * edge put back. It asks of each channel what the dye is on either side
 * of here (`lo` and `hi`: the least and the most within the reach, from the
 * maps below, read bilinearly so they change smoothly), where between the
 * two this point lies (`q`, from a smooth read of the grid, -1 to 1), and
 * how far off, up or down that channel's own slope, the side it is nearer
 * begins (half the edge's width, `steps / gathered`, less the part already
 * behind). Those four moves are averaged into one, each channel weighing by
 * the square of how much it changes here, and the grid is read there: all
 * four channels from the one place. The edge lands on the grid's own
 * half-way contour, so no dye moves further than the grid had spread it, and
 * what is read is dye the grid holds, so nothing overshoots.
 *
 * It answered each channel by itself at first (`lo` or `hi`, whichever was
 * nearer), and the films showed green and cyan fringes where two dyes met
 * (PLAN 47a-3i). A channel's half-way contour is its own: where a teal pool
 * laps an amber one the four contours lie apart, and between any two of them
 * the answer was one dye's red with the other's blue, a colour no one
 * poured. On four touching discs in the lab 13% of the picture was a colour
 * the soft picture did not hold within 12 pixels; read from one place it is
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
 * - **A slope is not an edge**, until the dial says so. Across the reach a
 *   steady slope's steepest cell-to-cell step is its share of the whole
 *   change, one part in the cells the reach spans; an edge gathers the
 *   change into a few of them. `gathered` is that step times the cells
 *   spanned over the change: 1 for a slope that faces along the grid, down
 *   to 0.71 for one that faces 45 degrees (the reach is a square, and reaches
 *   1.41 times as far along its diagonal), and for an edge the reach over
 *   the edge's own width whichever way it faces, the step being read as a
 *   length over both ways. Up to half the
 *   dial only `EDGE_FROM` to `EDGE_FULL` of it counts, so a pool's own
 *   gradient is left as the plate reads it, exactly; from half to full the
 *   bar comes down to `EDGE_FROM_FAR` to `EDGE_FULL_FAR`, under the 0.71 of
 *   a slope facing 45 degrees, so a slope the reach spans is drawn as a body
 *   with an edge whichever way it faces (a bar of 0.5 to 0.9 came first and
 *   would have outlined a round body on four sides and left its diagonals
 *   soft: a toy of the maps read 1.00 facing the grid and 0.07 facing 45
 *   degrees on a rim twenty cells wide at 512).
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
 * real one does, by sqrt(2 D t). Only a texel being born, or carried in
 * from past the window, is read this way.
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
/** The reach each way, as a share of the plate's width, at half the dial and at the whole of it. */
export const EDGE_NEAR = 2 / 256;
export const EDGE_FAR = 4 / 256;
/** How gathered a change must be to count as an edge (1 is a steady slope facing along the grid, 0.71 one facing 45 degrees), from none to wholly: up to half the dial, and at the whole of it. */
export const EDGE_FROM = 1.15;
export const EDGE_FULL = 1.7;
export const EDGE_FROM_FAR = 0.35;
export const EDGE_FULL_FAR = 0.65;
/** The tanh's steepness across [lo, hi]: how sharply a point chooses its side at the half-way contour. The edge is about a sixth as wide as the slope it was read from. */
export const EDGE_GAIN = 12;
/** The least change between the two sides that counts as an edge, in the dye's own units (`FINE_EPS` is a thickness too thin to see). */
export const EDGE_LEAST = 0.03;
/** How much of the way to the side it is nearer a point is read from. 1 lands on it for a straight ramp; 1.5 was tried for the longer tails of a blurred edge and left a dim ring outside every wide rim. */
export const EDGE_THROW = 1.0;

/**
 * What the kernels are told for Fine Edges at `dial` (0 to 1) on a grid of
 * `grid` cells: how much of the sharp read a born texel takes, the maps'
 * size and the grid cells a map cell spans, the reach in map cells, and the
 * bar a change must clear.
 */
export function edgeDial(dial: number, grid: number): { edge: number; map: number; block: number; reach: number; from: number; full: number } {
  const a = Math.max(0, Math.min(1, dial || 0));
  const block = Math.max(1, Math.ceil(grid / EDGE_MAP));
  const map = Math.ceil(grid / block);
  const far = Math.max(0, a - 0.5) * 2;
  const reach = Math.max(1, Math.round((EDGE_NEAR + (EDGE_FAR - EDGE_NEAR) * far) * map));
  return {
    edge: Math.min(1, a * 2), map, block, reach,
    from: EDGE_FROM + (EDGE_FROM_FAR - EDGE_FROM) * far,
    full: EDGE_FULL + (EDGE_FULL_FAR - EDGE_FULL) * far,
  };
}

const SHARP = /* wgsl */ `
const EDGE_GAIN: f32 = ${EDGE_GAIN.toFixed(1)};
const EDGE_LEAST: f32 = ${EDGE_LEAST};
const EDGE_THROW: f32 = ${EDGE_THROW.toFixed(2)};
fn bsw(t: f32) -> vec4f {
  let u = 1.0 - t;
  return vec4f(u * u * u, 3.0 * t * t * t - 6.0 * t * t + 4.0, -3.0 * t * t * t + 3.0 * t * t + 3.0 * t + 1.0, t * t * t) / 6.0;
}
fn bsd(t: f32) -> vec4f {
  let u = 1.0 - t;
  return vec4f(-u * u, 3.0 * t * t - 4.0 * t, -3.0 * t * t + 2.0 * t + 1.0, t * t) / 2.0;
}
fn sharpRead(t: texture_2d<f32>, loMap: texture_2d<f32>, hiMap: texture_2d<f32>, steepMap: texture_2d<f32>, uv: vec2f, n: f32) -> vec4f {
  let c = plateRead(t, uv, n);
  if (!(U.edge > 0.0)) { return c; }
  // The smooth read: a cubic B-spline over the four cells each way round the point.
  let g = uv * n - 0.5;
  let i = vec2i(floor(g));
  let f = g - floor(g);
  let top = vec2i(i32(n) - 1);
  let wx = bsw(f.x);
  let wy = bsw(f.y);
  let dx = bsd(f.x);
  let dy = bsd(f.y);
  var s = vec4f(0.0);
  var gx = vec4f(0.0);
  var gy = vec4f(0.0);
  for (var b = 0; b < 4; b++) {
    var row = vec4f(0.0);
    var slope = vec4f(0.0);
    for (var a = 0; a < 4; a++) {
      let v = textureLoad(t, clamp(i + vec2i(a - 1, b - 1), vec2i(0), top), 0);
      row += v * wx[a];
      slope += v * dx[a];
    }
    s += row * wy[b];
    gx += slope * wy[b];
    gy += row * dy[b];
  }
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
  let isEdge = smoothstep(vec4f(U.edgeFrom), vec4f(U.edgeFull), gathered) * smoothstep(vec4f(EDGE_LEAST), vec4f(3.0 * EDGE_LEAST), range);
  // How far up its own edge each dye is here, -1 at the ground to 1 at the top, and how far from here (in grid cells,
  // up its own slope) the side it is nearer begins: half the edge's width, less what of it is already behind.
  let q = clamp((s - lo) / range, vec4f(0.0), vec4f(1.0)) * 2.0 - 1.0;
  let far = tanh(0.5 * EDGE_GAIN * q) * (1.0 - abs(q)) * 0.5 * steps / max(gathered, vec4f(1e-3)) * EDGE_THROW * isEdge;
  // One move for all four, each dye asking by how much it changes here.
  let len = sqrt(gx * gx + gy * gy) + vec4f(1e-6);
  let w = range * range;
  let all4 = dot(w, vec4f(1.0));
  let shift = vec2f(dot(w, far * gx / len), dot(w, far * gy / len)) / all4;
  return plateRead(t, clamp(uv + shift * clamp(U.edge, 0.0, 1.0) / n, vec2f(0.0), vec2f(1.0)), n);
}
`;

const HEAD = `${STRUCT}${SAMPLE}${SHARP}${WINDOW}
@group(0) @binding(0) var<uniform> U: Fine;
`;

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
  if (U.reseed0 > 0.5 || U.reseed1 > 0.5) {
    let now = sharpRead(dye, edgeLo, edgeHi, edgeSteep, p, U.grid);
    if (U.reseed0 > 0.5) { a = now; }
    if (U.reseed1 > 0.5) { b = now; }
  }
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
@group(0) @binding(5) var dye: texture_2d<f32>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= U.lx || f32(id.y) >= U.ly) { return; }
  let b = i32(U.block);
  let size = vec2i(U.newTurn.zw);
  let base = vec2i(id.xy) * b;
  let top = min(base + b, size);
  var s0 = 0.0;
  var s1 = 0.0;
  var sc = 0.0;
  for (var y = base.y; y < top.y; y++) {
    for (var x = base.x; x < top.x; x++) {
      s0 += textureLoad(f0, vec2i(x, y), 0).a;
      s1 += textureLoad(f1, vec2i(x, y), 0).a;
      let q = (vec2f(f32(x), f32(y)) + 0.5) / U.newTurn.zw;
      sc += plateRead(dye, clamp(fromWin(q, U.newWin, U.newTurn.xy), vec2f(0.0), vec2f(1.0)), U.grid).a;
    }
  }
  let n = f32(max(1, (top.x - base.x) * (top.y - base.y)));
  textureStore(l0, id.xy, vec4f(s0, sc, 0.0, 0.0) / n);
  textureStore(l1, id.xy, vec4f(s1, sc, 0.0, 0.0) / n);
}`;

/**
 * The block means over three blocks each way, for a field born with its
 * edges sharp (PLAN 47a-3). The detail scales a field so its mean round each
 * cell is the grid's, and a field whose edge is a texel wide where the
 * grid's is two cells wide differs from the grid cell by cell on purpose:
 * held to the grid's mean in every cell, the detail put the grid's blur
 * straight back (the toy: an edge 22 texels wide stayed 22 with the means
 * over one block, and came to 5 over three). Over three cells the two means
 * agree again, because the edge was sharpened about its own middle, so the
 * dye in any three cells is still the grid's. In the lab (`npm run
 * fineedge`) it is the soft rim that needs this and not the hard one: with
 * the means over one block a blurred hard disc's rim was drawn as thin
 * (0.75 px) and its shoulder was smaller (a tenth to nine tenths 5.5 px
 * against 8.75), but a soft blob's rim at the whole dial changed by 29 of
 * 255 where it changes by 67 with them over three. The soft rim is what the
 * dial is for, so the three stay. (Those numbers are from before `sharpRead`
 * read all four channels from one place, which took the shoulder out.) `U.edge` crosses from the one
 * block to the three over its first quarter, so the dial has no step in it.
 */
export const FINE_WIDEN_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var l0: texture_2d<f32>;
@group(0) @binding(2) var l1: texture_2d<f32>;
@group(0) @binding(3) var w0: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var w1: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= U.lx || f32(id.y) >= U.ly) { return; }
  let hi = vec2i(i32(U.lx) - 1, i32(U.ly) - 1);
  var s0 = vec4f(0.0);
  var s1 = vec4f(0.0);
  for (var b = -1; b <= 1; b++) {
    for (var a = -1; a <= 1; a++) {
      let at = clamp(vec2i(id.xy) + vec2i(a, b), vec2i(0), hi);
      s0 += textureLoad(l0, at, 0);
      s1 += textureLoad(l1, at, 0);
    }
  }
  let wide = clamp(U.edge * 4.0, 0.0, 1.0);
  textureStore(w0, id.xy, mix(textureLoad(l0, vec2i(id.xy), 0), s0 / 9.0, wide));
  textureStore(w1, id.xy, mix(textureLoad(l1, vec2i(id.xy), 0), s1 / 9.0, wide));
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
export const FINE_EPS = 0.01;
export const FINE_MOST = 4;
export const FINE_DETAIL_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var f0: texture_2d<f32>;
@group(0) @binding(2) var f1: texture_2d<f32>;
@group(0) @binding(3) var l0: texture_2d<f32>;
@group(0) @binding(4) var l1: texture_2d<f32>;
@group(0) @binding(5) var dye: texture_2d<f32>;
@group(0) @binding(6) var detail: texture_storage_2d<rgba16float, write>;

const EPS: f32 = ${FINE_EPS};
const MOST: f32 = ${FINE_MOST.toFixed(1)};

/*
  m.x is the field's thickness over the block round this texel, m.y the
  plate's over the same block: the same texels, both read the plate's way.
  Mean against mean is what keeps the cell's dye the grid's and lets the
  field only move it about inside the cell. The scale was once the plate's
  value at this texel over the field's mean, which is not 1 even for a field
  that is the plate's dye exactly: inside a block that straddles a pool's
  edge it dimmed the pool side and lifted the dark side, block by block, and
  that was the grid of squares and the toothed rims on still pools.
*/
fn says(f: vec4f, m: vec4f, c: vec4f) -> vec4f {
  let mf = max(m.x, 0.0);
  let mc = max(m.y, 0.0);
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
  let t0 = says(textureLoad(f0, vec2i(id.xy), 0), cr(l0, lq, ln, true), c);
  let t1 = says(textureLoad(f1, vec2i(id.xy), 0), cr(l1, lq, ln, true), c);
  let want = t0 * U.w0 + t1 * U.w1;
  let ratio = clamp((want + EPS) / (c + EPS), vec4f(0.0), vec4f(MOST));
  textureStore(detail, id.xy, mix(ratio, sqrt(ratio), clamp(U.edge * 4.0, 0.0, 1.0)));
}`;
