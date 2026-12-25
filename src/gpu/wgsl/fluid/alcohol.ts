/**
 * Alcohol on the surface (PLAN 42n-1): its evaporation, and the tension it
 * leaves, which the Marangoni flow reads with the soap's.
 *
 * The physics and every number are in `src/lib/alcohol.ts`; the stage that
 * runs these is `src/gpu/fluid/alcohol.ts`. The alcohol is the ethanol the
 * ouzo's solvent field already holds (`.g`, ../fluid/ouzo.ts: an amount in
 * columns at the rest gap, laid by a pour and carried as the species is), so
 * a drop of Alcohol and a drop of Ouzo are the same ethanol to both.
 */

import { HEAD, W } from './shared';
import { HEAT_TO_SOAP } from './marangoni';
import { DISH_GAP_RANGE, DISH_REST_GAP, DISH_GAP_METRES } from '../../../lib/turntable';
import {
  ALCOHOL_OIL_EDGE,
  ALCOHOL_PARTITION,
  ALCOHOL_SIGMA,
  ALCOHOL_VAPOUR_CAP,
  ETHANOL_DENSITY,
  ETHANOL_OIL_SIGMA,
  ETHANOL_SIGMA,
  OIL_AIR_SIGMA,
  WATER_DENSITY,
  WATER_OIL_SIGMA,
  WATER_SIGMA,
} from '../../../lib/alcohol';
import { SOAP_DROP } from '../../fluid/soap';

const f = (v: number): string => v.toPrecision(7);

/** The cell's column in rest columns, its solvent (the column less the anise oil), and the ethanol's share of that solvent: as `ouzoCloud` reads them. */
const COLUMN = `
fn tallOf(g: f32) -> f32 { return max(g, ${DISH_GAP_RANGE[0]}) / ${DISH_REST_GAP}; }
fn ethanolShare(s: vec4f, tall: f32) -> f32 { return clamp(max(s.g, 0.0) / max(tall - max(s.b + s.a, 0.0), 1e-6), 0.0, 1.0); }`;

/** Ethanol mass share and measured surface / interfacial tensions (src/lib/alcohol.ts). */
const SIGMA_WGSL = `
fn massShareOf(phi: f32) -> f32 {
  let f = clamp(phi, 0.0, 1.0);
  let e = f * ${f(ETHANOL_DENSITY)};
  return e / max(e + (1.0 - f) * ${f(WATER_DENSITY)}, 1e-6);
}
fn sigmaOf(phi: f32) -> f32 {
  let w = massShareOf(phi);
  var ws = array<f32, ${ALCOHOL_SIGMA.length}>(${ALCOHOL_SIGMA.map(([w]) => f(w)).join(', ')});
  var ss = array<f32, ${ALCOHOL_SIGMA.length}>(${ALCOHOL_SIGMA.map(([, s]) => f(s)).join(', ')});
  var out = ${f(ETHANOL_SIGMA)};
  for (var i = ${ALCOHOL_SIGMA.length - 1}; i >= 1; i--) {
    if (w <= ws[i]) { out = ss[i - 1] + (ss[i] - ss[i - 1]) * (w - ws[i - 1]) / (ws[i] - ws[i - 1]); }
  }
  return out;
}
fn spreadOf(phi: f32) -> f32 {
  let w = massShareOf(phi);
  let gmo = ${f(WATER_OIL_SIGMA)} + (${f(ETHANOL_OIL_SIGMA)} - ${f(WATER_OIL_SIGMA)}) * w;
  return ${f(OIL_AIR_SIGMA)} - sigmaOf(phi) - gmo;
}`;

