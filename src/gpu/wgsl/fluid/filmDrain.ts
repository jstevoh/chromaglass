/**
 * Film drainage clock for touching oil drops (PLAN 47z-3 / 28k-2).
 *
 * A water film between two drops drains by Stefan-Reynolds lubrication before
 * it ruptures:
 *
 *   t_drain = FILM_DRAIN_FACTOR * filmHold * (mu * R_eff^2) / (gap * sigma)
 *
 * where mu is the local water dynamic viscosity (Pa*s, including Thickness,
 * poured species, and temperature), R_eff = 2 R1 R2 / (R1 + R2) is the local
 * reduced radius of the two touching drops (m), gap is the local glass gap (m),
 * and sigma is the oil-water interfacial tension (N/m).
 *
 * `filmDrain` (`r32float`) stores each contact water cell's dimensionless
 * drainage progress u in [0, 1] (0 = fresh film or outside a film, 1 = drained
 * and ruptured). Advected with the flow before `mixAdvect` using non-oil-weighted
 * bilinear sampling so pure oil interiors (u = 0) never dilute a moving film.
 */

import { HEAD, W } from './shared';
import { FILM_REACH } from './capillary';
import { GAP_METRES } from '../../fluid/constants';
import { FILM_POP_WGSL } from './filmPop';
import { THERMAL_ROOM_C, THERMAL_GLYCERINE_B, THERMAL_GLYCERINE_T0 } from '../../../lib/liquidProps';

