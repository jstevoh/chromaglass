/**
 * The ferrofluid under a strong field: the labyrinth's screened solve, its
 * chemical potential, the maze's flow and the Cahn–Hilliard step.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HEAD, MAGNET_WGSL, NOISE_WGSL, STAND_ASIDE, W } from './shared';
import { MAZE_SIGMA, MAZE_WIDEST } from '../../fluid/mazeBond';
import { DISH_GAP_FIELD_METRES } from '../../../lib/turntable';
import { FERRO_CHI, FERRO_MS_TESLA, MAGNET_BR, SPIKE_B_REF } from '../spikes';

const MU0 = 4e-7 * Math.PI;
const MAZE_MS = FERRO_MS_TESLA / MU0;
const FOUR_PI = 4 * Math.PI;
const FOUR_PI_OVER_50 = FOUR_PI / 50;
const TESLA_PER_SHARE = SPIKE_B_REF * MAGNET_BR;

// A face's mobility in the separation, 0..1 of A.b.x: nothing where either of
// its cells holds one liquid only, full across the edge (phaseCHVolume, and why).
const PHASE_MOB = /* wgsl */`fn mob(cp: f32, cq: f32) -> f32 { return min(1.0, 8.0 * min(cp * (1.0 - cp), cq * (1.0 - cq))); }`;

