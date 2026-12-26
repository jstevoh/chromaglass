/**
 * What the old plate's kernels share about air: how much of a cell is
 * liquid, and how much liquid crosses each of its faces in a substep
 * (PLAN 38h-16ag).
 *
 * Three kernels must agree on these to the bit. `airGiveKept` sizes the
 * room a cell divides its amount among, `bodyAdvectAir` moves the amount,
 * and `airLevels`, which the levelling after them reads (`airLiftTiles` and
 * `airExclude`, gap.ts), works out from the same faces how much liquid the
 * carry left standing where the air now is. A second spelling of the Courant number in any one
 * of them would be a second flow.
 */
import { KEPT_FACE } from './held';

/** The liquid's share of a cell the air covers by `a`, with `bubbleClear` = `clear`. */
export const AIR_LIQUID = /* wgsl */ `
fn airLiquid(a: f32, clear: f32) -> f32 { return 1.0 - clear * clamp(a, 0.0, 1.0); }
`;

/**
 * The Courant numbers through a cell's four faces this substep, on the faces
 * `pressedFaces` kept (`kept`, bound by the caller under that name).
 * `A.b.y` is one substep's displacement in every kernel that uses this.
 */
export const AIR_FACES = /* wgsl */ `
${KEPT_FACE}
// The Courant number through the face a → a + e this substep: bodyAdvectAir's own.
fn airFaceC(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  return clamp(keptVel(a, e, n) * A.b.y * f32(n), -0.45, 0.45);
}
// Outward positive: east, west, north, south.
fn airFaces(a: vec2i, n: i32) -> vec4f {
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  return vec4f(airFaceC(a, x, n), -airFaceC(a - x, x, n), airFaceC(a, y, n), -airFaceC(a - y, y, n));
}
`;
