/**
 * Turbulence on the thin gap, laid as the stir a closed dish lets it make
 * (PLAN 18a-25).
 *
 * What was reported (the looks' re-tune after the real dye mixing, 28i-8,
 * 2026-11-27): Lacing Run stayed dim whatever its dials did, and Classical
 * Vibe's dish emptied while the dye regulator poured into it. Measured on
 * the owner's Mac, each stir alone on Classical Vibe's pours: with nothing
 * stirring the dish held a mean dye of 0.59; Turbulence 0.25 took it to 0.17
 * in 30 s, the music's stir cord on Turbulence alone to 0.08, and Lacing Run
 * read 0.06 at 60 s while the regulator laid 330 000 of dye into it. In the
 * lab (128², dt 0.05, a disc of dye to r 0.44, 600 steps, nothing else on)
 * Turbulence 0.5 kept 7.1% of the dish and 0.7 kept 6.3%, where the still
 * plate kept 100%.
 *
 * Why. The stir was a curl noise, u = ∇⊥ψ with ψ a sum of up to four
 * octaves of simplex noise, laid into the velocity in forcesB. A curl has no
 * divergence, so on the old plate, whose walls the projection holds, it was
 * a fair stir. On the thin gap the rim is open (wgsl/thinGap.ts, "And the
 * rim is open": p = 0 past the inscribed circle, so a press can squeeze
 * liquid out and draw it back), and a flow with no divergence asks nothing
 * of the pressure there, so the solve passes it through as it is. ψ is not
 * constant along the rim, and the flux through the rim is ∂ψ/∂s along it:
 * the lowest octave is the size of the dish, so whole lobes of the dish ran
 * out over one side while clear liquid came in at another, and decayDye
 * clears what is past the rim every step. The regulator cannot put back
 * what has left as fast as it leaves.
 *
 * A dish does not do that. Stir the liquid between two glasses with a
 * finger, a breath or a draught and it turns in gyres that close inside
 * the meniscus: the liquid's edge stays where it is, so nothing crosses it,
 * u·n = 0. Between two glasses at an even gap the flow a stirring force F
 * drives is Darcy's, u = M(F − ∇p) with ∇·u = 0, and with no flux at the
 * wall that is the closed dish's projection of F: u = ∇⊥Φ with −∇²Φ = curl F
 * inside and Φ = 0 on the wall, the same circulation the oil's lift up a
 * rocked plate (PLAN 27f-5) and a standing plate's weight (27f-9, seal.ts)
 * already lay. For the stir F = ∇⊥ψ, so curl F = −∇²ψ, and Φ = ψ − H, H the
 * harmonic function equal to ψ on the rim: the noise's own eddies in the
 * middle, unchanged, and near the rim the part of them that would have run
 * out turned to run along it. Laid that way the dish keeps its dye and the
 * stir is as strong where the rim is far.
 *
 * Not the obvious thing, ψ multiplied by a window that falls to zero over
 * the outer tenth of the dish, as the draught's gusts are (hsBody, airChi,
 * PLAN 18a-16). That works for the draught because its noise is fine (a
 * period of twenty cells): its ψ is small, so ψ∇(window) is small. The
 * stir's lowest octave is the dish, its ψ about a hundred cells·speed, and
 * the window's gradient across twelve cells would turn it into a jet round
 * the rim several times the stir in the middle (worked out on paper, ψ over
 * the window's width, and not tried), a ring the dish does not have. Φ by
 * the relaxation has none (`npm run rimstir` 3), and costs the source here and
 * hsLiftRelax's sweeps on buffers of its own, as the seal's does.
 *
 * Φ is relaxed LIFT_SWEEPS red-black sweeps a step from where the last step
 * left it, warm: the noise drifts slowly (its octaves move 0.06 to 0.21 of a
 * period a second), so a few sweeps keep up, and Φ anywhere short of
 * converged is still zero on the wall, so a lag is a stir a little slow,
 * never liquid leaving. Ψ's grid holds Φ at zero within three cells of the
 * rim (LIFT_GRID says why), a meniscus's width.
 *
 * Where the gap or the liquid is not even (a press, an oil thicker than
 * the water) M varies and M·∇⊥Φ is not quite free of divergence; the gap's
 * solve takes that remainder, through its open rim, as it does for the
 * oil's lift and the seal: exact on an even gap.
 */

import { HEAD, W } from './shared';
import { LIFT_GRID } from '../thinGap';
import { OPEN_RIM } from '../../../lib/turntable';

/*
  How much of a plate cell at offset d (in plate cells, from a lift cell's
  middle) lies inside that lift cell, r plate cells wide, along one axis:
  the overlap of [d − ½, d + ½] with [−r/2, r/2]. 1 inside, a share at the
  edges (r = 1.5 at 384²), 0 past them; the product of two is the cell's
  share of the square. stirSource's mean curl and stirFlow's fine remainder
  share it, so the part Φ holds and the part laid open add to the carry.
*/
const LIFT_BOX = /* wgsl */ `
fn liftBox(d: f32, r: f32) -> f32 { return clamp(0.5 * r + 0.5 - abs(d), 0.0, 1.0); }
`;

