/**
 * The forces on the flow: the poured liquids', the oils' tension, the current
 * under the plate, the turntable's swirl, vorticity confinement and the slosh.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { BILERP_N, HEAD, NOISE_WGSL, W } from './shared';
import { OPEN_RIM } from '../../../lib/turntable';
import { DISH_GAP_RANGE, DISH_GAP_FIELD_METRES, DISH_REST_GAP } from '../../../lib/turntable';
import { BOIL_PROPERTIES_WGSL } from '../lampBoil';
import { STIR_PSI } from './stir';

/*
  What drives the lasting current, as one function the two plates share (PLAN
  18a-4). The current is three body forces on the liquid, written as the speed
  each holds it to: the lamp's heat lifting a standing plate's warm liquid
  (Buoyancy), the dye's weight against the plate's mean down a rocked plate
  (the old plate's rock; a thin gap's is hsBody's), and the same weight drawn
  toward the dish's middle (Center Gravity), plus the boil's lift from water's
  real density (Kell 1975, PLAN 36e-2), which is added past the cap.

  On the old plate these are relaxed into the current's own field on the M
  grid by Damping, projected there by ten Jacobi sweeps, and laid over the
  flow (currentForces, then curDivergence, curPressure, curGradient). A thin
  gap takes them straight into forcesB, at its own cells, as the speed they
  drive at the rest gap: that is what the thin solve takes a push to be, and
  its own solve makes it conserve liquid with everything else, at the gap's
  drag. Between two glasses a body force is answered in the drag time 12ν/h²
  (milliseconds for water, under a second for the thickest oil), so the
  current's relaxation of seconds was a lag of its own on top of the real one,
  and its half-resolution grid came up into the flow through the bilinear as
  2×2 facets. Its steady state is what is kept: a relaxed c = c·d + f·(1 − d)
  settles on f, capped, and with the boil's lift b (1 − d) added a step it
  settles on f + b while under the cap and holds at the cap past it, which is
  cap(f + b).
*/
const CURRENT_DRIVE_WGSL = /* wgsl */ `
fn currentDrive(temp: f32, density: f32, uv: vec2f) -> vec2f {
  var f = S.up * (S.curBuoy * temp);
  let dd = tanh(clamp(density - S.meanD, -10.0, 10.0));
  f += S.rock * dd;
  let toC = vec2f(0.5) - uv;
  let r = length(toC);
  if (r > 1e-4) { f += (toC / r) * (S.curGrav * dd); }
  return f;
}
fn boilLift(rawTemp: f32) -> vec2f {
  if (S.curBuoy <= 0.0 || rawTemp <= 0.0) { return vec2f(0.0); }
  let dRho = max(0.0, waterDensity(T_AMBIENT) - waterDensity(T_AMBIENT + rawTemp));
  return S.up * (S.curBuoy * (dRho * BOIL_BUOY_PER_KG_M3));
}
`;

