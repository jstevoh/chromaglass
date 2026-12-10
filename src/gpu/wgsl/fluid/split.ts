import { CARRY_KERNELS } from './carry';
import { HELD_KEPT, HELD_WGSL, keptFaces } from './held';
import { HEAD, PACKED, PREBUILT_FACE, W } from './shared';

/*
  The plate's dye carried as its two liquids' shares in one pass (PLAN
  38w-33), where PLAN 38w-29 and 38w-32 carried them in four.

  What 38w-29 found and why the dye is split at all: with Oil Bodies on, the
  plate's dye holds both liquids' colours and the oil carries its own share
  of it beside (bodyPartition reads the water's share as the dye less the
  oil's). The oil itself moves with superbee and no corner; the water's
  colour with van Leer's MC and the corner's transverse share. Carried as
  one field the oil's colour went the water's way, its edge parted from the
  oil's a little each substep, and bodyPartition handed what strayed to the
  water: Classic's colours washed out under a hand. So the dye was split
  (bodyWater, the dye less the oil's share), the water's share carried the
  water's way, the oil's share carried the oil's way, and the two joined
  (bodyJoin): `npm run oilride`, 0.54% of the oil's share lost in 300 steps
  before, none after.

  What that cost: two pointwise passes a step round the carry, and the oil's
  share carried through the faces a second time. The second is the dear one.
  bodyAdvectPairSub's note (wgsl/fluid.ts, PLAN 18d-11a) measured it: what
  a thin gap's carry pays for is the face, not the field (thinFaceVel reads
  the velocity, the gap and the mobility on both sides and the solve's P
  across three faces, a dozen loads a face), so a second field through the
  same faces costs half what carrying it alone does. The water's share and
  the oil's go through exactly the same faces in exactly the same substeps;
  only their limiters and the corner differ.

  So both go through each face once, here, and the split and the join go
  into the carry's own substeps. The first substep reads the whole dye and
  the oil's share and takes the water's share as the dye less the oil's at
  each cell it reads (`mx`, which is bodyWater); the rest read the water's
  share where the substep before left it, in a texture of its own (the
  dye's `water`, fluid/passes.ts), one load a cell as the single carries
  read. Every substep writes the water's share and the oil's; after the
  last of them (carryPlan decides on the GPU how many, and a pair it does
  not need runs no workgroups) \`splitJoin\` writes the whole dye as their
  sum into the dye's next texture, once (PLAN 52-13a-3; until then every
  substep wrote it, and only the last one's was read). The
  split and the join are exactly bodyWater's and bodyJoin's sums, on the
  same half floats, so the fields are the old way's to the rounding of the
  Courant number's products: `npm run splitcarry` carries the same plate
  both ways and asks for the same fields and less time.

  Measured on the way (SwiftShader, 128², a step's share carry repeated on
  the queue): split in every substep, reading the dye less the oil's share
  at every neighbour (two loads for each of the water's reads, about sixty
  a cell), 104 to 110 ms against 86 to 90 ms apart, slower than the four
  passes it replaced; this, 70 to 76 ms against 89 to 92 (0.78 to 0.83),
  and the fields the same to the bit but for the glass's drift's rounding.

  Which share a function reads is its first argument, `t`: 0 the water's,
  1 the oil's, a constant at every call, and `monomorph` (below) writes
  each share's functions out on their own, so nothing branches on it. A
  share index where the pair carry passes a texture lets the air's room
  (airLiquid in wgsl/fluid.ts) wrap this kernel as it wraps the pair, its
  donor reads going through `mx` like the faces'.
*/
/** The two shares' reads: on the first substep the water's is split from the dye; after, it is its own texture. */
function shares(first: boolean): string {
  const water = first
    ? `  let d = max(textureLoad(src, q, 0), vec4f(0.0));
  return d - clamp(textureLoad(oil, q, 0), vec4f(0.0), d);`
    : '  return textureLoad(src, q, 0);';
  return /* wgsl */ `
// Share t at q: the oil's (1) as the oil carries it, or the water's (0)${first ? ', the dye less the oil\'s (bodyWater: never more of the oil\'s than the dye holds)' : ''}.
fn mx(t: i32, p: vec2i, n: i32) -> vec4f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  if (t == 1) { return textureLoad(oil, q, 0); }
${water}
}
// The water's limiter, van Leer's MC (bodyAdvect), and the oil's, superbee (bodyAdvectSharp, mixAdvect's for the oil).
fn mcSlope(a: vec4f, b: vec4f) -> vec4f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * l, a * b > vec4f(0.0));
}
fn sb1(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn mm(t: i32, a: vec4f, b: vec4f) -> vec4f {
  if (t == 1) { return vec4f(sb1(a.x, b.x), sb1(a.y, b.y), sb1(a.z, b.z), sb1(a.w, b.w)); }
  return mcSlope(a, b);
}
`;
}

