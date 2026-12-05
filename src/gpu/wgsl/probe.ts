/**
 * How bright was the frame that just went to the wall? (docs/webgpu-plan.md,
 * P4.) The WGSL side of `lib/frameProbe.ts`.
 *
 * The WebGL probe has to work for its average: a half-size linear blit, into
 * the corner of a black power-of-two square, reduced by `generateMipmap`,
 * read back through a pixel pack buffer — because a straight blit down to
 * 16×16 samples spots rather than averaging, and a one-pixel line read 7.7
 * times its size on Metal. A compute pass has no such trouble. Every pixel of
 * the delivered frame is summed exactly once, so what comes back is the true
 * mean luminance and a flash counts in proportion to how much of the wall it
 * covers, whatever shape it is.
 *
 * One dispatch of 64 workgroups, one to each tile of an 8×8 grid over the
 * frame (14r). Each strides over its tile's pixels, decodes them to linear
 * light (14i-guard), and writes the tile's linear R, G, B sums with the
 * tile's pixel count, `vec4f(sumR, sumG, sumB, pixels)`. The guard
 * (`lib/flashGuard.ts` `sampleTiles`) builds every quarter-wall window from
 * those, and the whole wall's mean, so a flash over a quarter of the wall
 * counts at its own size and not diluted to a quarter by the other three
 * (WCAG 2.3.1, ITU-R BT.1702), and a saturated red flash is seen by its own
 * rule. The pixel count travels with the sums through the readback ring, so
 * a reading a frame or two late is divided by the size of the frame it was
 * summed over and not by the newest one.
 *
 * Linear light, because the rule is. Relative luminance is a weighted sum of
 * linear light, and the canvas carries encoded values: weighting those
 * directly read a 0.85 to 0.95 strobe as 0.08 when the light moved 0.16, and
 * black to 0.3 as 0.3 when the light moved 0.07. So each pixel goes through
 * the exact IEC 61966-2-1 sRGB curve first, not a 2.2 power.
 *
 * And the light the screen shows, on an HDR screen too (52-3). There the
 * canvas is `rgba16float`, extended: 1 is SDR white and values above it go
 * up to the screen's headroom, encoded on the same sRGB curve continued
 * above 1. A decode clamped to [0, 1] would read a flash from SDR white to
 * three times it as no change at all. So the decoded light is clamped to
 * the top the screen shows this frame (`A.top`, a multiple of white in
 * light: 1 unless the frame goes out extended, when it is the headroom),
 * which is also where the screen itself clips. While the canvas is in Display P3 (`A.gamut` 1) its linear values
 * are P3's primaries, so they are taken to Rec. 709's by the 3×3 matrix
 * before they are summed: luminance is then the same Rec. 709 weights (the
 * matrix's middle row is P3's own weights, 0.2290, 0.6917, 0.0793, so a grey
 * reads the same either way), and the red rule's R/(R+G+B), which WCAG
 * writes on sRGB's primaries, is measured on the primaries it was written
 * for. A P3 red past sRGB's comes out with a negative green and blue, which
 * is the truth about it: redder than any sRGB red, and counted as such.
 *
 * The sums within one tile stay small (a 4K frame's tile is 130 thousand
 * pixels, 500 a lane), which keeps them accurate in 32-bit floats. The fold
 * at the end is `wgsl/fold.ts`'s: subgroups where the device has them, the
 * old shared-memory tree where it does not.
 */

import { FOLD_LANE_WGSL, foldWgsl } from './fold';

const HEAD = /* wgsl */ `
struct ProbeArgs {
  width: u32,
  height: u32,
  groups: u32,        // how many workgroups the pass runs: one a tile, 8×8
  gamut: u32,         // 1 while the canvas is Display P3, 0 for sRGB
  top: f32,           // the brightest the screen shows this frame: 1, or the HDR headroom
  pad0: f32,
  pad1: f32,
  pad2: f32,
};
@group(0) @binding(0) var<uniform> A: ProbeArgs;

const GROUP = 256u;
const TILES = 8u;
${FOLD_LANE_WGSL}
${foldWgsl('fold', 256, [{ name: 'sum', type: 'vec3f', op: 'add' }])}

/**
 * The exact IEC 61966-2-1 curve to linear light, per channel, continued above
 * 1 for an extended canvas and clamped at what the screen shows. Negative
 * values (an extended canvas may carry them) are taken as black: no screen
 * shows less than none.
 */
fn toLinear(c: vec3f) -> vec3f {
  let x = max(c, vec3f(0.0));
  let lo = x / 12.92;
  let hi = pow((x + vec3f(0.055)) / 1.055, vec3f(2.4));
  // The top is a multiple of white in light (the finish's screenTop), so
  // the clamp comes after the decode: clamped before it, a top of 4 would
  // let an encoded 4 through, 25 times white (the check's review).
  return min(select(hi, lo, x <= vec3f(0.04045)), vec3f(A.top));
}

/**
 * Linear Display P3 to linear Rec. 709 (both D65), from the two sets of
 * primaries; WGSL takes the columns, so each vec3f is where one P3 primary
 * lands in 709. Rec. 709's luminance weights through it give P3's own
 * (0.2290, 0.6917, 0.0793), so a P3 pixel's luminance is unchanged by the
 * trip and a grey stays grey.
 */
const P3_TO_709 = mat3x3f(
  vec3f(1.2249402, -0.0420570, -0.0196376),
  vec3f(-0.2249402, 1.0420570, -0.0786360),
  vec3f(0.0, 0.0, 1.0982736),
);

/** A pixel of the delivered frame as linear Rec. 709 light. */
fn light(c: vec3f) -> vec3f {
  let l = toLinear(c);
  if (A.gamut == 1u) { return P3_TO_709 * l; }
  return l;
}
`;

export const PROBE_KERNELS: Record<string, string> = {
  /** Each workgroup's tile of the 8×8 grid: its linear R, G, B sums and its pixel count. */
  probeTiles: `${HEAD}
@group(0) @binding(1) var frame: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> tiles: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wid: vec3u, lane: FoldLane) {
  // Tile edges by integer division, so tiles are unequal by a pixel when the
  // size does not divide by eight, and every pixel is in exactly one.
  let tx = wid.x % TILES;
  let ty = wid.x / TILES;
  let x0 = (tx * A.width) / TILES;
  let x1 = ((tx + 1u) * A.width) / TILES;
  let y0 = (ty * A.height) / TILES;
  let y1 = ((ty + 1u) * A.height) / TILES;
  let tw = max(x1 - x0, 1u);
  let pixels = (x1 - x0) * (y1 - y0);
  var sum = vec3f(0.0);
  var i = lid.x;
  loop {
    if (i >= pixels) { break; }
    let p = vec2i(i32(x0 + i % tw), i32(y0 + i / tw));
    sum += light(textureLoad(frame, p, 0).rgb);
    i += GROUP;
  }
  let all = fold(lane, sum).sum;
  if (lid.x == 0u) { tiles[wid.x] = vec4f(all, f32(pixels)); }
}`,
};

/** How many workgroups the pass runs: one a tile of the 8×8 grid. */
export const PROBE_GROUPS = 64;

/**
 * White rectangles on black: the picture the probe's self-test measures, so
 * the reduction is checked against a frame whose true mean is known by
 * construction. Each rectangle is drawn as a full-screen triangle confined by
 * the scissor, which is the shortest way to a known area.
 */
export const SOLID_WGSL = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(p[i], 0.0, 1.0);
}
@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0, 1.0, 1.0, 1.0); }
`;