export const FORCE_KERNELS: Record<string, string> = {
  /*
    A poured soap thins the dye it lies on, once a step (stepLiquids,
    PLAN 15e-1, 15e-2). A.a.x is the step's real seconds (magnetSeconds), not
    the solver's Speed-scaled S.dt, so the bottle's rate is per second as the
    stand-in's was. It erases where a soap should push the dye out of its
    way; that is PLAN 15e-5's to replace.
  */
  soapThin: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var liquids0: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let soap = textureLoad(liquids0, p, 0).r;
  let soapMul = 1.0 - min(0.5, soap * soap * 0.22 * A.a.x * 60.0);
  textureStore(dst, p, capDye(textureLoad(dye, p, 0) * soapMul));
}`,

  liquidForces: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var liquids0: texture_2d<f32>;
@group(0) @binding(4) var liquids1: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba16float, write>;
fn polarAt(q: vec2i) -> f32 { let l = textureLoad(liquids1, q, 0); return l.r - l.b; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let v = textureLoad(vel, p, 0);
  let l0 = textureLoad(liquids0, p, 0);
  let l1 = textureLoad(liquids1, p, 0);
  
  let soap = l0.r;
  let body = l0.g;
  let repel = l0.b;
  let heavy = l0.a - l1.g;   // a heavy liquid's w, less a light one's lightness (addLiquidDrop)
  let polar = l1.r - l1.b;   // a polar bottle's polarity, less a nonpolar one's (addLiquidDrop, PLAN 15e-13)
  
  if (soap == 0.0 && body == 0.0 && repel == 0.0 && heavy == 0.0 && polar == 0.0) {
    textureStore(dst, p, safeVel(v));
    return;
  }
  
  var fx = 0.0;
  var fy = 0.0;
  let dt = A.b.w;
  let s = S.n;
  
  /*
    On a thin gap (A.a.y) only the drags stay here, acting on the flow the
    liquid already had: the soap's pull and the polar keeping-apart have no
    place between two glasses (no free surface for a Marangoni stress, and
    the oil's own tension is the mix's), and the heavy liquid's weight is a
    drive the thin solve reads after it keeps the flow (liquidDrive, PLAN
    15e-10).
  */
  let open = A.a.y == 0.0;
  if (soap > 0.0 && open) {
    let gx = (textureLoad(liquids0, p + vec2i(1, 0), 0).r - textureLoad(liquids0, p - vec2i(1, 0), 0).r) * 0.5;
    let gy = (textureLoad(liquids0, p + vec2i(0, 1), 0).r - textureLoad(liquids0, p - vec2i(0, 1), 0).r) * 0.5;
    fx -= gx * A.a.x * dt * s;
    fy -= gy * A.a.x * dt * s;
  }
  
  if (body > 0.0 && A.a.y == 0.0) {
    let k = min(0.9, body * A.a.z * dt);
    fx -= v.x * k;
    fy -= v.y * k;
  }
  
  if (heavy != 0.0 && open && (S.rock.x != 0.0 || S.rock.y != 0.0)) {
    fx += S.rock.x * heavy * A.a.w * dt * s;
    fy += S.rock.y * heavy * A.a.w * dt * s;
  }
  
  if (polar != 0.0 && open) {
    let dR = polarAt(p + vec2i(1, 0)) - polar;
    let dL = polarAt(p - vec2i(1, 0)) - polar;
    let dU = polarAt(p + vec2i(0, 1)) - polar;
    let dD = polarAt(p - vec2i(0, 1)) - polar;
    fx -= (dR * dR - dL * dL) * A.b.x * dt * s;
    fy -= (dU * dU - dD * dD) * A.b.x * dt * s;
  }
  
  if (repel > 0.0) {
    let gx = (textureLoad(liquids0, p + vec2i(1, 0), 0).b - textureLoad(liquids0, p - vec2i(1, 0), 0).b) * 0.5;
    let gy = (textureLoad(liquids0, p + vec2i(0, 1), 0).b - textureLoad(liquids0, p - vec2i(0, 1), 0).b) * 0.5;
    let g = sqrt(gx * gx + gy * gy);
    if (g > 1e-5) {
      let nx = -gx / g;
      let ny = -gy / g;
      let outF = v.x * nx + v.y * ny;
      if (outF > 0.0) {
        let k = min(0.9, repel * A.b.y * dt * 60.0);
        fx -= nx * outF * k;
        fy -= ny * outF * k;
      }
    }
  }
  
  let maxf = A.b.z;
  fx = clamp(fx, -maxf, maxf);
  fy = clamp(fy, -maxf, maxf);
  
  textureStore(dst, p, safeVel(vec4f(v.x + fx, v.y + fy, v.z, v.w)));
}`,

  /*
    A heavy liquid's weight down a rocked thin gap (PLAN 15e-10,
    driveLiquids). The liquids' fields carry w, the column's density over
    the water's less one (a heavy liquid's in liquids0.a, a light one's
    lightness in liquids1.g: addLiquidDrop says why), and a plate tipped by θ puts w ρ g sinθ on that
    column more than on the liquid round it. Laid after the thin gap keeps
    its flow ('thin gap keep') and before it keeps the body forces, it is
    read as every body force is there: the speed it drives the reference
    liquid to at the rest gap, which the solve then turns into the flow
    a weight between two glasses makes. The drop goes as its own viscosity
    lets it (the species field, in hsPrep's drag), the water goes round it
    (the pressure), and on balance nothing else moves.

    Where the mix holds oil this step's lift already weighs it (hsBody,
    OIL_LIFT): the same oil, laid by the same pour into both fields, would
    otherwise rise twice. So the weight here is the column's less the oil's
    share. `mixT` is the mix while the look has Oil Tension on, else 1×1
    and empty.

    A.a.xy is the drive per unit of w: LIQUID_FALL at the cover's gap,
    times Plate Rock's tilt and gain, in the flow's per-step speeds.
  */
  liquidDrive: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var liquids0: texture_2d<f32>;
