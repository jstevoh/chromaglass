/**
 * The hash the finish's dither is drawn from, the same number for a pixel in
 * every shader program on every adapter (PLAN 52-2e).
 *
 * What was wrong. The finish lays a triangular dither a level wide either
 * way, and its comment promised that "the pattern is fixed per pixel and a
 * frame drawn either way has to dither the same": the plate's own finish, the
 * lens pass's, the focus passes' and the post chain's all include the one
 * function. On a software adapter they do dither the same. On the owner's
 * Mac they did not. `npm run hdr` drew one plate finished two ways, by the
 * lens pass and by the post chain after it, and 24% of the channels differed
 * by a level and two of 76,800 by two; with the dither's amplitude set to
 * nothing for one run, 2.5% differed and none by two (the half float's
 * rounding, all one way). Both pictures were the same drawn twice, so
 * nothing was random; the differences were even either way, and thicker
 * where the pixel's coordinate was larger.
 *
 * Why. The old hash was the shader world's usual one in floats:
 *
 *   q = fract(p * vec2f(234.34, 435.345)); q += dot(q, q + 34.23); fract(q.x * q.y)
 *
 * It is chaotic in the last bit of that first product on purpose (that is
 * what makes it a hash), and the product is as large as 70,000 at the far
 * side of a 160 pixel picture and millions on a real canvas, so its fract
 * is only good to a few thousandths. A compiler is free to fuse the multiply
 * into the fract's subtraction (a fused multiply-add keeps bits the plain
 * product rounds away), and Metal's does so in one program and not in
 * another, depending on what surrounds the call. One last bit there is a
 * different dither value here. Nothing in WGSL lets a shader forbid it.
 *
 * So the hash is done in integers, where there is nothing to round: the
 * pixel's own column and row as unsigned integers, mixed by two odd
 * constants and a finaliser of shifts and multiplies (the "lowbias32" one,
 * chosen by its author's search for the least bias among such finalisers),
 * all modulo 2^32, which WGSL defines exactly. The top 24 bits become a
 * float in [0, 1) by one multiply by 2^-24, which is exact. The noise is
 * white, as the old one was; the pattern is a different one, so every
 * look's picture moves by the dither's own width against the pictures drawn
 * before, and by nothing more (`npm run samelook` against the commit before
 * this one).
 *
 * The CPU's twin below is the same arithmetic, and `npm run hdr` holds the
 * adapter to it bit for bit over a field of pixels, in a compute shader that
 * is a third program again.
 */

/** Two odd multipliers that spread a column and a row over 32 bits (the golden ratio's, and one of xxHash's primes). */
const HASH_X = 0x9e3779b1;
const HASH_Y = 0x85ebca77;

/**
 * hashFinish(p): a number in [0, 1) for the pixel that holds the point p
 * (a fragment's centre, or that centre moved by a constant: only the pixel
 * it lands in counts). Part of FINISH_WGSL (wgsl/plate.ts).
 */
export const DITHER_HASH_WGSL = /* wgsl */ `
fn hashFinish(p: vec2f) -> f32 {
  let c = vec2u(max(floor(p), vec2f(0.0)));
  var h = c.x * ${HASH_X}u + c.y * ${HASH_Y}u;
  h ^= h >> 16u;
  h *= 0x7feb352du;
  h ^= h >> 15u;
  h *= 0x846ca68bu;
  h ^= h >> 16u;
  return f32(h >> 8u) * 5.9604644775390625e-8;
}
`;

/** The CPU's twin of hashFinish, for the pixel at column x and row y (whole numbers, none negative). */
export function ditherHash(x: number, y: number): number {
  let h = (Math.imul(x >>> 0, HASH_X) + Math.imul(y >>> 0, HASH_Y)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 8) * 5.9604644775390625e-8;
}