/*
  A share carried from a cell's four faces at their Courant numbers, floored
  at 0 as each carry floors, each face held to its donor's share of what
  the donor holds (wgsl/fluid/held.ts, PLAN 19ak-38d-2e, 2f): oe..os are
  the four faces' donors' outShares, found once for both shares; `held` is
  heldWith's WGSL for where the carry's faces are kept.
*/
function carriedHeld(held: string): string {
  return /* wgsl */ `
fn heldFace(t: i32, a: vec2i, e: vec2i, c: f32, o: f32, n: i32) -> vec4f {
  let f = flux(t, a, e, c, n);
  let d = select(a + e, a, c >= 0.0);
  if (!heldDonor(d, n)) { return f; }
  return heldTo(f, mx(t, d, n), c, o);
}
fn carried(t: i32, p: vec2i, ce: f32, cw: f32, cn: f32, cs: f32, oe: f32, ow: f32, on: f32, os: f32, n: i32) -> vec4f {
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let d = heldFace(t, p, x, ce, oe, n) - heldFace(t, p - x, x, cw, ow, n) + heldFace(t, p, y, cn, on, n) - heldFace(t, p - y, y, cs, os, n);
  let out = max(mx(t, p, n) - d, vec4f(0.0));
  return select(vec4f(0.0), out, finite4(out));
}
${held}`;
}
const CARRIED_HELD = carriedHeld(HELD_WGSL);