/*
  The stirring stick's wake stream function ψ at a point p of the plate, in its
  cells (S.l across; PLAN 38u-4, replacing the simplex curl noise). A circular
  rod moves along a smooth closed rosette inside r < 0.27 of the dish; o = 0 is
  the rod's regularized Hele-Shaw / 2D potential dipole, and o = 1..3 (up to
  Turbulence Detail) are the alternating Kármán vortex-pair eddies shed in its
  trailing wake at successively finer core radii. On the old plate forcesB lays
  ∇⊥ψ directly; on the thin gap stirSource / hsLiftRelax / stirFlow close Φ = 0
  on the circular wall (the Milne-Thomson circle-theorem image of the stick in
  a closed dish, PLAN 18a-25).
*/
export const STIR_PSI = /* wgsl */ `
fn stirStickAt(tau: f32) -> vec4f {
  let a1 = 0.16 * tau + 0.4;
  let a2 = 0.26 * tau + 1.7;
  let px = 0.23 * cos(a1) + 0.13 * cos(a2);
  let py = 0.23 * sin(a1) - 0.13 * sin(a2);
  let vx = -0.0368 * sin(a1) - 0.0338 * sin(a2);
  let vy = 0.0368 * cos(a1) - 0.0338 * cos(a2);
  let sp = max(1e-5, sqrt(vx * vx + vy * vy));
  return vec4f(px, py, vx / sp, vy / sp);
}
fn stirPsi(p: vec2f) -> f32 {
  let u = p / S.l - vec2f(0.5);
  var s = 0.0;
  for (var o = 0; o < 4; o++) {
    if (o >= S.turbDetail) { break; }
    let fo = f32(o);
    let st = stirStickAt(S.time - 6.5 * fo);
    let t = st.zw;
    let n = vec2f(-t.y, t.x);
    let sign = select(-1.0, 1.0, (o & 1) == 0);
    let side = select(0.0, sign * 0.035, o > 0);
    let dir = select(t, normalize(-t + n * (sign * 0.35)), o > 0);
    let a = 0.14 * pow(0.78, fo);
    let a2 = a * a;
    let d = u - (st.xy + n * side);
    let cross = dir.x * d.y - dir.y * d.x;
    s += (9.5 * pow(0.72, fo)) * (a2 * cross / (dot(d, d) + a2));
  }
  return s * S.l;
}
`;

