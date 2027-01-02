import { HEAT_ROUND_WGSL } from '../halfStore';

/**
 * The air's half of a carry of what the liquid holds (PLAN 15g-8b, 15g-8e):
 * how much liquid a cell holds this substep, and what a cell with air in it
 * hands on per unit of that liquid. The rule itself, and why it is two rings
 * deep, is the comment above airLiquid in wgsl/fluid.ts, whose carries of
 * amounts (the colour, its shares, the species riding with it) take it; this
 * module holds the pieces so the oil's own carry (`mixAdvectSub`, the mix)
 * can take the same air, which it did not.
 *
 * What was reported (2026-12-10, the owner's Mac film of PR 1435): on Oil &
 * Water the dye's hole stuck out past the round bubble, a dark tail above
 * and below it. Traced in the lab (38h-19c): the dark tail is clear oil, oil
 * with none of its colour, hugging the pocket. The colour's carry empties a
 * cell as the air arrives in it, the liquid going out across the faces and
 * taking its colour; the oil's carry did not, so under a bubble the oil
 * stayed where it was (0.149 of the pool's oil left in a whole bubble's
 * middle on main, `npm run bubbleair` id `mix`, 0.22 with the PR before this
 * one) while its colour left. Where the air moved on, that oil was laid back
 * without its colour: clear oil, drawn dark by the oil's index at the
 * meniscus, trailing the pocket. The air does not take the water's colour
 * and leave the oil it is dissolved in; both are the liquid, and the liquid
 * goes. So the oil's share rides the same donor rule: a cell with air in it
 * hands on its oil per unit of its liquid, mixed with what comes in
 * (airDonor.ts), as the colour's does.
 */

/*
  The liquid a cell all air still holds (the film wetting the glass): only
  keeps a room from nothing; nothing divides by it (wgsl/fluid.ts).
*/
export const LIQUID_LEAST = 0.005;

/**
 * Per-tile air mark written once a step by `airTileMark` (`fluid/airDonor.ts`):
 * slot 0 is `airAllTiles` (1 forces every tile on, including `airDonor`'s
 * empty-film early return), and slot `1 + tx + ty * tw` is 1 when tile
 * `(tx, ty)` or an orthogonal 1-cell border outside it has air in `airWas`
 * or `airNow`.
 */
export function airTileWgsl(binding: number): string {
  return `@group(0) @binding(${binding}) var<storage, read> airTiles: array<u32>;
fn airTileIdx(p: vec2i, n: i32) -> u32 {
  let tw = (u32(n) + 7u) >> 3u;
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  return 1u + (u32(q.x) >> 3u) + (u32(q.y) >> 3u) * tw;
}
fn airTileOn(p: vec2i, n: i32) -> bool {
  return airTiles[airTileIdx(p, n)] != 0u;
}
`;
}

/**
 * How much liquid a cell holds at this substep, for the air's carries and
 * airGive. `frac` is the share of the step done before this substep, `room`
 * how much of a cell the air takes (bubbleClear): A.a.y in the colour's
 * carries and airGive, whose arguments carry the substep's index in A.a.x;
 * the mix's carry keeps its index in A.a.y and takes the room in A.a.w.
 */
export function airLiquidAt(frac: string, room = 'A.a.y'): string {
  return `fn liquidAt(q: vec2i, n: i32) -> f32 {
  if (${room} <= 0.0) { return 1.0; }
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let was = clamp(textureLoad(airWas, c, 0).r, 0.0, 1.0);
  let now = clamp(textureLoad(airNow, c, 0).r, 0.0, 1.0);
  return max(1.0 - ${room} * mix(was, now, clamp(${frac}, 0.0, 1.0)), ${LIQUID_LEAST.toFixed(4)});
}
`;
}

/** Which carry reads the donor: one field, the colour's two shares through one index, a pair of textures, or the mix. */
export type AirDonorKind = 'plain' | 'split' | 'pair' | 'mix';
/**
 * What a cell with air in it hands on per unit of liquid, as the carry reads it.
 *
 * It is solved before the carry, in a pass of its own (wgsl/fluid/airDonor.ts), because the answer
 * reaches as deep as the bubble is wide. It used to be worked out here, two cells deep, and a
 * shrinking bubble gave the ring it freed back 4% short of its colour (38h-16b). Now a face costs
 * one read. The pair carry hands the donor's texture in beside its field's, since one flux serves
 * both of its textures; the split carry picks by the share index its mx takes.
 */
export function airDonorFns(kind: AirDonorKind): string {
  const at = 'clamp(a, vec2i(0), vec2i(n - 1))';
  if (kind === 'mix') { return `fn airDonor(a: vec2i, n: i32) -> vec3f { return textureLoad(airDon, ${at}, 0).xyz; }\n`; }
  if (kind === 'pair') { return `fn airDonor(don: texture_2d<f32>, a: vec2i, n: i32) -> vec4f { return textureLoad(don, ${at}, 0); }\n`; }
  if (kind === 'split') {
    return `fn airDonor(t: i32, a: vec2i, n: i32) -> vec4f {
  let q = ${at};
  if (t == 1) { return textureLoad(airDon2, q, 0); }
  return textureLoad(airDon, q, 0);
}
`;
  }
  return `fn airDonor(a: vec2i, n: i32) -> vec4f { return textureLoad(airDon, ${at}, 0); }\n`;
}

