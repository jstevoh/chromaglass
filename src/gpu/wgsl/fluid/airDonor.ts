/**
 * The concentration a cell with air in it hands on, solved in a pass of its own (38h-16b, 15g-8f).
 *
 * Under a bubble the liquid left in a cell is a film: far less than one flux-form step moves
 * through it. The film is mixed right through in the step, so what leaves it carries
 *
 *   c = give * (what it holds + the sum over its faces of what comes in * the c of the cell it comes from)
 *
 * and that sum reaches as deep as the bubble is wide, because the cell it comes from is a film
 * itself. The carry used to work this out where it stood, two cells deep, counting deeper colour
 * at the least it could be: nothing. Nothing was lost, since the carry only moves amounts from one
 * side of a face to the other, but it arrived late. A bubble giving its liquid back as it shrinks
 * left the ring it had freed short of colour and piled the difference up at its new rim.
 *
 * A shader cannot go deeper in line: WGSL pastes a function in at every call, and each cell deeper
 * is four more calls inside every one of the last. So the sum is iterated here instead, one cell
 * deeper a step, into a texture every face of the carry then reads once. It starts from the least
 * a film can hand on, its own colour, and every step only adds colour that really is on its way, so
 * stopping early is still a lower bound and never invents colour. Both sides of a face read the
 * same texel, so what one cell gives the next still gets to the bit, however far the sum has run.
 */
import { HEAD, W } from './shared';
import { airLiquidAt } from './airCarry';

/** The split carry's first substep reads the water as what the pair has over its oil (split.ts, shares). */
const WATER_OF = `let d = max(textureLoad(src, q, 0), vec4f(0.0));
  return d - clamp(textureLoad(oil, q, 0), vec4f(0.0), d);`;

const holds = (split: boolean): string => `fn holds(p: vec2i, n: i32) -> vec4f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  ${split ? WATER_OF : 'return textureLoad(src, q, 0);'}
}`;

/** Where the sum starts: every cell's own colour over its room, with nothing counted as coming in. */
export function airDonorStart(split: boolean): string {
  return `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var airGive: texture_2d<f32>;
@group(0) @binding(4) var next: texture_storage_2d<rgba32float, write>;
${split ? '@group(0) @binding(5) var oil: texture_2d<f32>;' : ''}
${holds(split)}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  textureStore(next, p, holds(p, n) * textureLoad(airGive, p, 0).r);
}`;
}

/** One cell deeper: a film's colour with what its neighbours hand it, theirs as the last step had it. */
export function airDonorStep(planned: boolean, split: boolean): string {
  return `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var airWas: texture_2d<f32>;
@group(0) @binding(4) var airNow: texture_2d<f32>;
@group(0) @binding(5) var airGive: texture_2d<f32>;
@group(0) @binding(6) var airIn: texture_2d<f32>;
@group(0) @binding(7) var prev: texture_2d<f32>;
@group(0) @binding(8) var next: texture_storage_2d<rgba32float, write>;
${planned ? '@group(0) @binding(9) var<storage, read> sub: array<f32>;' : ''}
${split ? `@group(0) @binding(${planned ? 10 : 9}) var oil: texture_2d<f32>;` : ''}
// East, west, north, south: the order the give pass writes the shares coming in.
const AIR_FACES = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
${holds(split)}
${airLiquidAt(planned ? 'A.a.x * sub[0]' : 'A.a.x')}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  if (liquidAt(p, n) >= 1.0) { textureStore(next, p, textureLoad(prev, p, 0)); return; }
  let come = textureLoad(airIn, p, 0);
  var v = holds(p, n);
  for (var k = 0; k < 4; k++) {
    v += come[k] * textureLoad(prev, clamp(p + AIR_FACES[k], vec2i(0), vec2i(n - 1)), 0);
  }
  textureStore(next, p, v * textureLoad(airGive, p, 0).r);
}`;
}