export const STIR_KERNELS: Record<string, string> = {
  /*
    The right-hand side of −∇²Φ = −∇²ψ on the lift's grid (m on a side), in
    hsLiftRelax's form (its sweep is Φ = (ΣΦ_neighbours + src)/4): src =
    4ψ − Σψ_neighbours, ψ at the cell's middle and its four neighbours'
    whether or not they are in the dish, so the relaxation's fixed point is
    ψ less the harmonic part that matches ψ at the wall. In .x.

    In .y, with A.a.y over a half, the curl of the step's momentum carry
    (`carry`, the change phaseMomentum would have made to the velocity,
    PLAN 19ak-40c; carryMomentum in gpu/fluid/cover.ts says why): its Φ is
    the part of that change a closed dish lets through, relaxed by the same
    sweeps as the stir's, so it costs no pass. h²ω with ω by differences a
    lift cell apart, ω = ∂v/∂x − ∂u/∂y, in the units stirFlow's ∇⊥ undoes.
    A.a = (m, carry on, 0, 0).
  */
  stirSource: `${HEAD}${STIR_PSI}
@group(0) @binding(2) var carry: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> src: array<vec2f>;
${LIFT_GRID}${LIFT_BOX}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(A.a.x);
  let k = i32(id.x);
  if (k >= m * m) { return; }
  let q = vec2i(k % m, k / m);
  if (!liftIn(q, m)) { src[k] = vec2f(0.0); return; }
  let h = S.l / f32(m);
  let p = (vec2f(q) + 0.5) * h;
  let lap = 4.0 * stirPsi(p) - stirPsi(p + vec2f(h, 0.0)) - stirPsi(p - vec2f(h, 0.0))
          - stirPsi(p + vec2f(0.0, h)) - stirPsi(p - vec2f(0.0, h));
  var c = 0.0;
  if (A.a.y > 0.5) {
    /*
      The lift cell's mean curl, from every plate cell under it (liftBox's
      weights), not four bilinear samples a lift cell apart. Past LIFT_MOST
      a lift cell covers r = n/m plate cells (3 at 768², 2 at 512²), and the
      four samples saw only every r-th cell's shear: a dye band a few cells
      thick, stretched and sheared, put its carry's curl between them, read
      folded onto the lift grid's own scales (PLAN 34a-9e, Acid Trip's comb:
      teeth 15 px apart at 1920 wide on a 768² film, two lift cells). The
      mean of the plate's curl over the cell is the cell's circulation over
      its area (Stokes), what Φ's grid can hold of it. At r = 1 (n ≤ 256)
      it is the one cell's centred difference, the sum the samples made.
    */
    let n = i32(S.n);
    let r = f32(n) / f32(m);
    let mid = (vec2f(q) + 0.5) * r - 0.5;
    let c0 = vec2i(round(mid));
    let R = i32(ceil(0.5 * r + 0.5));
    var sw = 0.0;
    var sc = 0.0;
    for (var dy = -R; dy <= R; dy++) {
      for (var dx = -R; dx <= R; dx++) {
        let f = c0 + vec2i(dx, dy);
        let w = liftBox(f32(f.x) - mid.x, r) * liftBox(f32(f.y) - mid.y, r);
        if (w <= 0.0) { continue; }
        let g = clamp(f, vec2i(0), vec2i(n - 1));
        let dv = textureLoad(carry, min(g + vec2i(1, 0), vec2i(n - 1)), 0).y - textureLoad(carry, max(g - vec2i(1, 0), vec2i(0)), 0).y;
        let du = textureLoad(carry, min(g + vec2i(0, 1), vec2i(n - 1)), 0).x - textureLoad(carry, max(g - vec2i(0, 1), vec2i(0)), 0).x;
        sc += w * (dv - du);
        sw += w;
      }
    }
    // h²ω: half the plate cells' centred sum is hf·ω, and h = r·hf.
    c = 0.5 * h * r * sc / max(sw, 1e-6);
  }
  src[k] = vec2f(select(0.0, lap, finite1(lap)), select(0.0, c, finite1(c)));
}`,

  /*
    The closed stir added to the flow: u = ∇⊥Φ = (∂Φ/∂y, −∂Φ/∂x), by
    differences a cell of Φ's grid apart, in the plate's cells (Φ is in
    ψ's units, cells·speed), at Turbulence's strength as forcesB laid the
    open curl (S.turbScale × 0.5/3) times A.a.y. Into the velocity the gap's
    solve then takes, as forcesB's was. And the carry's Φ (.y) times A.a.z,
    once, at the momentum stage (carryMomentum).
    A.a = (m, the stir's weight, the carry's weight, 0).
  */
  stirFlow: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> psi: array<vec2f>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var carry: texture_2d<f32>;
${LIFT_GRID}${LIFT_BOX}
fn phiAtCell(q: vec2i, m: i32) -> f32 {
  if (!liftIn(q, m)) { return 0.0; }
  return dot(psi[q.x + q.y * m], vec2f(A.a.y * S.turbScale * (0.5 / 3.0), A.a.z));
}
// Φ at a point of the plate, bilinear between its cell middles, zero past the rim.
fn phiAt(uv: vec2f, m: i32) -> f32 {
  let g = uv * f32(m) - 0.5;
  let c0 = vec2i(floor(g));
  let f = g - vec2f(c0);
  return mix(mix(phiAtCell(c0, m), phiAtCell(c0 + vec2i(1, 0), m), f.x),
             mix(phiAtCell(c0 + vec2i(0, 1), m), phiAtCell(c0 + vec2i(1, 1), m), f.x), f.y);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  var v = textureLoad(vel, q, 0);
  let m = i32(A.a.x);
  let e = 1.0 / f32(m);
  let uv = uvOf(id);
  // ∂/∂u over the plate's width, then per cell of it (S.l across).
  let dx = (phiAt(uv + vec2f(e, 0.0), m) - phiAt(uv - vec2f(e, 0.0), m)) * (0.5 * f32(m)) / S.l;
  let dy = (phiAt(uv + vec2f(0.0, e), m) - phiAt(uv - vec2f(0.0, e), m)) * (0.5 * f32(m)) / S.l;
  v = vec4f(v.xy + vec2f(dy, -dx), v.z, v.w);
  /*
    With the carry (A.a.z), the part of its change finer than a lift cell
    goes in as it was carried, inside the rim's band (liftIn's, at the
    plate's own cells): Φ's grid holds only the carry's lift-cell means
    (stirSource), so past LIFT_MOST closing the whole of it dropped every
    finer shear a band carries, step after step, and what Φ made of the
    rest was folded onto the lift grid (34a-9e, the comb). The fine part
    changes no volume at the rim, where the closing is for (its mean over
    a lift cell is nought), and the gap's solve takes its divergence inside
    as it takes the rest. Nothing at r = 1: the box is the cell itself.
  */
  if (A.a.z > 0.5) {
    let n = i32(S.n);
    let r = f32(n) / f32(m);
    if (r > 1.0001 && length(uv - vec2f(0.5)) < ${OPEN_RIM.toFixed(2)} - 3.0 / f32(m)) {
      let R = i32(ceil(0.5 * r + 0.5));
      var s = vec2f(0.0);
      var sw = 0.0;
      for (var by = -R; by <= R; by++) {
        for (var bx = -R; bx <= R; bx++) {
          let w = liftBox(f32(bx), r) * liftBox(f32(by), r);
          if (w <= 0.0) { continue; }
          s += w * textureLoad(carry, clamp(q + vec2i(bx, by), vec2i(0), vec2i(n - 1)), 0).xy;
          sw += w;
        }
      }
      let fine = textureLoad(carry, q, 0).xy - s / max(sw, 1e-6);
      v = vec4f(v.xy + fine * A.a.z, v.z, v.w);
    }
  }
  textureStore(dst, q, safeVel(v));
}`,
};
