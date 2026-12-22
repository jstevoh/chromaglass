/**
 * The dye between carries: its dispersion along the flow, the pigment's grain
 * coordinates, the sharpening, and what a step takes away (decay, the drain,
 * the scale).
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HEAD, W } from './shared';
import { OPEN_RIM } from '../../../lib/turntable';
import { GAP_METRES, GLASS_METRES, HEAT_ROOM, RHOC_GLASS, RHOC_WATER } from '../../fluid/constants';

export const DYE_KERNELS: Record<string, string> = {
  /** Press ring move on live dye (PLAN §15d): same area-preserving ring map as mixCarry, reading and writing live dye directly. */
  dyePress: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn dpStretch() -> f32 { return (A.b.z * A.b.z - A.a.z * A.a.z) / (A.a.z * A.a.z); }
fn dpTook(uv: vec2f) -> f32 {
  let rel = uv - A.a.xy;
  let d = length(rel);
  if (d >= A.a.z) { return 0.0; }
  let to = A.a.xy + rel * sqrt(A.a.z * A.a.z + d * d * dpStretch()) / max(d, 1e-6);
  if (any(to < vec2f(0.0)) || any(to >= vec2f(1.0))) { return 0.0; }
  return A.a.w;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let uv = uvOf(id);
  let d = textureLoad(src, p, 0);
  let rel = uv - A.a.xy;
  let r = length(rel);
  let R = A.a.z;
  var got = vec4f(0.0);
  if (r >= R && r < A.b.z) {
    let back = A.a.xy + rel * sqrt(max(0.0, r * r - R * R) / dpStretch()) / r;
    let q = vec2i(floor(back * S.n));
    if (q.x >= 0 && q.y >= 0 && q.x < i32(S.n) && q.y < i32(S.n)) {
      let k = select(1.0 / dpStretch(), A.b.x, A.b.x > 0.0);
      got = textureLoad(src, q, 0) * dpTook((vec2f(q) + 0.5) / S.n) * k;
    }
  }
  let out = max(d * (1.0 - dpTook(uv)) + got, vec4f(0.0));
  textureStore(dst, p, capDye(select(vec4f(0.0), out, finite4(out))));
}`,

  /*
    18h. Dye spreads along the flow (pre-asymptotic shear dispersion) plus molecular diffusion:
    In a Hele-Shaw cell on show timescales (t ≪ h²/Dm ≈ 25 hours), flow has not reached
    the asymptotic Taylor–Aris regime. Parabolic Poiseuille shear across the gap creates
    unsteady longitudinal spreading with variance σ² ≈ 0.2 |u|² Δt².
    Shortcut: depth-averaged 2D solver models this as an anisotropic flux tensor along u⊗u
    with cap 0.25 cells²/step (von Neumann stability limit).
    Cross-term fluxes are limited to maintain strict positivity, exactly conserving dye mass.
  */
  dyeDisperse: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<DYE_FORMAT, write>;

fn inDish(p: vec2i) -> bool {
  return S.thinGap < 0.5 || !pastOpenRim(p);
}

fn getDye(p: vec2i, n: i32) -> vec4f {
  return textureLoad(dye, clamp(p, vec2i(0), vec2i(n - 1)), 0);
}

fn getDyeFrom(p: vec2i, c0: vec4f, n: i32) -> vec4f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  if (!inDish(q)) { return c0; }
  return textureLoad(dye, q, 0);
}

fn getDisp(p: vec2i, n: i32) -> vec3f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  let v = textureLoad(vel, q, 0).xy * A.a.w;
  let gapVal = clamp(textureLoad(sq, q, 0).r, 0.004, 0.06);
  let gapRel = gapVal / A.a.z;
  let dm = A.a.x;
  let kappaT = A.a.y;
  let v2 = dot(v, v);
  let shear = kappaT * gapRel * gapRel * v2;
  let shearLim = min(shear, max(0.0, A.b.x - dm));
  let fac = select(0.0, shearLim / max(v2, 1e-9), v2 > 1e-9);
  return vec3f(
    dm + fac * v.x * v.x,
    dm + fac * v.y * v.y,
    fac * v.x * v.y
  );
}

// Zero-flux Neumann condition across the circular dish rim (OPEN_RIM = 0.5) on a thin gap,
// so molecular diffusion and shear dispersion do not bleed dye across the rim into the trough.
fn fluxX(p: vec2i, DL: vec3f, DR: vec3f, n: i32) -> vec4f {
  if (p.x < 0 || p.x >= n - 1 || p.y < 0 || p.y >= n) {
    return vec4f(0.0);
  }
  let pR = p + vec2i(1, 0);
  if (!inDish(p) || !inDish(pR)) {
    return vec4f(0.0);
  }
  let Dxx = 0.5 * (DL.x + DR.x);
  let Dxy = 0.5 * (DL.z + DR.z);
  let cL = getDye(p, n);
  let cR = getDye(pR, n);
  let dc_dx = cR - cL;
  let dc_dy = 0.25 * (
    (getDyeFrom(p + vec2i(0, 1), cL, n) - getDyeFrom(p - vec2i(0, 1), cL, n)) +
    (getDyeFrom(pR + vec2i(0, 1), cR, n) - getDyeFrom(pR - vec2i(0, 1), cR, n))
  );
  let prim = Dxx * dc_dx;
  let cross = Dxy * dc_dy;
  // Positivity-preserving cross-term limiter: bounds cross flux to 0.5 of primary flux magnitude,
  // preventing cross-derivatives from pulling cell values negative or creating dye.
  let cross_lim = clamp(cross, -0.5 * abs(prim), 0.5 * abs(prim));
  return -(prim + cross_lim);
}

fn fluxY(p: vec2i, DB: vec3f, DT: vec3f, n: i32) -> vec4f {
  if (p.y < 0 || p.y >= n - 1 || p.x < 0 || p.x >= n) {
    return vec4f(0.0);
  }
  let pT = p + vec2i(0, 1);
  if (!inDish(p) || !inDish(pT)) {
    return vec4f(0.0);
  }
  let Dyx = 0.5 * (DB.z + DT.z);
  let Dyy = 0.5 * (DB.y + DT.y);
  let cB = getDye(p, n);
  let cT = getDye(pT, n);
  let dc_dy = cT - cB;
  let dc_dx = 0.25 * (
    (getDyeFrom(p + vec2i(1, 0), cB, n) - getDyeFrom(p - vec2i(1, 0), cB, n)) +
    (getDyeFrom(pT + vec2i(1, 0), cT, n) - getDyeFrom(pT - vec2i(1, 0), cT, n))
  );
  let prim = Dyy * dc_dy;
  let cross = Dyx * dc_dx;
  let cross_lim = clamp(cross, -0.5 * abs(prim), 0.5 * abs(prim));
  return -(prim + cross_lim);
}

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let Dc = getDisp(p, n);
  let De = getDisp(p + vec2i(1, 0), n);
  let Dw = getDisp(p - vec2i(1, 0), n);
  let Dn = getDisp(p + vec2i(0, 1), n);
  let Ds = getDisp(p - vec2i(0, 1), n);

  let fE = fluxX(p, Dc, De, n);
  let fW = fluxX(p - vec2i(1, 0), Dw, Dc, n);
  let fN = fluxY(p, Dc, Dn, n);
  let fS = fluxY(p - vec2i(0, 1), Ds, Dc, n);
  let netFlux = -(fE - fW + fN - fS);
  let here = getDye(p, n);
  let out = here + netFlux;
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  // Pigment coordinates: A.a.xy says which phase to keep and which to reseed.
  seedGrain: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let uv = uvOf(id);
  let g = textureLoad(src, vec2i(id.xy), 0);
  textureStore(dst, vec2i(id.xy), vec4f(mix(uv, g.rg, A.a.x), mix(uv, vec2f(g.b, g.a), A.a.y)));
}`,

  sharpenDye: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