@group(0) @binding(4) var liquids1: texture_2d<f32>;
@group(0) @binding(5) var mixT: texture_2d<f32>;
@group(0) @binding(6) var phase: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let v = textureLoad(vel, p, 0);
  let oil = clamp(textureLoad(mixT, min(p, vec2i(textureDimensions(mixT)) - 1), 0).r, 0.0, 1.0);
  let ph = clamp(textureLoad(phase, min(p, vec2i(textureDimensions(phase)) - 1), 0).r, 0.0, 1.0);
  let w = (textureLoad(liquids0, p, 0).a - textureLoad(liquids1, p, 0).g) * max(1.0 - oil - ph, 0.0);
  textureStore(dst, p, safeVel(vec4f(v.xy + A.a.xy * w, v.z, v.w)));
}`,

  /*
    Hold Apart's copy of the dye (PLAN 18d-6): the three bands blurred, for
    holdStress, below; forcesB says why the stress is not read from the dye
    itself. One pass of a five-tap binomial (1 4 6 4 1) along A.a.xy, which
    is its step in cells of the field it writes: run along x and along y a
    cell apart, then both again HOLD_APART_WIDER cells apart, which between
    them are a blur √(1 + WIDER²) of those cells wide (HOLD_APART_BLUR). The
    field is HOLD_APART_FINE cells to the logical cell, so its width on the
    plate does not go with the solver's grid, and the first pass reads the
    dye bilinearly, which at a cell's centre on a grid up to twice as fine
    is the mean of the cells under it and not a point of them.

    The textures are 32-bit (fields.ts ensureHoldApart), and that was
    measured: kept in the 16-bit format the solver's other fields use, the
    blurred dye came in steps of one in two thousand, the stress is the
    small difference of squares of its differences, and a straight edge at
    rest shook cell against cell at 5% of the speed of the flow that rounds
    a pool, however wide the edge was laid.

    On a thin gap only the taps inside the open rim count, and the weights
    are made up among them: past the rim the plate has no dye, and blurred
    in, that nothing reads as an edge all the way round the dish. Run only
    while the dial is up.
  */
  holdSoft: `${HEAD}${BILERP_N}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = f32(textureDimensions(dst).x);
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let uv = (vec2f(id.xy) + 0.5) / m;
  let n = f32(textureDimensions(src).x);
  let most = ${OPEN_RIM.toFixed(2)} - 1.5 / S.n;
  var binom = array<f32, 3>(6.0, 4.0, 1.0);
  var sum = vec3f(0.0);
  var weight = 0.0;
  for (var i = -2; i <= 2; i++) {
    let at = uv + A.a.xy * (f32(i) / m);
    if (S.thinGap > 0.5 && length(at - vec2f(0.5)) > most) { continue; }
    let w = binom[abs(i)];
    sum += w * bilerpN(src, at, n).rgb;
    weight += w;
  }
  textureStore(dst, vec2i(id.xy), vec4f(sum / max(weight, 1.0), 1.0));
}`,

  /*
    Hold Apart's stress (PLAN 18d-6; forcesB has the law): ∇·T over K in
    the cells of holdSoft's blurred dye, T = |∇ã|² I − ∇ã⊗∇ã summed over
    its three bands, for forcesB to scale and add.

    Both the gradient and the divergence are the nine-point differences
    whose first error is the same in every direction, (h²/6)∇(∇²·): a
    third of the weight on the row itself and a twelfth on each
    neighbouring row, [1 4 1]/12. The plain central difference's error is
    (h²/6)∂³/∂x³ along x and ∂³/∂y³ along y, which for a straight edge
    leaning across the grid do not add up to a vector across the edge: the
    gradient comes out turned a little, by an amount that changes sign
    through the edge, the tension with it, and what should be nothing is a
    shear along the edge, one way on one side and the other way on the
    other (the lab's leaning edge, one and a half times a rounding pool's
    flow even on the blurred dye). With the error isotropic the gradient
    of a straight edge is across it at any angle to the next order, and
    what is left falls fast with the blur's width in cells: 27% of the
    pool's flow at one cell, 9.5% at one and a half, and under 1% at the
    three or so the finer field and the second blur give it.

    Near a thin gap's open rim there is no stress: none in any cell whose
    stencil or whose blur (A.a.x cells of this field, and two of the
    grid's) touches the rim. Past the rim the plate keeps no dye (decayDye
    takes it off), so a cell that read out there read an edge that ends,
    and an edge that ends has its tension pulling on the end with nothing
    to hold it: a straight boundary across the whole dish drew a flow in
    from both its ends, 6.7% of the flow about a rounding pool after five
    seconds. Left out, the ring of cells at the rim holds an edge's end as
    a wall would.
  */
  holdStress: `${HEAD}
@group(0) @binding(2) var soft: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn softAt(p: vec2i, m: f32) -> vec3f { return textureLoad(soft, clampP(p, m), 0).rgb; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = f32(textureDimensions(dst).x);
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let p = vec2i(id.xy);
  let uv = (vec2f(id.xy) + 0.5) / m;
  if (S.thinGap > 0.5 && length(uv - vec2f(0.5)) + A.a.x / m + 2.0 / S.n >= ${OPEN_RIM.toFixed(2)}) {
    textureStore(dst, p, vec4f(0.0));
    return;
  }
  // The blurred dye two cells round, then T at the nine cells in the middle of them.
  var a: array<vec3f, 25>;
  for (var j = 0; j < 5; j++) { for (var i = 0; i < 5; i++) { a[i + j * 5] = softAt(p + vec2i(i - 2, j - 2), m); } }
  var txx: array<f32, 9>;
  var txy: array<f32, 9>;
  var tyy: array<f32, 9>;
  for (var j = 0; j < 3; j++) { for (var i = 0; i < 3; i++) {
    let c = (i + 1) + (j + 1) * 5;
    let gx = (4.0 * (a[c + 1] - a[c - 1]) + (a[c + 6] - a[c + 4]) + (a[c - 4] - a[c - 6])) / 12.0;
    let gy = (4.0 * (a[c + 5] - a[c - 5]) + (a[c + 6] - a[c - 4]) + (a[c + 4] - a[c - 6])) / 12.0;
    txx[i + j * 3] = dot(gy, gy);
    txy[i + j * 3] = -dot(gx, gy);
    tyy[i + j * 3] = dot(gx, gx);
  } }
  // ∂x and ∂y of each, the same nine-point way: index 4 is this cell, ±1 along x, ±3 along y.
  let dxXX = (4.0 * (txx[5] - txx[3]) + (txx[8] - txx[6]) + (txx[2] - txx[0])) / 12.0;
  let dyXY = (4.0 * (txy[7] - txy[1]) + (txy[8] - txy[2]) + (txy[6] - txy[0])) / 12.0;
  let dxXY = (4.0 * (txy[5] - txy[3]) + (txy[8] - txy[6]) + (txy[2] - txy[0])) / 12.0;
  let dyYY = (4.0 * (tyy[7] - tyy[1]) + (tyy[8] - tyy[2]) + (tyy[6] - tyy[0])) / 12.0;
  textureStore(dst, p, vec4f(dxXX + dyXY, dxXY + dyYY, 0.0, 1.0));
}`,

  // Everything the CPU applies after the projection, fused with addCurrent.
  forcesB: `${HEAD}${NOISE_WGSL}${STIR_PSI}${BILERP_N}${BOIL_PROPERTIES_WGSL}${CURRENT_DRIVE_WGSL}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var cur: texture_2d<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var sw: texture_2d<f32>;
