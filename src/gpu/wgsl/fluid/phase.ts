/**
 * The ferrofluid (the phase) poured and carried: its splat, its advection, what
 * it sees of the gap, a hand's carry and push, and the flow it rides on a thin gap.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HEAD, PACKED, PHASE_MEAN3, PHASE_TOP, STAND_ASIDE, W, prebuiltFaceWith, thinFaceWith } from './shared';

export const PHASE_KERNELS: Record<string, string> = {
  /*
    Each cell's east and north face velocity for the ferrofluid's carry on a
    thin gap (PLAN 52-13a-6), built once a step before phaseAdvectPlan's
    substeps. Uses thinFaceWith('A.a.w') on the ferrofluid's own phase
    velocity (phaseVelT), hsFlow, sq and mob, none of which change across the
    step's substeps, so phaseAdvect and phaseAdvectPlan read them from
    memory instead of rebuilding thirty-six loads a cell in every substep.
    Stored as vec2f (east, north): phaseAdvect never reads tfP.
  */
  phaseFaces: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> flow: array<vec4f>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var<storage, read> mob: array<f32>;
@group(0) @binding(6) var<storage, read_write> faces: array<vec4f>;
@group(0) @binding(7) var<storage, read> gapSeen: array<f32>;
@group(0) @binding(8) var stand: texture_2d<f32>;
@group(0) @binding(9) var<storage, read_write> prep: array<vec4f>;
${thinFaceWith('A.a.w')}
${PHASE_TOP}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let idx = p.x + p.y * n;
  var east = 0.0;
  var north = 0.0;
  if (p.x + 1 < n) { east = thinFaceVel(p, vec2i(1, 0), n); }
  if (p.y + 1 < n) { north = thinFaceVel(p, vec2i(0, 1), n); }
  let gNow = max(textureLoad(sq, p, 0).r, 0.004);
  let tfG = gNow / A.a.w;
  let v = textureLoad(vel, p, 0).xy;
  faces[idx] = vec4f(east, north, v.x * tfG, v.y * tfG);
  let gSeen = max(gapSeen[idx], 0.004) / A.a.w;
  let st = textureLoad(stand, p, 0).r;
  let top = phaseTopAt(gNow, st);
  prep[idx] = vec4f(gSeen, tfG, st, select(top, -top, phaseOut(p)));
}`,

  /*
    Separable 7x7 box sum over w = max(ph, 0) and w * cellFluxXY, replacing
    the 49-iteration nested loop in boxFlux when stand > 0 (47p-7c-2j).
  */
  phaseBoxSum: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> faces: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> box: array<vec4f>;
var<workgroup> bIn0: array<f32, 196>;
var<workgroup> bInX: array<f32, 196>;
var<workgroup> bInY: array<f32, 196>;
var<workgroup> bH0: array<f32, 112>;
var<workgroup> bHX: array<f32, 112>;
var<workgroup> bHY: array<f32, 112>;
var<workgroup> bAny: atomic<u32>;
var<workgroup> bFlag: u32;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = i32(S.n);
  var anyW = false;
  for (var k = tid; k < 196u; k += 64u) {
    let lx = i32(k % 14u) - 3;
    let ly = i32(k / 14u) - 3;
    let qc = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let w = max(textureLoad(src, qc, 0).r, 0.0);
    let cf = faces[qc.x + qc.y * n].zw;
    bIn0[k] = w;
    bInX[k] = w * cf.x;
    bInY[k] = w * cf.y;
    if (w > 0.0) { anyW = true; }
  }
  if (anyW) { atomicStore(&bAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { bFlag = atomicLoad(&bAny); }
  if (workgroupUniformLoad(&bFlag) == 0u) {
    if (inGrid(id)) { box[i32(id.x) + i32(id.y) * n] = vec4f(0.0); }
    return;
  }
  for (var k = tid; k < 112u; k += 64u) {
    let ry = k / 8u;
    let rx = k % 8u;
    let row = ry * 14u + rx;
    var s0 = 0.0; var sx = 0.0; var sy = 0.0;
    for (var i = 0u; i < 7u; i++) {
      s0 += bIn0[row + i];
      sx += bInX[row + i];
      sy += bInY[row + i];
    }
    bH0[k] = s0; bHX[k] = sx; bHY[k] = sy;
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let lx = local_id.x;
  let ly = local_id.y;
  var t0 = 0.0; var tx = 0.0; var ty = 0.0;
  for (var j = 0u; j < 7u; j++) {
    let idx = (ly + j) * 8u + lx;
    t0 += bH0[idx];
    tx += bHX[idx];
    ty += bHY[idx];
  }
  box[i32(id.x) + i32(id.y) * n] = vec4f(t0, tx, ty, 0.0);
}`,

  /*
    Planned volume carry using phaseFaces, precomputed phasePrep (gSeen, gNow,
    stand, outTop), and separable phaseBoxSum in 8x8 workgroups (47p-7c-2j).
  */
  phaseAdvectPlan: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var<storage, read> faces: array<vec4f>;