/*
  On a thin gap, in the substeps carryPlan chose (bodyAdvectSub's and
  bodyAdvectSharpSub's), through the faces the thin solve made conserve
  liquid. Bound as bodyAdvectPairSub is, the oil's share in the second
  field's place, and the whole dye after it (`whole`). The water's share
  takes the corner's transverse share (PLAN 18a-8) and the oil's does not,
  as their own carries do.
*/
function splitSub(first: boolean): string {
  return `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var<storage, read> flow: array<vec4f>;
@group(0) @binding(6) var<storage, read> sub: array<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> mob: array<f32>;
@group(0) @binding(9) var oil: texture_2d<f32>;
@group(0) @binding(10) var dst2: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(11) var whole: texture_storage_2d<DYE_FORMAT, write>;
${PREBUILT_FACE}
${shares(first)}
// The corner's transverse share of the donor d (ACROSS in wgsl/fluid/carry.ts) for the water's share; the oil's carry has none.
fn acrossOf(t: i32, d: vec2i, side: vec2i, k: f32, n: i32) -> vec4f {
  if (t == 1) { return vec4f(0.0); }
  let ct = clamp(dot(textureLoad(vel, d, 0).xy, vec2f(side)) * k, -0.45, 0.45);
  let up = select(mx(0, d + side, n) - mx(0, d, n), mx(0, d, n) - mx(0, d - side, n), ct >= 0.0);
  return 0.5 * ct * up;
}
// The share of a cell crossing the face a → a + e this substep, as the single carries reckon it; nothing through the grid's wall.
fn courant(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  let ve = thinFaceVel(a, e, n);
  let k = A.b.y * sub[0] * f32(n);
  return clamp(ve * k, -0.45, 0.45);
}
fn flux(t: i32, a: vec2i, e: vec2i, c: f32, n: i32) -> vec4f {
  let b = a + e;
  let side = vec2i(e.y, e.x);
  let k = A.b.y * sub[0] * f32(n);
  if (c >= 0.0) {
    let s = mm(t, mx(t, a, n) - mx(t, a - e, n), mx(t, b, n) - mx(t, a, n));
    return c * (mx(t, a, n) + 0.5 * (1.0 - c) * s - acrossOf(t, a, side, k, n));
  }
  let s = mm(t, mx(t, b, n) - mx(t, a, n), mx(t, b + e, n) - mx(t, b, n));
  return c * (mx(t, b, n) - 0.5 * (1.0 + c) * s - acrossOf(t, b, side, k, n));
}
${CARRIED_HELD}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let ce = courant(p, vec2i(1, 0), n);
  let cw = courant(p - vec2i(1, 0), vec2i(1, 0), n);
  let cn = courant(p, vec2i(0, 1), n);
  let cs = courant(p - vec2i(0, 1), vec2i(0, 1), n);
  let oe = donorOut(p, vec2i(1, 0), ce, n);
  let ow = donorOut(p - vec2i(1, 0), vec2i(1, 0), cw, n);
  let on = donorOut(p, vec2i(0, 1), cn, n);
  let os = donorOut(p - vec2i(0, 1), vec2i(0, 1), cs, n);
  let w = carried(0, p, ce, cw, cn, cs, oe, ow, on, os, n);
  let o = carried(1, p, ce, cw, cn, cs, oe, ow, on, os, n);
  textureStore(dst, p, w);
  textureStore(dst2, p, o);
}`;
}