export const FILM_DRAIN_KERNELS: Record<string, string> = {
  /*
    Advect drainage progress u along vel (velRide or velForced) + driftCells
    before mixAdvect moves `mix`, so both share the pre-advect oil mask.
    Corners inside pure oil (c > 0.85) carry weight 0 so drop interiors do not
    wash out a 2-4 cell water film when drops move across the grid.
    A.a = (disp * n, driftX, driftY, 0).
  */
  filmDrainAdvect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var mixT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
fn corner(q: vec2i, n: i32, w: f32) -> vec2f {
  let cq = clamp(q, vec2i(0), vec2i(n - 1));
  let c = textureLoad(mixT, cq, 0).r;
  let nonOil = 1.0 - smoothstep(0.45, 0.5, c);
  let u = textureLoad(src, cq, 0).r;
  let wt = w * nonOil;
  return vec2f(wt * u, wt);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  // Sample the bulk velocity across the contact (+/-3 cells) so antisymmetric
  // disjoining push/squeeze flow does not pull open-water u=0 into the film.
  let nf = f32(n);
  let v = 0.25 * (
    textureLoad(vel, clampP(p + vec2i(3, 0), nf), 0).xy +
    textureLoad(vel, clampP(p - vec2i(3, 0), nf), 0).xy +
    textureLoad(vel, clampP(p + vec2i(0, 3), nf), 0).xy +
    textureLoad(vel, clampP(p - vec2i(0, 3), nf), 0).xy
  );
  let back = vec2f(p) - v * A.a.x - A.a.yz;
  let b0 = vec2i(floor(back));
  let f = back - vec2f(b0);
  let s00 = corner(b0, n, (1.0 - f.x) * (1.0 - f.y));
  let s10 = corner(b0 + vec2i(1, 0), n, f.x * (1.0 - f.y));
  let s01 = corner(b0 + vec2i(0, 1), n, (1.0 - f.x) * f.y);
  let s11 = corner(b0 + vec2i(1, 1), n, f.x * f.y);
  let num = s00.x + s10.x + s01.x + s11.x;
  let den = s00.y + s10.y + s01.y + s11.y;
  // Once a water cell has entered rupture (u >= 0.92, where filmDrainFactor begins
  // releasing), bilinear interpolation with neighbouring c ~ 0.48 edge cells or
  // un-drained flanks must not dilute u back below the rupture threshold while
  // approaching drops close the gap. Keeping max(advU, rcU) preserves open-water
  // healing (which lowers u step by step below 1.0) while preventing wash-back.
  let rc = clamp(vec2i(round(back)), vec2i(0), vec2i(n - 1));
  let rcU = textureLoad(src, rc, 0).r;
  let advU = select(0.0, clamp(num / den, 0.0, 1.0), den > 1e-5);
  let u = select(advU, max(advU, rcU), textureLoad(mixT, rc, 0).r < 0.5 && rcU >= 0.92);
  textureStore(dst, p, vec4f(select(0.0, u, finite1(u)), 0.0, 0.0, 0.0));
}`,

  /*
    Advance each contact film cell's drainage clock by Reynolds' law:
      t_drain = factor * hold * (mu * R_eff^2) / (gap * sigma)
    A.a = (muClear Pa*s, sigma N/m, fallbackGap m, seconds)
    A.b = (hold, lnClear, drainFactor, healSeconds)
  */
  filmDrainStep: `${HEAD}
@group(0) @binding(2) var drainSrc: texture_2d<f32>;
@group(0) @binding(3) var mixT: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var vel: texture_2d<f32>;
@group(0) @binding(6) var species: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<r32float, write>;
${FILM_POP_WGSL}
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(mixT, clampP(p, n), 0).r; }
// Measure reach toward facing oil (c >= 0.5 out to FILM_REACH + 1) so drop-rim water
// cells adjacent to the gap also track the contact clock instead of sitting at u = 0.
fn drainReach(p: vec2i, e: vec2i, n: f32) -> f32 {
  let diag = e.x != 0 && e.y != 0;
  let maxK = ${FILM_REACH + 1};
  var m = 0.0;
  for (var k = 1; k <= maxK; k++) {
    let d = f32(k) * select(1.0, 1.41421356, diag);
    if (d > f32(${FILM_REACH + 1})) { break; }
    let c = cc(p + e * k, n);
    if (c >= 0.5) {
      let w = max(0.0, 1.0 - (d - 1.0) / f32(${FILM_REACH + 1}));
      m = max(m, smoothstep(0.5, 0.85, c) * w);
      if (c >= 0.85) { break; }
    }
  }
  return m;
}
fn ccAt(q: vec2f, n: f32) -> f32 {
  let g = q - 0.5;
  let c0 = vec2i(floor(g));
  let f = g - vec2f(c0);
  let a = cc(c0, n) + (cc(c0 + vec2i(1, 0), n) - cc(c0, n)) * f.x;
  let b = cc(c0 + vec2i(0, 1), n) + (cc(c0 + vec2i(1, 1), n) - cc(c0 + vec2i(0, 1), n)) * f.x;
  return a + (b - a) * f.y;
}
fn chordAlong(o: vec2f, dir: vec2f, startMax: f32, bodyMax: f32, ds: f32, n: f32) -> vec2f {
  var dStart = -1.0;
  var prevC = ccAt(o, n);
  var d = 0.5;
  for (var i = 0; i < 24; i++) {
    if (d > startMax) { break; }
    let cNow = ccAt(o + dir * d, n);
    if (cNow >= 0.5) {
      let frac = (0.5 - prevC) / max(cNow - prevC, 1e-4);
      dStart = max(0.0, d - 0.5 + 0.5 * clamp(frac, 0.0, 1.0));
      break;
    }
    prevC = cNow;
    d += 0.5;
  }
  if (dStart < 0.0) { return vec2f(0.0, 0.0); }
  var dEnd = bodyMax;
  var t = dStart + ds;
  prevC = 0.5;
  for (var j = 0; j < 80; j++) {
    if (t > bodyMax) { break; }
    let cNow = ccAt(o + dir * t, n);
    if (cNow < 0.5) {
      let frac = (prevC - 0.5) / max(prevC - cNow, 1e-4);
      dEnd = (t - ds) + ds * clamp(frac, 0.0, 1.0);
      break;
    }
    prevC = cNow;
    t += ds;
  }
  return vec2f(dStart, max(dStart, dEnd));
}
fn dropRadius(p: vec2i, dir: vec2f, n: f32) -> f32 {
  let o = vec2f(p) + 0.5;
  let ds = max(1.0, floor(n / 256.0));
  let bodyMax = 0.28 * n;
  let seg = chordAlong(o, dir, f32(${FILM_REACH}) * 1.45 + 1.0, bodyMax, ds, n);
  let lPar = seg.y - seg.x;
  if (lPar <= 0.0) { return 1.0; }
  // Measure the perpendicular chord through the interior midpoint so off-axis contacts still read 2R.
  let mid = o + dir * (0.5 * (seg.x + seg.y));
  let perp = vec2f(-dir.y, dir.x);
  var wPos = 0.5 * bodyMax;
  var prevC = ccAt(mid, n);
  var t = ds;
  for (var j = 0; j < 40; j++) {
    if (t > 0.5 * bodyMax) { break; }
    let cNow = ccAt(mid + perp * t, n);
    if (cNow < 0.5) {
      let frac = (prevC - 0.5) / max(prevC - cNow, 1e-4);
      wPos = (t - ds) + ds * clamp(frac, 0.0, 1.0);
      break;
    }
    prevC = cNow;
    t += ds;
  }
  var wNeg = 0.5 * bodyMax;
  prevC = ccAt(mid, n);
  t = ds;
  for (var j = 0; j < 40; j++) {
    if (t > 0.5 * bodyMax) { break; }
    let cNow = ccAt(mid - perp * t, n);
    if (cNow < 0.5) {
      let frac = (prevC - 0.5) / max(prevC - cNow, 1e-4);
      wNeg = (t - ds) + ds * clamp(frac, 0.0, 1.0);
      break;
    }
    prevC = cNow;
    t += ds;
  }
  return 0.5 * max(lPar, wPos + wNeg);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let c = cc(p, n);
  let prevU = textureLoad(drainSrc, p, 0).r;
  var neighMaxU = prevU;
  for (var oy = -1; oy <= 1; oy++) {
    for (var ox = -1; ox <= 1; ox++) {
      let q = clampP(p + vec2i(ox, oy), n);
      if (cc(q, n) < 0.5) { neighMaxU = max(neighMaxU, textureLoad(drainSrc, q, 0).r); }
    }
  }
  let dt = A.a.w;
  if (c >= 0.5 || A.a.x <= 0.0) {
    textureStore(dst, p, vec4f(0.0));
    return;
  }
  var bestS = 0.0;
  var bestE = vec2f(1.0, 0.0);
  let dirs = array<vec2i, 4>(vec2i(1, 0), vec2i(0, 1), vec2i(1, 1), vec2i(1, -1));
  for (var d = 0; d < 4; d++) {
    let dir = dirs[d];
    let rp = drainReach(p, dir, n);
    if (rp > bestS) {
      let s = min(rp, drainReach(p, -dir, n));
      if (s > bestS) {
        bestS = s;
        bestE = normalize(vec2f(dir));
      }
    }
  }
  if (bestS <= 0.01 || (A.b.x > 0.0 && filmBorder(p, n))) {
    let healed = max(0.0, prevU - dt / max(A.b.w, 1e-4));
    textureStore(dst, p, vec4f(select(0.0, healed, finite1(healed)), 0.0, 0.0, 0.0));
    return;
  }
  let r1 = dropRadius(p, bestE, n);
  let r2 = dropRadius(p, -bestE, n);
  let rEff = (2.0 * r1 * r2) / max(r1 + r2, 1e-3);
  // A cell in metres on this solver's plate (S.dish, PLAN 58-2), not the 0.2 m baked in: the pipeline cache is shared across solvers.
  let rM = rEff * (S.dish / n);
  let spDims = vec2i(textureDimensions(species));
  let sp = textureLoad(species, min(p, spDims - 1), 0);
  let lnClear = A.b.y;
  let poured = exp(clamp(sp.g - clamp(sp.r, 0.0, 1.0) * lnClear, -9.0, 9.0));
  let vz = textureLoad(vel, p, 0).z;
  let dT = clamp(select(0.0, vz, finite1(vz)), -15.0, 130.0);
  let tK = ${(THERMAL_ROOM_C + 273.15).toFixed(2)} + dT;
  let fWater = pow(10.0, 247.8 / (tK - 140.0) - 247.8 / ${(THERMAL_ROOM_C + 273.15 - 140).toFixed(2)});
  let fGlyc = exp(${THERMAL_GLYCERINE_B.toFixed(1)} / (tK - ${THERMAL_GLYCERINE_T0.toFixed(1)}) - ${THERMAL_GLYCERINE_B.toFixed(1)} / ${(THERMAL_ROOM_C + 273.15 - THERMAL_GLYCERINE_T0).toFixed(2)});
  let fClear = exp(mix(log(fWater), log(fGlyc), clamp(lnClear / ${Math.log(1000).toFixed(6)}, 0.0, 1.0)));
  let gapM = max(select(A.a.z, textureLoad(sq, p, 0).r * ${GAP_METRES.toFixed(8)}, S.thinGap > 0.5), 1e-4);
  let tDrain = A.a.x * poured * fClear * (rM * rM) / gapM;
  // Once a contact film reaches rupture onset (0.92, matching filmDrainFactor's
  // smoothstep(0.92, 0.99, u)), rupture completes irreversibly and spreads
  // laterally across the same drained film (prevU >= 0.5) so the film's outer
  // shoulders cannot hold the drops apart while the centre tries to join,
  // without jumping across triple junctions into fresh undrained films.
  let wind = dt / max(tDrain, 1e-6);
  let ruptured = prevU >= 0.92 || (prevU >= 0.5 && neighMaxU >= 0.92) || filmHole(p, prevU, wind, rM);
  let nextU = select(min(1.0, prevU + wind * filmSettle(prevU)), 1.0, ruptured);
  textureStore(dst, p, vec4f(select(0.0, nextU, finite1(nextU)), 0.0, 0.0, 0.0));
}`,
};