@group(0) @binding(5) var<storage, read> prep: array<vec4f>;
@group(0) @binding(6) var<storage, read> box: array<vec4f>;
@group(0) @binding(7) var<storage, read> psub: array<f32>;
const BOX_OWN = 0.5;
fn minmod(a: f32, b: f32) -> f32 { return select(0.0, select(max(a, b), min(a, b), a > 0.0), a * b > 0.0); }
fn upwindTile(va: f32, vb: f32, vm: f32, vp: f32, c: f32) -> f32 {
  if (c >= 0.0) { return va + 0.5 * (1.0 - c) * minmod(va - vm, vb - va); }
  return vb - 0.5 * (1.0 + c) * minmod(vb - va, vp - vb);
}
var<workgroup> tpSrc: array<f32, 144>;
var<workgroup> tpFX: array<f32, 72>;
var<workgroup> tpFY: array<f32, 72>;
var<workgroup> tpAny: atomic<u32>;
var<workgroup> tpFlag: u32;
fn tileFluxPlan(a: vec2i, b: vec2i, sa: i32, stepS: i32, isX: bool, t0: f32, disp: f32, n: i32, useBox: bool) -> f32 {
  if (a.x < 0 || a.y < 0 || b.x >= n || b.y >= n) { return 0.0; }
  let sb = sa + stepS;
  let phA = tpSrc[sa];
  let phB = tpSrc[sb];
  if (phA == 0.0 && phB == 0.0) { return 0.0; }
  let ia = a.x + a.y * n;
  let ib = b.x + b.y * n;
  let pa = prep[ia];
  let pb = prep[ib];
  if ((pa.w < 0.0) != (pb.w < 0.0)) { return 0.0; }
  let fv = faces[ia];
  var face = select(fv.y, fv.x, isX) * 0.5 * (pa.y + pb.y);
  let s = max(pa.z, pb.z);
  if (useBox && s > 0.0) {
    let ba = box[ia];
    let bb = box[ib];
    let num = select(ba.z + bb.z, ba.y + bb.y, isX) + BOX_OWN * face;
    face = mix(face, num / (BOX_OWN + ba.x + bb.x), s);
  }
  let h = 0.5 * (mix(pa.x, pa.y, t0) + mix(pb.x, pb.y, t0));
  let c = clamp(face * disp * f32(n) / h, -0.45, 0.45);
  let topD = select(abs(pa.w), abs(pb.w), c >= 0.0);
  let phD = select(phA, phB, c >= 0.0);
  let pd = clamp(1.0 - max(phD - topD, 0.0) / 0.05, 0.0, 1.0);
  return pd * h * c * upwindTile(phA, phB, tpSrc[sa - stepS], tpSrc[sb + stepS], c);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let p = vec2i(id.xy);
  let n = i32(S.n);
  var anyPh = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let v = textureLoad(src, gp, 0).r;
    tpSrc[k] = v;
    if (v != 0.0) { anyPh = true; }
  }
  if (anyPh) { atomicStore(&tpAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { tpFlag = atomicLoad(&tpAny); }
  if (workgroupUniformLoad(&tpFlag) == 0u) {
    if (inGrid(id)) { textureStore(dst, p, vec4f(0.0)); }
    return;
  }
  let subInv = psub[0];
  let t0 = A.a.y * subInv;
  let t1 = (A.a.y + 1.0) * subInv;
  let disp = A.b.y * subInv;
  let useBox = A.b.x > 0.5;
  for (var k = tid; k < 72u; k += 64u) {
    let fx = i32(k % 9u) - 1;
    let fy = i32(k / 9u);
    let aE = base + vec2i(fx, fy);
    tpFX[k] = tileFluxPlan(aE, aE + vec2i(1, 0), (fy + 2) * 12 + (fx + 2), 1, true, t0, disp, n, useBox);

    let nx = i32(k % 8u);
    let ny = i32(k / 8u) - 1;
    let aN = base + vec2i(nx, ny);
    tpFY[k] = tileFluxPlan(aN, aN + vec2i(0, 1), (ny + 2) * 12 + (nx + 2), 12, false, t0, disp, n, useBox);
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let lid = vec2i(local_id.xy);
  let sc = (lid.y + 2) * 12 + (lid.x + 2);
  let d = tpFX[lid.y * 9 + lid.x + 1] - tpFX[lid.y * 9 + lid.x]
        + tpFY[(lid.y + 1) * 8 + lid.x] - tpFY[lid.y * 8 + lid.x];
  let pc = prep[p.x + p.y * n];
  let val = (tpSrc[sc] * mix(pc.x, pc.y, t0) - d) / mix(pc.x, pc.y, t1);
  textureStore(dst, p, select(vec4f(0.0), vec4f(val, 0.0, 0.0, 0.0), finite1(val)));
}`,

  /*
    Planned grid filter in 8x8 workgroups reading precomputed phasePrep (47p-7c-2j).
  */
  phaseGridPlan: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var<storage, read> prep: array<vec4f>;
@group(0) @binding(5) var<storage, read> psub: array<f32>;
var<workgroup> ggSrc: array<f32, 144>;
var<workgroup> ggM3: array<f32, 100>;
var<workgroup> ggGap: array<f32, 100>;
var<workgroup> ggSt: array<f32, 100>;
var<workgroup> ggOut: array<u32, 100>;
var<workgroup> ggAny: atomic<u32>;
var<workgroup> ggFlag: u32;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let tGap = (A.a.x + 1.0) * psub[0];
  var anyNZ = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let v = textureLoad(src, q, 0).r;
    ggSrc[k] = v;
    if (v != 0.0) { anyNZ = true; }
  }
  if (anyNZ) { atomicStore(&ggAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { ggFlag = atomicLoad(&ggAny); }
  if (workgroupUniformLoad(&ggFlag) == 0u) {
    if (inGrid(id)) { textureStore(dst, p, vec4f(0.0)); }
    return;
  }
  for (var k = tid; k < 100u; k += 64u) {
    let lx = i32(k % 10u) - 1;
    let ly = i32(k / 10u) - 1;
    let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let pr = prep[q.x + q.y * n];
    ggGap[k] = mix(pr.x, pr.y, tGap);
    ggSt[k] = pr.z;
    ggOut[k] = select(0u, 1u, pr.w < 0.0);
    let sc0 = (ly + 2) * 12 + (lx + 2);
    let r0 = clamp(ggSrc[sc0 - 13], 0.0, 1.0) + 2.0 * clamp(ggSrc[sc0 - 12], 0.0, 1.0) + clamp(ggSrc[sc0 - 11], 0.0, 1.0);
    let r1 = clamp(ggSrc[sc0 - 1], 0.0, 1.0) + 2.0 * clamp(ggSrc[sc0], 0.0, 1.0) + clamp(ggSrc[sc0 + 1], 0.0, 1.0);
    let r2 = clamp(ggSrc[sc0 + 11], 0.0, 1.0) + 2.0 * clamp(ggSrc[sc0 + 12], 0.0, 1.0) + clamp(ggSrc[sc0 + 13], 0.0, 1.0);
    ggM3[k] = (r0 + 2.0 * r1 + r2) / 16.0;
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let lid = vec2i(local_id.xy);
  let ic = (lid.y + 1) * 10 + (lid.x + 1);
  let sc = (lid.y + 2) * 12 + (lid.x + 2);
  let c = ggSrc[sc];
  let sp = ggM3[ic];
  let hp = ggGap[ic];
  let po = ggOut[ic];
  let stp = ggSt[ic];
  var d = 0.0;
  if (p.x + 1 < n && po == ggOut[ic + 1]) {
    d += (1.0 - max(stp, ggSt[ic + 1])) * 0.125 * ((ggSrc[sc + 1] - c) - (ggM3[ic + 1] - sp)) * min(hp, ggGap[ic + 1]);
  }
  if (p.x > 0 && po == ggOut[ic - 1]) {
    d += (1.0 - max(stp, ggSt[ic - 1])) * 0.125 * ((ggSrc[sc - 1] - c) - (ggM3[ic - 1] - sp)) * min(hp, ggGap[ic - 1]);
  }
  if (p.y + 1 < n && po == ggOut[ic + 10]) {
    d += (1.0 - max(stp, ggSt[ic + 10])) * 0.125 * ((ggSrc[sc + 12] - c) - (ggM3[ic + 10] - sp)) * min(hp, ggGap[ic + 10]);
  }
  if (p.y > 0 && po == ggOut[ic - 10]) {
    d += (1.0 - max(stp, ggSt[ic - 10])) * 0.125 * ((ggSrc[sc - 12] - c) - (ggM3[ic - 10] - sp)) * min(hp, ggGap[ic - 10]);
  }
  let outVal = c + d / hp;
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0, 0.0), finite1(outVal)));
}`,

  /*
    The second phase: a heavy, immiscible liquid a magnet can pull (H7,
    docs/bubbles-plan.md B).

    It is one number a cell, how much of the dark phase is there, advected by
    the same flow as everything else — and then two things that are not
    advection, because a phase that only advects is a phase that blurs away.

    ── The magnet, and what it moves ──

    The magnet pulls the ferrofluid, and the pull is the gradient of the field
    squared (magnetEnergy, above, which says why), in real seconds: a slow
    look keeps the flow's own step tiny, and a magnet scaled by it crept, so a
    hand dragging it left the liquid behind.

    It moves the ferrofluid by moving the liquid (phaseForce). The note that
    used to sit here said a magnetic force on the velocity would be deleted by
    the projection, because a radial force is curl-free. That holds for a
    liquid that is magnetic everywhere, and this one is magnetic only where
    the ferrofluid is: the force density is φ ∇ψ, its curl is ∇φ × ∇ψ on the
    drop's edge, and the projection keeps exactly that part, which carries
    the drop toward the magnet and the water around it. The flow carries the
    ferrofluid in flux form (phaseAdvect), and its own pressure keeps it from
    packing past full (phaseRelax).

    A.a = (magnet x, magnet y, height, strength), A.b.y the displacement the
    flow advects by.
  */
  /** A soft disc of the second phase, poured onto the plate. A.a = (x, y, r, amount). */
  phaseSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let uv = uvOf(id);
  let d = length(uv - A.a.xy) / max(A.a.z, 1e-4);
  let add = select(0.0, (1.0 - d * d) * A.a.w, d < 1.0);
  textureStore(dst, vec2i(id.xy), vec4f(clamp(textureLoad(src, vec2i(id.xy), 0).r + add, 0.0, 1.0), 0.0, 0.0, 0.0));
}`,

  /*
    The flow carries the ferrofluid, in flux form.

    Not a backtrace, as the dye's is: a backtrace through any divergence the
    projection leaves behind makes liquid or loses it, and with the magnet
    pulling hard that was the whole story (see phaseForce). A finite-volume
    step moves liquid across faces instead, each face's flux computed the
    same way from both sides, so what leaves a cell arrives next door and the
    plate's total is exact whatever the flow is doing. Second order (a
    minmod-limited slope, MUSCL), so the edges stay sharp, and no flux
    through the walls.

    A.b.y is the flow's displacement per unit velocity (uv), as advect's.

    And under Thin Gap it carries a volume of liquid, not an area of stain
    (PLAN 15d, the Press on the ferrofluid). The field is how much of each
    cell the ferrofluid fills, a share of the gap's whole depth: a pool is 1
    all the way down. Carried by area, as the flux form above carries it, a
    pool under a Press stayed the size it was and went grey: the glass
    closing pushes the liquid out from under it, the flow's divergence
    there takes a share of every cell, and the fullest cell of a pool fell
    from 0.96 to 0.48 (lab, a palm pressing the gap to a sixth). The plate
    draws that as a brown ghost (9d), and it is not what a liquid does. A
    column of ferrofluid under a palm keeps its volume, so it gets thinner
    and wider and stays full, as a drop of paint between two glasses
    spreads when they are pressed together and is still paint.

    So what crosses each face is the liquid's volume, the share times the
    face's volume flux, and each cell divides by its gap after:
    c_new = (c·h_before − Σ fluxes) / h_after, h in rest gaps. The plate's
    total volume is exact whatever the flow does, as the flux form's area
    was. And a full pool stays full only if what leaves a cell is what the
    glass pushed out of it, so the face's volume flux has to be the one the
    thin solve made conserve liquid (wgsl/thinGap.ts), not a flux rebuilt
    from the cells' velocities: since PLAN 18a-8 the solve keeps its faces
    as the flow's state (\`flow\`, hsGradient), and this reads them as the
    carries do (THIN_FACE), the face's velocity times its gap. (Before, it
    rebuilt the face from the two cells' h·u and the second difference of
    the solve's M_f·ΔP, which was exact only because each cell's h·u was
    the mean of its faces' as the solve left it.) Two cuts on the way, measured on a pool pressed to a sixth
    of the gap and let go: putting the glass's part back as c times the
    gap's change along the liquid's path kept the pool full but grew it 7%
    each press and lift (the flux and the correction were not one flux);
    and the volume carried on the cells' filtered velocities kept it to
    0.2% but emptied the middle of the pool to 0.53 (that flux carried
    18% more out of the middle than the glass displaced). No [1 2 1]
    filter here: it would spread the press's divergence across the face.

    The gap goes from what the phase last moved in (\`gapSeen\`) to the gap
    now, a straight line across the substeps: A.a.y and A.a.z are this
    substep's start and end along it, A.a.w the rest gap. A.a.x = 1 turns
    it on: with Thin Gap only, because the old solver's flow cannot carry a
    press (PLAN 15b: a press is a source its clamp cuts back to idle speed),
    so dividing by the gap there piled what a press displaced under the
    palm (twelve times the pool's volume, lab). Off, this is the flux form
    above, unchanged.
  */
  phaseAdvect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(5) var<storage, read> pr: array<f32>;
@group(0) @binding(6) var sq: texture_2d<f32>;
@group(0) @binding(7) var<storage, read> gapSeen: array<f32>;
@group(0) @binding(8) var<storage, read> flow: array<vec2f>;
@group(0) @binding(9) var<storage, read> mob: array<f32>;
@group(0) @binding(10) var stand: texture_2d<f32>;
${PACKED}
${STAND_ASIDE}
${PHASE_TOP}
fn packDamp(a: vec2i, b: vec2i, dir: f32) -> f32 {
  let dst = select(a, b, dir >= 0.0);
  return clamp(1.0 - max(ph(dst, i32(S.n)) - phaseTop(dst), 0.0) / 0.05, 0.0, 1.0);
}
fn ph(p: vec2i, n: i32) -> f32 { return textureLoad(src, clamp(p, vec2i(0), vec2i(n - 1)), 0).r; }
fn minmod(a: f32, b: f32) -> f32 { return select(0.0, select(max(a, b), min(a, b), a > 0.0), a * b > 0.0); }
fn inside(a: vec2i, n: i32) -> bool { return a.x >= 0 && a.y >= 0 && a.x < n && a.y < n; }
// The limited value of the field the flux through face a → a + e carries, c its Courant number.
fn upwind(a: vec2i, e: vec2i, c: f32, n: i32) -> f32 {
  let b = a + e;
  if (c >= 0.0) { return ph(a, n) + 0.5 * (1.0 - c) * minmod(ph(a, n) - ph(a - e, n), ph(b, n) - ph(a, n)); }
  return ph(b, n) - 0.5 * (1.0 + c) * minmod(ph(b, n) - ph(a, n), ph(b + e, n) - ph(b, n));
}
/*
  Under a standing layer (STAND_ASIDE) the water carries the layer as a
  whole, and the film shapes it: what crosses a face there is each cell's
  own share, carried at the layer's mean speed round the face (over a
  seven-cell box round each of its two cells, about a dome's spacing: they
  stand 8 apart on 384²; each cell weighed by the ferrofluid it holds), not
  at the face's own. A real layer's domes ride the flow over
  the glass; the flow does not pour each dome into the gap beside it.

  What was reported: with the domes on, a pool held under the hand threw
  half the fingers past its rim (6/4/5/2 on the Mac in npm run fingers,
  against main's 12/9/9/3). Measured in the lab at the end of that run,
  the film's window held 7212 of the pool's 13029 where the same run
  with the film off held 5429: the window had stepped the plate's flow
  aside altogether, so nothing carried the layer out of it, and the
  pool's edge, fed from the middle by that flow, had less to finger with.
  Letting the flow carry each cell at the face's own speed brought the
  fingers back (7/12/8/5) and broke the domes: the flow converges and
  diverges cell to cell (the force's curl at the domes' own scale, the
  collocated projection's leftovers), and it poured them into one another
  so they set as black slabs, which is why the flow was stepped aside in
  the first place.

  Then (PLAN 9t-8) the face carried the layer's mean round it, a seven-cell
  box, at the face's own speed: the window held 5622, the fingers were
  9/12/9/4 in 7 sectors, and the domes stood. But the box is a blur of
  what is carried, and a drop moving under the window was blurred by it
  every step it moved: once the liquid's real onset (PLAN 38k) put a
  dragged magnet's drop under the film, the drop dragged by ferrodrag's
  magnet in the cloud lab fell from 100 cells past half full to 46 and its
  top from 1.5 of full to 0.74 in three seconds, smeared 3.4 radii behind
  the hand (PLAN 9t-2). So the box is over the speed now and not the
  share: the speed is smooth at the domes' scale, which is what keeps it
  from pouring them together, and the share it carries is the cell's own,
  so a drop or a dome is moved whole, as the plate moves everything else.
  The speed is the layer's, the cells' own weighed by the ferrofluid in
  each: the box's plain mean took in the still water round a drop of eight
  cells' radius and held the drop back (3.2 radii behind the same hand,
  the drop whole at last, 76 cells past half full and its top 1.5).

  Blended in over the window's edge as the other passes are, so a cell
  outside every window moves as it always has, to the bit.
*/
fn boxVel(a: vec2i, e: vec2i, own: f32, n: i32) -> f32 {
  let b = a + e;
  var t = 0.0;
  var w = BOX_OWN;
  for (var j = -3; j <= 3; j++) { for (var i = -3; i <= 3; i++) {
    let o = vec2i(i, j);
    let qa = clamp(a + o, vec2i(0), vec2i(n - 1));
    let qb = clamp(b + o, vec2i(0), vec2i(n - 1));
    let wa = max(ph(qa, n), 0.0);
    let wb = max(ph(qb, n), 0.0);
    t += wa * dot(textureLoad(vel, qa, 0).xy, vec2f(e)) + wb * dot(textureLoad(vel, qb, 0).xy, vec2f(e));
    w += wa + wb;
  } }
  return (t + BOX_OWN * own) / w;
}
// What the face's own speed weighs in the box's mean, in cells of ferrofluid:
// half of one, so where the box holds next to none the face is its own.
const BOX_OWN = 0.5;
// The flux across the face between cell a and cell a + e, in the +e direction.
fn flux(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (!inside(a, n) || !inside(b, n) || phaseOut(a) != phaseOut(b)) { return 0.0; }
  // The face's velocity, filtered [1 2 1] along the face: the collocated
  // projection leaves the flow a mode that alternates cell to cell, which the
  // two cells' plain mean passes across the other axis, and where the magnet
  // crowds the ferrofluid it printed a grid into the pool. The filter is
  // linear, so the flux field is as divergence-free as the flow it came from.
  let t = vec2i(e.y, e.x);
  let va = textureLoad(vel, clamp(a - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, a, 0).xy + textureLoad(vel, clamp(a + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let vb = textureLoad(vel, clamp(b - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, b, 0).xy + textureLoad(vel, clamp(b + t, vec2i(0), vec2i(n - 1)), 0).xy;
  /*
    And corrected by the last projection's pressure (Rhie–Chow). That
    projection subtracted the wide gradient, (p[j+1] − p[j−1]) / 2, from
    each cell, but solved the compact Laplacian, so the flow it left has a
    divergence of (L_compact − L_wide) p on the stencil this flux uses, all
    of it at the finest scale: where a force is sharp (every finger of the
    maze, the rim of a pool on the magnet) the flux step printed a grid of
    lines through the black. Swapping the two cells' wide gradients for the
    face's compact one makes the face flux divergence-free on this stencil.
  */
  let pa = packedAt(a.x, a.y, n);
  let pb = packedAt(b.x, b.y, n);
  let wide = 0.25 * ((pb - packedAt(a.x - e.x, a.y - e.y, n)) + (packedAt(b.x + e.x, b.y + e.y, n) - pa));
  var ve = dot(va + vb, vec2f(e)) * 0.125 + (wide - (pb - pa)) * f32(n) * A.b.z;
  // Under a standing layer, the flow's mean round the face: see boxVel.
  let s = 1.0 - aside(a, b, S.n);
  if (s > 0.0) { ve = mix(ve, boxVel(a, e, ve, n), s); }
  let c = clamp(ve * A.b.y * f32(n), -0.45, 0.45);
  return packDamp(a, b, c) * c * upwind(a, e, c, n);
}

// Under Thin Gap: the gap at cell p in rest gaps, a share t of the way through the step.
fn gapAt(p: vec2i, n: i32, t: f32) -> f32 {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  return mix(max(gapSeen[q.x + q.y * n], 0.004), max(textureLoad(sq, q, 0).r, 0.004), t) / A.a.w;
}
${prebuiltFaceWith('A.a.w', false)}
// The cell's volume flux h·u, in rest gaps: its velocity on the axis times its gap.
fn cellFlux(a: vec2i, e: vec2i, n: i32) -> f32 {
  return dot(textureLoad(vel, a, 0).xy, vec2f(e)) * tfGap(a);
}
// Under a standing layer the same, the layer's mean round the face: see boxVel.
fn boxFlux(a: vec2i, e: vec2i, own: f32, n: i32) -> f32 {
  let b = a + e;
  var t = 0.0;
  var w = BOX_OWN;
  for (var j = -3; j <= 3; j++) { for (var i = -3; i <= 3; i++) {
    let o = vec2i(i, j);
    let qa = clamp(a + o, vec2i(0), vec2i(n - 1));
    let qb = clamp(b + o, vec2i(0), vec2i(n - 1));
    let wa = max(ph(qa, n), 0.0);
    let wb = max(ph(qb, n), 0.0);
    t += wa * cellFlux(qa, e, n) + wb * cellFlux(qb, e, n);
    w += wa + wb;
  } }
  return (t + BOX_OWN * own) / w;
}
// The volume across the face a → a + e this substep, in rest gaps of a cell.
fn volumeFlux(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (!inside(a, n) || !inside(b, n) || phaseOut(a) != phaseOut(b)) { return 0.0; }
  // The solve's volume flux through the face (THIN_FACE), in rest gaps: its velocity over the face's gap now.
  var face = thinFaceVel(a, e, n) * 0.5 * (tfGap(a) + tfGap(b));
  let s = 1.0 - aside(a, b, S.n);
  if (s > 0.0) { face = mix(face, boxFlux(a, e, face, n), s); }
  // As a Courant number, bounded as the flux form's is, then back to a volume.
  let h = 0.5 * (gapAt(a, n, A.a.y) + gapAt(b, n, A.a.y));
  let c = clamp(face * A.b.y * f32(n) / h, -0.45, 0.45);
  return packDamp(a, b, c) * h * c * upwind(a, e, c, n);
}
var<workgroup> tSrc: array<f32, 144>;
var<workgroup> tGap0: array<f32, 100>;
var<workgroup> tGap1: array<f32, 100>;
var<workgroup> tStand: array<f32, 100>;
var<workgroup> tFlow: array<vec2f, 100>;
var<workgroup> tOut: array<u32, 100>;
var<workgroup> tTop: array<f32, 100>;
var<workgroup> tFX: array<f32, 72>;
var<workgroup> tFY: array<f32, 72>;
var<workgroup> tHasPh: atomic<u32>;
var<workgroup> tHasFlag: u32;
fn upwindTile(va: f32, vb: f32, vm: f32, vp: f32, c: f32) -> f32 {
  if (c >= 0.0) { return va + 0.5 * (1.0 - c) * minmod(va - vm, vb - va); }
  return vb - 0.5 * (1.0 + c) * minmod(vb - va, vp - vb);
}
fn tileFaceFlux(a: vec2i, b: vec2i, ia: i32, ib: i32, sa: i32, stepS: i32, velVal: f32, e: vec2i, t0: f32, disp: f32, n: i32) -> f32 {
  if (a.x < 0 || a.y < 0 || b.x >= n || b.y >= n || tOut[ia] != tOut[ib]) { return 0.0; }
  var face = velVal * 0.5 * (tGap1[ia] + tGap1[ib]);
  let s = max(tStand[ia], tStand[ib]);
  if (s > 0.0) { face = mix(face, boxFlux(a, e, face, n), s); }
  let h = 0.5 * (mix(tGap0[ia], tGap1[ia], t0) + mix(tGap0[ib], tGap1[ib], t0));
  let c = clamp(face * disp * f32(n) / h, -0.45, 0.45);
  let sb = sa + stepS;
  let topD = select(tTop[ia], tTop[ib], c >= 0.0);
  let phD = select(tSrc[sa], tSrc[sb], c >= 0.0);
  let pd = clamp(1.0 - max(phD - topD, 0.0) / 0.05, 0.0, 1.0);
  return pd * h * c * upwindTile(tSrc[sa], tSrc[sb], tSrc[sa - stepS], tSrc[sb + stepS], c);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let p = vec2i(id.xy);
  let n = i32(S.n);
  if (A.a.x > 0.5) {
    let lid = vec2i(local_id.xy);
    let tid = local_id.y * 8u + local_id.x;
    let base = vec2i(wg_id.xy) * 8;
    let t0 = A.a.y;
    let t1 = A.a.z;
    let disp = A.b.y;
    if (tid == 0u) { atomicStore(&tHasPh, 0u); }
    workgroupBarrier();
    var anyPh = false;
    for (var k = tid; k < 144u; k += 64u) {
      let lx = i32(k % 12u) - 2;
      let ly = i32(k / 12u) - 2;
      let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
      let v = textureLoad(src, gp, 0).r;
      tSrc[k] = v;
      if (v != 0.0) { anyPh = true; }
    }
    if (anyPh) { atomicStore(&tHasPh, 1u); }
    workgroupBarrier();
    if (tid == 0u) { tHasFlag = atomicLoad(&tHasPh); }
    if (workgroupUniformLoad(&tHasFlag) == 0u) {
      if (inGrid(id)) { textureStore(dst, p, vec4f(0.0)); }
      return;
    }
    for (var k = tid; k < 100u; k += 64u) {
      let lx = i32(k % 10u) - 1;
      let ly = i32(k / 10u) - 1;
      let qc = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
      let gNow = max(textureLoad(sq, qc, 0).r, 0.004);
      let gSeen = max(gapSeen[qc.x + qc.y * n], 0.004);
      let st = textureLoad(stand, qc, 0).r;
      tGap0[k] = gSeen / A.a.w;
      tGap1[k] = gNow / A.a.w;
      tStand[k] = st;
      tFlow[k] = flow[qc.x + qc.y * n];
      tOut[k] = select(0u, 1u, phaseOut(qc));
      tTop[k] = phaseTopAt(gNow, st);
    }
    workgroupBarrier();
    for (var k = tid; k < 72u; k += 64u) {
      let fx = i32(k % 9u) - 1;
      let fy = i32(k / 9u);
      let aE = base + vec2i(fx, fy);
      let iaE = (fy + 1) * 10 + (fx + 1);
      tFX[k] = tileFaceFlux(aE, aE + vec2i(1, 0), iaE, iaE + 1, (fy + 2) * 12 + (fx + 2), 1, tFlow[iaE].x, vec2i(1, 0), t0, disp, n);

      let nx = i32(k % 8u);
      let ny = i32(k / 8u) - 1;
      let aN = base + vec2i(nx, ny);
      let iaN = (ny + 1) * 10 + (nx + 1);
      tFY[k] = tileFaceFlux(aN, aN + vec2i(0, 1), iaN, iaN + 10, (ny + 2) * 12 + (nx + 2), 12, tFlow[iaN].y, vec2i(0, 1), t0, disp, n);
    }
    workgroupBarrier();
    if (!inGrid(id)) { return; }
    let ic = (lid.y + 1) * 10 + (lid.x + 1);
    let sc = (lid.y + 2) * 12 + (lid.x + 2);
    let d = tFX[lid.y * 9 + lid.x + 1] - tFX[lid.y * 9 + lid.x]
          + tFY[(lid.y + 1) * 8 + lid.x] - tFY[lid.y * 8 + lid.x];
    let val = (tSrc[sc] * mix(tGap0[ic], tGap1[ic], t0) - d) / mix(tGap0[ic], tGap1[ic], t1);
    textureStore(dst, p, select(vec4f(0.0), vec4f(val, 0.0, 0.0, 0.0), finite1(val)));
    return;
  }
  if (!inGrid(id)) { return; }
  let dx = flux(p, vec2i(1, 0), n) - flux(p - vec2i(1, 0), vec2i(1, 0), n);
  let dy = flux(p, vec2i(0, 1), n) - flux(p - vec2i(0, 1), vec2i(0, 1), n);
  let val = ph(p, n) - dx - dy;
  textureStore(dst, p, select(vec4f(0.0), vec4f(val, 0.0, 0.0, 0.0), finite1(val)));
}`,

  /*
    The gap the ferrofluid has now seen, for the next step's phaseAdvect to
    carry its volume from. One pass after all the substeps (they mix this
    and the squeeze texture by their share of the step), and its own pass
    because phaseAdvect reads its neighbours' and a pass that read and
    wrote it would race.
  */
  phaseGapSeen: `${HEAD}
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> gapSeen: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let n = i32(S.n);
  gapSeen[i32(id.x) + i32(id.y) * n] = max(textureLoad(sq, vec2i(id.xy), 0).r, 0.004);
}`,

  /*
    The ferrofluid carried by a hand (carryPhase): the Finger drags it along
    its stroke and Blow pushes it away, as they carry the dye (carryDye in
    the app) and the oil (mixCarry). Asked by the owner: "Shouldn't blowing
    and finger also move around the ferrofluid?" Barely. Both tools add
    velocity, and the ferrofluid rides the flow as the dye does, but the
    push is small (a Finger's moves the liquid about a tenth of a cell a
    step) and it lasts one step: the speed clamp (MAX_SPEED in fluid.ts,
    which the plate's flow already sits at) cuts it back to an idle plate's
    speed at the end of the step it was added in. Measured by the thread
    that went over every tool on every liquid: a Finger dragged 30 cells
    across a pool moved its middle 0.2 of a cell, dye and ferrofluid alike.
    So the dye has been moved by hand, a take and a put, since the Finger
    was built (carryDye), and the oil with it; the ferrofluid never was.

    Each cell under the hand gives up its share (more near the middle) and
    that share lands a hop away: along the stroke for the Finger and a
    directed blow, straight out from the middle for a puff (A.b.w), which
    opens a hole in a pool as air blown down on a thin layer does. The
    landing cell is found by gathering: every cell asks which of its
    neighbours within a hop send to it, each sender to exactly one whole
    cell, so what leaves one cell arrives in one other and nothing is made
    or lost. A cell that would send off the plate keeps its share.

    A.a = (x, y, radius, take), A.b = (the direction, the hop, radial), all
    in plate units.
  */
  phaseCarry: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
fn took(q: vec2i) -> f32 { return A.a.w * max(0.0, 1.0 - length((vec2f(q) + 0.5) / S.n - A.a.xy) / A.a.z); }
fn inPlate(q: vec2i) -> bool { return q.x >= 0 && q.y >= 0 && q.x < i32(S.n) && q.y < i32(S.n); }
// Where cell q's share lands, in whole cells, so each sender has one.
fn dest(q: vec2i) -> vec2i {
  var d = A.b.xy;
  if (A.b.w > 0.5) {
    let o = (vec2f(q) + 0.5) / S.n - A.a.xy;
    d = select(vec2f(0.0), o / max(length(o), 1e-6), length(o) > 0.5 / S.n);
  }
  let to = q + vec2i(round(d * A.b.z * S.n));
  return select(q, to, inPlate(to));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let c = textureLoad(src, p, 0).r;
  // Nothing reaches a cell further than a hop past the hand's rim.
  if (length(uvOf(id) - A.a.xy) > A.a.z + A.b.z + 2.0 / S.n) {
    textureStore(dst, p, vec4f(c, 0.0, 0.0, 0.0));
    return;
  }
  var v = c * (1.0 - took(p));
  let R = i32(ceil(A.b.z * S.n)) + 1;
  for (var j = -R; j <= R; j++) { for (var i = -R; i <= R; i++) {
    let q = p + vec2i(i, j);
    if (inPlate(q) && all(dest(q) == p)) { v += textureLoad(src, q, 0).r * took(q); }
  } }
  textureStore(dst, p, vec4f(v, 0.0, 0.0, 0.0));
}`,

  /*
    Where the ferrofluid is, dye is not: it is pushed aside (Ferro Pushes Dye).

    The owner's reference for Ferro Paint is Chemical Bouillon's "Colored I" and
    "II": black ferrofluid worked through coloured water, and the black
    carries the colour. It pushes it into cells between its channels and
    packs it bright along its edges. On the plate as it was, the ferrofluid
    and the dye were two fields that never met. Measured in the lab (a plate
    of even dye, eighteen drops, a magnet walking a circle, 360 steps): dye
    under the black sat at 0.81–1.01 of its share of the area, and the water
    within two cells of the black held 0.84–1.01 of the dye of the water far
    from it. The black was a picture laid over still colour.

    Most of the ferrofluid's motion is not flow, which is why the shared
    velocity did not carry the dye with it. The maze's fingers grow and the
    drops round by Cahn–Hilliard, an exchange of phase between neighbouring
    cells down a chemical potential, and no liquid moves to do it. So the dye
    has to be told directly where the ferrofluid went.

    Two conserving exchanges between neighbours, per channel, so no dye is
    made or lost here:

    - Down the slope of open water (A.a.x). Each cell gives each neighbour
      with more water than it has k·(its dye)·(the difference), and takes
      the same from each neighbour with less. Where a finger grows into
      coloured water, the water there falls below the water ahead of it and
      the dye goes ahead and aside. Where the black retreats, the cell it
      leaves has more water than its neighbours and the dye comes back in.
      Across open water there is no slope and nothing moves, so the colour
      piles up in the first cells past the edge: the packed bright rim.
      The sum of what one cell gives is at most 4k, so k stays at or under
      a quarter.

    - Along the inside of the black (A.a.y). The exchange above cannot empty
      the middle of a pool, because a pool is uniformly full and there is no
      slope inside it: this is the lesson airExclude records, where a
      conserving exchange left the middle of a bubble at 0.99 of its dye.
      The bubbles gave up on conserving and multiply. Here the middle is
      drawn black all through, so it does not have to empty at once, only
      eventually: a plain diffusion of the dye, weighted by the smaller of
      the two cells' phase so it runs only inside the ferrofluid, walks the
      dye out to the edge, where the first exchange puts it in the water.
      Dye poured under a pool comes out over some seconds; the dye a growing
      finger meets never gets in, because the finger's tip is all slope.
  */
  phaseDisplace: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var phase: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;

fn fe(q: vec2i) -> f32 { return smoothstep(0.3, 0.6, textureLoad(phase, clampP(q, S.n), 0).r); }

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let here = textureLoad(dye, p, 0);
  let fh = fe(p);
  let k = A.a.x;
  let d = A.a.y;
  var keep = 1.0;
  var got = vec4f(0.0);
  let offs = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
  for (var i = 0; i < 4; i++) {
    let q = clampP(p + offs[i], S.n);
    let fq = fe(q);
    let there = textureLoad(dye, q, 0);
    // Open water is 1 - phase, so more water there is less phase there.
    keep -= k * max(fh - fq, 0.0) + d * min(fh, fq);
    got += there * (k * max(fq - fh, 0.0) + d * min(fh, fq));
  }
  textureStore(dst, p, max(here * keep + got, vec4f(0.0)));
}`,

  /*
    Two-phase carry of a coherent drop's rim on a thin gap (PLAN 29c-8;
    a named shortcut for the rim's ferrofluid velocity, with PLAN 29c-9 to
    replace the local window reconstruction by a coupled two-fluid velocity
    solve).

    What was reported and measured: on \`npm run ferrodrag\` (384², a drop of
    radius R = 0.025 dragged 0.3 of the plate in 3 s, 180 steps), after
    phaseMomentum and phaseCompress (29c-1) and degenerate Cahn–Hilliard
    mobility (29c-7), the drop still shed its trailing rim into a long wake
    (cells over 0.01: 324 → 1238, half-full cells: 100 → 0) and fell behind
    the magnet (lag 3.24R against the 2.0R bar, 1/3 checks).

    Physics, and why two-phase carry was chosen over a Korteweg or contact-line
    force before projection: the drop is an immiscible ferrofluid bead in clear
    oil in a thin gap. As the magnet drags the bead forward, the displaced oil
    closes in behind it in a 2D dipole return flow. Across the diffuse
    Cahn–Hilliard rim, a cell's projected velocity u_mix = φ·u_ff + (1 − φ)·u_oil
    blends the forward-moving ferrofluid column with the backward-moving oil.
    Where the back rim thins below half full, (1 − φ)·u_oil turns u_mix to zero
    and then backward into the wake; phaseAdvectPlan then carried faint
    ferrofluid into the wake, and phaseCompress (reading u_mix for its face
    Courant number) saw c_s ≈ 0 at the reversal line and compressed the shed
    tail along the wake instead of back into the drop. A real drop's back edge
    moves with the drop because surface tension holds the meniscus together and
    the ferrofluid column has its own phase velocity u_ff distinct from u_oil.
    Adding a Korteweg or sub-grid force before hsProject still leaves a single
    projected cell velocity u_mix shared by both phases (and any curl-free edge
    force is removed by the pressure projection). Carrying the ferrofluid phase
    with its own velocity here (read by phaseAdvect, phaseAdvectPlan and
    phaseCompress, while this.vel stays the mixture velocity for the dye, oil
    and phaseMomentum) gives the rim its phase velocity directly.

    What the rim is carried at: the body's velocity field, read at the rim,
    not the body's mean velocity. A real drop's rim moves with the
    ferrofluid on its own side of the meniscus, and that liquid's velocity
    is a field that varies across the drop: under a press of the glass it
    is the squeeze flow, faster the further out it is, and on the release
    the same field turned round. The first form carried the rim at the
    window's φ-weighted mean, which is the body's velocity at the body's
    centre of mass xm, a few cells inside the rim. Under a whole-glass
    kick (PLAN 38w-28, Lava Pop since #1044), whose flow past r ≈ 0.2 of
    the plate falls off with r, that mean is slower than the liquid at the
    outer rim and faster than at the inner, and the carry's two halves
    split it unevenly: on the press, flow outward, the outer rim led and
    took only its toe's 0.72 of the mean, while on the release, flow
    inward, it trailed and was carried at the mean in full, φ up to 0.96.
    Each kick so pulled the rim in more than it let it out, a ratchet a
    reversible flow cannot have (Stokes: the press undone undoes the
    motion). Measured on one whole-glass kick at the middle over a pool of
    radius 0.06 at x 0.75, 256², one second (the lab scene
    ferrodrift-pull's onekick, now \`npm run ferrokick\`): the pool came
    back 0.00079 of the plate further in; with the carry off, 0.00043;
    and \`npm run ferrodrift\`, which plays Lava Pop's band for three
    seconds before it holds the plate, went red on the Mac from #1044 on.

    So the carry reads the plane through the body cells' velocities
    (weighted least squares: their mean at xm and the gradient that fits
    them best) at the rim cell itself, 0 − xm from the centre. On a drop
    the magnet drags, whose body moves as one, the gradient is nothing and
    the carry is what it was. On a squeeze flow, which is linear across a
    drop's width, the plane is the flow itself, so the rim is carried at
    what the liquid there already does and the pass changes almost
    nothing either way the glass goes: the kick's pool came back 0.00037
    in, the carry's whole share of the pull gone (0.00041 with no floor on
    the fit; the floor is below). What is left is not this pass: it comes
    only with the ferrofluid's viscosity unlike the oil's (the pool's own
    viscosity set to the oil's: 0.00012, against 0.00009 with no kick at
    all), turns round when the ferrofluid is the thicker (0.00029 out at
    4.5 times the oil's), does not shrink with a half step (0.00044), and
    grows with the grid (128²: 0.00017 either way; 512²: 0.00047 against
    0.00009): PLAN 29c-13.

    Why each guard is here, measured against the checks 29c-4's body-carry
    attempts broke:
    - Pressed pools (\`npm run ferropress\`): under a press the radial squeeze
      speed |u(r)| = ½|dh/dt|/h · r grows linearly with r. A φ-weighted window
      round a rim cell has its centre of mass x_m shifted inward toward smaller
      r where |u| is slower; replacing v when v is already faster along u_m
      (dot(v.xy, um) >= dot(um, um)) held back the outward squeeze flow and
      overfilled the middle of the pressed paraboloid pool (0.968 → 1.183, 3/7).
      Leaving v untouched whenever dot(v.xy, um) >= u2 made the pass a no-op
      on radial squeeze flows centred on the pool (ferropress 7/7, middle
      0.968 → 0.981, worst ring 0.012). It stays, and with um now the fitted
      field at the cell rather than the mean (above), it is true of a squeeze
      centred anywhere, not only on the pool's own middle.
    - The same press, read against the body's mean as well as the fitted
      field: with the fit alone, a pressed and lifted pool came back packed in
      the middle (ferropress check 3, worst ring 0.032 against a bar of 0.03;
      main 0.008; pressed middle 1.00 against 0.97 never pressed). Under a
      press the rim cells, mostly oil, answer the glass faster than the
      ferrofluid inside (its drag time is far longer than the oil's), so the
      rim's v falls a little short of the body's field there, the first guard
      no longer holds, and the carry's lead/trail asymmetry (a toe of 0.72
      leading, the whole carry trailing) takes the outer rim in on the lift
      more than it let it out on the press. What tells a drop being dragged
      through the oil from a drop being squeezed with it is whether the rim
      is left behind the body's own translation: a dragged drop's trailing
      rim moves slower along um0, the body's mean, than um0 itself; a
      squeezed pool's outer rim, which the deformation carries further than
      the centre of mass, already outruns um0 whichever way the glass goes.
      So the carry also stands aside when dot(v, um0) >= |um0|², the old
      mean guard, kept beside the fitted one: ferropress 7/7 (worst ring
      0.011), ferrokick 0.00024 (bar 0.0005; main 0.00067). Tried first, as
      the earlier handoff proposed, scaling the carry by the drop's speed
      relative to the oil in the same window (the body's plane read at the
      oil cells' centre against their mean) and turning the asymmetry with
      it: ferrokick 0.00030 but ferropress still 0.030, because a press that
      is not linear past the pool leaves the oil off the body's plane, so
      the "relative" speed is never near nought under a squeeze; on top of
      the mean guard it changed nothing (0.010, 0.00028), so it is not here.
    - The fitted speed is held to the fastest body cell's in the window: a
      plane fitted through a few cells at a thin edge and read outside them
      can extrapolate past any speed the liquid has, and the rim is never
      carried faster than the body moves. On the Mac (\`npm run ferrodrift\`,
      Lava Pop's band on the thin gap, two runs each) the band's page blew
      up 1.5 s in on the fit unclamped (plate coverage in the millions, 88
      bubbles) and on main too, whose carry has no fit (coverage hugely
      negative, 37 bubbles to 128); with the clamp and the mean guard it
      held both times (coverage 21.7–22.2%).
    - Two-liquid Darcy speed (\`npm run magnetgain\`) and the momentum and
      compression controls (\`npm run ferrohold\`): inside a diffuse drop the
      centre cells (φ ≈ 0.98) move ~30% faster than the drop's Taylor–Saffman
      two-liquid Darcy speed 2·c_clear/(c_ff + c_clear). Replacing v across the
      whole drop with the peak core speed sped the centroid up by 46%
      (magnetgain 4/5) and erased the leading-edge shear that phaseCompress
      acts on (ferrohold 4/5, half-full difference 8.3 against 13). Sampling the
      half-full body (φ >= 0.50) and weighting the carry by position along the
      drop's motion (along = dot(xm, um) / |um|: full carry up to φ = 0.96 on
      the trailing side along > 0 where the oil return flow turns backward, and
      only the outer toe φ < 0.49 on the leading side along < 0 so the front
      half-full contour keeps its Darcy velocity and MUSCL shear) holds
      magnetgain to 5/5 (+2% weak, +3% strong), ferrohold to 5/5 (lag 1.69R vs
      1.93R without momentum, +0.24R; half-full 107.6 vs 92.6 without
      compression, +15.0), and ferrodrag to 3/3 (lag 1.82R, 324 → 378 cells
      over 0.01, 100 → 106 half-full cells, stationary 0.010 cells).
    - Labyrinth and standing spikes (\`npm run spikes\`, \`maze\`, \`fingers\`,
      \`domes\`): when a labyrinth field (ferroLabyrinth > 0) or a close magnet
      past SPIKE_ONSET (spikeAmt > 0, filmHeld) is on, dipole repulsion
      (mazeForce) and the standing film (standing.ts) part the pool into narrow
      fingers and domes separated by 2–4 cell valleys; an 11-cell window across
      those valleys glued the domes into 3 pieces (spikes 4/6). A.a.x scales the
      carry by (1 − 2·maze)·(1 − spikeAmt) and zeroes it while filmHeld, so the
      pass steps aside on labyrinth and spike scenes (spikes 6/6, maze 4/4,
      fingers 4/4, domes 4/4).
  */
  phaseVelocity: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var phase: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
const phaseBody: f32 = 0.50;
const phaseFull: f32 = 0.96;
const phaseReach: i32 = 11;
const phaseFitFloor: f32 = 0.25;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let v = textureLoad(vel, p, 0);
  let own = clamp(textureLoad(phase, p, 0).r, 0.0, 1.0);
  if (own >= phaseFull || A.a.x <= 1e-4) { textureStore(dst, p, v); return; }
  var near = own;
  if (near <= 1e-4) {
    for (var j = -1; j <= 1; j++) {
      for (var i = -1; i <= 1; i++) {
        let q = clamp(p + vec2i(i, j), vec2i(0), vec2i(n - 1));
        near = max(near, textureLoad(phase, q, 0).r);
      }
    }
  }
  if (near <= 1e-4) { textureStore(dst, p, v); return; }
  var s = 0.0;
  var mu = vec2f(0.0);
  var mx = vec2f(0.0);
  var mxx = vec3f(0.0);
  var mux = vec4f(0.0);
  var vmax = 0.0;
  /*
    The window the body is read over is a stretch of the plate, not a count
    of cells, from 256² up (PLAN 19ak-31). The rim is carried at the plane
    fitted through the body's velocities in this window (below), and the
    flow a rim answers to (a drop rounding, a press, the magnet's drag) is
    the same flow in millimetres whatever the grid. A window of fixed cells
    was a third less of the drop at 384² than at 256², so the plane was
    fitted over a different part of the same flow: the rounding drop of
    \`npm run ferrorest\` (9ae) took 1.44 s at 256² and 1.69 s at 384² from
    29c-13 on (2.1% apart before it, bar 10%), 1.46 and 1.77 by 12-05 on
    Metal. With the window's width, its reach and the fit's floor all
    scaled by the grid over 256², 1.46 and 1.49 s (2.0% apart), the kick's
    pool unmoved (ferrokick 0.00024, as on main). Below 256² the window is
    not shrunk: scaled to 128² it held only a few cells either way, too few
    to fit a plane through, and the Press's Saffman–Taylor line went red in
    water (ferropress, its bumps holding where they should die back), so
    there the cells a fit needs set the window, as they always did.
  */
  let sc = max(1.0, f32(n) / 256.0);
  let reach = min(i32(ceil(f32(phaseReach) * sc)), n - 1);
  for (var j = -reach; j <= reach; j++) {
    for (var i = -reach; i <= reach; i++) {
      let q = p + vec2i(i, j);
      if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { continue; }
      let pq = clamp(textureLoad(phase, q, 0).r, 0.0, 1.0);
      if (pq < phaseBody) { continue; }
      let r2 = f32(i * i + j * j);
      let b = (pq - phaseBody) / (1.0 - phaseBody);
      let w = b * exp(-r2 / (64.0 * sc * sc));
      let uq = textureLoad(vel, q, 0).xy;
      vmax = max(vmax, length(uq));
      s += w;
      mu += w * uq;
      let xq = vec2f(f32(i), f32(j));
      mx += w * xq;
      mxx += w * vec3f(xq.x * xq.x, xq.x * xq.y, xq.y * xq.y);
      mux += w * vec4f(uq.x * xq.x, uq.x * xq.y, uq.y * xq.x, uq.y * xq.y);
    }
  }
  if (s <= 0.0) { textureStore(dst, p, v); return; }
  /*
    The body's velocity as a field, not a number: the weighted least-squares
    plane through the body cells' velocities (their mean um0 at their centre
    of mass xm, and the gradient G that fits them best), read at this cell,
    which is at -xm from that centre. The 2×2 position covariance is floored
    by phaseFitFloor (cells², a quarter of a cell's own variance) so a thin
    finger, whose body cells lie on a line, still gives a gradient along it
    and none across.
  */
  let um0 = mu / s;
  let xm = mx / s;
  var um = um0;
  let cxx = mxx / s - vec3f(xm.x * xm.x, xm.x * xm.y, xm.y * xm.y) + vec3f(phaseFitFloor, 0.0, phaseFitFloor) * sc * sc;
  let cux = mux / s - vec4f(um0.x * xm.x, um0.x * xm.y, um0.y * xm.x, um0.y * xm.y);
  let det = cxx.x * cxx.z - cxx.y * cxx.y;
  if (det > 1e-6) {
    let ix = vec3f(cxx.z, -cxx.y, cxx.x) / det;
    let gx = vec2f(cux.x * ix.x + cux.y * ix.y, cux.x * ix.y + cux.y * ix.z);
    let gy = vec2f(cux.z * ix.x + cux.w * ix.y, cux.z * ix.y + cux.w * ix.z);
    um = um0 - vec2f(dot(gx, xm), dot(gy, xm));
  }
  let sp = length(um);
  if (sp > vmax) { um *= vmax / sp; }
  let u2 = dot(um, um);
  if (u2 <= 1e-12 || dot(v.xy, um) >= u2 || dot(v.xy, um0) >= dot(um0, um0)) { textureStore(dst, p, v); return; }
  let along = dot(xm, um) / sqrt(u2);
  let front = 0.72 * (1.0 - smoothstep(0.28, 0.49, own));
  let back = 1.0 - smoothstep(0.88, phaseFull, own);
  let trail = A.a.x * mix(front, back, smoothstep(-1.0, 2.0, along));
  if (trail <= 0.0) { textureStore(dst, p, v); return; }
  let u = mix(v.xy, um, trail);
  textureStore(dst, p, safeVel(vec4f(u, v.z, v.w)));
}`,

  /*
    phaseSeparate's grid-scale filter alone, for the ferrofluid carried as a
    volume under Thin Gap (phaseAdvect's A.a.x). The filter exchanges share
    between neighbours, which keeps Σc; but under a press the plate's
    ferrofluid is Σc·h, and a share moved from a cell the glass has closed
    on to one it has not is more liquid there than it was here. Measured on
    the Press × ferrofluid check's pool (npm run ferropress), pressed to a
    sixth of the gap in twenty steps as the glass closes under a load (h³,
    squeezeUpdate): its volume grew 1.9% (0.01570 to 0.01600), and with the
    filter skipped it was kept to 0.2%. (Cahn–Hilliard, which keeps Σc too,
    took 0.7% more over the ten steps held after: phaseCHVolume; the
    relaxation moved it by under 0.1%.) So here what crosses a face
    is a volume, the same exchange times the thinner of the two gaps, and
    each cell divides by its own: the pair's two sides are one number, so
    Σc·h is kept, and no cell takes more than an eighth of a difference a
    face, as before. The gaps are phaseAdvect's at the end of this
    substep: A.a.x of the way from the gap the phase last saw to now.
  */
  phaseGrid: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var gapNow: texture_2d<f32>;
@group(0) @binding(5) var<storage, read> gapSeen: array<f32>;
@group(0) @binding(6) var stand: texture_2d<f32>;
${STAND_ASIDE}
fn raw(p: vec2i) -> f32 { return textureLoad(src, p, 0).r; }
${PHASE_MEAN3}
fn gapAt(q: vec2i, n: i32) -> f32 {
  return mix(max(gapSeen[q.x + q.y * n], 0.004), max(textureLoad(gapNow, q, 0).r, 0.004), A.a.x);
}
var<workgroup> tgSrc: array<f32, 144>;
var<workgroup> tgM3: array<f32, 100>;
var<workgroup> tgGap: array<f32, 100>;
var<workgroup> tgSt: array<f32, 100>;
var<workgroup> tgOut: array<u32, 100>;
var<workgroup> tgHas: atomic<u32>;
var<workgroup> tgHasFlag: u32;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let lid = vec2i(local_id.xy);
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let tGap = A.a.x;
  if (tid == 0u) { atomicStore(&tgHas, 0u); }
  workgroupBarrier();
  var anyNZ = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let v = textureLoad(src, q, 0).r;
    tgSrc[k] = v;
    if (v != 0.0) { anyNZ = true; }
  }
  if (anyNZ) { atomicStore(&tgHas, 1u); }
  workgroupBarrier();
  if (tid == 0u) { tgHasFlag = atomicLoad(&tgHas); }
  if (workgroupUniformLoad(&tgHasFlag) == 0u) {
    if (inGrid(id)) { textureStore(dst, p, vec4f(0.0)); }
    return;
  }
  for (var k = tid; k < 100u; k += 64u) {
    let lx = i32(k % 10u) - 1;
    let ly = i32(k / 10u) - 1;
    let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    tgGap[k] = mix(max(gapSeen[q.x + q.y * n], 0.004), max(textureLoad(gapNow, q, 0).r, 0.004), tGap);
    tgSt[k] = textureLoad(stand, q, 0).r;
    tgOut[k] = select(0u, 1u, phaseOut(q));
    let sc0 = (ly + 2) * 12 + (lx + 2);
    let r0 = clamp(tgSrc[sc0 - 13], 0.0, 1.0) + 2.0 * clamp(tgSrc[sc0 - 12], 0.0, 1.0) + clamp(tgSrc[sc0 - 11], 0.0, 1.0);
    let r1 = clamp(tgSrc[sc0 - 1], 0.0, 1.0) + 2.0 * clamp(tgSrc[sc0], 0.0, 1.0) + clamp(tgSrc[sc0 + 1], 0.0, 1.0);
    let r2 = clamp(tgSrc[sc0 + 11], 0.0, 1.0) + 2.0 * clamp(tgSrc[sc0 + 12], 0.0, 1.0) + clamp(tgSrc[sc0 + 13], 0.0, 1.0);
    tgM3[k] = (r0 + 2.0 * r1 + r2) / 16.0;
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let ic = (lid.y + 1) * 10 + (lid.x + 1);
  let sc = (lid.y + 2) * 12 + (lid.x + 2);
  let c = tgSrc[sc];
  let sp = tgM3[ic];
  let hp = tgGap[ic];
  let po = tgOut[ic];
  let stp = tgSt[ic];
  var d = 0.0;
  if (p.x + 1 < n && po == tgOut[ic + 1]) {
    d += (1.0 - max(stp, tgSt[ic + 1])) * 0.125 * ((tgSrc[sc + 1] - c) - (tgM3[ic + 1] - sp)) * min(hp, tgGap[ic + 1]);
  }
  if (p.x > 0 && po == tgOut[ic - 1]) {
    d += (1.0 - max(stp, tgSt[ic - 1])) * 0.125 * ((tgSrc[sc - 1] - c) - (tgM3[ic - 1] - sp)) * min(hp, tgGap[ic - 1]);
  }
  if (p.y + 1 < n && po == tgOut[ic + 10]) {
    d += (1.0 - max(stp, tgSt[ic + 10])) * 0.125 * ((tgSrc[sc + 12] - c) - (tgM3[ic + 10] - sp)) * min(hp, tgGap[ic + 10]);
  }
  if (p.y > 0 && po == tgOut[ic - 10]) {
    d += (1.0 - max(stp, tgSt[ic - 10])) * 0.125 * ((tgSrc[sc - 12] - c) - (tgM3[ic - 10] - sp)) * min(hp, tgGap[ic - 10]);
  }
  let outVal = c + d / hp;
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0, 0.0), finite1(outVal)));
}`,
};