/*
  The mix's carry taking the air: mixAdvectSub's upwind values, where either
  cell of a face has air, become the colour's (first order, the donor's own
  liquid where it has no air, airDonor's where it has), for the soap and the
  acid carried as amounts and for the oil's share carried by volume alike.
  The room is A.a.w (mixArgs); with no air on the plate every liquidAt is 1
  and the carry is mixAdvectSub's exactly. airGive runs before each substep
  with the colour's own arguments for that substep (carrySubsteps), whose
  faces are these: the thin solve's (THIN_FACE), both carries' through
  thinFaced. The three air textures come after the mix's own gap (binding 9).
*/
const MIX_UP_A = '    f = c * (mx(a, n) + 0.5 * (1.0 - c) * s);';
const MIX_UP_B = '    f = c * (mx(b, n) - 0.5 * (1.0 + c) * s);';
const MIX_VOL = '    rFlux = hf0 * co * ro;';
const MIX_GAP = '@group(0) @binding(9) var<storage, read_write> mixGap: array<f32>;';
const MIX_N = '  let p = vec2i(id.xy);\n  let n = i32(S.n);';
export function airMixed(src: string): string {
  for (const s of [MIX_UP_A, MIX_UP_B, MIX_VOL, MIX_GAP, MIX_N]) {
    if (src.split(s).length !== 2) throw new Error(`mixAdvectSubAir cannot take the air: "${s.trim()}" moved`);
  }
  const at = src.indexOf('fn flux(');
  const fns = `@group(0) @binding(10) var airWas: texture_2d<f32>;
@group(0) @binding(11) var airNow: texture_2d<f32>;
@group(0) @binding(12) var airDon: texture_2d<f32>;
${airTileWgsl(13)}
var<private> tileAir: bool;
${airLiquidAt('A.a.y * sub[0]', 'A.a.w')}
${airDonorFns('mix')}
// The value carried across a → b with the flow's sign c: the carry's own
// (hi) where neither cell has air, else the upwind donor's per unit of liquid.
fn airUp(a: vec2i, b: vec2i, c: f32, hi: vec3f, n: i32) -> vec3f {
  if (!tileAir) { return hi; }
  let la = liquidAt(a, n);
  let lb = liquidAt(b, n);
  if (la >= 1.0 && lb >= 1.0) { return hi; }
  let d = select(b, a, c >= 0.0);
  return select(airDonor(d, n), mx(d, n), select(lb, la, c >= 0.0) >= 1.0);
}
`;
  return (src.slice(0, at) + fns + src.slice(at))
    .replace(MIX_N, `${MIX_N}\n  tileAir = airTileOn(p, n);`)
    .replace(MIX_UP_A, '    f = c * airUp(a, b, c, mx(a, n) + 0.5 * (1.0 - c) * s, n);')
    .replace(MIX_UP_B, '    f = c * airUp(a, b, c, mx(b, n) - 0.5 * (1.0 + c) * s, n);')
    .replace(MIX_VOL, '    rFlux = hf0 * co * airUp(a, b, co, vec3f(ro, 0.0, 0.0), n).r;');
}

/*
  The flux carry's store into a half float, total kept (PLAN 38h-16ag).

  What was measured (`npm run bubblecarry`, the first run of the old plate's
  flux carry, 128 cells): under a bubble growing from radius 0.005 to 0.05 the
  dye and the chemistry kept their totals to the last digit printed (+0.000%)
  and the poured liquids lost 1.198% and 1.915%, through the same kernel, the
  same faces and the same substeps. The difference is where they are kept: the
  lab's dye and chemistry are 32-bit, the poured liquids are half floats on
  every adapter (and so is the dye on one without float32-filterable).

  Why a half float loses it: a growing bubble's liquid goes to the whole
  plate, the level rising everywhere by the bubble's new volume over the
  plate's area, which in one substep is a few parts in 100,000 of what a cell
  far from the bubble holds. A half float's step is a part in 1,024 to 2,048.
  The arithmetic is conserving (what leaves one cell across a face enters the
  next), but each cell's store rounds its small gain to nothing, on every
  substep of every step, while the cells at the rim that gave it up are large
  changes and are stored. So the liquid leaves the rim and never arrives.

  So the store rounds to the half below or the half above at random, with the
  chance of the remainder (heatRoundSeed, the rule the warmth's decay and
  airExclude's levelling already store by, for the same reason): a gain of a
  fortieth of a step lands as a whole step in one cell in forty, and the
  plate's total is kept in expectation, not exactly. That is said plainly
  because it is a weaker word than the 32-bit carry's: one store's error is at
  most a step, the errors are independent between cells and substeps, and
  over a 128 plate they sum to parts in a million. A channel the carry did not
  change is stored as it was read, so a still plate is not stirred by the
  dice. The seed is the frame's time and the substep's place in the step, so
  no two stores of a run draw the same bits.

  The 32-bit kernel is left as it is (airBuilds picks by format): its store
  loses nothing, and the dice would only add noise there.
*/
const HALF_OUT = '  let out = max(textureLoad(src, p, 0) - d, vec4f(0.0));';
const HALF_STORE = '  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));';
export function airHalfStored(src: string, name: string): string {
  for (const s of [HALF_OUT, HALF_STORE]) {
    if (src.split(s).length !== 2) throw new Error(`${name} cannot round its store: "${s.trim()}" moved`);
  }
  return src.replace(HALF_OUT, `  let here = textureLoad(src, p, 0);
  var out = max(here - d, vec4f(0.0));
  let seed = bitcast<u32>(S.time) ^ (bitcast<u32>(A.a.x) * 0x85ebca6bu);
  for (var c = 0u; c < 4u; c++) {
    if (out[c] != here[c]) { out[c] = heatRoundSeed(out[c], p, seed ^ ((c + 1u) * 0x9e3779b9u)); }
  }`) + HEAT_ROUND_WGSL;
}
