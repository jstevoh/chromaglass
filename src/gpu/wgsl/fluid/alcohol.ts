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
import { DISH_GAP_RANGE, DISH_REST_GAP, DISH_GAP_METRES } from '../../../lib/turntable';
import { ALCOHOL_PARTITION, ALCOHOL_SIGMA, ALCOHOL_VAPOUR_CAP, ETHANOL_DENSITY, ETHANOL_SIGMA, WATER_DENSITY, WATER_SIGMA } from '../../../lib/alcohol';
import { SOAP_DROP } from '../../fluid/soap';

const f = (v: number): string => v.toPrecision(7);

/** The cell's column in rest columns, its solvent (the column less the anise oil), and the ethanol's share of that solvent: as `ouzoCloud` reads them. */
const COLUMN = `
fn tallOf(g: f32) -> f32 { return max(g, ${DISH_GAP_RANGE[0]}) / ${DISH_REST_GAP}; }
fn ethanolShare(s: vec4f, tall: f32) -> f32 { return clamp(max(s.g, 0.0) / max(tall - max(s.b + s.a, 0.0), 1e-6), 0.0, 1.0); }`;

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
    times Soap Bursts (A.a.x), as the flow read it alone before; the
    alcohol's is the measured mixture's tension (ALCOHOL_SIGMA, read
    between its points at the column's mass share of ethanol) times Alcohol
    Bursts (A.a.y). Together they are held at the deeper of the two
    floors: a surface cannot be pulled under the tension of whichever
    reaches lower alone (a full monolayer of soap, or pure alcohol), so a
    soapy pool and alcohol on it do not add past either (a judgement: the
    ternary mixture's own curve is not in the table).

    Written in .g, the channel the flow reads, so the flow binds this or the
    mix itself with no change.
  */
  tensionDrive: `${HEAD}
@group(0) @binding(2) var mixT: texture_2d<f32>;
@group(0) @binding(3) var solvent: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${COLUMN}
fn sigmaOf(phi: f32) -> f32 {
  let e = phi * ${f(ETHANOL_DENSITY)};
  let w = e / max(e + (1.0 - phi) * ${f(WATER_DENSITY)}, 1e-6);
  var ws = array<f32, ${ALCOHOL_SIGMA.length}>(${ALCOHOL_SIGMA.map(([w]) => f(w)).join(', ')});
  var ss = array<f32, ${ALCOHOL_SIGMA.length}>(${ALCOHOL_SIGMA.map(([, s]) => f(s)).join(', ')});
  var out = ${f(ETHANOL_SIGMA)};
  for (var i = ${ALCOHOL_SIGMA.length - 1}; i >= 1; i--) {
    if (w <= ws[i]) { out = ss[i - 1] + (ss[i] - ss[i - 1]) * (w - ws[i - 1]) / (ws[i] - ws[i - 1]); }
  }
  return out;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let md = textureDimensions(mixT);
  let soap = select(0.0, min(max(textureLoad(mixT, clamp(p, vec2i(0), vec2i(md) - 1), 0).g, 0.0), 1.0), md.x > 1u) * A.a.x;
  let sd = textureDimensions(solvent);
  let s = select(vec4f(0.0), textureLoad(solvent, clamp(p, vec2i(0), vec2i(sd) - 1), 0), sd.x > 1u);
  let phi = ethanolShare(s, tallOf(textureLoad(sq, p, 0).r));
  let alc = (${f(WATER_SIGMA)} - sigmaOf(phi)) / ${f(SOAP_DROP)} * A.a.y;
  let deepest = max(A.a.x, A.a.y * ${f((WATER_SIGMA - ETHANOL_SIGMA))} / ${f(SOAP_DROP)});
  let d = vec4f(0.0, min(soap + alc, deepest), 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), d, finite4(d)));
}`,
};