export const LABYRINTH_KERNELS: Record<string, string> = {
  /*
    The ferrofluid under a strong field: labyrinths (Ohta–Kawasaki).

    A thin layer of ferrofluid in a field perpendicular to it is a sheet of
    parallel magnetic dipoles, and parallel dipoles repel. Surface tension
    wants one round blob; the repulsion wants the ferrofluid spread out. They
    settle on stripes a fixed width apart, bent into a maze: the labyrinthine
    instability. The model is Cahn–Hilliard with the repulsion added to the
    chemical potential, μ + α ψ, where (−∇² + m²) ψ = c (the Ohta–Kawasaki
    long-range term, screened: see screenJacobi). Then ∇²ψ = m²ψ − c, and
    the update carries −Mα(c − m²ψ), which is the maze-making term and
    sums to zero over the plate, so it conserves. Two earlier tries did
    not: subtracting α(c − c̄) with c̄ a local average drained half the
    ferrofluid, and smearing c over a ring was a diffusion, which smooths. α is scaled by how saturated the
    field is here, so the maze appears over the magnet and fades away from
    it.

    Two passes, as the oil: μ (into a scratch texture), then the update.
    A.a = the magnet, A.b.x = M × dt, A.b.y = α.
  */
  /*
    Per-cell Ohta–Kawasaki screening m² and repulsion α from the magnetic Bond
    number (PLAN 38d-2, matching fluid/mazeBond.ts): each cell reads its own
    gap h from the squeeze field and its own normal field B_z from the coil
    plus all active magnets (A.a and S.mags). 24 bisection steps on the
    demagnetised Langevin curve agree with mazeBond.ts to ≤ 2.8e-7 in f32.
    A.a = primary magnet, A.b = (coilTesla, detailScale, m2f, cOk).
  */
  mazePeriod: `${HEAD}${MAGNET_WGSL}
@group(0) @binding(2) var sq: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rg32float, write>;
fn mazeLangevin(x: f32) -> f32 {
  if (x < 0.2) {
    let x2 = x * x;
    return x * (0.33333334 - x2 * (0.022222223 - x2 * 0.0021164022));
  }
  if (x > 15.0) { return 1.0 - 1.0 / x; }
  return 1.0 / tanh(x) - 1.0 / x;
}
fn mazeLayerM(b0: f32) -> f32 {
  let mu0 = ${MU0};
  let ms = ${MAZE_MS};
  let h0 = b0 / mu0;
  var lo = 0.0;
  var hi = min(ms, h0);
  for (var i = 0; i < 24; i++) {
    let m = 0.5 * (lo + hi);
    let x = ${3 * FERRO_CHI} * (h0 - m) / ms;
    if (ms * mazeLangevin(x) > m) { lo = m; } else { hi = m; }
  }
  return 0.5 * (lo + hi);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let uv = uvOf(id);
  let h = max(textureLoad(sq, p, 0).r, 0.004) * ${DISH_GAP_FIELD_METRES};
  let bMagZ = magnetsVec(uv, A.a, S.mags).z * ${TESLA_PER_SHARE};
  let b0 = abs(A.b.x + bMagZ);
  let m = mazeLayerM(b0);
  let nb = ${MU0} * m * m * h / ${MAZE_SIGMA};
  var period = f32(${MAZE_WIDEST});
  // The period comes out in metres and is kept as a share of the dish, so it
  // divides by this solver's own dish (S.dish, 58-2), not the 200 mm clock glass:
  // a 25 mm Macro dish shows the same labyrinth eight times wider in its frame.
  if (nb > ${FOUR_PI_OVER_50}) {
    period = min(f32(${MAZE_WIDEST}), (h / S.dish) * (1.906 * exp(${FOUR_PI} / nb) - 0.5));
  }
  period = period / max(A.b.y, 1.0);
  let k = 6.2831853 / max(period * S.n, 12.0);
  let kk = k * k;
  let m2f = A.b.z;
  let m2 = m2f * kk;
  // Sharp-interface minimum-energy amplitude (mazeAlphaScale in mazeBond.ts,
  // PLAN 9h): scales as k³ rather than the linear formula's k⁴, so the walls
  // stay at the requested Bond-number wavelength across grids.
  let alpha = A.b.w * k * kk;
  let outVal = vec2f(m2, alpha);
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0), finite2(outVal)));
}`,

  /*
    ψ, the ferrofluid's long-range repulsion: (−∇² + m²) ψ = c, a screened
    Poisson equation, relaxed a few Jacobi sweeps a step from where it was
    (it changes slowly). m² is read per cell from mazeK.r (PLAN 38d-2).
  */
  screenJacobi: `${HEAD}
@group(0) @binding(2) var psi: texture_2d<f32>;
@group(0) @binding(3) var phase: texture_2d<f32>;
@group(0) @binding(4) var mazeK: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
fn ps(p: vec2i, n: f32) -> f32 { return textureLoad(psi, clampP(p, n), 0).r; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let s = ps(p + vec2i(1, 0), n) + ps(p - vec2i(1, 0), n) + ps(p + vec2i(0, 1), n) + ps(p - vec2i(0, 1), n);
  let c = clamp(textureLoad(phase, p, 0).r, 0.0, 1.0);
  let m2 = textureLoad(mazeK, p, 0).r;
  let outVal = (s + c) / (4.0 + m2);
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0, 0.0), finite1(outVal)));
}`,

  /*
    μ, the ferrofluid's chemical potential under the field, kept between
    steps: it drives the maze's flow (mazeForce) as well as its Cahn–Hilliard
    sharpening (phaseCH). The double well and −∇²c are the surface tension;
    χψ is the dipoles' repulsion, where χ is how strongly the field
    magnetises the layer here. A field coil's uniform part everywhere
    (A.b.z of the full strength) and the hand magnet's saturation on top,
    so the maze covers the plate and is finest over the magnet; with a
    slow noise on it, because a real labyrinth's disorder comes from noise
    (Kent-Dobias & Bernoff 2015) and without it the pattern copies the
    magnet's symmetry into rings. α is read per cell from mazeK.g and scaled
    by A.b.y (the step's field factor, 0 when off; PLAN 38d-2).
    A.a = the magnet, A.b = (M dt, α scale, uniform share, time).
  */
  phaseMu: `${HEAD}${MAGNET_WGSL}${NOISE_WGSL}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var psi: texture_2d<f32>;
@group(0) @binding(4) var mazeK: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rg32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return clamp(textureLoad(src, clampP(p, n), 0).r, 0.0, 1.0); }
var<workgroup> tcMu: array<f32, 100>;
var<workgroup> tcClose: f32;
var<workgroup> tcGather: array<f32, 64>;
var<workgroup> tcGate: f32;
// Classic's hand-driven push waits until a pool fills the pole face (PLAN 9o).
const GATHER_RADIUS = 0.08;
const GATHER_FROM = 0.5;
const GATHER_FULL = 0.75;
// The well's tension over √(2W): the quartic half's 1/12 and the obstacle half's π/32 (below).
const WELL_TENSION = 0.18151;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let lid = vec2i(local_id.xy);
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = S.n;
  if (tid == 0u) { tcClose = spikesClose(A.a); }
  for (var k = tid; k < 100u; k += 64u) {
    let lx = i32(k % 10u) - 1;
    let ly = i32(k / 10u) - 1;
    tcMu[k] = cc(base + vec2i(lx, ly), n);
  }
  workgroupBarrier();
  let close = workgroupUniformLoad(&tcClose);
  var gate = 1.0;
  if (A.b.z <= 1e-6 && close > 0.0) {
    let rf = sqrt((f32(tid) + 0.5) / 64.0) * GATHER_RADIUS;
    let ang = f32(tid) * 2.39996323;
    let suv = clamp(A.a.xy + vec2f(cos(ang), sin(ang)) * rf, vec2f(0.0), vec2f(1.0));
    tcGather[tid] = clamp(textureLoad(src, clampP(vec2i(suv * n), n), 0).r, 0.0, 1.0);
    workgroupBarrier();
    if (tid < 32u) { tcGather[tid] += tcGather[tid + 32u]; }
    workgroupBarrier();
    if (tid < 16u) { tcGather[tid] += tcGather[tid + 16u]; }
    workgroupBarrier();
    if (tid < 8u) { tcGather[tid] += tcGather[tid + 8u]; }
    workgroupBarrier();
    if (tid < 4u) { tcGather[tid] += tcGather[tid + 4u]; }
    workgroupBarrier();
    if (tid < 2u) { tcGather[tid] += tcGather[tid + 2u]; }
    workgroupBarrier();
    if (tid == 0u) {
      let meanFill = (tcGather[0] + tcGather[1]) / 64.0;
      tcGate = smoothstep(GATHER_FROM, GATHER_FULL, meanFill);
    }
    workgroupBarrier();
    gate = workgroupUniformLoad(&tcGate);
  }
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let ic = (lid.y + 1) * 10 + (lid.x + 1);
  let c = tcMu[ic];
  let lap = tcMu[ic + 1] + tcMu[ic - 1] + tcMu[ic + 10] + tcMu[ic - 10] - 4.0 * c;
  let uv = uvOf(id);
  let e = magnetsEnergy(uv, A.a);
  let sat = e / (e + 800.0);
  // With MAZE_UNIFORM = 1, avoid double-adding coil and hand saturation: the
  // hand's push takes over where its saturated response exceeds the coil's
  // (PLAN 9h), reducing to sat*(1 + FINGER_REPEL*close) with no coil (A.b.z = 0).
  let chi = max(A.b.z, sat * (1.0 + FINGER_REPEL * close)) * gate * (1.0 + 0.25 * snoise(uv * 9.0 + vec2f(A.b.w * 0.05, -A.b.w * 0.03)));
  let w = textureLoad(psi, p, 0).r;
  /*
    Under the hand's magnet the push moves the liquid by flow and not by
    diffusion (PLAN.md §9i, "npm run fingers"). The push is α χ ψ, and ψ is
    c smoothed: in the Cahn–Hilliard update (phaseCH) it is a diffusion
    that relaxes c toward its own blur, which is how a labyrinth's stripes
    are set at a period, and also how a strong push spread a pool's edge
    into a grey film fainter than half full, which then cannot separate
    again (under 0.21 the double well is convex: nothing is left to
    sharpen). Between glass a real ferrofluid never thins like that; it is
    pushed about as a whole, by the Hele-Shaw flow the maze force makes
    from the gradient of μ (mazeForce), which carries it without mixing.
    So μ is written twice: .r, all of it, for that flow; .g, for the
    separation, without the push at all. Until PLAN 9h .g left the push out
    only in the share the hand's magnet is in (spikesClose) and kept the
    coil's, and the coil's stripes thinned into the same grey film (the
    last paragraph here). And gate holds the push off until the liquid has
    gathered under the magnet (PLAN.md §9o), so scattered drops gather
    first rather than pushing apart.

    And the double well steepened as the push grows, so what the flow
    carries out stays past half full: a stripe survives the push where
    W |f''(c)| > 2 √(α χ) (the screened repulsion's least cost over all
    wavelengths, taking m² as nothing), asked of c down to 0.3, where
    |f''| is 0.52 (STRIPE_CURVE). Held under the explicit limit, 1.9 over
    M dt: at Phase Edge's most that is 2.6, on Magnet Garden 3.9. The
    steepest the limit allows everywhere under the hand drew a bead at each
    finger's tip and left the rest grey: the surface tension goes as √W,
    and pulled the fingers back in.
    Repulsion is scaled by the diffuse interface's surface tension
    σ_OK, the well's own (WELL_TENSION √(2W), below), so the sharp-interface balance matches λ for any double well
    W, and kept strictly in .r (the incompressible Darcy flow in mazeForce)
    rather than .g (Cahn–Hilliard diffusion in phaseCH / phaseCHVolume), so
    uniform-coil stripes stay sharp instead of diffusing into a grey film
    (PLAN 9h).

    And what stood between the fingers was made here (PLAN 9aa-13, "npm run
    fingers"). Reported: the gaps between the magnet's fingers are drawn
    nearly as black as the fingers, 13% of full where a clear dish is 55%.
    Measured on the circle 0.09 past the pool's edge after six seconds, 80%
    of it held ferrofluid at 2% to 20% of the gap, and with the separation
    off and all else the same the gaps read 36%: the step that is here to
    keep the two liquids apart was what mixed them. The quartic well,
    c²(1 − c)², is a well for two liquids that dissolve a little in each
    other. Below a share of 0.21 it curves upward, so there μ rises with c
    and its own gradient spreads a thin film out, like ink in water: a
    finger pulled thinner than that could only fade into the gap beside it.
    Ferrofluid's carrier and the liquid round it do not dissolve in each
    other at any share. The well for that is the deep-quench limit's, the
    double obstacle c(1 − c) (Blowey and Elliott 1991): it curves downward
    all the way to nothing, so a film of any thinness is unstable and is
    drawn back into the nearest black, and a clear dish holds none at all.

    It is used on the clear side of the edge, c under a half. Used on both
    sides it cleared the gaps as well, but inside the black it drew a faint
    grain: it has no bottom to rest in at full, where a share just short of
    one is a pool not quite up to the glass and no mixture, and a still
    drop's flat black spread 8 levels of 255 against 3 ("npm run
    ferrodrop"). The quartic's rounded well holds that side even. The two
    meet at a half with the same height, W/16, so neither liquid is the
    cheaper and a straight edge stands still, and with the same slope,
    nothing, so μ is continuous.

    A surface's tension is ∫√(2f) dc across it. The quartic's half is √(2W)/12
    as it was, and the obstacle's is π√(2W)/32: 8.9% more in all than the
    √(2W)/6 of the quartic on both sides. WELL_TENSION is that, and the
    repulsion below is scaled by it, so a stripe's width, which is the
    balance of the two, stays the one the Bond number asks for. The edge is a
    little narrower (10% to 90% in 2.9 cells at W = 1, where it was 3.1: "npm
    run ferroedge"). Scaling the whole well by 0.84 instead gives back the old
    tension and the old width both, and was tried: it softens the black side
    as well, so a small drop's shoulder sank and it stood 6.0% under the
    sessile height ("npm run ferrodrop", main 5.0%, this 5.7%).
    It is the same μ that moves the liquid (.r) as separates it (.g), since
    there is one surface between them and not two.
  */
  let alphaRaw = textureLoad(mazeK, p, 0).g * A.b.y;
  let baseWell = select(S.phaseWell, 1.0, S.phaseWell <= 0.0);
  let alpha = alphaRaw * (sqrt(2.0 * baseWell) / 6.0);
  let wellNeed = mix(baseWell, 2.0 * sqrt(max(alpha * chi, 0.0)) / STRIPE_CURVE, close * gate);
  let well = min(max(baseWell, wellNeed), (1.9 / max(A.b.x, 1e-4) - 64.0) / 16.0);
  let sigma = WELL_TENSION * sqrt(2.0 * well);
  let local = well * select(2.0 * c * (1.0 - c) * (1.0 - 2.0 * c), 0.25 - 0.5 * c, c < 0.5) - lap;
  let repel = alphaRaw * sigma * chi * w;
  let outVal = vec4f(local + repel, local, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite2(outVal.xy)));
}`,

  /*
    The maze's flow. Between glass plates the ferrofluid moves as the whole
    layer does (Darcy), pushed down the gradient of its own chemical
    potential: −c ∇μ, surface tension and dipole repulsion together (the
    Hele-Shaw–Cahn–Hilliard model). This is what lets a pool finger out in
    a second or two; Cahn–Hilliard's own diffusion alone takes minutes to
    carry the liquid a finger's length. Before the projection, which keeps
    the part that moves liquid and the water it displaces. A.a.x = the
    gain, A.a.y = the most a step may add.
  */
  mazeForce: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var phase: texture_2d<f32>;
@group(0) @binding(4) var mu: texture_2d<f32>;
@group(0) @binding(5) var stand: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<rgba16float, write>;
// Both blurred [1 2 1]²: μ carries −∇²c, which is grid-scale, and a
// grid-scale force is the part a collocated projection cannot remove (see
// phaseForce); unblurred, it printed a mesh into the black.
fn uu(p: vec2i, n: f32) -> f32 {
  var t = 0.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    t += f32((2 - abs(i)) * (2 - abs(j))) * textureLoad(mu, clampP(p + vec2i(i, j), n), 0).r;
  } }
  return t / 16.0;
}
fn cb(p: vec2i, n: f32) -> f32 {
  var t = 0.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    t += f32((2 - abs(i)) * (2 - abs(j))) * clamp(textureLoad(phase, clampP(p + vec2i(i, j), n), 0).r, 0.0, 1.0);
  } }
  return t / 16.0;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let v = textureLoad(vel, p, 0);
  let c = cb(p, n);
  let g = vec2f(uu(p + vec2i(1, 0), n) - uu(p - vec2i(1, 0), n), uu(p + vec2i(0, 1), n) - uu(p - vec2i(0, 1), n)) * 0.5;
  // None under a standing layer or outside the thin-gap dish rim (unprojected P = 0).
  var f = select(0.0, 1.0, !phaseOut(p)) * -c * g * A.a.x * (1.0 - textureLoad(stand, p, 0).r);
  let fl = length(f);
  if (fl > A.a.y) { f = f * (A.a.y / fl); }
  textureStore(dst, p, safeVel(vec4f(v.xy + f, v.z, v.w)));
}`,

  phaseCH: `${HEAD}