export const ALCOHOL_KERNELS: Record<string, string> = {
  /*
    The surface gives its ethanol to the air, once a step, in real seconds.

    The air's coefficient k is the room's draught (A.a.y, m/s) or, where a
    Blow lays its stress this step (breath, τx and τy in pascals on the
    solver's grid), the jet's: its speed √(2τ/ρC_f) over the patch it lands
    on, k = A.a.z·√U (the laminar layer's k goes as √U; A.a.z is k at 1 m/s
    there). The column h is the gap's own depth here, so a pressed, thin
    film loses its alcohol faster than a deep pool. The loss is Henry's
    law's exactly over the step, exp(−k·s/(K·h)), or the capped vapour's
    straight line where that takes less (src/lib/alcohol.ts `evaporate`, the
    same law in TypeScript). Only the ethanol leaves: the anise oil and the
    bottle's share stay, and the column's own volume is taken as unchanged
    (the most a dish loses in a show is a few percent of a thin film).

    A.a.x = the step's seconds; A.a.y = the room's k; A.a.z = the jet's k at
    1 m/s; A.a.w = 2/(ρ_air·C_f), the breath's τ to U².
  */
  alcoholEvaporate: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var breath: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${COLUMN}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let s = textureLoad(src, p, 0);
  if (!(s.g > 0.0)) { textureStore(dst, p, s); return; }
  let tall = tallOf(textureLoad(sq, p, 0).r);
  let h = tall * ${f(DISH_GAP_METRES)};
  let bd = textureDimensions(breath);
  let tau = select(0.0, length(textureLoad(breath, clamp(p, vec2i(0), vec2i(bd) - 1), 0).xy), bd.x > 1u);
  let k = max(A.a.y, A.a.z * sqrt(sqrt(A.a.w * tau)));
  let dilute = s.g * exp(-k * A.a.x / (${f(ALCOHOL_PARTITION)} * h));
  let capped = s.g - A.a.x * k * ${f(ALCOHOL_VAPOUR_CAP)} / ${f(DISH_GAP_METRES)};
  let g = max(0.0, max(dilute, capped));
  let outVal = vec4f(s.r, g, s.b, s.a);
  textureStore(dst, p, select(s, outVal, finite4(outVal)));
}`,

  /*
    What the Marangoni flow is driven by (marangoniFlux, oil.ts), in the
    soap's units: how far the surface tension is pulled under clean water's,
    over the soap's full drop (SOAP_DROP). The soap's part is its coverage
    times Soap Bursts (A.a.x), as the flow read it alone before; over bare
    water the alcohol's is the measured mixture's tension (ALCOHOL_SIGMA, read
    between its points at the column's mass share of ethanol) times Alcohol
    Bursts (A.a.y). Where oil is present in the cell (mix.r > ALCOHOL_OIL_EDGE),
    alcohol acts instead through Keiser et al.'s (2017) spreading parameter
    S = γ_oa − γ_ma(φ) − γ_mo(φ): no spreading drive when S <= 0, and S when
    S > 0. Together soap and alcohol are held at the deeper of the two floors:
    a surface cannot be pulled under the tension of whichever reaches lower
    alone (a full monolayer of soap, or pure alcohol), so a soapy pool and
    alcohol on it do not add past either (a judgement: the ternary mixture's
    own curve is not in the table).

    Written in .g, the channel `alcohol.mjs` and `layer.ts` read; .r carries
    the soap's share, .b the cell's oil share (mix.r) and .a the column's
    ethanol share φ so `alcoholVel` can decide each face without crossing
    into oil when S <= 0 (avoiding the zipper at a water-oil boundary).
  */
  tensionDrive: `${HEAD}
