/**
 * Clear carrier wetness, drying, Harkins–Marangoni oil spreading, and multicomponent
 * Flory–Huggins phase separation / mixing (PLAN RM-D, RM-F).
 *
 *   - `wetSplat`, `wetDry`: the clear liquid mask `wet` ∈ [0, 1] (`r32float`),
 *     where 1 is wet carrier (clear water has `wet = 1, dye = 0`, optical path
 *     1.333·h) and 0 is bare dry glass (air gap, optical path 1.0·h). Drying
 *     lowers `wet` at a steady thin-film evaporation rate so a pool dries below
 *     0.1 in `dryTime` seconds without deleting pigment.
 *   - `oilSpreadSplat`, `oilSpreadFlux`: conservative face-flux Marangoni
 *     spreading of oil surface coverage Γ_o (`rgba32float`: `.r` total coverage,
 *     `.g` Γ_o·S₀, `.b` newly poured drop tracer, `.a` unused), driven by surface
 *     pressure Π(q) = wet(q) · S₀(q) · (1 − (1 − min(Γ_o(q), 1))²). Enters
 *     transport directly across faces rather than velocity pre-projection, so
 *     the pressure solve never strips the gradient force, clean wet water
 *     spreads oil past 2× radius, an already oil-covered plate (Γ_o ≥ 1) sits
 *     under 1.1×, dry glass (`wet = 0`) does not spread, and total coverage × area
 *     is conserved.
 *   - `multiPhaseMu`, `multiPhaseStep`: 4-component conservative Flory–Huggins
 *     Cahn–Hilliard / Onsager solver (`rgba32float`), reading the six pairwise
 *     interaction parameters χ_ij so immiscible pairs (oil–water, χ = 4.5 > 2)
 *     stay parted (< 5% mixing) while miscible pairs (oil–silicone, χ = 0.2 < 2)
 *     interdiffuse freely (> 50% mixing).
 */

import { HEAD, W } from './shared';

export const WET_KERNELS: Record<string, string> = {
  wetSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let add = select(0.0, (1.0 - d * d) * A.a.w, d < 1.0);
  let w = clamp(textureLoad(src, p, 0).r + add, 0.0, 1.0);
  textureStore(dst, p, vec4f(w, 0.0, 0.0, 1.0));
}`,

  wetDry: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let w = max(clamp(textureLoad(src, p, 0).r, 0.0, 1.0) - A.a.x, 0.0);
  textureStore(dst, p, vec4f(w, 0.0, 0.0, 1.0));
}`,

  oilSpreadSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let cur = max(textureLoad(src, p, 0), vec4f(0.0));
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let prof = smoothstep(1.0, 0.72, d);
  let addCov = prof * A.b.x;
  let addTag = prof * A.b.z;
  let prevTag = select(cur.b, 0.0, A.a.w > 0.5);
  let out = vec4f(cur.r + addCov, cur.g + addCov * A.b.y, prevTag + addTag, 0.0);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  oilSpreadFlux: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var covT: texture_2d<f32>;