const SHARP_FLOOR = 0.08;
fn at(p: vec2i) -> vec4f { return textureLoad(dye, clampP(p, S.n), 0); }
fn gate(a: vec4f, b: vec4f) -> f32 { return min(a.a, b.a) / (max(a.a, b.a) + 1e-4); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let c = at(p);
  let l = at(p - vec2i(1, 0));
  let r = at(p + vec2i(1, 0));
  let d = at(p - vec2i(0, 1));
  let u = at(p + vec2i(0, 1));
  let dl = at(p + vec2i(-1, -1));
  let dr = at(p + vec2i(1, -1));
  let ul = at(p + vec2i(-1, 1));
  let ur = at(p + vec2i(1, 1));
  let f = 0.20 * (gate(c, l) * (c - l) + gate(c, r) * (c - r) + gate(c, d) * (c - d) + gate(c, u) * (c - u))
        + 0.05 * (gate(c, dl) * (c - dl) + gate(c, dr) * (c - dr) + gate(c, ul) * (c - ul) + gate(c, ur) * (c - ur));
  let lo = min(min(min(l, r), min(d, u)), min(min(dl, dr), min(ul, ur)));
  let hi = max(max(max(l, r), max(d, u)), max(max(dl, dr), max(ul, ur)));
  let scale = max(hi, c) - min(lo, c);
  let fl = sign(f) * max(abs(f) - SHARP_FLOOR * scale, vec4f(0.0));
  let s = c + S.sharp * fl;
  textureStore(dst, p, max(clamp(s, min(lo, c), max(hi, c)), vec4f(0.0)));
}`,

  /*
    Fused dye evap/rim-spill + velocity damping, and the heat's gains and
    losses in watts and real seconds (PLAN 38f-3, the note at HEAT_ROOM in
    fluid/constants.ts):

      C dΔT/dt = I·a − 2·h_air·ΔT − 2εσ((T₀ + ΔT)⁴ − T₀⁴)

    each term already over the step's real seconds and the sandwich's C
    (heatSlots): S.heatAir the air's, taken exactly (it is linear), S.heatRad
    the radiation's, explicitly (a few W/m²K, far inside its stability), and
    S.lampHeat the lamp's, times a, the share the dye takes (Beer–Lambert,
    18b), all three at the cover's mean gap so the kernel scales them by
    cMean / cLocal for the cell's own gap and air share (PLAN 38f-3b).
    (T₀ + ΔT)⁴ − T₀⁴ is factored as ΔT(2T₀ + ΔT)(T₀² + (T₀ + ΔT)²):
    the fourth powers themselves are 7e9, where a float32 keeps a few hundred,
    and their difference for a hundredth of a kelvin is a million.
  */
  decay: decayKernel(false),
  decayBodies: decayKernel(true),

  /*
    The lamp's heat carried with the liquid on a thin gap (PLAN 38f). The
    temperature lives in the velocity's z, and a thin gap never self-advects
    the velocity (its inertia is the drag time, wgsl/thinGap.ts), so until
    this the heat stayed in the cell the lamp laid it in while the flow it
    drove moved the liquid out from under it: a warmed body of Lava Lamp's
    wax rose out of its heat into cold cells, was heavy again at once, and
    the lamp's band held the wax as a sheet at its top edge (27f-9e), eroding
    into the haze below it (27f-9f).

    Heat is an amount carried as the colour is, through the thin solve's own
    faces in the colour's substeps (carrySubsteps, bodyAdvect): the column's
    heat h·T, beside the column's liquid h itself through the very same
    fluxes, and the temperature is the one over the other afterwards. That
    ratio is what mixing two parcels of liquid gives (the mean weighted by
    how much of each), and it holds a uniform temperature exactly whatever
    the gap does in the step (a press, a pour, air arriving): the limited
    upwind flux is linear in what it carries, slope and all, so a field that
    is T times the liquid everywhere moves as T times the liquid's flux.
    Dividing by the gap itself instead would count each press twice, since
    the gap moved before the solve and the faces carry the liquid it
    displaced. The heat is split into its warm and cold parts (x, y), as
    the carry keeps every amount at zero or more and a hand or a boil may
    take a cell below zero. A.a.x is the rest gap.
  */
  /*
    Fused heat pack (A.a.y <= 0.5) and unpack (A.a.y > 0.5) around carrySubsteps:
    pack converts vel.z and gap into h·T and h; unpack recovers T = (c.x - c.y)/c.z
    rounded to nearest half-float (Metal's store rounds toward zero).

    Below the least normal half float (6.103515625e-5 = 2^-14), WGSL lets
    quantizeToF16 flush subnormals to zero, and SwiftShader does (PLAN
    38w-19b). Without a separate subnormal branch, r fell to 0 and ulp
    (from 6.1e-5 < 2^-14) fell to 2^-25, so any subnormal temperature was
    overwritten with 0 instead of its nearest subnormal. Subnormals are exact
    multiples of 2^-24, so rounding t * 2^24 directly keeps both Metal and
    SwiftShader on the nearest half float.
  */
  heatPack: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var aux: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
fn nearestHalf(t: f32) -> f32 {
  if (abs(t) > 6e4) { return t; }
  if (abs(t) < 6.103515625e-5) {
    return round(t * 16777216.0) * (1.0 / 16777216.0);
  }
  var r = quantizeToF16(t);
  let ulp = exp2(floor(log2(max(abs(r), 6.103515625e-5))) - 10.0);
  let e = t - r;
  if (abs(e) > 0.5 * ulp) { r += sign(e) * ulp; }
  return r;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  if (A.a.y > 0.5) {
    let v = textureLoad(vel, p, 0);
    let c = textureLoad(aux, p, 0);
    var t = (c.x - c.y) / max(c.z, 1e-6);
    /*
      Mixing never makes a temperature its parcels did not have (PLAN
      34a-9g). The liquid in a cell after the carry is parcels of the
      liquid the step began with, from this cell and the cells its faces
      reach, and its temperature is their mean weighted by how much of
      each: it lies between the coldest and the warmest of them. So the
      temperature is held to that range, the step's own temperatures
      (\`vel\` here is the velocity before the carry, its z the heat every
      hand and the lamp have already laid) over the cells two away, which
      is as far as the carry's substeps reach on any look but the fastest
      (each substep moves at most 0.45 of a cell).

      Why it is needed although the ratio is the mean on paper. h·T and h
      are carried as separate amounts, each through the colour's own
      limiter (minmod, channel by channel, bodyAdvect) and its floor at
      zero, each stored as a half float; and where the liquid has nearly
      all gone (the open rim's strip of glass the liquid has drained from,
      a bubble's core) h is a few thousandths and the ratio of two
      amounts each rounded or limited on its own is anything. Measured on
      the Mac (\`scripts/floodprobe.mjs\`, Splodascope playing Werq, 384
      grid): a strip of nearly empty cells at the rim read 50 K over the
      room at 64 s and 100 to 240 K by 100 s, a black plate under a
      kilowatt with no fan settling at 49; the next presses carried it in
      with the liquid, the middle passed 30 K at 144 s, and the plate's
      water ran out of the dish over the next eight seconds (the "floods
      white after 2:25" of the site's films). Silent, nothing pressed the
      liquid out to the rim, and the hottest cell never passed 4 K.
    */
    var lo = 1e9;
    var hi = -1e9;
    let n = i32(S.n);
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        let z = textureLoad(vel, clamp(p + vec2i(dx, dy), vec2i(0), vec2i(n - 1)), 0).z;
        if (finite1(z)) { lo = min(lo, z); hi = max(hi, z); }
      }
    }
    if (hi >= lo) { t = clamp(t, lo, hi); }
    textureStore(dst, p, vec4f(v.xy, select(v.z, nearestHalf(t), c.z > 1e-3 && finite1(t)), v.w));
    return;
  }
  let h = max(textureLoad(aux, p, 0).r, 0.004) / A.a.x;
  var t = textureLoad(vel, p, 0).z;
  if (!finite1(t)) { t = 0.0; }
  textureStore(dst, p, vec4f(h * max(t, 0.0), h * max(-t, 0.0), h, 0.0));
}`,

  // The drain's inward spiral. A.a.x is the pull, A.a.y how far through it is.
  drainVel: `${HEAD}
@group(0) @binding(2) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let d = (vec2f(0.5) - uvOf(id)) * S.l;
  let dist = max(length(d), 1.0);
  let dir = d / dist;
  let inward = A.a.x * (1.0 + dist / 50.0);
  let swirl = A.a.x * 0.7 * (1.0 - A.a.y * 0.5);
  textureStore(dst, vec2i(id.xy), vec4f(dir.x * inward - dir.y * swirl, dir.y * inward + dir.x * swirl, 0.0, 0.0));
}`,

  scaleDye: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  textureStore(dst, vec2i(id.xy), textureLoad(src, vec2i(id.xy), 0) * A.a.x);
}`,
};

/*
  The step's decay, in two kernels from one text (12-tv-loops-5u-b).
  `decay` is the plate without Oil Bodies. `decayBodies` is the same with
  the oil's share of the colour (the 'oil dye' field, od) beside it, read
  and written, so the fade, the open rim and the cap act on the two shares
  as the liquids would:

  - The fade (evaporation's regulator, PLAN 18g) takes the water's share
    only. Before, it faded the whole dye, oil's part too, and the next
    bodyJoin (wgsl/fluid/oil.ts) put the oil's part back from od, which the
    fade never touched: the oil was immune by accident, through a refill,
    and a mixed cell's water lost its own colour plus the oil's, about 500
    blue a step each way in dyeprobe's ledger on Clock Glass. Now the oil
    keeps its colour on purpose (a paraffin's pigment does not fade,
    12-tv-loops-5l) and the water loses only its own.
  - Past the open rim both shares go: the liquid has left the plate. Before,
    the dye was zeroed and od was not, so the join refilled the oil's colour
    out there every step, forever.
  - The cap scales both by one factor, as before only the dye, which the
    join then refilled to od: the cap did nothing to oil.

  So decay opens no gap between the dye and its oil share, the gap that
  bodyWater's clamp and bodyJoin turn into colour from nothing (5u). With o
  zero the arithmetic is the plain kernel's exactly (`npm run bodydecay`).
*/
function decayKernel(bodies: boolean): string {
  return `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var airTex: texture_2d<f32>;
