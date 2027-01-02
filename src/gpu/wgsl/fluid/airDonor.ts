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
 * is four more calls inside every one of the last. So the sum is iterated here instead, into a
 * texture every face of the carry then reads once. One cell deeper a pass would need as many passes
 * as the bubble is cells wide, so a pass takes a whole 8 by 8 tile into the workgroup's own memory
 * with the ring of cells round it, and works the sum there: colour crosses the tile in one pass, and
 * the next pass takes it over the ring. The two colours of a checkerboard take turns, so a cell only
 * ever reads neighbours nobody is writing, and the answer is the same on every machine.
 *
 * It starts from the least a film can hand on, its own colour, and every turn only adds colour that
 * really is on its way, so stopping early is still a lower bound and never invents colour. Both sides
 * of a face read the same texel, so what one cell gives the next still gets to the bit, however far
 * the sum has run.
 */
import { HEAD, W } from './shared';
import { airLiquidAt, airTileWgsl } from './airCarry';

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
@group(0) @binding(5) var twin: texture_storage_2d<rgba32float, write>;
${split ? '@group(0) @binding(6) var oil: texture_2d<f32>;' : ''}
${airTileWgsl(split ? 7 : 6)}
${holds(split)}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  if (!airTileOn(p, n)) { return; }
  let v = holds(p, n) * textureLoad(airGive, p, 0).r;
  // Into both of the solve's textures: a tile with no air in it then has nothing to pass on from one to the other.
  textureStore(next, p, v);
  textureStore(twin, p, v);
}`;
}

/**
 * Turns the checkerboard takes in a tile each pass. Colour moves one cell a turn and crosses edges,
 * never corners, so from one corner of the tile's eight cells to the other is fourteen moves, and one
 * more for whichever colour it starts on. Nine, enough straight across, left a bubble of 38 cells
 * radius up to 0.05 of the pool from the finished answer on its diagonals however its passes were
 * counted (fluid/airDonor.ts); with fifteen it is within 0.0003.
 */
const TILE_TURNS = 15;

/** One tile deeper: a film's colour with what its neighbours hand it, those outside the tile as the last pass had them. */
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
${airTileWgsl((planned ? 10 : 9) + (split ? 1 : 0))}
${holds(split)}
${airLiquidAt(planned ? 'A.a.x * sub[0]' : 'A.a.x')}
// The tile with the ring of cells round it, ten to a row.
var<workgroup> tile: array<vec4f, 100>;
var<workgroup> airSeen: atomic<u32>;
var<workgroup> airHere: u32;
fn was(q: vec2i, n: i32) -> vec4f { return textureLoad(prev, clamp(q, vec2i(0), vec2i(n - 1)), 0); }
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) l: vec3u, @builtin(workgroup_id) wg: vec3u) {
  let p = vec2i(id.xy); let n = i32(S.n);
  let tw = (u32(n) + 7u) >> 3u;
  let forceAll = airTiles[0] != 0u;
  if (l.x + l.y == 0u) {
    airHere = select(0u, 1u, forceAll || airTiles[1u + wg.x + wg.y * tw] != 0u);
  }
  if (workgroupUniformLoad(&airHere) == 0u) { return; }
  let film = inGrid(id) && liquidAt(p, n) < 1.0;
  if (film) { atomicOr(&airSeen, 1u); }
  workgroupBarrier();
  if (l.x + l.y == 0u) { airHere = select(atomicLoad(&airSeen), 1u, forceAll); }
  // Most of the plate has no air in it, and there the start pass has already said it all.
  if (workgroupUniformLoad(&airHere) == 0u) { return; }
  let at = i32(l.x + 1u + (l.y + 1u) * 10u);
  tile[at] = was(p, n);
  if (l.x == 0u) { tile[at - 1] = was(p - vec2i(1, 0), n); }
  if (l.x == 7u) { tile[at + 1] = was(p + vec2i(1, 0), n); }
  if (l.y == 0u) { tile[at - 10] = was(p - vec2i(0, 1), n); }
  if (l.y == 7u) { tile[at + 10] = was(p + vec2i(0, 1), n); }
  var own = vec4f(0.0); var come = vec4f(0.0); var give = 0.0;
  if (film) {
    own = holds(p, n);
    come = textureLoad(airIn, p, 0);
    give = textureLoad(airGive, p, 0).r;
  }
  workgroupBarrier();
  for (var t = 0u; t < ${TILE_TURNS}u; t++) {
    if (film && ((l.x + l.y + t) & 1u) == 0u) {
      // East, west, north, south: the order the give pass writes the shares coming in.
      tile[at] = give * (own + come.x * tile[at + 1] + come.y * tile[at - 1] + come.z * tile[at + 10] + come.w * tile[at - 10]);
    }
    workgroupBarrier();
  }
  if (inGrid(id)) { textureStore(next, p, tile[at]); }
}`;
}