/*
  Shared-memory tiled variant of splitSub for non-air steps (47p-7c-2j): loads
  the 12x12 tile's water share, oil share, and velocity once into workgroup memory
  so pure-water and pure-oil tiles early-skip the unused carry and active tiles
  cut global rgba32float texture loads from ~50 per cell to ~4.5 per cell.
*/
export function splitSubTiled(first: boolean): string {
  const waterLoad = first
    ? 'let dv = max(textureLoad(src, gp, 0), vec4f(0.0)); wv = dv - clamp(ov, vec4f(0.0), dv);'
    : 'wv = textureLoad(src, gp, 0);';
  return `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var<storage, read> flow: array<vec4f>;
@group(0) @binding(6) var<storage, read> sub: array<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> mob: array<f32>;
@group(0) @binding(9) var oil: texture_2d<f32>;
@group(0) @binding(10) var dst2: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(11) var whole: texture_storage_2d<DYE_FORMAT, write>;
${PREBUILT_FACE}
${HELD_WGSL}
var<workgroup> swSrc: array<vec4f, 144>;
var<workgroup> soSrc: array<vec4f, 144>;
var<workgroup> ssVel: array<vec2f, 144>;
var<workgroup> stAny: atomic<u32>;
var<workgroup> stFlag: u32;
fn sIdx(q: vec2i, base: vec2i) -> i32 {
  return clamp(q.y - base.y + 2, 0, 11) * 12 + clamp(q.x - base.x + 2, 0, 11);
}
fn mcSlopeT(a: vec4f, b: vec4f) -> vec4f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * l, a * b > vec4f(0.0));
}
fn sb1T(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn sbSlopeT(a: vec4f, b: vec4f) -> vec4f {
  return vec4f(sb1T(a.x, b.x), sb1T(a.y, b.y), sb1T(a.z, b.z), sb1T(a.w, b.w));
}
fn courant(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  let ve = thinFaceVel(a, e, n);
  let k = A.b.y * sub[0] * f32(n);
  return clamp(ve * k, -0.45, 0.45);
}
fn heldFaceW(a: vec2i, e: vec2i, c: f32, o: f32, base: vec2i, n: i32) -> vec4f {
  if (c == 0.0) { return vec4f(0.0); }
  let b = a + e;
  let side = vec2i(e.y, e.x);
  let k = A.b.y * sub[0] * f32(n);
  let ia = sIdx(a, base);
  let ib = sIdx(b, base);
  let va = swSrc[ia];
  let vb = swSrc[ib];
  var f: vec4f;
  var d: vec2i;
  var qd: vec4f;
  if (c >= 0.0) {
    d = a; qd = va;
    let s = mcSlopeT(va - swSrc[sIdx(a - e, base)], vb - va);
    let ct = clamp(dot(ssVel[ia], vec2f(side)) * k, -0.45, 0.45);
    let up = select(swSrc[sIdx(a + side, base)] - va, va - swSrc[sIdx(a - side, base)], ct >= 0.0);
    f = c * (va + 0.5 * (1.0 - c) * s - 0.5 * ct * up);
  } else {
    d = b; qd = vb;
    let s = mcSlopeT(vb - va, swSrc[sIdx(b + e, base)] - vb);
    let ct = clamp(dot(ssVel[ib], vec2f(side)) * k, -0.45, 0.45);
    let up = select(swSrc[sIdx(b + side, base)] - vb, vb - swSrc[sIdx(b - side, base)], ct >= 0.0);
    f = c * (vb - 0.5 * (1.0 + c) * s - 0.5 * ct * up);
  }
  return heldTo(f, qd, c, o);
}
fn heldFaceO(a: vec2i, e: vec2i, c: f32, o: f32, base: vec2i) -> vec4f {
  if (c == 0.0) { return vec4f(0.0); }
  let b = a + e;
  let ia = sIdx(a, base);
  let ib = sIdx(b, base);
  let va = soSrc[ia];
  let vb = soSrc[ib];
  var f: vec4f;
  var qd: vec4f;
  if (c >= 0.0) {
    qd = va;
    let s = sbSlopeT(va - soSrc[sIdx(a - e, base)], vb - va);
    f = c * (va + 0.5 * (1.0 - c) * s);
  } else {
    qd = vb;
    let s = sbSlopeT(vb - va, soSrc[sIdx(b + e, base)] - vb);
    f = c * (vb - 0.5 * (1.0 + c) * s);
  }
  return heldTo(f, qd, c, o);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = i32(S.n);
  var anyBits = 0u;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let ov = textureLoad(oil, gp, 0);
    var wv: vec4f;
    ${waterLoad}
    swSrc[k] = wv;
    soSrc[k] = ov;
    if (wv.x != 0.0 || wv.y != 0.0 || wv.z != 0.0 || wv.w != 0.0) { anyBits |= 1u; }
    if (ov.x != 0.0 || ov.y != 0.0 || ov.z != 0.0 || ov.w != 0.0) { anyBits |= 2u; }
  }
  if (anyBits != 0u) { atomicOr(&stAny, anyBits); }
  workgroupBarrier();
  if (tid == 0u) { stFlag = atomicLoad(&stAny); }
  let flags = workgroupUniformLoad(&stFlag);
  if (flags == 0u) {
    if (inGrid(id)) {
      let p = vec2i(id.xy);
      textureStore(dst, p, vec4f(0.0));
      textureStore(dst2, p, vec4f(0.0));
    }
    return;
  }
  if ((flags & 1u) != 0u) {
    for (var k = tid; k < 144u; k += 64u) {
      let lx = i32(k % 12u) - 2;
      let ly = i32(k / 12u) - 2;
      let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
      ssVel[k] = textureLoad(vel, gp, 0).xy;
    }
    workgroupBarrier();
  }
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let ce = courant(p, x, n);
  let cw = courant(p - x, x, n);
  let cn = courant(p, y, n);
  let cs = courant(p - y, y, n);
  let oe = donorOut(p, x, ce, n);
  let ow = donorOut(p - x, x, cw, n);
  let on = donorOut(p, y, cn, n);
  let os = donorOut(p - y, y, cs, n);
  var w = vec4f(0.0);
  if ((flags & 1u) != 0u) {
    let dw = heldFaceW(p, x, ce, oe, base, n) - heldFaceW(p - x, x, cw, ow, base, n)
           + heldFaceW(p, y, cn, on, base, n) - heldFaceW(p - y, y, cs, os, base, n);
    let outW = max(swSrc[sIdx(p, base)] - dw, vec4f(0.0));
    w = select(vec4f(0.0), outW, finite4(outW));
  }
  var o = vec4f(0.0);
  if ((flags & 2u) != 0u) {
    let do_ = heldFaceO(p, x, ce, oe, base) - heldFaceO(p - x, x, cw, ow, base)
            + heldFaceO(p, y, cn, on, base) - heldFaceO(p - y, y, cs, os, base);
    let outO = max(soSrc[sIdx(p, base)] - do_, vec4f(0.0));
    o = select(vec4f(0.0), outO, finite4(outO));
  }
  textureStore(dst, p, w);
  textureStore(dst2, p, o);
}`;
}