${PHASE_MOB}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var mu: texture_2d<f32>;
@group(0) @binding(4) var stand: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
fn uu(p: vec2i, n: f32) -> f32 { return textureLoad(mu, clampP(p, n), 0).g; }
fn cc(p: vec2i, n: f32) -> f32 { return clamp(textureLoad(src, clampP(p, n), 0).r, 0.0, 1.0); }
${STAND_ASIDE}
// The flux from q into p, less where a standing layer's film steps it (see STAND_ASIDE) or across the thin-gap rim.
fn face(p: vec2i, q: vec2i, n: f32) -> f32 {
  let ni = i32(n);
  if (q.x < 0 || q.y < 0 || q.x >= ni || q.y >= ni) { return 0.0; }
  if (phaseOut(p) != phaseOut(q)) { return 0.0; }
  return aside(p, q, n) * mob(cc(p, n), cc(q, n)) * (uu(q, n) - uu(p, n));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  // Face by face, so nothing crosses a standing film or the thin gap's rim, and
  // at each face's own mobility (PHASE_MOB).
  let lap = face(p, p + vec2i(1, 0), n) + face(p, p - vec2i(1, 0), n) + face(p, p + vec2i(0, 1), n) + face(p, p - vec2i(0, 1), n);
  // Not clamped: Cahn–Hilliard dips a little either side of an edge and
  let outVal = textureLoad(src, p, 0).r + A.b.x * lap;
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0, 0.0), finite1(outVal)));
}`,

  /*
    phaseCH for the ferrofluid carried as a volume under Thin Gap
    (phaseAdvect's A.a.x). The plain step moves share down μ's gradient,
    which keeps Σc; in a gap the glass is pressing, what crosses a face is
    liquid, as much as the thinner of the two gaps lets through, and each
    cell divides by its own gap, so Σc·h is kept, as phaseGrid's filter is.
    Measured on the Press × ferrofluid check's pool (npm run ferropress)
    after phaseGrid, held ten steps under a palm that had pressed the
    middle to a sixth of the gap: the volume went 0.01567 → 0.01556 (0.7%)
    with the plain step and stayed at 0.01570 with none. Every face's share
    of the difference is at most the plain step's, so its stability limit
    is unchanged. The gap is the one the phase has now moved into.

    And the mobility is degenerate, with no floor (Elliott & Garcke 1996;
    PLAN 29c): first 4m(1 − m) at each face's mean share m = ½(c_p + c_q),
    and now each cell's own, multiplied (the last paragraph here).
    With a constant mobility at Cahn number ≈ 0.5 (an eight-cell drop on
    384², R = 0.022, Phase Edge 0.75), a curved edge's Gibbs–Thomson
    chemical potential shifts the bulk equilibrium to c_eq ≈ 0.021 and
    drives ferrofluid out through the clear oil at 2·M·dt a substep: at
    rest (\`npm run ferrorest\`) the drop's half-full cells fell 100 → 84
    over 180 steps (116 → 84 from pour), its peak fell 0.996 → 0.946, and
    its halo of cells over 0.01 grew by +248 (352 → 600), the same as on
    main with Thin Gap on; a dragged drop left that halo behind in fresh
    oil and re-made it as it moved (352 → 1602 cells over 0.01). Immiscible
    liquids do not diffuse through each other's bulk; transport in a thin
    gap is along the interface only. Evaluating 4m(1 − m) at the face's
    mean share m is symmetric in (p, q), so each face's flux stays
    antisymmetric and Σc·h is kept (to 0.01% over 200 steps, against a
    9.8% loss when evaluated at c_p alone); it reaches 1 at m = 0.5, stays
    at most 1 so the explicit stability limit (≤ M₀) is unchanged, and
    vanishes in pure oil and pure ferrofluid. Measured on \`ferrorest\`: the
    resting drop holds 90 of 100 half-full cells, its peak holds 0.975,
    and its halo grows by +94 (324 → 418); on the dragged drop the cells
    over 0.01 fall from 1602 to 1238 (the remaining trailing-rim loss to
    the oil's return flow is PLAN 29c-8). The deep plate's \`phaseCH\`
    had the constant rate until PLAN 9aa-13 (below).

    The mean share was still a leak (PLAN 9aa-5 and 9aa-3). Ferro Paint's
    clear dish shrank by 8.0% of the plate in the forty steps after its
    pour, and by 1.6% with no separation at all (\`npm run ferrofilter\`'s
    look, 128²), so this step was making the thin film it is here to
    gather. Two reasons. A face between a full cell and an empty one has a
    mean share of a half, the largest mobility there is, and one between an
    empty cell and a cell at 0.1 still has a fifth of it, so an edge kept
    handing liquid to cells that had none. And between two cells of thin
    film the mobility falls only as c does, while the well below c ≈ 0.21
    is convex, so what it handed over was spread on, not drawn back. That
    second part is known of a mobility this shape with this well: it leaves
    a diffusion through the bulk, where a mobility squared leaves the
    interface moving along itself and nothing else (Lee, Münch and Süli,
    2015 and 2016), which is what two liquids that do not mix do.

    So a face carries what the less mobile of its two cells would, the
    smaller of their 4c(1 − c): nothing at all when either holds one liquid
    only, and the same number from both sides and never over 1, so Σc·h and
    the stability limit are as they were. The clear dish now shrinks by 3.4%.
    What the edge may enter it is carried into by the flow.

    That paper's answer, a mobility squared, was tried first: the product of
    the two cells' own. It stops the leak too (3.2%) but it slows everything,
    and in the maze this step is the only one that rounds an edge (the tension
    of phaseCapillary is off there, PLAN 9h). Filmed on Metal with the band
    playing, both ferrofluid looks came out torn: a line as long as the bodies'
    size asks for and 5 to 8% more, and in Magnet Garden thin film, too slow to be
    drawn back in, stood as a net of dark threads across the dish. The smaller
    of the two adds 2% in Ferro Paint and draws no net; Magnet Garden's line is
    still 7% longer than it was, over 28% more clear dish (0.345 to 0.440). Along an edge the two cells
    hold much the same, so there the smaller of the two is the full rate, and
    that is the direction an edge is smoothed in. \`npm run ferrofilter\` holds
    both: the clear dish, and a scalloped pool pulling itself round.
    Squaring the mean share's stopped only a part of the leak (6.6%), because
    the face into the empty cell stayed open.

    Both plates use it now, and it is twice that, held at 1 (PHASE_MOB, PLAN
    9aa-13). The leak that was left was the well's and not the mobility's
    (phaseMu), and with the well mended the mobility has one thing to do: be
    nothing where a cell holds one liquid only. So it is full across the
    edge, from a share of 0.15 to 0.85, and falls to nothing outside. At the
    old rate the mended well rounded an edge more slowly (65% of a scalloped
    pool's extra line gone in "npm run ferrofilter", bar 70%); at this one it
    is quicker than it was. The doubled rate with the old well leaked more
    (the gaps on a thin plate 22% lit, against 26%). The deep plate's own
    step had the constant rate this comment begins with until then.
  */
  phaseCHVolume: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var mu: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var stand: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<r32float, write>;
${STAND_ASIDE}
fn uu(p: vec2i, n: f32) -> f32 { return textureLoad(mu, clampP(p, n), 0).g; }
fn hh(p: vec2i, n: f32) -> f32 { return max(textureLoad(sq, clampP(p, n), 0).r, 0.004); }
fn cc(p: vec2i, n: f32) -> f32 { return clamp(textureLoad(src, clampP(p, n), 0).r, 0.0, 1.0); }
${PHASE_MOB}
var<workgroup> chC: array<f32, 100>;
var<workgroup> chU: array<f32, 100>;
var<workgroup> chH: array<f32, 100>;
var<workgroup> chS: array<f32, 100>;
var<workgroup> chO: array<u32, 100>;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let lid = vec2i(local_id.xy);
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = S.n;
  for (var k = tid; k < 100u; k += 64u) {
    let lx = i32(k % 10u) - 1;
    let ly = i32(k / 10u) - 1;
    let qc = clampP(base + vec2i(lx, ly), n);
    chC[k] = cc(qc, n);
    chU[k] = uu(qc, n);
    chH[k] = hh(qc, n);
    chS[k] = textureLoad(stand, qc, 0).r;
    chO[k] = select(0u, 1u, phaseOut(qc));
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let ic = (lid.y + 1) * 10 + (lid.x + 1);
  let hp = chH[ic];
  let up = chU[ic];
  let cp = chC[ic];
  let stp = chS[ic];
  let po = chO[ic];
  let ni = i32(n);
  var flow = 0.0;
  if (p.x + 1 < ni && po == chO[ic + 1]) { flow += (1.0 - max(stp, chS[ic + 1])) * mob(cp, chC[ic + 1]) * (chU[ic + 1] - up) * min(hp, chH[ic + 1]); }
  if (p.x > 0 && po == chO[ic - 1]) { flow += (1.0 - max(stp, chS[ic - 1])) * mob(cp, chC[ic - 1]) * (chU[ic - 1] - up) * min(hp, chH[ic - 1]); }
  if (p.y + 1 < ni && po == chO[ic + 10]) { flow += (1.0 - max(stp, chS[ic + 10])) * mob(cp, chC[ic + 10]) * (chU[ic + 10] - up) * min(hp, chH[ic + 10]); }
  if (p.y > 0 && po == chO[ic - 10]) { flow += (1.0 - max(stp, chS[ic - 10])) * mob(cp, chC[ic - 10]) * (chU[ic - 10] - up) * min(hp, chH[ic - 10]); }
  let outVal = textureLoad(src, p, 0).r + A.b.x * flow / hp;
  textureStore(dst, p, select(vec4f(0.0), vec4f(outVal, 0.0, 0.0, 0.0), finite1(outVal)));
}`,
};
