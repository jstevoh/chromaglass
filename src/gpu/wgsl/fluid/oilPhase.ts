/**
 * Film Hold chemical-potential pass (`mixFilmMu`) and the oil's limiter-deficit
 * compression kernels (`mixBlur`, `mixCompress`, PLAN 53-16 rung 2 trial) kept
 * beside `oil.ts`.
 */

import { OPEN_RIM } from '../../../lib/turntable';
import { FILM_DRAIN_READ_WGSL, HEAD, PHASE_MEAN3, W } from './shared';
import { FILM_WGSL } from './capillary';

const RIM_SIDE_OIL = /* wgsl */ `
fn rimSide(p: vec2i, n: f32) -> bool {
  return S.thinGap > 0.5 && length((vec2f(p) + 0.5) / n - vec2f(0.5)) >= ${OPEN_RIM.toFixed(2)};
}`;

export const OIL_PHASE_KERNELS: Record<string, string> = {
  /*
    Film Hold's disjoining chemical potential for water cells separating two oil
    drops (PLAN 28k-2 / 47z-3), evaluated once per step when `filmHold > 0`
    into an r32float scratch field read by `mixPhase`.
  */
  mixFilmMu: `${HEAD}${FILM_WGSL}${FILM_DRAIN_READ_WGSL}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var drainT: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<r32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(src, clampP(p, n), 0).r; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let c = textureLoad(src, p, 0).r;
  var mu = 0.0;
  if (A.a.x > 0.0 && c < 0.5) {
    mu = A.a.x * filmDrainFactor(drainT, p) * filmSqueeze(p, S.n) * (1.0 - smoothstep(0.15, 0.5, c));
  }
  textureStore(dst, p, vec4f(select(0.0, mu, finite1(mu)), 0.0, 0.0, 0.0));
}`,

  /*
    [1 2 1]^2 blur of mix.r for `mixCompress` (mirroring `phaseBlur` on the
    ferrofluid, PLAN 53-16 rung 2 trial).
  */
  mixBlur: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
fn raw(p: vec2i) -> f32 { return textureLoad(src, p, 0).r; }
${PHASE_MEAN3}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  textureStore(dst, p, vec4f(mean3(p, i32(S.n)), 0.0, 0.0, 0.0));
}`,

  /*
    The ferrofluid's limiter-deficit sharpening flux (`phaseCompress`) adapted
    for the oil field (`mix.r`, PLAN 53-16 rung 2 first step), keeping `.gba`
    unchanged and respecting `rimSide`.
  */
  mixCompress: `${HEAD}${RIM_SIDE_OIL}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var blur: texture_2d<f32>;
@group(0) @binding(4) var vel: texture_2d<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(7) var<storage, read> sub: array<f32>;
fn raw(p: vec2i) -> f32 { return textureLoad(src, p, 0).r; }
fn sm(p: vec2i, n: i32) -> f32 { return textureLoad(blur, clamp(p, vec2i(0), vec2i(n - 1)), 0).r; }
fn gapOf(q: vec2i) -> f32 { return select(1.0, max(textureLoad(sq, q, 0).r, 0.004), A.a.z > 0.5); }
fn rawc(p: vec2i, n: i32) -> f32 { return textureLoad(src, clamp(p, vec2i(0), vec2i(n - 1)), 0).r; }
fn minmod(a: f32, b: f32) -> f32 { return select(0.0, select(max(a, b), min(a, b), a > 0.0), a * b > 0.0); }
fn withheld(p: vec2i, q: vec2i, e: vec2i, u: vec2f, n: i32) -> f32 {
  let df = rawc(q, n) - rawc(p, n);
  if (abs(df) < 1e-6) { return 0.0; }
  let up = select(rawc(q + e, n) - rawc(q, n), rawc(p, n) - rawc(p - e, n), dot(u, vec2f(e)) >= 0.0);
  return 1.0 - minmod(up, df) / df;
}
fn compress(p: vec2i, e: vec2i, n: i32) -> f32 {
  let q = p + e;
  if (rimSide(p, f32(n)) != rimSide(q, f32(n))) { return 0.0; }
  let a = raw(p);
  let b = raw(q);
  let t = vec2i(e.y, e.x);
  let sp = sm(p, n);
  let sq2 = sm(q, n);
  let across = sq2 - sp;
  let along = 0.25 * ((sm(p + t, n) - sm(p - t, n)) + (sm(q + t, n) - sm(q - t, n)));
  let normal = abs(across) / sqrt(across * across + along * along + 1e-8);
  let u = 0.5 * (textureLoad(vel, p, 0).xy + textureLoad(vel, q, 0).xy);
  let m = select(max(A.a.w, 1.0), max(sub[1], 1.0), A.a.z > 0.5);
  let cs = min(abs(dot(u, vec2f(e))) * A.a.y * f32(n) / m, 0.45);
  let deficit = m * 0.5 * cs * (1.0 - cs) * withheld(p, q, e, u, n) * abs(b - a);
  let lo = min(clamp(a, 0.0, 1.0), clamp(b, 0.0, 1.0));
  let hi = max(clamp(a, 0.0, 1.0), clamp(b, 0.0, 1.0));
  let amount = min(A.a.x * deficit * normal, 0.25 * min(lo, 1.0 - hi));
  let toFuller = select(-amount, amount, sp > sq2);
  return toFuller * min(gapOf(p), gapOf(q));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = textureLoad(src, p, 0);
  var d = 0.0;
  if (p.x > 0) { d += compress(p, vec2i(-1, 0), n); }
  if (p.x < n - 1) { d += compress(p, vec2i(1, 0), n); }
  if (p.y > 0) { d += compress(p, vec2i(0, -1), n); }
  if (p.y < n - 1) { d += compress(p, vec2i(0, 1), n); }
  let outVal = here.r + d / gapOf(p);
  textureStore(dst, p, select(here, vec4f(outVal, here.gba), finite1(outVal)));
}`,
};