/*
  On the old plate (Thin Gap off), in one step through bodyAdvect's own
  faces (the cells' velocities and the packed pressure's Rhie–Chow term),
  neither share with the corner, as there. Bound as runPressed2 binds: the
  dye and the oil's share, the velocity, the two written, and in the
  pressure's slot the faces pressedFaces kept this step (keptFaces), each
  held to its donor's share (PLAN 19ak-38d-2f, wgsl/fluid/held.ts).
*/
const SPLIT_OLD = `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var vel: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(6) var dst2: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(7) var<storage, read> pr: array<f32>;
${PACKED}
${shares(true)}
fn courant(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  let t = vec2i(e.y, e.x);
  let va = textureLoad(vel, clamp(a - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, a, 0).xy + textureLoad(vel, clamp(a + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let vb = textureLoad(vel, clamp(b - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, b, 0).xy + textureLoad(vel, clamp(b + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let pa = packedAt(a.x, a.y, n);
  let pb = packedAt(b.x, b.y, n);
  let wide = 0.25 * ((pb - packedAt(a.x - e.x, a.y - e.y, n)) + (packedAt(b.x + e.x, b.y + e.y, n) - pa));
  let ve = dot(va + vb, vec2f(e)) * 0.125 + (wide - (pb - pa)) * f32(n) * A.b.z;
  let k = A.b.y * f32(n);
  return clamp(ve * k, -0.45, 0.45);
}
fn flux(t: i32, a: vec2i, e: vec2i, c: f32, n: i32) -> vec4f {
  let b = a + e;
  if (c >= 0.0) {
    let s = mm(t, mx(t, a, n) - mx(t, a - e, n), mx(t, b, n) - mx(t, a, n));
    return c * (mx(t, a, n) + 0.5 * (1.0 - c) * s);
  }
  let s = mm(t, mx(t, b, n) - mx(t, a, n), mx(t, b + e, n) - mx(t, b, n));
  return c * (mx(t, b, n) - 0.5 * (1.0 + c) * s);
}
${carriedHeld(HELD_KEPT)}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let ce = courant(p, vec2i(1, 0), n);
  let cw = courant(p - vec2i(1, 0), vec2i(1, 0), n);
  let cn = courant(p, vec2i(0, 1), n);
  let cs = courant(p - vec2i(0, 1), vec2i(0, 1), n);
  let oe = donorOut(p, vec2i(1, 0), ce, n);
  let ow = donorOut(p - vec2i(1, 0), vec2i(1, 0), cw, n);
  let on = donorOut(p, vec2i(0, 1), cn, n);
  let os = donorOut(p - vec2i(0, 1), vec2i(0, 1), cs, n);
  let w = carried(0, p, ce, cw, cn, cs, oe, ow, on, os, n);
  let o = carried(1, p, ce, cw, cn, cs, oe, ow, on, os, n);
  textureStore(dst, p, w + o);
  textureStore(dst2, p, o);
}`;