@group(0) @binding(4) var wetT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn wetAt(q: vec2i, n: i32) -> f32 {
  let wd = vec2i(textureDimensions(wetT));
  if (wd.x <= 1) { return 1.0; }
  let c = clamp(q, vec2i(0), wd - 1);
  return clamp(textureLoad(wetT, c, 0).r, 0.0, 1.0);
}
fn piAt(q: vec2i, n: i32) -> f32 {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let m = max(textureLoad(covT, c, 0), vec4f(0.0));
  let gamma = m.r;
  if (gamma <= 1e-7) { return 0.0; }
  let s0 = max(m.g / max(gamma, 1e-6), 0.0);
  let gMono = min(gamma, 1.0);
  return wetAt(c, n) * s0 * (1.0 - (1.0 - gMono) * (1.0 - gMono));
}
fn insideDish(q: vec2i, n: i32) -> bool {
  if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { return false; }
  if (A.b.x <= 0.0) { return true; }
  let uv = (vec2f(q) + 0.5) / f32(n);
  return length(uv - vec2f(0.5)) < A.b.x;
}
fn spreadFace(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (!insideDish(a, n) || !insideDish(b, n)) { return vec4f(0.0); }
  let wa = wetAt(a, n);
  let wb = wetAt(b, n);
  // Oil spreads across a wet substrate (RM-F); dry bare glass carries no Marangoni film.
  if (wa <= 0.02 || wb <= 0.02) { return vec4f(0.0); }
  let v = clamp(A.a.x * (piAt(a, n) - piAt(b, n)), -0.22, 0.22);
  let donor = select(b, a, v >= 0.0);
  return v * max(textureLoad(src, donor, 0), vec4f(0.0));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = max(textureLoad(src, p, 0), vec4f(0.0));
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let div = spreadFace(p, x, n) - spreadFace(p - x, x, n)
          + spreadFace(p, y, n) - spreadFace(p - y, y, n);
  let out = max(here - div, vec4f(0.0));
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  multiPhaseMu: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn phiAt(q: vec2i, n: i32) -> vec4f {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let raw = max(textureLoad(src, c, 0), vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  return select(vec4f(1.0, 0.0, 0.0, 0.0), raw / s, s > 1e-6);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let phi = phiAt(p, n);
  let lap = phiAt(p + vec2i(1, 0), n) + phiAt(p - vec2i(1, 0), n)
          + phiAt(p + vec2i(0, 1), n) + phiAt(p - vec2i(0, 1), n) - 4.0 * phi;
  // Pairwise Flory–Huggins χ_ij: A.a = (χ01, χ02, χ03, χ12), A.b = (χ13, χ23, κ, 0).
  let c01 = A.a.x; let c02 = A.a.y; let c03 = A.a.z; let c12 = A.a.w;
  let c13 = A.b.x; let c23 = A.b.y; let kap = A.b.z;
  let inter = vec4f(
    c01 * phi.y + c02 * phi.z + c03 * phi.w,
    c01 * phi.x + c12 * phi.z + c13 * phi.w,
    c02 * phi.x + c12 * phi.y + c23 * phi.w,
    c03 * phi.x + c13 * phi.y + c23 * phi.z,
  );
  // Present species only: an absent component (φ < 1e-6) contributes no chemical potential jump.
  let lnPhi = log(max(phi, vec4f(1e-4)));
  let mu = lnPhi + inter - kap * lap;
  textureStore(dst, p, select(vec4f(0.0), mu, finite4(mu)));
}`,

  multiPhaseStep: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var muT: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn phiAt(q: vec2i, n: i32) -> vec4f {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let raw = max(textureLoad(src, c, 0), vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  return select(vec4f(1.0, 0.0, 0.0, 0.0), raw / s, s > 1e-6);
}
fn fhFace(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (a.x < 0 || a.y < 0 || b.x >= n || b.y >= n) { return vec4f(0.0); }
  let pa = phiAt(a, n);
  let pb = phiAt(b, n);
  let pbar = 0.5 * (pa + pb);
  let liveMask = vec4f(
    select(0.0, 1.0, pa.x + pb.x > 1e-5),
    select(0.0, 1.0, pa.y + pb.y > 1e-5),
    select(0.0, 1.0, pa.z + pb.z > 1e-5),
    select(0.0, 1.0, pa.w + pb.w > 1e-5),
  );
  let pAct = pbar * liveMask;
  let pSum = pAct.x + pAct.y + pAct.z + pAct.w;
  if (pSum <= 1e-6) { return vec4f(0.0); }
  let pNorm = pAct / pSum;
  let dMu = (textureLoad(muT, b, 0) - textureLoad(muT, a, 0)) * liveMask;
  let meanMu = dot(pNorm, dMu);
  var j = -A.a.x * pNorm * (dMu - vec4f(meanMu)) * liveMask;
  j = clamp(j, -0.2 * pb, 0.2 * pa);
  let jSum = j.x + j.y + j.z + j.w;
  return j - pNorm * jSum;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = phiAt(p, n);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let div = fhFace(p, x, n) - fhFace(p - x, x, n)
          + fhFace(p, y, n) - fhFace(p - y, y, n);
  let raw = max(here - div, vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  let out = select(here, raw / s, s > 1e-6);
  textureStore(dst, p, select(here, out, finite4(out)));
}`,

  /*
    Marangoni pour film kernels (PLAN 38w-3):
    Tracks poured drop coverage (.r), local surface-tension lowering Δσ (.g),
    Marangoni spreading reserve (.b), and variable-mobility surface pressure (.a).
  */
  pourFilmSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn rimRoughness(th: f32, seed: f32) -> f32 {
  var s = 0.0;
  for (var k = 5; k <= 27; k += 2) {
    let fk = f32(k);
    let ph = fract(sin(fk * 12.9898 + seed * 78.233) * 43758.5453) * 6.2831853;
    s += sin(fk * th + ph) / sqrt(fk);
  }
  return s * 0.025;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let old = textureLoad(src, p, 0);
  let d = uvOf(id) - A.a.xy;
  let r = length(d);
  let th = atan2(d.y, d.x);
  let rad = max(A.a.z, 1e-5) * (1.0 + rimRoughness(th, A.b.z));
  let soft = max(1.2 / S.n, 0.14 * rad);
  let disc = 1.0 - smoothstep(rad - soft, rad + soft, r);
  let take = clamp(A.a.w * disc, 0.0, 1.0);
  let add = take * (1.0 - old.r);
  let newR = clamp(old.r + add, 0.0, 1.0);
  let dSig = A.b.x;
  let newG = clamp(old.g + add * dSig, 0.0, 0.15);
  let newB = clamp(old.b + take * (1.0 - 0.5 * old.b), 0.0, 1.5);
  let out = vec4f(newR, newG, newB, old.a);
  textureStore(dst, p, select(old, out, finite4(out)));
}`,

  pourFilmRelax: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn pfMob(g: f32, beta: f32) -> f32 {
  return 1.0 + beta * smoothstep(0.14, 0.48, g);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let c = textureLoad(src, p, 0);
  let r = textureLoad(src, clampP(p + vec2i(1, 0), n), 0);
  let l = textureLoad(src, clampP(p + vec2i(-1, 0), n), 0);
  let u = textureLoad(src, clampP(p + vec2i(0, 1), n), 0);
  let d = textureLoad(src, clampP(p + vec2i(0, -1), n), 0);
  let ru = textureLoad(src, clampP(p + vec2i(1, 1), n), 0);
  let lu = textureLoad(src, clampP(p + vec2i(-1, 1), n), 0);
  let rd = textureLoad(src, clampP(p + vec2i(1, -1), n), 0);
  let ld = textureLoad(src, clampP(p + vec2i(-1, -1), n), 0);
  let beta = A.a.x;
  let mc = pfMob(c.r, beta);
  let mr = 0.5 * (mc + pfMob(r.r, beta)) * (4.0 / 6.0);
  let ml = 0.5 * (mc + pfMob(l.r, beta)) * (4.0 / 6.0);
  let mu = 0.5 * (mc + pfMob(u.r, beta)) * (4.0 / 6.0);
  let md = 0.5 * (mc + pfMob(d.r, beta)) * (4.0 / 6.0);
  let mru = 0.5 * (mc + pfMob(ru.r, beta)) * (1.0 / 6.0);
  let mlu = 0.5 * (mc + pfMob(lu.r, beta)) * (1.0 / 6.0);
  let mrd = 0.5 * (mc + pfMob(rd.r, beta)) * (1.0 / 6.0);
  let mld = 0.5 * (mc + pfMob(ld.r, beta)) * (1.0 / 6.0);
  let rhs = mr * r.a + ml * l.a + mu * u.a + md * d.a + mru * ru.a + mlu * lu.a + mrd * rd.a + mld * ld.a;
  let sumM = mr + ml + mu + md + mru + mlu + mrd + mld;
  let dSig = clamp(c.g / max(c.r, 0.02), 0.0, 0.12);
  let srcTerm = A.a.z * (dSig / 0.03) * smoothstep(0.25, 0.55, c.b) * (1.0 - 0.68 * smoothstep(0.82, 0.98, c.r));
  let gs = (rhs + srcTerm) / (sumM + A.a.y);
  let np = clamp(mix(c.a, gs, A.a.w), 0.0, 4.0);
  let out = vec4f(c.r, c.g, c.b, select(c.a, np, finite1(np)));
  textureStore(dst, p, out);
}`,

  pourFilmVel: `${HEAD}
@group(0) @binding(2) var film: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn pfvMob(g: f32, beta: f32) -> f32 {
  return 1.0 + beta * smoothstep(0.14, 0.48, g);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let c = textureLoad(film, p, 0);
  let r = textureLoad(film, clampP(p + vec2i(1, 0), S.n), 0);
  let u = textureLoad(film, clampP(p + vec2i(0, 1), S.n), 0);
  let beta = A.a.y;
  let capU = A.a.z;
  let dSigC = clamp(c.g / max(c.r, 0.02), 0.0, 0.12);
  let dSigR = clamp(r.g / max(r.r, 0.02), 0.0, 0.12);
  let dSigU = clamp(u.g / max(u.r, 0.02), 0.0, 0.12);
  let dSigX = max(dSigC, dSigR) * smoothstep(0.005, 0.05, 0.5 * (c.r + r.r));
  let dSigY = max(dSigC, dSigU) * smoothstep(0.005, 0.05, 0.5 * (c.r + u.r));
  let mr = 0.5 * (pfvMob(c.r, beta) + pfvMob(r.r, beta));
  let mu = 0.5 * (pfvMob(c.r, beta) + pfvMob(u.r, beta));
  let ux = select(clamp(-A.a.x * dSigX * mr * (r.a - c.a), -capU, capU), 0.0, p.x >= n - 1);
  let uy = select(clamp(-A.a.x * dSigY * mu * (u.a - c.a), -capU, capU), 0.0, p.y >= n - 1);
  let out = vec4f(ux, uy, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  pourMarangoniForce: `${HEAD}
@group(0) @binding(2) var velIn: texture_2d<f32>;
@group(0) @binding(3) var film: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn pmfMob(g: f32, beta: f32) -> f32 {
  return 1.0 + beta * smoothstep(0.14, 0.48, g);
}
fn pmfSig(v: vec4f) -> f32 { return clamp(v.g / max(v.r, 0.02), 0.0, 0.12); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let v = textureLoad(velIn, p, 0);
  let c = textureLoad(film, p, 0);
  let r = textureLoad(film, clampP(p + vec2i(1, 0), S.n), 0);
  let l = textureLoad(film, clampP(p + vec2i(-1, 0), S.n), 0);
  let u = textureLoad(film, clampP(p + vec2i(0, 1), S.n), 0);
  let d = textureLoad(film, clampP(p + vec2i(0, -1), S.n), 0);
  let beta = A.a.y;
  let mc = pmfMob(c.r, beta);
  let sc = pmfSig(c);
  let hr = 0.5 * (mc + pmfMob(r.r, beta)) * 0.04 * max(sc, pmfSig(r));
  let hl = 0.5 * (mc + pmfMob(l.r, beta)) * 0.04 * max(sc, pmfSig(l));
  let hu = 0.5 * (mc + pmfMob(u.r, beta)) * 0.04 * max(sc, pmfSig(u));
  let hd = 0.5 * (mc + pmfMob(d.r, beta)) * 0.04 * max(sc, pmfSig(d));
  let fx = -A.a.x * 0.5 * (hr * (r.r - c.r) + hl * (c.r - l.r)) * smoothstep(0.1, 0.4, c.b);
  let fy = -A.a.x * 0.5 * (hu * (u.r - c.r) + hd * (c.r - d.r)) * smoothstep(0.1, 0.4, c.b);
  let df = clamp(vec2f(fx, fy), vec2f(-A.a.z), vec2f(A.a.z));
  let out = vec4f(v.xy + select(vec2f(0.0), df, finite2(df)), v.zw);
  textureStore(dst, p, out);
}`,

  pourFilmCarry: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var fvel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn pfMM4(a: vec4f, b: vec4f) -> vec4f {
  let ok = (a * b) > vec4f(0.0);
  let small = select(b, a, abs(a) < abs(b));
  return select(vec4f(0.0), small, ok);
}
fn pfLd(p: vec2i) -> vec4f { return max(textureLoad(src, clampP(p, S.n), 0), vec4f(0.0)); }
fn pfFaceX(lx: i32, y: i32, n: i32) -> vec4f {
  if (lx < 0 || lx >= n - 1) { return vec4f(0.0); }
  let u = textureLoad(fvel, vec2i(lx, y), 0).x;
  let c = pfLd(vec2i(lx, y));
  let r = pfLd(vec2i(lx + 1, y));
  if (u >= 0.0) {
    let l = pfLd(vec2i(lx - 1, y));
    let up = pfLd(vec2i(lx, y + 1));
    let dn = pfLd(vec2i(lx, y - 1));
    let vy = 0.5 * (textureLoad(fvel, vec2i(lx, y), 0).y + textureLoad(fvel, clampP(vec2i(lx, y - 1), S.n), 0).y);
    let cy = clamp(vy, -0.3, 0.3);
    let dy = 0.5 * cy * select(up - c, c - dn, cy >= 0.0);
    let s = pfMM4(r - c, c - l);
    return u * clamp(c + 0.5 * (1.0 - u) * s - dy, vec4f(0.0), 1.5 * c);
  }
  let rr = pfLd(vec2i(lx + 2, y));
  let rup = pfLd(vec2i(lx + 1, y + 1));
  let rdn = pfLd(vec2i(lx + 1, y - 1));
  let vy = 0.5 * (textureLoad(fvel, vec2i(lx + 1, y), 0).y + textureLoad(fvel, clampP(vec2i(lx + 1, y - 1), S.n), 0).y);
  let cy = clamp(vy, -0.3, 0.3);
  let dy = 0.5 * cy * select(rup - r, r - rdn, cy >= 0.0);
  let s = pfMM4(rr - r, r - c);
  return u * clamp(r - 0.5 * (1.0 + u) * s - dy, vec4f(0.0), 1.5 * r);
}
fn pfFaceY(x: i32, ly: i32, n: i32) -> vec4f {
  if (ly < 0 || ly >= n - 1) { return vec4f(0.0); }
  let u = textureLoad(fvel, vec2i(x, ly), 0).y;
  let c = pfLd(vec2i(x, ly));
  let up = pfLd(vec2i(x, ly + 1));
  if (u >= 0.0) {
    let dn = pfLd(vec2i(x, ly - 1));
    let r = pfLd(vec2i(x + 1, ly));
    let l = pfLd(vec2i(x - 1, ly));
    let vx = 0.5 * (textureLoad(fvel, vec2i(x, ly), 0).x + textureLoad(fvel, clampP(vec2i(x - 1, ly), S.n), 0).x);
    let cx = clamp(vx, -0.3, 0.3);
    let dx = 0.5 * cx * select(r - c, c - l, cx >= 0.0);
    let s = pfMM4(up - c, c - dn);
    return u * clamp(c + 0.5 * (1.0 - u) * s - dx, vec4f(0.0), 1.5 * c);
  }
  let uu = pfLd(vec2i(x, ly + 2));
  let ur = pfLd(vec2i(x + 1, ly + 1));
  let ul = pfLd(vec2i(x - 1, ly + 1));
  let vx = 0.5 * (textureLoad(fvel, vec2i(x, ly + 1), 0).x + textureLoad(fvel, clampP(vec2i(x - 1, ly + 1), S.n), 0).x);
  let cx = clamp(vx, -0.3, 0.3);
  let dx = 0.5 * cx * select(ur - up, up - ul, cx >= 0.0);
  let s = pfMM4(uu - up, up - c);
  return u * clamp(up - 0.5 * (1.0 + u) * s - dx, vec4f(0.0), 1.5 * up);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let raw = textureLoad(src, p, 0);
  let div = pfFaceX(p.x, p.y, n) - pfFaceX(p.x - 1, p.y, n) + pfFaceY(p.x, p.y, n) - pfFaceY(p.x, p.y - 1, n);
  let adv = max(vec4f(0.0), raw - div);
  if (A.a.w < 0.5) {
    textureStore(dst, p, select(raw, adv, finite4(adv)));
    return;
  }
  // Film mode: Olsson-Kreiss interface compression on .r + capillary smoothing scaled by liquid σ
  let eps = A.a.x;
  let r = textureLoad(src, clampP(p + vec2i(1, 0), S.n), 0).r;
  let l = textureLoad(src, clampP(p + vec2i(-1, 0), S.n), 0).r;
  let u = textureLoad(src, clampP(p + vec2i(0, 1), S.n), 0).r;
  let d = textureLoad(src, clampP(p + vec2i(0, -1), S.n), 0).r;
  let ru = textureLoad(src, clampP(p + vec2i(1, 1), S.n), 0).r;
  let lu = textureLoad(src, clampP(p + vec2i(-1, 1), S.n), 0).r;
  let rd = textureLoad(src, clampP(p + vec2i(1, -1), S.n), 0).r;
  let ld = textureLoad(src, clampP(p + vec2i(-1, -1), S.n), 0).r;
  let c0 = raw.r;
  let gxR = r - c0; let gxL = c0 - l; let gyU = u - c0; let gyD = c0 - d;
  let nR = length(vec2f(gxR, 0.25 * ((ru - rd) + (u - d))));
  let nL = length(vec2f(gxL, 0.25 * ((u - d) + (lu - ld))));
  let nU = length(vec2f(0.25 * ((ru - lu) + (r - l)), gyU));
  let nD = length(vec2f(0.25 * ((r - l) + (rd - ld)), gyD));
  let cR = select(0.0, eps * 0.5 * (c0 + r) * (1.0 - 0.5 * (c0 + r)) * (gxR / nR), nR > 1e-5 && p.x < n - 1);
  let cL = select(0.0, eps * 0.5 * (c0 + l) * (1.0 - 0.5 * (c0 + l)) * (gxL / nL), nL > 1e-5 && p.x > 0);
  let cU = select(0.0, eps * 0.5 * (c0 + u) * (1.0 - 0.5 * (c0 + u)) * (gyU / nU), nU > 1e-5 && p.y < n - 1);
  let cD = select(0.0, eps * 0.5 * (c0 + d) * (1.0 - 0.5 * (c0 + d)) * (gyD / nD), nD > 1e-5 && p.y > 0);
  let lap = (4.0 * (r + l + u + d) + ru + lu + rd + ld - 20.0 * c0) / 6.0;
  let dSig = clamp(adv.g / max(adv.r, 0.02), 0.0, 0.12);
  let sigScale = select(0.0, clamp((0.068 - dSig) / max(dSig, 1e-4), 0.1, 2.0), dSig > 1e-5);
  let newR = clamp(adv.r - (cR - cL + cU - cD) + A.a.y * sigScale * lap, 0.0, 1.0);
  let newB = clamp(adv.b * A.a.z, 0.0, 1.5);
  let newG = clamp(adv.g * (newR / max(adv.r, 1e-5)), 0.0, 0.15);
  let out = vec4f(newR, newG, newB, raw.a);
  textureStore(dst, p, select(raw, out, finite4(out)));
}`,
};
