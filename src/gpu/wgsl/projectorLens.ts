/**
 * The projector lens pass in WGSL (`gpu/projectorLens.ts`, PLAN 31f-2).
 *
 * Applies the selected projector head lens and optional prism attachment in
 * linear light after the plate display (and any `PlateFocus` / `PlateGlint`
 * pass) and before `WebGPUOutput` (corner pin / 31b warp grid):
 *
 *   - Equidistant (`r = f * theta`) or rectilinear (`r = f * tan theta`) + Brown-Conrady distortion.
 *   - Glass Abbe dispersion `V_d`: lateral colour (`caScale`) and prism facet deviation `delta(lambda)`.
 *   - Petzval field curvature (`|R_P| = n_d * f`): zero blur at centre, softening corners by `r^2` via `DISC48`.
 *   - Relative illumination: `cos^p(theta) * pupilOverlap(s)` in linear light.
 *   - Multi-facet prism attachment: each facet deviates by `delta(lambda)` along `phi_k`,
 *     blurred optically by a symmetric 7-tap disc and conserved in linear light across facets.
 *   - Lays the plate finish (`pictureOut`) once at the end.
 */

import { PLATE_STRUCT } from './plateFields';
import { PHYSICAL_WGSL } from './physicalLight';
import { FINISH_WGSL } from './plate/finish';
import { PROJECTOR_LENS_STRUCT } from './projectorLensFields';