@group(0) @binding(2) var mixT: texture_2d<f32>;
@group(0) @binding(3) var solvent: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${COLUMN}
${SIGMA_WGSL}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let md = textureDimensions(mixT);
  let m = select(vec4f(0.0), textureLoad(mixT, clamp(p, vec2i(0), vec2i(md) - 1), 0), md.x > 1u);
  let oil = clamp(m.r, 0.0, 1.0);
  let soap = clamp(m.g, 0.0, 1.0) * A.a.x;
  let sd = textureDimensions(solvent);
  let s = select(vec4f(0.0), textureLoad(solvent, clamp(p, vec2i(0), vec2i(sd) - 1), 0), sd.x > 1u);
  let phi = ethanolShare(s, tallOf(textureLoad(sq, p, 0).r));
  let bareAlc = (${f(WATER_SIGMA)} - sigmaOf(phi)) / ${f(SOAP_DROP)} * A.a.y;
  let oilAlc = max(0.0, spreadOf(phi)) / ${f(SOAP_DROP)} * A.a.y;
  let alc = select(bareAlc, oilAlc, oil > ${f(ALCOHOL_OIL_EDGE)});
  let deepest = max(A.a.x, A.a.y * ${f((WATER_SIGMA - ETHANOL_SIGMA))} / ${f(SOAP_DROP)});
  let d = vec4f(soap, min(soap + alc, deepest), oil, phi);
  textureStore(dst, p, select(vec4f(0.0), d, finite4(d)));
}`,

  /*
    Synchronises the carried surface-film ethanol share (.r = φ_film, .g =
    last solvent.g seen) with external pours and evaporation once per step
    before `surfaceFlow`. A spreading drop on oil does not dilute into the
    2 mm bath beneath it: its composition stays near φ_0 as it spreads,
    changing only by evaporation (which lowers solvent.g relative to .g) or
    when a fresh pour raises solvent.g above .g.
  */
  alcoholFilmSync: `${HEAD}