@group(0) @binding(7) var holdT: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(9) var dstForced: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let uv = uvOf(id);
  var v = textureLoad(vel, q, 0);
  let dyeC = textureLoad(dye, q, 0);
  let thinRim = S.thinGap > 0.5;
  let d = dyeC.a;
  let p = uv * S.l;

  // Turbulence: the curl of stir.ts's ψ. On the thin gap, whose rim is open, it is the closed dish's instead (stirFlow, PLAN 18a-25).
  if (S.turbScale > 0.005 && A.a.x < 0.5) {
    let eps = 0.75;
    let cur = vec2f(stirPsi(p + vec2f(0.0, eps)) - stirPsi(p - vec2f(0.0, eps)),
                    stirPsi(p - vec2f(eps, 0.0)) - stirPsi(p + vec2f(eps, 0.0))) / (2.0 * eps);
    v = vec4f(v.xy + cur * (S.turbScale * (0.5 / 3.0)), v.z, v.w);
  }

  /*
    The music's eddies were here: a second curl of noise laid wherever there
    was colour, sized by mid and treble read straight off the analyser, with
    no cord and no control (PLAN 38u-5; the physics audit, 2026-11-13).
    Sound reaches the plate only through cords, so they are gone, and what
    they added is in the depth of each look's cord from the sound's mids
    onto Turbulence above (lib/stir.ts); npm run musicstir holds it.
  */

  /*
    Hold Apart (PLAN 18d-6): the stress an edge of composition carries.

    What was here: a push between unlike colours, −∇(|Δcolour|²) times the
    dye there, sized by Polarity and Blob Surface Tension together and on in
    every look. It stood for "two colours hold apart", and two dyes in the
    same water do not: they are one liquid, with no interface, and they mix
    (the dye's diffusion and the flow's folding, absorbance adding band by
    band). Nor was the push a tension. A gradient of anything is taken up by
    the pressure between two glasses, so along a straight boundary all it
    did was lean on it, the same along every row (\`npm run forces\` 6 held it
    to that), and what moved the plate was only where the amount of dye
    varied across it. A real tension does nothing at all to a straight
    boundary and rounds a curved one.

    So at the dial's 0, the real number and every look's default, there is
    no force here. Past it the dial scales the one stress a difference in
    composition does carry inside a single liquid, Korteweg's:

      T = K (|∇a|² I − ∇a⊗∇a),   f = ∇·T,

    summed over the dye's three bands of absorbance, which are its
    composition here. It is a tension along the edge and nothing across it:
    T's only entry on a straight edge is along the edge and constant along
    it, so f is zero there to the bit, with no pressure needed to make it
    so; round a pool it is the Laplace jump K∫|∇a|²dn times the curvature,
    toward the inside; and it falls as the edge blurs, which is how the
    real one relaxes. Written as the divergence of the stress (Lafaurie et
    al. 1994) and not as K∇²a∇a so that it sums to nothing over any patch:
    a tension moves no liquid on the whole.

    Worked out on a grid of its own (half a millimetre a cell, twice the
    logical one) from a blurred copy of the dye, by holdSoft and
    holdStress above, and only added here: holdT is ∇·T over K, in that
    grid's cells. Four things were measured wrong on the way to that, each
    by \`npm run forces\` 6. Taken from the dye's own cells, the tension
    went with the grid: an edge carries one over its width, and the width
    the grid holds is a few of its cells whatever their size, so the same
    dial laid three times the tension on a 768 grid as on a 256. Taken at
    a fixed reach but still from the dye, an edge a cell or two wide is
    too sharp to difference, and a straight boundary leaning across the
    grid, which a tension leaves alone, got a shear along it twice as fast
    as the flow that rounds a pool (202%). Blurred first but differenced
    the plain way, that shear was still one and a half times the pool's
    flow: a central difference's error leans toward the grid's axes, so on
    a leaning edge the gradient it gives is not quite across the edge, and
    the tension not quite along it. And blurred into a 16-bit texture, the
    blurred dye's own rounding shook every straight edge. holdSoft and
    holdStress say what each uses instead; the leaning edge's flow is now
    under 1% of the pool's.

    S.tension is K for this step and S.holdCap the most it may add
    (constants.ts, holdApartPull and HOLD_APART_CELLS).
  */
  if (S.tension > 0.0) {
    /*
      Between two glasses what is added is a speed: the gap's drag settles
      the liquid to it within the step (hsPrep). The old plate has no gap
      and no drag of that kind, and this pass comes after its projections,
      so the same number laid whole went straight into the flow that
      carries the dye: in the lab a pool of one colour in another lost 88%
      of its dye in five seconds, at the solver's top speed. Laid as the
      share Momentum takes off a step (1 − S.damping) it is tame there: the
      same pool keeps 99.6% and rounds from an aspect of 2.50 to 2.42 in
      those five seconds, against 1.99 between the glasses. Slower than
      the gap's, and PLAN 18d-6b is to lay it before that plate's
      projections with its other forces.
    */
    var hold = S.tension * bilerpN(holdT, uv, f32(textureDimensions(holdT).x)).xy * select(clamp(1.0 - S.damping, 0.0, 1.0), 1.0, thinRim);
    let hl = length(hold);
    if (hl > S.holdCap) { hold *= S.holdCap / hl; }
    v = vec4f(v.xy + hold, v.z, v.w);
  }

  /*
    There was a fingering push here, and it is gone on purpose.

    It pushed the dye along its own gradient by a slow noise, out where the
    noise was positive and back where it was negative, everywhere there was
    dye and a slope: a look's Polarity set how hard. Reported (Classic,
    2026-09-27): a grating over the dye, stripes three to eight cells across
    at every angle, and a quarter of an hour in, red dots in a lattice ten
    cells apart with labyrinths between them. Where the noise was negative
    the push was diffusion run backwards, which grows the shortest waves it
    can see fastest (the gradient was taken a logical cell either side, so
    waves of about four of those): a spinodal pattern in every pool, not
    fingers. \`npm run grating\` §5, Classic's own step on forty pools for ten
    seconds, the worst channel's share of variance in waves 2.6 to 16 texels
    across (the 512 grid the dye is drawn on), in parts of 10,000: 52 as
    laid, 107 without the push and 2518 with it; and the plate kept 97% of
    its dye without it and 41% with it (the advection's hold and cap threw
    away what the push piled up: the
    Finger's "adds none" reds, where the plate alone lost dye, so a stroke
    that stopped the loss read as adding it).

    Tried before taking it out, on the same plate in a first look (alpha
    only, waves 2.6 to 8 texels, where the push read 1895 against 32 without
    it): carried as a flux
    (keeps the dye, grows the pattern three times as fast), pushing only
    outward (still rippled: the push is kept in the velocity the next step
    carries on, so up a ripple's side and back is a wave), along the contours
    instead of across them (worse), and only at a pool's edge (clean at ten
    seconds; at thirty, a comb of teeth two to four cells across along every
    edge and holes drawn into pools, texture there five times the plate's own).

    None of those is the thing itself. Viscous fingering (Saffman-Taylor) is
    a thinner liquid driven into a thicker one through the thin gap between
    two glasses, whose drag is 12 mu / b^2: unstable where it displaces,
    steadied at short waves by the surface tension across the edge, which
    sets the fingers' width. Its fingers come from something driving the
    flow, a lift, a press, a pour, and a still plate grows none. This push
    had no driver but a noise and no width but the gradient's reach. PLAN §0
    has the model that does it properly: a viscosity per liquid, the gap's
    drag, and a pressure solve weighted by both. Until then the only fingers
    are the ones a lift draws (lib/squish.ts), which is a shortcut of its own
    and in the same plan item.
  */

  /*
    On a thin gap (A.a.x 1) three below are not here: each is taken as the
    force its phenomenon makes (PLAN 18a-2). Rain Drip and Updraft are the
    dye's weight and a draught's shear (hsBody); Glass Smear is the glass
    sliding, which drags the liquid toward its speed (hsPrep). Vibration
    stays a stir for now: as the glass ringing it is a change in the gap,
    and PLAN 18a-2 says why that waits for 18a-8.
  */
  let thin = A.a.x > 0.5;

  if (S.vibI > 0.0005 && d > 0.05) {
    let f = S.vibF * 0.5;
    let s = S.time * 20.0;
    v = vec4f(v.x + sin(p.x * f + s) * cos(p.y * f) * S.vibI,
              v.y + cos(p.x * f) * sin(p.y * f + s) * S.vibI, v.z, v.w);
  }

  if (!thin && S.drip > 0.01) {
    let streak = (snoise(vec2f(p.x * 0.15, p.y * 0.02 - S.time * 0.2)) + 1.0) * 0.5;
    v.y -= 0.5 * S.drip * (0.1 + streak * streak * 0.9);
    let s1 = 1.0 - max(0.0, streak);
    let friction = (0.5 + s1 * s1 * s1 * 20.0) * S.drip;
    v = vec4f(v.xy * exp(-friction * S.dt), v.z, v.w);
  }

  if (!thin && (S.smear.x != 0.0 || S.smear.y != 0.0) && d > 0.01) {
    v = vec4f(v.xy + S.smear * (snoise(p * 0.1) * 0.5 + 0.5), v.z, v.w);
  }

  if (!thin && S.air > 0.1 && d > 0.01) {
    let gx = snoise(vec2f(p.x * 0.05, p.y * 0.05 - S.time)) * S.air * 4.0 * S.dt;
    let gy = -S.air * 8.0 * S.dt + snoise(vec2f(p.y * 0.05, p.x * 0.05 + S.time)) * S.air * 4.0 * S.dt;
    v = vec4f(v.x + gx, v.y + gy, v.z, v.w);
  }

  let v0 = safeVel(v);
  /*
    The current: on the old plate its own field on the M grid; on a thin gap
    what drives it, here at this cell (CURRENT_DRIVE_WGSL says why). A.a.x is
    2 on a thin gap while the boil runs, whose lift is then water's own.
  */
  var c = vec2f(0.0);
  if (thin) {
    let rawTemp = textureLoad(vel, q, 0).z;
    let boiling = A.a.x > 1.5;
    c = currentDrive(select(clamp(rawTemp, 0.0, 50.0), 0.0, boiling), d, uv);
    if (boiling) { c += boilLift(rawTemp); }
    let s = length(c);
    if (s > S.maxCur) { c *= S.maxCur / s; }
    c = select(vec2f(0.0), c, finite2(c));
  } else {
    c = bilerpN(cur, uv, A.a.y).xy;     // the current is on the M grid
  }
  var flow = v0.xy + c;
  if (A.a.z > 0.0) {
    let h = max(textureLoad(sq, q, 0).r, 0.0005);
    let nominal = ${DISH_REST_GAP};
    let ratio = clamp((h * h) / (nominal * nominal), 0.04, 1.0);
    flow = flow * pow(ratio, A.a.z);
  }
  if (A.a.w != 0.0) {
    flow += bilerpN(sw, uv, A.a.y).xy * A.a.w;
  }
  let forced = safeVel(vec4f(flow, v0.z, v0.w));
  if (thin) {
    textureStore(dst, q, forced);
  } else {
    textureStore(dst, q, v0);
    textureStore(dstForced, q, forced);
  }
}`,

  // The lasting current, at half resolution: A.a.x is 1/M for its own grid.
  currentForces: `${HEAD}${BILERP_N}${BOIL_PROPERTIES_WGSL}${CURRENT_DRIVE_WGSL}