/*
  And the passes that run on each carried field after its substeps, for
  both shares at once: the glass's drift (driftShift, shiftCarried) and,
  with air, what a dry core sheds to the liquid at its rim (airShed). Each
  is nonlinear in its field (driftShift's fraction is a limited flux, and
  airShed floors what a dry cell keeps at none), so the whole dye's result
  is not the sum of its shares', and the old way ran each on each share
  apart before the join. `perShare` turns such a kernel into one that runs
  its own code once on each share, read through the same split as `mx`,
  and writes the dye as their sum and the oil's share beside it: every
  `textureLoad(src, …)` becomes `share(…)`, the share being a
  `var<private> which` so the borrowed text is left as it is (these run
  once a step, not once a substep), and its main becomes a function of the
  cell. Bound as run2 binds: the dye, the oil's share, then what the kernel
  read after its field, the two written.

  Measured on the air's plate before airShed was split (`npm run
  splitcarry -- --plate=air`): the whole dye 0.27% of its largest cell
  apart from the old way where a bubble's rim floored a share.
*/
export function perShare(src: string, name: string): string {
  const head = `${W} fn main(@builtin(global_invocation_id) id: vec3u) {\n  if (!inGrid(id)) { return; }\n`;
  const store = /\n  textureStore\(dst, p, ([^\n]+)\);\n\}$/;
  const bindings = [...src.matchAll(/@group\(0\) @binding\((\d+)\) var ([^\n]*)\n/g)];
  const last = bindings[bindings.length - 1];
  if (src.split(head).length !== 2 || !store.test(src) || !src.includes('@group(0) @binding(2) var src: texture_2d<f32>;')
    || !last || !/^dst: texture_storage_2d<DYE_FORMAT, write>;$/.test(last[2]) || !src.includes('let p = vec2i(id.xy);')) {
    throw new Error(`${name} cannot take ${name.replace(/Split$/, '')}: its field, its target, its main or its store moved`);
  }
  // Every binding after the field one along, the oil's share in its place, and the second target after the first.
  const bound = src.replace(/@group\(0\) @binding\((\d+)\) var /g, (m, k) => (Number(k) >= 3 ? `@group(0) @binding(${Number(k) + 1}) var ` : m))
    .replace('@group(0) @binding(2) var src: texture_2d<f32>;\n', `@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
var<private> which: i32;
// The share \`which\` names at q, as mx reads it in the carry.
fn share(q: vec2i, l: i32) -> vec4f {
  let o = textureLoad(oil, q, l);
  if (which == 1) { return o; }
  let t = max(textureLoad(src, q, l), vec4f(0.0));
  return t - clamp(o, vec4f(0.0), t);
}
`);
  const out = Number(last[1]) + 2;
  const withDst2 = bound.replace(/(@group\(0\) @binding\(\d+\) var dst: texture_storage_2d<DYE_FORMAT, write>;\n)/, `$1@group(0) @binding(${out}) var dst2: texture_storage_2d<DYE_FORMAT, write>;\n`);
  // The loads in share itself read the textures by name; every other read of the field goes through it.
  const [pre, post] = withDst2.split('fn share(q: vec2i, l: i32) -> vec4f {');
  const shareEnd = post.indexOf('\n}\n') + 3;
  const body = post.slice(shareEnd).replaceAll('textureLoad(src, ', 'share(');
  // A read of the field any other way would see the whole dye in both shares, and a second store would be written once a share: neither may pass quietly.
  if (body.includes('textureLoad(src') || src.split('textureStore(dst,').length !== 2) {
    throw new Error(`${name}: ${name.replace(/Split$/, '')} reads its field other than as textureLoad(src, …) or stores it more than once`);
  }
  return `${pre}fn share(q: vec2i, l: i32) -> vec4f {${post.slice(0, shareEnd)}${body}`
    .replace(head, 'fn oneShare(id: vec3u) -> vec4f {\n')
    .replace(store, '\n  return $1;\n}') + `
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  which = 0;
  let w = oneShare(id);
  which = 1;
  let o = oneShare(id);
  textureStore(dst, p, w + o);
  textureStore(dst2, p, o);
}`;
}

