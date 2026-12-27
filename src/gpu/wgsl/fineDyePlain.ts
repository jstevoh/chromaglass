/**
 * The closeup's fine dye with Fine Edges at 0 (PLAN 47a-3h): the carry, the means
 * and the detail as they were before that dial's faults were mended, kept apart so
 * that a look which does not wear the dial draws the same bytes as before it.
 *
 * Why there are two of each. The dial's fields are held to the plate's dye
 * read sharp, colour by colour, and are put right each step where they have
 * drifted from it (`FINE_RANGE_WGSL`, `FINE_HEAL_WGSL`, fineDye.ts). For a day
 * that ran at 0 too, and Macro Bead filmed with the dial off came out worse
 * than what was live: rings and folds inside a drop, a torn bead rim. The
 * cause was looked for in the plate and is not one missing motion. Of a
 * step's change in the dye at 256 cells, 0.053 a cell is the flow's carry, 0.0006
 * the surface tension's and 0.00003 the slump's; carried by the same flow, a
 * field lands within a quarter to a third of the plate's own change, because the
 * plate's carry is in flux form on the grid and the field's is not. That small
 * difference adds up over the three seconds a field lives, whatever is told
 * to it. With the dial up the healing is worth its marks, since the edges it
 * keeps are what was asked for; at 0 there is nothing to keep, so the dial
 * off is left exactly as it was.
 *
 * Known, and as it was: `says` scales a field by thickness alone, so a dye
 * that turns another colour where it lies is drawn as it was for up to three
 * seconds, and a cut to a shot that overlaps the last can show a seam. Both
 * need a window that keeps its size (closeupWindow.ts, `closeupWindowOf`).
 */
import { FINE_EPS, FINE_MOST, HEAD } from './fineDye';

/**
 * The fields carried a step by the flow. The dial's own carry
 * (`FINE_ADVECT_WGSL`) takes a birth from a texture of the plate's dye it has
 * just read; on paper that is the same number, and in the lab (lavapipe) it
 * was the same bytes, but filmed on Metal the dial off then differed from the
 * live picture by a quarter of 255 a pixel, 51 at most. So the carry is the
 * old one too, reading the plate itself.
 */
export const FINE_ADVECT_PLAIN_WGSL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var src0: texture_2d<f32>;
@group(0) @binding(2) var src1: texture_2d<f32>;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var vel: texture_2d<f32>;
@group(0) @binding(5) var dst0: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var dst1: texture_storage_2d<rgba32float, write>;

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
  if (inside) { a = cr(src0, sq, size, true); b = cr(src1, sq, size, true); } else { a = plateRead(dye, back, U.grid); b = a; }
  if (U.reseed0 > 0.5 || U.reseed1 > 0.5) {
    let now = plateRead(dye, p, U.grid);
    if (U.reseed0 > 0.5) { a = now; }
    if (U.reseed1 > 0.5) { b = now; }
  }
  textureStore(dst0, id.xy, a);
  textureStore(dst1, id.xy, b);
}`;

/** Both fields' and the plate's mean thickness over each solver cell's block: x the field's, y the plate's. */
export const FINE_REDUCE_PLAIN_WGSL = /* wgsl */ `${HEAD}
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

/** The fine dye over the plate's, each field scaled so its mean over a cell is the plate's. */
export const FINE_DETAIL_PLAIN_WGSL = /* wgsl */ `${HEAD}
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
  textureStore(detail, id.xy, clamp((want + EPS) / (c + EPS), vec4f(0.0), vec4f(MOST)));
}`;