@group(0) @binding(2) var cur: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dye: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = A.a.y;                                  // this pass runs on the M grid
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let q = vec2i(id.xy);
  let uv = (vec2f(id.xy) + 0.5) / m;
  var c = textureLoad(cur, q, 0).xy;
  let rawTemp = bilerpN(vel, uv, S.n).z;
  let boiling = A.a.z > 0.0;
  let temp = select(clamp(rawTemp, 0.0, 50.0), 0.0, boiling);
  let f = currentDrive(temp, bilerpN(dye, uv, S.n).a, uv);
  c = c * S.curDamp + f * (1.0 - S.curDamp);
  let s = length(c);
  if (s > S.maxCur) { c *= S.maxCur / s; }
  /*
    While the boil model runs (A.a.z > 0), buoyancy comes from water's real
    density deficit Δρ = ρ(T_ambient) − ρ(T) (Kell 1975, PLAN §18f and §36e-2),
    converted from kg/m³ to the current's per-kelvin Darcy rise units via
    BOIL_BUOY_PER_KG_M3 = 1 / |dρ/dT(T_ambient)| and added uncapped by maxCur
    after the non-thermal current is capped. At Heat = 0, today's exact lines
    above run byte for byte.
  */
  if (boiling) { c += boilLift(rawTemp) * (1.0 - S.curDamp); }
  textureStore(dst, q, select(vec4f(0.0), vec4f(c, 0.0, 0.0), finite2(c)));
}`,

  // The flow the dye rides: the main field plus the current, sampled up from M.
  /*
    The flow the dye rides — and the plate's depth, which scales it (F).

    This builds velForced, the field the dye, the second phase, the grain and
    the particles are all carried through. The depth belongs here and nowhere
    else, and the two places it was tried first say why.

    A drag on the stored velocity in decayVel does nothing at all. Measured:
    halving every velocity every single step changed the plate's mean speed by
    less than a percent. The forcing re-saturates the speed clamp each step —
    MAX_SPEED is 0.002 and the field sits near it — so the magnitude is set by
    the clamp rather than by any balance of forces, and a pointwise multiply
    in front of that clamp is erased before anything reads it.

    Adding a velocity down the depth gradient was never tried, and it is not
    being claimed here that it fails — only that §H spent seven findings
    establishing that a smooth localised field is mostly a gradient and the
    projection exists to remove gradients, which is reason enough not to spend
    an eighth.

    What is left is the transport itself. Darcy in a thin film is
    u = -(h^2/12mu) grad p, so the depth is a mobility on the flow, and a
    mobility is a multiply on the displacement a cell is carried by. Nothing
    downstream can take it back, because there is no downstream: this *is*
    what carries the liquid.

    Fused into `forcesB` above (previously `addCurrent`).
    A.a.z is the exponent, so zero is exactly one — off, bit for bit, and the
    plate is the plate it was. One is the physical h^2. Above one exaggerates
    it, which is what a dial on a light-show desk is for.
  */

  /*
    The spun dish, in the frame that turns with its liquid (PLAN.md §22,
    lib/turntable.ts, which says why the picture turns with the liquid and
    not the glass). On the current's grid; its projection is the current's
    own three passes on its own textures.

    What is simulated. The liquid is a layer between two glasses that turn
    together. Depth-averaged, the flow between two plates is plane Poiseuille
    flow, and the walls hold it back with a drag 12ν/h² per unit mass (the
    Hele-Shaw drag PLAN §18a builds the whole solver on). So relative to the
    dish, the liquid's velocity decays at k = 12ν/h², here and now: h is this
    cell's gap (the squeeze film: the dome, and every press), ν its liquid's
    (the look's, and the oil where there is oil, mixed as viscosities mix,
    ln ν = x ln ν_oil + (1 − x) ln ν).

    The frame turns at ω_l, the liquid's bulk, which follows the dish with
    the drag time at the rest gap, 1/k0 (A.a.y is k0). In that frame the dish
    turns at A = Ω − ω_l (A.a.x), and the liquid here is dragged toward the
    dish's velocity A ẑ×r and pushed back by the frame's own acceleration,
    −ω̇_l ẑ×r = −A k0 ẑ×r. So its velocity w in this frame obeys

        dw/dt = A (k − k0) ẑ×r − k w + f_c − ∇p.

    Where the cell is the bulk (k = k0) nothing drives it and w stays zero:
    the whole picture turns, lagging the glass by the drag time, and that is
    all. Where the glass is closer (a press, the tight part of a dome) or the
    liquid thicker (oil), k > k0 and the liquid there is carried ahead with
    the dish; where the gap opens up it falls behind. That difference is the
    swirl, and it is what winds the colour into spirals.

    The centrifuge, f_c. In the turning frame everything feels ω_l² r
    outward. Acting on a density ρ(1 + β) that is a body force β ω² r, and
    written as β ω² ∇(r²/2) = ∇(β ω² r²/2) − (ω² r²/2) ∇β, its first part is
    a gradient, a pressure that moves nothing, and the second is what moves
    the liquid: −(ω² r²/2) ∇β, at the edges between liquids, heavy outward
    and light inward. Written that way on purpose: the current's projection
    is ten Jacobi sweeps, which clear a local divergence but leave most of a
    plate-wide gradient standing, and a force that is mostly gradient would
    have been kept by it as a flow that is not there. (A.a.z is ω_l².)

    Coriolis, −2ω ẑ×w, is not here, and the omission is the physics: for a
    flow without divergence ẑ×w is itself a gradient (ẑ×∇⊥ψ = −∇ψ), so the
    pressure takes all of it. Added as a force it would be deleted by an
    exact projection and kept in part by ten sweeps, which is a flow that is
    not there. (In a gap of varying depth hw, not w, is what has no
    divergence, and a sliver of the Coriolis force survives; PLAN §22 has it.)

    Integrated exactly over the step for a force held through it:
    w = a/k + (w − a/k) e^(−k dt), which is stable for any k, down to the
    glycerine's millisecond. dt is A.a.w, real seconds. Units are plate
    widths and seconds throughout; the gap is turned into metres
    (DISH_GAP_FIELD_METRES, metres per unit of the gap field) only where it
    meets the viscosity.
  */
  spinSwirl: `${HEAD}${BILERP_N}