/*
  Each share's functions written out on their own (`monomorph`): every
  top-level function whose first argument is the share, `t: i32`, made
  twice, `name_0` and `name_1`, with `t` a constant inside, and every
  call naming the share by `t`, 0 or 1 sent to its copy. Run last, on the
  kernel as the air's room left it, so its donor functions are split too.

  Why not leave the share an argument: measured under SwiftShader at 128²
  (`npm run splitcarry`), one pass with the share an argument took 110 ms
  a step's carry against 86 ms apart; written out, 104 ms: the branches
  were not the cost (the two loads of every water read were, above), but
  nothing is left to branch on.
*/
export function monomorph(src: string, name: string): string {
  const head = /^fn (\w+)\(t: i32, ([^)]*)\) -> ([^{]+) \{\n/gm;
  const fns = [...src.matchAll(head)];
  if (!fns.length) throw new Error(`${name} has no function of its share`);
  const names = fns.map((m) => m[1]);
  const calls = new RegExp(`\\b(${names.join('|')})\\((t|0|1), `, 'g');
  let out = src;
  for (const m of fns) {
    const start = out.indexOf(m[0]);
    const end = out.indexOf('\n}\n', start) + 3;
    if (start < 0 || end < 3) throw new Error(`${name}: ${m[1]} has no end`);
    const body = out.slice(start + m[0].length, end);
    const copy = (k: number) => `fn ${m[1]}_${k}(${m[2]}) -> ${m[3]} {\n  const t = ${k};\n${body.replace(calls, (_c, f, a) => `${f}_${a === 't' ? k : a}(`)}`;
    out = out.slice(0, start) + copy(0) + copy(1) + out.slice(end);
  }
  // And the calls from outside them (main's).
  return out.replace(calls, (_c, f, a) => {
    if (a === 't') throw new Error(`${name}: ${f} called with the share outside a function of it`);
    return `${f}_${a}(`;
  });
}

/**
 * The split carry's kernels (PLAN 38w-33): `bodyAdvectSplitSub` and
 * `bodyAdvectSplitOnSub` (the thin gap's first substep and the rest, which
 * wgsl/fluid.ts also wraps in the air's room as their Air kernels and then
 * writes out per share, `monomorph`), `bodyAdvectSplit` (the old plate's) and
 * `driftShiftSplit` (the glass's drift of both shares).
 */
/*
  The joined dye, once, after the step's last substep (PLAN 52-13a-3).
  Until then every substep wrote it, \`whole\` = w + o, though only the last
  substep's was ever read: 16 B a cell in each of 13 to 33 substeps, for one
  field. The shares are stored as they were summed, so where the dye is
  rgba32float this is the same sum of the same two numbers, bit for bit;
  where it is half floats the sum is now of the two shares as stored, one
  rounding later, which is the dye the shares say there is. \`whole\` stays
  bound in the carries, unused, so their bind groups do not change.
*/
const SPLIT_JOIN = `${HEAD}
@group(0) @binding(2) var water: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  textureStore(dst, p, textureLoad(water, p, 0) + textureLoad(oil, p, 0));
}`;
export const SPLIT_KERNELS: Record<string, string> = {
  splitJoin: SPLIT_JOIN,
  bodyAdvectSplitSub: splitSub(true),
  bodyAdvectSplitOnSub: splitSub(false),
  bodyAdvectSplit: monomorph(keptFaces(SPLIT_OLD, 'bodyAdvectSplit'), 'bodyAdvectSplit'),
  driftShiftSplit: perShare(CARRY_KERNELS.driftShift, 'driftShiftSplit'),
};