@group(0) @binding(2) var film: texture_2d<f32>;
@group(0) @binding(3) var solvent: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${COLUMN}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let prev = textureLoad(film, p, 0);
  let s = textureLoad(solvent, p, 0);
  let phi = ethanolShare(s, tallOf(textureLoad(sq, p, 0).r));
  var nextPhi = prev.r;
  if (!(s.g > 1e-6)) {
    nextPhi = 0.0;
  } else if (s.g > prev.g + 1e-4) {
    nextPhi = max(prev.r, phi);
  } else if (s.g < prev.g && prev.g > 1e-6) {
    nextPhi = clamp(prev.r * (s.g / prev.g), 0.0, 1.0);
  }
  let outVal = vec4f(clamp(nextPhi, 0.0, 1.0), max(s.g, 0.0), 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    Marangoni surface velocity with alcohol on the plate (PLAN 42n-1, 47g-6):
    same staggered shallow-layer momentum equation as `marangoniVel`
    (wgsl/fluid/oil.ts), but evaluating each face by whether oil is present
    on either side of it.

    - Over bare water (both cells at mix.r <= ALCOHOL_OIL_EDGE), the alcohol
      drives by the measured water-ethanol tension difference exactly as
      before, so bare-water bursts (and oil far away) are unchanged bit for bit.
    - Across an oil face (either cell at mix.r > ALCOHOL_OIL_EDGE), the
      alcohol drives by max(0, S(φ_film)) / SOAP_DROP where S is Keiser et
      al.'s (2017) spreading parameter γ_oa − γ_ma − γ_mo evaluated on the
      undiluted surface-film share φ_film. Both sides of the face use the
      same law so a weak drop sitting in a hole never zips across a single
      cell's oil boundary.

    A.a = (effDial * SOAP_ACCEL * h/dx, drag factor, CFL limit m/s, rim);
    Heat pulls here as it does in `marangoniVel`: a warm spot has less
    tension than the cold film round it, so each cell adds γ/SOAP_DROP per
    kelvin of the temperature the liquid holds (`heat`.z), scaled by the Soap
    Bursts dial and left outside the `deepest` clamp, which bounds what soap
    and alcohol can do to a surface and not what heat can. Without it a plate
    with alcohol on it lost the heat holes (PLAN 18f-2) altogether.

    A.b = (alcDial, deepest, heat share, 0).
  */
  alcoholVel: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var drive: texture_2d<f32>;
@group(0) @binding(4) var film: texture_2d<f32>;
@group(0) @binding(5) var heat: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<rgba32float, write>;
${SIGMA_WGSL}
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.a.w > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.a.w || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
fn faceDelta(p: vec2i, q: vec2i) -> f32 {
  let dp = textureLoad(drive, p, 0);
  let dq = textureLoad(drive, q, 0);
  let oilFace = max(dp.b, dq.b) > ${f(ALCOHOL_OIL_EDGE)};
  var ap = 0.0;
  var aq = 0.0;
  if (oilFace) {
    let fp = textureLoad(film, p, 0).r;
    let fq = textureLoad(film, q, 0).r;
    ap = max(0.0, spreadOf(fp)) / ${f(SOAP_DROP)} * A.b.x;
    aq = max(0.0, spreadOf(fq)) / ${f(SOAP_DROP)} * A.b.x;
  } else {
    ap = (${f(WATER_SIGMA)} - sigmaOf(dp.a)) / ${f(SOAP_DROP)} * A.b.x;
    aq = (${f(WATER_SIGMA)} - sigmaOf(dq.a)) / ${f(SOAP_DROP)} * A.b.x;
  }
  let hp = ${HEAT_TO_SOAP} * A.b.z * textureLoad(heat, p, 0).z;
  let hq = ${HEAT_TO_SOAP} * A.b.z * textureLoad(heat, q, 0).z;
  return (min(dq.r + aq, A.b.y) + hq) - (min(dp.r + ap, A.b.y) + hp);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let v = textureLoad(vel, p, 0);
  let pR = rimmed(p);
  var vx = 0.0;
  var vy = 0.0;
  if (p.x + 1 < n) {
    let q = p + vec2i(1, 0);
    if (!pR && !rimmed(q)) {
      vx = clamp((v.x - A.a.x * faceDelta(p, q)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  if (p.y + 1 < n) {
    let q = p + vec2i(0, 1);
    if (!pR && !rimmed(q)) {
      vy = clamp((v.y - A.a.x * faceDelta(p, q)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  let outVal = vec4f(vx, vy, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    Non-conservative monotone upwind carry of the surface-film alcohol share
    φ_film (.r) with the staggered Marangoni surface velocity, recording the
    post-flux solvent.g (.g) so the next step's `alcoholFilmSync` tells
    evaporation and new pours apart from spreading. Total inflow weight is
    at most 4 * SOAP_CELLS = 0.96 <= 1, keeping φ_film inside [0, 1].

    A.a = (h/dx, CFL limit in cells, open rim radius, 0).
  */
  alcoholFilm: `${HEAD}
@group(0) @binding(2) var film: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var solvent: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.a.z > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.a.z || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let pR = rimmed(p);
  let f0 = textureLoad(film, p, 0).r;
  var nf = select(f0, 0.0, pR);
  if (!pR) {
    if (p.x > 0 && !rimmed(p - vec2i(1, 0))) {
      let c = clamp(textureLoad(vel, p - vec2i(1, 0), 0).x * A.a.x, -A.a.y, A.a.y);
      if (c > 0.0) { nf += c * (textureLoad(film, p - vec2i(1, 0), 0).r - f0); }
    }
    if (p.x + 1 < n && !rimmed(p + vec2i(1, 0))) {
      let c = clamp(textureLoad(vel, p, 0).x * A.a.x, -A.a.y, A.a.y);
      if (c < 0.0) { nf += (-c) * (textureLoad(film, p + vec2i(1, 0), 0).r - f0); }
    }
    if (p.y > 0 && !rimmed(p - vec2i(0, 1))) {
      let c = clamp(textureLoad(vel, p - vec2i(0, 1), 0).y * A.a.x, -A.a.y, A.a.y);
      if (c > 0.0) { nf += c * (textureLoad(film, p - vec2i(0, 1), 0).r - f0); }
    }
    if (p.y + 1 < n && !rimmed(p + vec2i(0, 1))) {
      let c = clamp(textureLoad(vel, p, 0).y * A.a.x, -A.a.y, A.a.y);
      if (c < 0.0) { nf += (-c) * (textureLoad(film, p + vec2i(0, 1), 0).r - f0); }
    }
  }
  let sg = max(textureLoad(solvent, p, 0).g, 0.0);
  let outVal = vec4f(clamp(nf, 0.0, 1.0), sg, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,
};