@group(0) @binding(2) var sw: texture_2d<f32>;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var mixT: texture_2d<f32>;
@group(0) @binding(6) var ph: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<rgba16float, write>;
// Oil: its share of a cell, from the mix where a look has one (1×1 blank otherwise).
fn oilAt(uv: vec2f) -> f32 { return clamp(bilerpN(mixT, uv, f32(textureDimensions(mixT).x)).r, 0.0, 1.0); }
/*
  Δρ/ρ here. Linear in the dye's density gap above the plate's mean (Boussinesq,
  PLAN 22r / 18m-3: the mean is constant across the plate so its gradient is
  zero, and taking it off keeps weightAt centred near zero), times the dye's
  contrast (A.b.z); the oil lighter (A.b.w); the ferrofluid heavier, a fixed
  property of the liquid (lib/turntable.ts).
*/
fn weightAt(uv: vec2f) -> f32 {
  let d = bilerpN(dye, uv, S.n).a - S.meanD;
  let f = clamp(bilerpN(ph, uv, f32(textureDimensions(ph).x)).r, 0.0, 1.0);
  let tC = clamp(log(max(A.b.x, 1e-6) / 1e-6) / 6.907755, 0.0, 1.0);
  let rhoC = 1000.0 + 261.0 * pow(tC, 0.6);
  let ferroW = (1210.0 - rhoC) / rhoC;
  return A.b.z * d - A.b.w * oilAt(uv) + ferroW * f;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = f32(textureDimensions(dst).x);
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let q = vec2i(id.xy);
  let uv = (vec2f(id.xy) + 0.5) / m;
  let d = uv - vec2f(0.5);
  // The way round a positive speed turns, in the solver's uv: the picture's
  // angle grows this way (uvToFluid in wgsl/plate.ts).
  let turn = vec2f(-d.y, d.x);
  let h = clamp(bilerpN(sq, uv, S.n).r, ${DISH_GAP_RANGE[0]}, ${DISH_GAP_RANGE[1]}) * ${DISH_GAP_FIELD_METRES};
  let nu = exp(mix(log(A.b.x), log(A.b.y), oilAt(uv)));
  let k = 12.0 * nu / (h * h);
  var a = A.a.x * (k - A.a.y) * turn;
  if (A.a.z > 0.0) {
    let e = 1.0 / m;
    let g = vec2f(weightAt(uv + vec2f(e, 0.0)) - weightAt(uv - vec2f(e, 0.0)),
                  weightAt(uv + vec2f(0.0, e)) - weightAt(uv - vec2f(0.0, e))) / (2.0 * e);
    a -= 0.5 * A.a.z * dot(d, d) * g;
  }
  /*
    A thin gap (A.a.w below zero) takes the drive itself, as the speed it
    would hold the liquid to at the rest gap: its own solve brings the liquid
    toward that at k0 and drags it with the local 12ν/h², which lands on a/k,
    the same steady swirl, with the lag its own (fluid.ts, the swirl stage).
  */
  if (A.a.w < 0.0) {
    textureStore(dst, q, safeVel(vec4f(a / A.a.y, 0.0, 0.0)));
    return;
  }
  let still = a / k;
  let w = still + (textureLoad(sw, q, 0).xy - still) * exp(-k * A.a.w);
  textureStore(dst, q, safeVel(vec4f(w, 0.0, 0.0)));
}`,

  // The current's own divergence and projection, on the M grid.
  curDivergence: `${HEAD}
