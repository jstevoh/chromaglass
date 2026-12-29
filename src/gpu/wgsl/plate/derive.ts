/**
 * The derive pass WGSL (PLAN 50e, moved verbatim from `../plate.ts`): per-texel
 * dye slope and optical path gradient worked out once per step at the plate's
 * resolution.
 */

import { SURFACE_PATH_WGSL } from '../caustic';
import { CALC_OPL_WGSL, VIEW_PROPS_WGSL } from '../plateView';
import { DYE_INDEX_WGSL } from '../dyeIndex';
import { EDGE_TAKES, RELIEF_GAIN } from '../plateTransmit';
import { DECODE, HEAD, SAMPLING, VERT } from './shared';
import { DISH_GAP_METRES, DISH_GAP_RANGE, DISH_REST_GAP } from '../../../lib/turntable';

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
// Marangoni pool layer thickness H = h / h₀ (r32float, PLAN 47g, 47g-4); 1×1 blank when Pool Depth is 0.
@group(0) @binding(9) var layerSrc: texture_2d<f32>;
${SURFACE_PATH_WGSL}
// Water, n 1.333 (589 nm, room temperature); .w holds the path less it (38u-20).
const N_CLEAR: f32 = 1.333;

${VIEW_PROPS_WGSL}

${DYE_INDEX_WGSL}
${CALC_OPL_WGSL}
/*
  One tap's delay against the air it replaces, (n - 1)h, from its own view,
  poured index, and temperature ΔT: calcOpl's n·h less the column's depth h
  in rest gaps (calcOpl's own h), as the lamp's picture already takes it
  (plateLamp.ts lampDelayAt). A ray is tilted by the slope of the delay, not
  of n·h: where the gap's own depth changes, the glass beside the column
  keeps air in what the liquid gave up, so a gap's slope bends by n - 1 of
  it, a quarter of n for water. The dye's, the oil's and a film's steps
  (h times the index step) are the same either way. On a flat dish only a
  film's thinned gap (the meniscus) moves, and darkfield reads 13 of 13
  flat either way; on the clock glass (PLAN 42a-1, #1872, 3 mm in the
  middle to 1 mm at the rim) n·h counted the dish's own curve four times
  over, and its bend at the rim reached 0.64 of the aperture against the
  ring's 1.1, so Dark Field lit the whole plate (in npm run darkfield the
  foam's cell middles read 213 levels where they read 0 flat; 78 with
  this).

  The 78 that were left are the dish's own lens. Water filling a clock glass
  at rest is a thick plano-convex lens 3 mm deep in the middle and 1 mm at
  the rim, and with (n - 1)h alone its slope still tilted every ray at the
  rim by about a third of the ring's angle, so Dark Field washed the plate
  azure (npm run foamoptics, optics off: 41.0% of the plate azure against
  under 20%) and the foam's middles were never dark. A real overhead
  projector does not see that lens as a picture: its condenser (the
  Fresnel stage under the dish) is set for the dish it carries, focusing
  the lamp through the full dish onto the projection lens, so the resting
  liquid's power is part of the condenser and only what moves on it, a
  wave, a drop, a film, a press, bends light out of the pupil. The owner
  chose that set-up on 12-23 (PLAN 19ak-74e). So each tap's delay is taken
  against the dish at rest: the clear water the resting dome holds, (1.333
  - 1) times its depth, comes off, the dome laid exactly as the solver lays
  it (gap.ts restGap: the cover's mean less DISH_REST_GAP x plateCurve x
  (2r^2 - 1), clamped to the gap's range), from the solver's own cover gap
  (U.dishCover) and Plate Shape (U.dishCurve). On a flat dish the term is
  the same at every tap and its slope is nought, so every flat look draws
  as before; grooves (Glass Grooves) are not part of it, because a groove
  is a scratch in the glass the condenser cannot be set for, and it still
  bends. Where the dish is dry the term still comes off, and the empty
  glass bends the other way, as an empty dish on a projector focused for
  a full one does.
*/
fn dishRestDepth(uv: vec2f) -> f32 {
  let d = uv - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  return oplDepth(clamp(U.dishCover - ${DISH_REST_GAP} * U.dishCurve * (r2 - 0.5) * 2.0, ${DISH_GAP_RANGE[0]}, ${DISH_GAP_RANGE[1]}));
}