export const PROJECTOR_LENS_WGSL = /* wgsl */ `
${PLATE_STRUCT}
${PROJECTOR_LENS_STRUCT}
@group(0) @binding(0) var<uniform> U: Plate;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var scene: texture_2d<f32>;
@group(0) @binding(3) var markTex: texture_2d<f32>;
@group(0) @binding(4) var<uniform> L: ProjectorLens;

fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }
${PHYSICAL_WGSL}
${FINISH_WGSL}

fn sampleLinear(uv: vec2f) -> vec3f {
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
  return lightIn(tex2(scene, uv).rgb);
}

fn lensUndistortNorm(p: vec2f) -> vec2f {
  let rd = length(p);
  if (rd < 1e-6 || (L.k1 == 0.0 && L.k2 == 0.0)) { return p; }
  var ru = rd;
  for (var i = 0; i < 6; i++) {
    let r2 = ru * ru;
    let r4 = r2 * r2;
    let g = ru * (1.0 + L.k1 * r2 + L.k2 * r4) - rd;
    let gp = max(0.1, 1.0 + 3.0 * L.k1 * r2 + 5.0 * L.k2 * r4);
    ru = max(0.0, ru - g / gp);
  }
  return p * (ru / rd);
}

const DISC48 = array<vec2f, 48>(
  vec2f( 0.1021,  0.0000), vec2f(-0.1303,  0.1194), vec2f( 0.0200, -0.2273), vec2f( 0.1643,  0.2143),
  vec2f(-0.3015, -0.0533), vec2f( 0.2856, -0.1817), vec2f(-0.0955,  0.3554), vec2f(-0.1822, -0.3508),
  vec2f( 0.3953,  0.1444), vec2f(-0.4112,  0.1697), vec2f( 0.1982, -0.4236), vec2f( 0.1465,  0.4670),
  vec2f(-0.4415, -0.2559), vec2f( 0.5180, -0.1139), vec2f(-0.3161,  0.4496), vec2f(-0.0730, -0.5635),
  vec2f( 0.4483,  0.3778), vec2f(-0.6033,  0.0249), vec2f( 0.4401, -0.4379), vec2f(-0.0294,  0.6367),
  vec2f(-0.4187, -0.5018), vec2f( 0.6633,  0.0892), vec2f(-0.5620,  0.3910), vec2f( 0.1536, -0.6826),
  vec2f( 0.3552,  0.6199), vec2f(-0.6944, -0.2215), vec2f( 0.6745, -0.3116), vec2f(-0.2922,  0.6982),
  vec2f(-0.2608, -0.7251), vec2f( 0.6939,  0.3647), vec2f(-0.7708,  0.2032), vec2f( 0.4381, -0.6814),
  vec2f( 0.1394,  0.8110), vec2f(-0.6605, -0.5115), vec2f( 0.8449, -0.0700), vec2f(-0.5840,  0.6313),
  vec2f( 0.0043, -0.8720), vec2f( 0.5939,  0.6547), vec2f(-0.8918, -0.0826), vec2f( 0.7226, -0.5484),
  vec2f(-0.1644,  0.9037), vec2f(-0.4952, -0.7870), vec2f( 0.9075,  0.2487), vec2f(-0.8470,  0.4346),
  vec2f( 0.3347, -0.9028), vec2f( 0.3671,  0.9018), vec2f(-0.8894, -0.4215), vec2f( 0.9506, -0.2931)
);

const HEX7 = array<vec3f, 7>(
  vec3f( 0.0,       0.0,       0.25),
  vec3f( 1.0,       0.0,       0.125),
  vec3f( 0.5,       0.8660254, 0.125),
  vec3f(-0.5,       0.8660254, 0.125),
  vec3f(-1.0,       0.0,       0.125),
  vec3f(-0.5,      -0.8660254, 0.125),
  vec3f( 0.5,      -0.8660254, 0.125)
);

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

override FLIP_Y: f32 = 1.0;
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let uv = in.uv;
  let aspect = L.resolution.x / max(1.0, L.resolution.y);
  let ax = vec2f(1.0 / aspect, 1.0);
  let rad = (uv - 0.5) * vec2f(aspect, 1.0);

  let sensorMmPerRad = L.sensorWidthMm / max(aspect, 1.0);
  let fMm = max(1.0, L.focalLengthMm);
  let pNorm = (rad * sensorMmPerRad) / fMm;
  let pUndist = lensUndistortNorm(pNorm);
  let ru = length(pUndist);
  let theta = select(atan(ru), min(ru, 1.55), L.mapping > 0.5);
  var pRect = pUndist;
  if (L.mapping > 0.5 && ru > 1e-5) {
    pRect = pUndist * (tan(theta) / ru);
  }
  let radScene = pRect * (fMm / sensorMmPerRad);
  let uvBase = radScene / vec2f(aspect, 1.0) + 0.5;

  let ca = (uvBase - 0.5) * (0.5 * L.caScale);
  let petzvalCoc = L.petzvalCoeffPx * dot(radScene, radScene);

  var lin = vec3f(0.0);
  let facets = i32(L.prismFacets + 0.5);
  if (facets > 0) {
    let uvPerTan = (fMm / sensorMmPerRad) * ax;
    let blurR = (max(L.prismBlurPx, petzvalCoc) / L.resolution.y) * ax;
    var wSum = L.prismCenterWeight;
    if (L.prismCenterWeight > 0.0) {
      var c0 = vec3f(0.0);
      for (var t = 0; t < 7; t++) {
        let o = HEX7[t].xy * blurR;
        c0 += vec3f(
          sampleLinear(uvBase + ca + o).r,
          sampleLinear(uvBase + o).g,
          sampleLinear(uvBase - ca + o).b,
        ) * HEX7[t].z;
      }
      lin += c0 * L.prismCenterWeight;
    }
    let stepAng = 6.28318530718 / f32(facets);
    for (var k = 0; k < 8; k++) {
      if (k >= facets) { break; }
      let ang = L.prismAngleRad + f32(k) * stepAng;
      let dir = vec2f(cos(ang), sin(ang));
      let offR = dir * (L.prismTanR * uvPerTan);
      let offG = dir * (L.prismTanG * uvPerTan);
      let offB = dir * (L.prismTanB * uvPerTan);
      var ck = vec3f(0.0);
      for (var t = 0; t < 7; t++) {
        let o = HEX7[t].xy * blurR;
        ck += vec3f(
          sampleLinear(uvBase - offR + ca + o).r,
          sampleLinear(uvBase - offG + o).g,
          sampleLinear(uvBase - offB - ca + o).b,
        ) * HEX7[t].z;
      }
      lin += ck;
      wSum += 1.0;
    }
    lin /= max(1.0, wSum);
  } else if (petzvalCoc < 0.35) {
    lin = vec3f(
      sampleLinear(uvBase + ca).r,
      sampleLinear(uvBase).g,
      sampleLinear(uvBase - ca).b,
    );
  } else {
    let r = petzvalCoc / L.resolution.y;
    for (var i = 0; i < 48; i++) {
      let o = DISC48[i] * r * ax;
      lin += vec3f(
        sampleLinear(uvBase + ca + o).r,
        sampleLinear(uvBase + o).g,
        sampleLinear(uvBase - ca + o).b,
      );
    }
    lin /= 48.0;
  }

  let cosTerm = select(1.0, pow(max(0.0, cos(theta)), L.cos4Power), L.cos4Power > 0.0);
  let sPupil = L.pupilVignette * L.vignette * (ru / max(1e-5, L.sensorEdgeTan));
  var pupil = 1.0;
  if (sPupil > 0.0 && sPupil < 1.0) {
    pupil = (acos(sPupil) - sPupil * sqrt(1.0 - sPupil * sPupil)) * 0.636619772;
  } else if (sPupil >= 1.0) {
    pupil = 0.0;
  }
  lin *= cosTerm * pupil;

  let encoded = lightOut(lin);
  let fragGl = vec2f(in.pos.x, U.resolution.y - in.pos.y);
  return pictureOut(encoded, L.finishMode, uv, fragGl, markTex);
}
`;