${bodies ? `@group(0) @binding(6) var od: texture_2d<f32>;
@group(0) @binding(7) var dstDye: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(8) var dstVel: texture_storage_2d<rgba16float, write>;
@group(0) @binding(9) var dstOd: texture_storage_2d<DYE_FORMAT, write>;
` : `@group(0) @binding(6) var dstDye: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(7) var dstVel: texture_storage_2d<rgba16float, write>;
`}
/*
  The temperature to a half float, at random (PLAN 38f-3): the half below
  it or the half above, the upper with the chance the remainder is of the
  step between them, so a change of a hundredth of the last bit lands, on
  average, in a hundredth of the steps. The store's own rounding (to the
  nearest, or toward zero on the Mac's Metal: heatUnpack's note) threw away
  every change under half a bit, which at the app's step is all of the
  cooling and, past a kelvin, all of the lamp (the note at HEAT_ROOM). Done
  on the magnitude, whose step below a power of two is half the step above
  it, with frexp and ldexp so the steps are exact. Under the least normal
  half (6.1e-5) the choice is that or zero: a store may flush the
  subnormals between, and quantizeToF16 may, so a pale dye's warmth, 5e-5 K
  a step, was lost to zero every step until this said so (\`npm run heat\`
  line 8). The bits are a hash of the cell and the step's time, so two runs
  of one seed round alike.
*/
fn heatRound(t: f32, q: vec2i) -> f32 {
  let a = abs(t);
  if (a == 0.0 || !finite1(a) || a > 6e4) { return t; }
  let r = quantizeToF16(a);
  var lo = r;
  var hi = r;
  if (a < 6.103515625e-5) {
    // Under the half float's least normal the store may flush to zero, and quantizeToF16 may too.
    lo = 0.0;
    hi = 6.103515625e-5;
  } else if (r == a) {
    return t;
  } else if (r < a) {
    hi = r + ldexp(1.0, frexp(r).exp - 11);
  } else {
    let f = frexp(r);
    lo = max(r - ldexp(1.0, f.exp - select(11, 12, f.fract == 0.5)), 6.103515625e-5);
  }
  var h = (u32(q.x) * 73856093u) ^ (u32(q.y) * 19349663u) ^ bitcast<u32>(S.time);
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  h = h ^ (h >> 16u);
  let u = f32(h >> 8u) * (1.0 / 16777216.0);
  return sign(t) * select(lo, hi, u < (a - lo) / (hi - lo));
}

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  var d = textureLoad(dye, p, 0);
  var o = ${bodies ? 'textureLoad(od, p, 0)' : 'vec4f(0.0)'};
  // PLAN 18g: Colour leaves by flushing over the open rim (OPEN_RIM = 0.5), not by fading.
  // Liquid and dye carried past the circular dish rim spill into the overflow trough and leave the plate.
  if (S.thinGap > 0.5 && pastOpenRim(p)) {
    d = vec4f(0.0);
    o = vec4f(0.0);
  } else {
    // Named regulator shortcut (PLAN 18g / 28d-A, until 18c-2/18g-4 carry a separate
    // solvent-thickness field): uniform d *= S.evap fades thick bodies and thin
    // inter-body mist at the same fractional rate, leaving a grey-pastel veil across
    // the black ground. A surface-to-volume term surf clears thin mist (d.a small)
    // first while leaving thick dye bodies intact. It was ungated and moved every
    // look; only ten were measured (review of #401, ask 4), so it is gated.
    // Only where S.surfaceClear is set: a sparse dark look laid with a composition.
    // Every other look keeps the uniform decay it always had (PLAN 28d-A).
    // With Oil Bodies up (decayBodies, the note at decayKernel) only the
    // water's share w fades; the oil's share oc stays, as a paraffin's
    // pigment does. Without them o is zero, oc is zero and w is d.
    let oc = clamp(o, vec4f(0.0), max(d, vec4f(0.0)));
    let w = d - oc;
    let loss = max(0.0, 1.0 - S.evap);
    let surf = S.surfaceClear * loss * 0.06 / ((w.a + 0.14) * (w.a + 0.14));
    d = w * max(0.0, S.evap - surf) + oc;
  }
  // Safety cap (PLAN 18g: "A safety cap stays, named as one"):
  if (!finite4(d)) { d = vec4f(0.0); }
  if (!finite4(o)) { o = vec4f(0.0); }
  // The cap scales both shares alike, so it opens no gap between them.
  if (d.a > 6.0) { let k = 6.0 / d.a; d *= k; o *= k; }
  let outD = max(d, vec4f(0.0));
  textureStore(dstDye, p, outD);${bodies ? `
  textureStore(dstOd, p, o);` : ''}

  var v = textureLoad(vel, p, 0);
  // Before the speed limit: an infinite speed through it is inf * 0, a NaN.
  if (!finite4(vec4f(v.xyz, 0.0))) { v = vec4f(0.0); }
  v = vec4f(v.xy * S.damping, v.z, v.w);
  let sp = length(v.xy);
  if (sp > S.maxSpeed) { v = vec4f(v.xy * (S.maxSpeed / sp), v.z, v.w); }
  if (A.a.x <= 0.0) {
    // Local sandwich heat capacity (PLAN 38f-3b): water fills the cell's own gap
    // less any air pocket's share (air carries none of water's volumetric heat),
    // while both glasses stay above and below. heatSlots divides by the cover's
    // mean gap, so scaling by cMean / cLocal puts each term on this cell's C.
    let hGap = max(textureLoad(sq, p, 0).r, 0.0) * ${GAP_METRES};
    var air = 0.0;
    if (A.a.y > 0.0) {
      air = clamp(textureLoad(airTex, p, 0).r, 0.0, 1.0) * clamp(A.a.y, 0.0, 1.0);
    }
    let hWater = hGap * (1.0 - air);
    let cGlass = ${(2 * RHOC_GLASS * GLASS_METRES).toFixed(1)};
    let cMean = ${RHOC_WATER.toFixed(1)} * max(S.cover, 0.0) * ${GAP_METRES} + cGlass;
    let cLocal = ${RHOC_WATER.toFixed(1)} * hWater + cGlass;
    let cScale = cMean / cLocal;
    // The air's loss, exact over the step, and the two faces' radiation (the header):
    var temp = v.z * exp(-S.heatAir * cScale);
    let tk = ${(HEAT_ROOM + 273.15).toFixed(2)};
    let tw = max(tk + temp, 1.0);
    temp -= S.heatRad * cScale * (tw - tk) * (tw + tk) * (tw * tw + tk * tk);
    // Heat source ∝ lamp intensity × per-channel absorbed fraction (Beer–Lambert, 18b / 18f-1):
    // evaluating exp(-outD.rgb) directly per channel avoids clamping unit transmission at 1e-4
    // when dye density outD.a is small.
    var absorbed = 0.0;
    if (outD.a > 1e-4) {
      let through = exp(-max(outD.rgb, vec3f(0.0)));
      absorbed = clamp(1.0 - dot(through, vec3f(1.0 / 3.0)), 0.0, 1.0);
    }
    // The same at every point of the stage (PLAN 38a): the condenser lights the
    // liquid evenly, and the hot-spot is light the lens's aperture turns away
    // after it has gone through the liquid (wgsl/lampField.ts). The old
    // 1 / (1 + 2.5 r²) here was a shortcut, centred on the plate, not the lamp.
    temp += S.lampHeat * cScale * absorbed;
    v.z = heatRound(temp, p);
  }
  textureStore(dstVel, p, vec4f(v.xyz, 0.0));
}`;
}