@group(0) @binding(2) var cur: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
fn velGM(p: vec2i, m: f32) -> vec2f {
  var v = textureLoad(cur, clampP(p, m), 0).xy;
  if (p.x < 0 || p.x > i32(m) - 1) { v.x = -v.x; }
  if (p.y < 0 || p.y > i32(m) - 1) { v.y = -v.y; }
  return v;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = A.a.y;
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let p = vec2i(id.xy);
  let dx = velGM(p + vec2i(1, 0), m).x - velGM(p - vec2i(1, 0), m).x;
  let dy = velGM(p + vec2i(0, 1), m).y - velGM(p - vec2i(0, 1), m).y;
  let divVal = -0.5 * (dx + dy) / m;
  textureStore(dst, p, select(vec4f(0.0), vec4f(divVal, 0.0, 0.0, 0.0), finite1(divVal)));
}`,

  curPressure: `${HEAD}
@group(0) @binding(2) var pr: texture_2d<f32>;
@group(0) @binding(3) var dv: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = A.a.y;
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let p = vec2i(id.xy);
  let s = textureLoad(pr, clampP(p - vec2i(1, 0), m), 0).r + textureLoad(pr, clampP(p + vec2i(1, 0), m), 0).r
        + textureLoad(pr, clampP(p - vec2i(0, 1), m), 0).r + textureLoad(pr, clampP(p + vec2i(0, 1), m), 0).r;
  let prVal = (textureLoad(dv, p, 0).r + s) * 0.25;
  textureStore(dst, p, select(vec4f(0.0), vec4f(prVal, 0.0, 0.0, 0.0), finite1(prVal)));
}`,

  curGradient: `${HEAD}