fn layerOn() -> bool { return U.layerDepthM > 0.0 && textureDimensions(layerSrc).x > 1u; }
fn layerHAt(uv: vec2f) -> f32 {
  let dims = vec2i(textureDimensions(layerSrc));
  let p = uv * vec2f(dims) - 0.5;
  let b = vec2i(floor(p));
  let f = p - floor(p);
  let hi = dims - 1;
  let a = max(textureLoad(layerSrc, clamp(b, vec2i(0), hi), 0).r, 0.0);
  let c = max(textureLoad(layerSrc, clamp(b + vec2i(1, 0), vec2i(0), hi), 0).r, 0.0);
  let d = max(textureLoad(layerSrc, clamp(b + vec2i(0, 1), vec2i(0), hi), 0).r, 0.0);
  let e = max(textureLoad(layerSrc, clamp(b + vec2i(1, 1), vec2i(0), hi), 0).r, 0.0);
  return mix(mix(a, c, f.x), mix(d, e, f.x), f.y);
}
fn layerDepthRest(uv: vec2f) -> f32 { return U.layerDepthM * layerHAt(uv) / ${DISH_GAP_METRES}; }

fn oplAt(dyeN: f32, uv: vec2f, oilC: f32, hasAir: bool) -> f32 {
  var v = viewProps(uv);
  // Deep in a bubble there is no oil to have a share of: the middle's, as the dye's taps are held (airShare, 38h-16ck).
  if (hasAir) { v.x = mix(v.x, oilC, airShare(tex2(airSrc, uv).r)); }
  if (layerOn()) {
    let h = layerDepthRest(uv);
    return (oplIor(dyeN, v, pouredDn(uv) + tempDn(uv, v)) - 1.0) * h - (N_CLEAR - 1.0) * dishRestDepth(uv);
  }
  return calcOpl(dyeN, v, pouredDn(uv) + tempDn(uv, v)) - oplDepth(v.y) - (N_CLEAR - 1.0) * dishRestDepth(uv);
}

