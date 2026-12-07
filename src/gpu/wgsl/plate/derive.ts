/**
 * The derive pass WGSL (PLAN 50e, moved verbatim from `../plate.ts`): per-texel
 * dye slope and optical path gradient worked out once per step at the plate's
 * resolution.
 */

import { SURFACE_PATH_WGSL } from '../caustic';
import { CALC_OPL_WGSL, VIEW_PROPS_WGSL } from '../plateView';
import { DYE_INDEX_WGSL } from '../dyeIndex';
import { DECODE, HEAD, SAMPLING, VERT } from './shared';

/**
 * The derive pass: the neighbourhood of each texel, worked out at the plate's
 * own resolution once each time the field is written (a frame with no write
 * and the same uniforms keeps the last, `deriveKept` in ../../plate.ts, PLAN
 * 47p-7c-2g). The display interpolates it.
 */
export const DERIVE_WGSL = `${HEAD}${SAMPLING}${DECODE}${VERT}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var viewSrc: texture_2d<u32>;
/*
  The poured liquids' species (PLAN 18d, src/lib/liquidProps.ts), the
  solver's rgba32float field: r the poured share of the column, a the
  share-weighted sum of their indices (each bottle's own, src/types.ts).
  Read with textureLoad: a 32-bit float texture is not filterable (as
  deriveLayout says, src/gpu/plate.ts). 1×1 and empty with none poured.
*/
@group(0) @binding(4) var speciesSrc: texture_2d<f32>;
// The bubbles' air, 1x1 blank with none, read as missing dye (plateSlope.ts).
@group(0) @binding(5) var airSrc: texture_2d<f32>;
${SURFACE_PATH_WGSL}
// Water, n 1.333 (589 nm, room temperature); .w holds the path less it (38u-20).
const N_CLEAR: f32 = 1.333;

${VIEW_PROPS_WGSL}

${DYE_INDEX_WGSL}
${CALC_OPL_WGSL}
// One tap's optical path, from its own view, poured index, and temperature ΔT.
fn oplAt(dyeN: f32, uv: vec2f) -> f32 {
  let v = viewProps(uv);
  return calcOpl(dyeN, v, pouredDn(uv) + tempDn(uv, v));
}

fn deriveTexel(in: VsOut) -> vec4f {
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
  let oC = calcOpl(cC.y, vC, pouredDn(in.uv) + tempDn(in.uv, vC));

  // Each tap's own view and poured index wherever either can differ from
  // the middle's: oil, a film, or any liquid poured (the species is 1×1
  // with none, so a plate with nothing poured pays for none of these reads).
  let poured = textureDimensions(speciesSrc).x > 1u;
  let perTap = vC.x > 0.001 || vC.z > 0.001 || poured || U.meniscus > 0.001;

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
      if (perTap) { o = oplAt(c.y, uv); } else { o = calcOpl(c.y, vC, tempDn(uv, vC)); }
      gs += k * (w * d);
      go += k * (w * o);
      m2 += f32(i * i) * w;
    }
  }
  // Inside a bubble's air there is no dye column to slope.
  let dyeHere = 1.0 - airAt(airSrc, in.uv);
  let g = gs * (3.0 / m2) * dyeHere;
  let oplGrad = length(go * (3.0 / m2) * dyeHere);

  return vec4f(g, oplGrad, surfacePath(oC, vC, in.uv) - N_CLEAR);
}
`;