@group(0) @binding(2) var cur: texture_2d<f32>;
@group(0) @binding(3) var pr: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = A.a.y;
  if (id.x >= u32(m) || id.y >= u32(m)) { return; }
  let p = vec2i(id.xy);
  let v = textureLoad(cur, p, 0);
  let gx = textureLoad(pr, clampP(p + vec2i(1, 0), m), 0).r - textureLoad(pr, clampP(p - vec2i(1, 0), m), 0).r;
  let gy = textureLoad(pr, clampP(p + vec2i(0, 1), m), 0).r - textureLoad(pr, clampP(p - vec2i(0, 1), m), 0).r;
  let out = vec4f(v.xy - 0.5 * vec2f(gx, gy) * m, v.z, v.w);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  // Interface sharpening: anti-diffusion with a clamp (see the GLSL for why).
  // ─── The liquids' own physics and chemistry (docs/physics-plan.md) ───
  /*
    Vorticity confinement (Fedkiw, Stam & Jensen 2001), as a look option.

    Every grid solver loses small swirls to its own numerical smoothing, and
    this puts back a force along ∇|ω| × ω that spins up what is left of each
    eddy. It is not physics a thin film has: a liquid between two glasses is
    heavily damped. It is the swirl a projected show is loved for, so it is a
    dial, off by default. Two passes: the curl, then the push.
  */
  curl: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let w = (textureLoad(vel, clampP(p + vec2i(1, 0), n), 0).y - textureLoad(vel, clampP(p - vec2i(1, 0), n), 0).y)
        - (textureLoad(vel, clampP(p + vec2i(0, 1), n), 0).x - textureLoad(vel, clampP(p - vec2i(0, 1), n), 0).x);
  textureStore(dst, p, vec4f(0.5 * w, 0.0, 0.0, 0.0));
}`,

  // A.a.x = how hard, per step.
  confine: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var cw: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
fn wa(p: vec2i, n: f32) -> f32 { return abs(textureLoad(cw, clampP(p, n), 0).r); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let v = textureLoad(vel, p, 0);
  let g = vec2f(wa(p + vec2i(1, 0), n) - wa(p - vec2i(1, 0), n), wa(p + vec2i(0, 1), n) - wa(p - vec2i(0, 1), n));
  let gl = length(g);
  var f = vec2f(0.0);
  if (gl > 1e-6) {
    let nn = g / gl;
    let w = textureLoad(cw, p, 0).r;
    f = vec2f(nn.y * w, -nn.x * w) * A.a.x;
  }
  textureStore(dst, p, safeVel(vec4f(v.xy + f, v.z, v.w)));
}`,

  /*
    The slosh (PLAN 18a-13) laid over the flow the dye rides.

    `scaleDye`'s copy of the thin gap's velocity, plus the dish's own: a
    64 by 64 grid of velocities in plate widths a second (the GPU dish's
    flow, gpu/slosh.ts) read by uv, bilinear, and turned into this solver's own
    unit by the scale in A.a.w (the step's seconds over the step's
    displacement, as the swirl's is). It is added here, after the solve and
    before the dye rides it, and not as a force in front of it, because the
    gap's drag would take it straight out again: the drag is 12ν/h² on a flow
    with no inertia, and a wave that keeps going after the push stopped is
    just the inertia the gap does not have. So the dish keeps the inertia and
    the gap keeps the rim and the liquid's conservation.
  */
  addSlosh: `${HEAD}
${BILERP_N}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var slosh: texture_2d<f32>;
@group(0) @binding(4) var mixT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let v = textureLoad(src, vec2i(id.xy), 0);
  // The dish's two layers (lib/slosh.ts): the water's flow in xy, the oil's in zw. Where the plate holds oil (the mix's
  // red, A.a.y on), that share of the cell rides the oil's: an oil body slides over the water as the raft it is.
  let f = bilerpN(slosh, uvOf(id), A.a.z);
  let c = select(0.0, clamp(textureLoad(mixT, vec2i(id.xy), 0).r, 0.0, 1.0), A.a.y > 0.5);
  let s = mix(f.xy, f.zw, c) * A.a.w;
  textureStore(dst, vec2i(id.xy), vec4f(v.xy + s, v.zw));
}`,

  /*
    The Faraday waves' VKM streaming mean flow (zu, m/s on FARADAY_N²) added to
    the solver's velocity inside the circular dish rim OPEN_RIM, scaled to the
    solver's velocity units by A.a.w (seconds / (disp * PLATE_METRES)).
  */
  addFaraday: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(4) var<storage, read> zu: array<vec2f>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let v = textureLoad(src, q, 0);
  let uv = uvOf(id);
  if (length(uv - 0.5) >= ${OPEN_RIM.toFixed(4)}) {
    textureStore(dst, q, v);
    return;
  }
  let nf = i32(A.a.x);
  let p = clamp(uv * A.a.x - 0.5, vec2f(0.0), vec2f(A.a.x - 1.0));
  let i = vec2i(floor(p));
  let f = p - floor(p);
  let hi = min(i + 1, vec2i(nf - 1));
  let a = zu[u32(i.y * nf + i.x)];
  let b = zu[u32(i.y * nf + hi.x)];
  let c = zu[u32(hi.y * nf + i.x)];
  let d = zu[u32(hi.y * nf + hi.x)];
  let u = mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * A.a.w;
  textureStore(dst, q, safeVel(vec4f(v.xy + u, v.z, v.w)));
}`,
};
