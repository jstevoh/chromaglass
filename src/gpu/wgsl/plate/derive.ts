/**
 * The derive pass WGSL (PLAN 50e, moved verbatim from `../plate.ts`): per-texel
 * dye slope and optical path gradient worked out once per step at the plate's
 * resolution.
 */

import { DYE_INDEX_WGSL } from '../dyeIndex';
import { DECODE, HEAD, SAMPLING, VERT } from './shared';

/**
 * The derive pass: the neighbourhood of each texel, worked out once a frame at
 * the plate's own resolution. The display interpolates it.
 */
export const DERIVE_WGSL = `${HEAD}${SAMPLING}${DECODE}${VERT}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var viewSrc: texture_2d<u32>;
/*
  The poured liquids' species (PLAN 18d, src/lib/liquidProps.ts), the
  solver's own rgba32float field: r the share of the column that is poured
  liquid, a the share-weighted sum of their refractive indices (each bottle's
  own, from the shelf's table in src/types.ts: glycerine 1.4746, syrup
  1.452, alcohol 1.361, milk 1.345). Read with textureLoad, never sampled:
  a 32-bit float texture is not filterable (the layout says so in
  deriveLayout, src/gpu/plate.ts). 1×1 and empty when nothing is poured.
*/
@group(0) @binding(4) var speciesSrc: texture_2d<f32>;
// The bubbles' air, 1x1 blank with none, read as missing dye (plateSlope.ts).
@group(0) @binding(5) var airSrc: texture_2d<f32>;

// Water, n 1.333 (589 nm, room temperature); .w holds the path less it (38u-20).
const N_CLEAR: f32 = 1.333;

fn viewProps(uv: vec2f) -> vec3f {
  let dims = textureDimensions(viewSrc);
  if (dims.x <= 1u) { return vec3f(0.0, 0.03, 0.0); }
  let coord = clamp(vec2i(uv * vec2f(dims)), vec2i(0), vec2i(dims) - 1);
  let q = textureLoad(viewSrc, coord, 0);
  let oil = unpack2x16unorm(q.x).y;
  let gap = unpack2x16unorm(q.w).x * 0.06;
  let film = f32(q.w >> 24u) / 255.0;
  return vec3f(oil, gap, film);
}

/*
  How far the poured liquids raise the column's index above the clear
  liquid's (PLAN 18d-9): a share r of the column replaced by liquids whose
  indices sum, share-weighted, to a gives n = (1 − r)·n_clear + a, so the
  rise is a − r·n_clear. A column that is all glycerine reads
  1.4746 − 1.333 = 0.1416; half glycerine, half water, half that (a mixture's
  index is close to linear in its volume shares, the Arago–Biot rule, and
  the field carries exactly those shares).
*/
fn pouredDn(uv: vec2f) -> f32 {
  let dims = textureDimensions(speciesSrc);
  if (dims.x <= 1u) { return 0.0; }
  let coord = clamp(vec2i(uv * vec2f(dims)), vec2i(0), vec2i(dims) - 1);
  let sp = textureLoad(speciesSrc, coord, 0);
  return sp.a - sp.r * N_CLEAR;
}

${DYE_INDEX_WGSL}
/*
  The optical path through the column, OPL = n·h, with h in rest gaps
  (DISH_REST_GAP, 6 mm on the 0.2 m dish), so a column of clear water at
  rest reads 1.333. dyeN is dyeDn's (dyeIndex.ts), v is viewProps' (oil,
  gap, film), dn is pouredDn's: every term an index rise, so they add.
*/
fn calcOpl(dyeN: f32, v: vec3f, dn: f32) -> f32 {
  let deltaOil = v.x * 0.137;
  let deltaFilm = v.z * 0.087;
  let n = N_CLEAR + dyeN + deltaOil + deltaFilm + dn;
  let gap = v.y;
  let h = select(1.0, clamp(gap / 0.03, 0.3, 3.0), gap > 0.001);
  return n * h;
}

// One tap's optical path, from its own view and its own poured index.
fn oplAt(dyeN: f32, uv: vec2f) -> f32 {
  return calcOpl(dyeN, viewProps(uv), pouredDn(uv));
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let macroAmt = clamp(U.macroOn, 0.0, 1.0);
  let closeup = macroAmt > 0.001;
  let isCamera = U.photo > 0.5 || closeup;
  // The camera's views keep their own slope. The closeup's .w is the dye's
  // path alone, whole, its stand-in index at 0.015 (no dial moves it), for
  // camLap (PLAN 18e-7; plateTransmit.ts says why).
  if (isCamera) {
    var path = 0.0;
    if (closeup) { path = calcOpl(decodeDensity(tex2(src, in.uv).a) * 0.015, vec3f(0.0, 0.03, 0.0), 0.0); }
    return vec4f(sobelGrad(src, airSrc, in.uv), 0.0, path);
  }

  let cell = 1.0 / U.logicalGrid;

  // Every density here is the mean of its whole cell, the bubbles' air held
  // at the middle's own (cellDensity, PLAN 31s-8: one read per cell at 768
  // saw one texel in four and drew the flower again).
  let hasAir = textureDimensions(airSrc).x > 1u;
  let cC = cellDye(src, airSrc, in.uv, vec2f(0.0), false);
  let dC = cC.x;
  let vC = viewProps(in.uv);
  let oC = calcOpl(cC.y, vC, pouredDn(in.uv));

  // Each tap's own view and poured index wherever either can differ from
  // the middle's: oil, a film, or any liquid poured (the species is 1×1
  // with none, so a plate with nothing poured pays for none of these reads).
  let poured = textureDimensions(speciesSrc).x > 1u;
  let perTap = vC.x > 0.001 || vC.z > 0.001 || poured;

  // The slope and the optical path's gradient from the same taps, at one
  // cell apart with Gaussian weights, each the mean of its cell (sobelGrad
  // says why: taps that see only part of the plate copy every narrow drop
  // to where they stand, eight times round it). No dial is in the path
  // (38u-10): Boundary Contrast is defocusShadow's gain, not an index.
  var gs = vec2f(0.0);
  var go = vec2f(0.0);
  var m2 = 0.0;
  for (var j = -3; j <= 3; j++) {
    for (var i = -3; i <= 3; i++) {
      let r2 = i * i + j * j;
      if (r2 == 0 || r2 > SLOPE_REACH2) { continue; }
      let w = slopeWeight(r2);
      let k = vec2f(f32(i), f32(j));
      let uv = in.uv + k * cell;
      let c = cellDye(src, airSrc, uv, cC, hasAir);
      let d = c.x;
      var o: f32;
      if (perTap) { o = oplAt(c.y, uv); } else { o = calcOpl(c.y, vC, 0.0); }
      gs += k * (w * d);
      go += k * (w * o);
      m2 += f32(i * i) * w;
    }
  }
  // Inside a bubble's air there is no dye column to slope.
  let dyeHere = 1.0 - airAt(airSrc, in.uv);
  let g = gs * (3.0 / m2) * dyeHere;
  let oplGrad = length(go * (3.0 / m2) * dyeHere);

  return vec4f(g, oplGrad, oC - N_CLEAR);
}
`;