fn deriveTexel(in: VsOut) -> vec4f {
  let macroAmt = clamp(U.macroOn, 0.0, 1.0);
  let closeup = macroAmt > 0.001;
  let isCamera = U.photo > 0.5 || closeup;
  // The camera's views keep their own slope. The closeup's .w is the dye's
  // path alone, whole, its stand-in index at 0.015 (no dial moves it), for
  // camLap (PLAN 18e-7; plateTransmit.ts says why). Under Dark Field (with no
  // physical camera height competing for .z) it falls through to the same
  // optical-path stencil the projector uses, keeping camPath in .w (PLAN 47b-5).
  // Edge Lamps needs that slope too, and which way it runs, so .w comes over to the whole path
  // over the dial's first tenth (EDGE_TAKES, plateTransmit.ts, PLAN 62-4).
  var camPath = 0.0;
  let cameraDark = isCamera && (U.darkField > 0.001 || U.edgeLamp > 0.001) && U.cameraOn <= 1;
  if (isCamera) {
    // Whole-cell mean density (cellDensity, PLAN 31s-3 / 31s-8): a single texel
    // read at 768 (4 texels/cell) combed thin rims when camLap sampled derived.w.
    if (closeup) { camPath = calcOpl(cellDensity(src, airSrc, in.uv, 0.0, false) * 0.015, vec3f(0.0, 0.03, 0.0), 0.0); }
    if (!cameraDark) {
      var shMm = 0.0;
      if (U.cameraOn > 1) {
        let shN = i32(textureDimensions(surfaceSrc).x);
        shMm = select(-1.0, surfaceAt(in.uv, shN) * 1000.0, shN >= 4);
      }
      return vec4f(sobelGrad(src, airSrc, in.uv), shMm, camPath);
    }
  }

  let cell = 1.0 / U.logicalGrid;

  // Every density here is the mean of its whole cell, the bubbles' air held
  // at the middle's own (cellDensity, PLAN 31s-8: one read per cell at 768
  // saw one texel in four and drew the flower again).
  let hasAir = textureDimensions(airSrc).x > 1u;
  let cC = cellDye(src, airSrc, in.uv, vec2f(0.0), false);
  let dC = cC.x;
  let vC = viewProps(in.uv);
  let useLayer = layerOn();
  let hLayerC = select(0.0, layerDepthRest(in.uv), useLayer);
  let oC = select(
    calcOpl(cC.y, vC, pouredDn(in.uv) + tempDn(in.uv, vC)),
    (oplIor(cC.y, vC, pouredDn(in.uv) + tempDn(in.uv, vC)) - 1.0) * hLayerC,
    useLayer,
  );

  /*
    Each tap's own view and poured index, always (PLAN 18e-13). The pass
    used to read them only where the middle itself had oil, a film or a
    pour (more than 0.001 of one), and otherwise gave every tap the
    middle's view, on the reasoning that the oil's tanh never quite
    reaches 0 beside a drop. It does: the solver's tail runs to zero and a
    little under it (Splodascope after five seconds in the lab, 192²: of
    the water within the stencil's three cells of a drop, one cell in eight
    at 0.001 or less, most of those below zero and packed as 0; three cells
    out, one in five), and it crosses 0.001 cell by cell, wherever the flow
    leaves it. A water cell under the
    line saw no oil in any tap, found no step in the path, and drew none of
    the pupil loss (oplPupilLoss) its neighbour over the line drew from the
    same rim three cells away. So the dark band round every drop, the light
    its curved wall bends past the projector's lens, was punched with
    cell-sized pale holes, and in the strip of water between two drops,
    where both bands meet, the holes ran down its middle as a beaded pale
    line, a cell a bead: what the owner saw between Splodascope's drops on
    a 120 Hz Retina screen (2026-12-07). A real rim bends the light by its
    slope, and how much oil a cell three cells away holds has nothing to do
    with it. Reading the taps' own views costs one packed load a tap (the
    taps already read the dye and the heat), and the pour's stays free on a
    plate with nothing poured (pouredDn returns at once on a 1×1 species).
  */

  // The slope and the optical path's gradient from the same taps, at one
  // cell apart with Gaussian weights, each the mean of its cell (sobelGrad
  // says why: taps that see only part of the plate copy every narrow drop
  // to where they stand, eight times round it). No dial is in the path
  // (38u-10): Boundary Contrast is defocusShadow's gain, not an index.
  // Glossiness enters only after the loop, on the dye's share (18e-13c).
  var gs = vec2f(0.0);
  var go = vec2f(0.0);
  var gd = vec2f(0.0);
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
      let o = oplAt(c.y, uv, vC.x, hasAir);
      gs += k * (w * d);
      go += k * (w * o);
      // The dye's own share, on the middle's column (18e-13c below).
      let gdTerm = select(
        calcOpl(c.y, vC, 0.0) - calcOpl(0.0, vC, 0.0),
        (oplIor(c.y, vC, 0.0) - oplIor(0.0, vC, 0.0)) * hLayerC,
        useLayer,
      );
      gd += k * (w * gdTerm);
      m2 += f32(i * i) * w;
    }
  }
  // Inside a bubble's air there is no dye column to slope.
  let dyeHere = 1.0 - airAt(airSrc, in.uv);
  let g = gs * (3.0 / m2) * dyeHere;
  /*
    Glossiness on the dye's share of the bend, and only there (PLAN
    18e-13c). Glossiness is the relief of the dye's surface (reliefGain,
    plateTransmit.ts): 0 is the real relief, and past it a show asks for a
    dye surface steeper than the liquid makes, 1 to 1 + RELIEF_GAIN times.
    The bend the pupil loss and Dark Field read (oplTheta) took that gain
    as the dye normal's slope over the raw dye slope, applied to the whole
    path's gradient: so the oil's rim, a film's wall and the gap's own
    curve bent the light 1.9 times their Snell angle at Splodascope's 0.3
    wherever a dye sloped beside them, and 1 times where it did not. That
    switch drew stair-edged cores where a drop's 8-bit dye was flat in
    patches (18e-13); #1319 took the gain on flat dye too, and with it on
    slopes no dye made at all: Foam Light's cells are each one flat dye, its
    meniscus walls the oil's and the gap's own shape, and under Dark Field
    the ring's light, bent 1.9 times, fell past the catch and the foam went
    black (one plate's near-black 47.0% of the frame before #1319, 72.3%
    after: npm run backfoam's scene, 384²). Here the dial reaches what it is
    the dial of: the taps measure the dye's own share of the path beside
    the whole, each tap's dye index through the middle's own column (so the
    share's slope is the dye's alone: a tap's own gap and oil would bring
    the gap's curve and the oil's rim back in under a dyed column, scaled by
    the dye's index, which a high Dye Index Boost makes large), and the
    gain steepens that share alone, as a vector, so where the dye and the oil slope the same way the bend is
    exactly the whole with the dye's part made steeper. Flat dye gains
    nothing and goes to nothing smoothly as its slope does (no switch, so
    no stair); an oil rim and a film's wall bend at their real slope; at
    Glossiness 0 the path is the one it was. oplTheta then takes only the
    bubble mask from the normal.
  */
  let more = select(0.0, ${RELIEF_GAIN.toFixed(1)} * U.glossiness, U.glossiness >= 0.005);
  let oplGrad = length((go + more * gd) * (3.0 / m2) * dyeHere);

  let wholeW = select(surfacePath(oC, vC, in.uv) - N_CLEAR, oC, useLayer);
  var outW = select(wholeW, camPath, isCamera);
  if (U.edgeLamp > 0.001) { outW = mix(outW, wholeW, ${EDGE_TAKES}); }
  return vec4f(g, oplGrad, outW);
}
`;
