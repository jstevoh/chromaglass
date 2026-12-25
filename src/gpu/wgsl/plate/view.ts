/**
 * Display bindings, `view0` unpacking, oil and air meniscus geometry, and
 * particle / fine-window raw dye fold (PLAN 50e, moved verbatim from
 * `../plate.ts`).
 */

import { BUBBLE_OPTICS_WGSL } from '../bubbleOptics';
import { PHASE_VIEW_TOP } from '../standing';
import { INTERFACE_WGSL } from '../plateInterface';
import { BEAD_SHAPE_WGSL } from '../beadShape';
import { TRANSMIT_WGSL } from '../plateTransmit';
import { BUBBLE_SHAPE_WGSL } from '../bubbleShape';
import { FILM_DYE_WGSL } from '../filmDye';
import { DROP_LENS_WGSL } from '../dropLens';
import { VIEW_OPTICS } from '../platePolar';

/** The textures the display pass reads, in the order the harness binds them. */
export const DISPLAY_BINDINGS = /* wgsl */ `
@group(0) @binding(2) var layer0: texture_2d<f32>;
@group(0) @binding(3) var layer1: texture_2d<f32>;
@group(0) @binding(4) var derived0: texture_2d<f32>;
@group(0) @binding(5) var derived1: texture_2d<f32>;
@group(0) @binding(6) var vel0: texture_2d<f32>;
@group(0) @binding(7) var vel1: texture_2d<f32>;
@group(0) @binding(8) var grain0: texture_2d<f32>;
@group(0) @binding(9) var grain1: texture_2d<f32>;
@group(0) @binding(10) var film: texture_2d<f32>;
@group(0) @binding(11) var markTex: texture_2d<f32>;
@group(0) @binding(12) var beadTex: texture_2d<f32>;
@group(0) @binding(13) var parts0: texture_2d<f32>;
@group(0) @binding(14) var parts1: texture_2d<f32>;
/** The air field (H6): coverage in 0–1, where a bubble has pushed the dye out. */
@group(0) @binding(15) var air0: texture_2d<f32>;
@group(0) @binding(16) var air1: texture_2d<f32>;
@group(0) @binding(17) var view0: texture_2d<u32>;
@group(0) @binding(21) var<storage, read> oilDyeBuf: array<u32>;
`;

/** Reading view0, between its texels. Only with the display's own bindings. */
export const VIEW = /* wgsl */ `
// When the lens pass runs (PLAN 47d-2), specular highlights are routed into
// slot 2 (rgba16float, unclipped linear light + gap depth z) so PlateAperture
// applies the camera's aperture disc and six-blade diffraction star to every
// highlight instead of glitter alone. At 0 (every other draw) nothing moves.
override SPEC_OUT: f32 = 0.0;
var<private> specOut: vec4f = vec4f(0.0);
fn specAdd(rgb: vec3f, z: f32) {
  let p = max(rgb, vec3f(0.0));
  let l = max(p.r, max(p.g, p.b));
  if (l > 1e-5) {
    let prevL = max(specOut.r, max(specOut.g, specOut.b));
    let tot = prevL + l;
    specOut = vec4f(specOut.rgb + p, (specOut.a * prevL + clamp(z, 0.0, 1.0) * l) / max(tot, 1e-5));
  }
}
/*
  film: the clear film's share of the gap (PLAN §20b), 0 with none. The last
  word holds the gap in sixteen bits and BZ's activator (on a square-root
  scale) and the film in eight each: see packView in wgsl/fluid.ts.
*/
struct View { phase: f32, oil: f32, acid: f32, soap: f32, bz: f32, pr: f32, gap: f32, bzu: f32, film: f32 };
/*
  One texel decoded into two vec4s and the film, and the four mixed as
  vectors: the same mix on the same nine numbers as the array and loop it
  replaced, component for component. The array was a private array<f32, 9>
  per texel indexed by a loop counter, which the software GPU the lab and CI
  draw on (SwiftShader) builds as memory addressed per lane, in every one of
  the two dozen places viewAt is inlined into the whole display; after #1435's
  traced bubble (38h-18) the whole display grew past what SwiftShader can
  build and every check drawing it lost its device (PLAN 19ak-49).
*/
struct ViewTexel { lo: vec4f, hi: vec4f, film: f32 };
fn viewTexel(p: vec2i) -> ViewTexel {
  let d = vec2i(textureDimensions(view0)) - 1;
  let q = textureLoad(view0, clamp(p, vec2i(0), d), 0);
  let a = unpack2x16unorm(q.x); let b = unpack2x16unorm(q.y);
  let c = unpack2x16unorm(q.z); let e = unpack2x16unorm(q.w);
  let u = f32((q.w >> 16u) & 255u) / 255.0;
  return ViewTexel(vec4f(a, b), vec4f(c, e.x, u * u), f32(q.w >> 24u) / 255.0);
}
fn viewAt(uv: vec2f) -> View {
  let n = vec2f(textureDimensions(view0));
  let q = uv * n - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  let t00 = viewTexel(i); let t10 = viewTexel(i + vec2i(1, 0));
  let t01 = viewTexel(i + vec2i(0, 1)); let t11 = viewTexel(i + vec2i(1, 1));
  let lo = mix(mix(t00.lo, t10.lo, f.x), mix(t01.lo, t11.lo, f.x), f.y);
  let hi = mix(mix(t00.hi, t10.hi, f.x), mix(t01.hi, t11.hi, f.x), f.y);
  let film = mix(mix(t00.film, t10.film, f.x), mix(t01.film, t11.film, f.x), f.y);
  return View(lo.x * ${PHASE_VIEW_TOP}.0, lo.y, lo.z * 2.0 - 1.0, lo.w, hi.x, hi.y * 4.0, hi.z * 0.06, hi.w, film);
}
${INTERFACE_WGSL}

/*
  A drop of oil sitting on the plate is a lens, and what it shows depends on
  who is looking through it. The owner chose "both" (the "Drops, not rings"
  thread): the plate is drawn as a projector throws it, and the macro
  closeup as a camera sees it, because the two really do differ and the
  photographs that started this were all taken with a camera.

  **A camera looking through the drop** (the closeup, U.macroOn) sees what
  the macro photographs show:

  - **A small drop is a ball lens, and it turns the world over.** Its eye is
    past its focus, so it shows a small, upside-down picture of the plate
    round it: where a yellow and a blue meet beside the drop, the drop shows
    the blue on the yellow's side. That is what makes a cluster of droplets
    read as liquid rather than as dots.
  - **A big drop is a pancake**, flat on top once it is wider than the
    meniscus is tall, so its middle is a window onto what is under it, seen
    as it is. Only the curved band at its edge bends light, and it bends it
    hard: that band shows a sliver of the far side, flipped, the crescent of
    the wrong colour along one edge of every large drop in the pictures.

  So the sample under a point at radius r (0 centre, 1 rim) is pushed toward
  the centre and past it by an amount set by the surface's slope there. On
  a small drop the slope climbs from the middle, so the push grows with r
  and the whole drop is one inverted view. On a big one it is zero across
  the flat and climbs across the band.

  How far past a drop its view reaches is not a number of its own radii.
  The first version pushed by three radii, which gave every drop a view of
  the plate within a radius or two of itself, one colour, since the dye
  changes over a much larger distance than a bead is wide. The owner, on
  the macro photographs: "some of the bubbles have multiple background
  colors in them". A drop's view is set by what it looks through to, and
  that is the same for every drop, so each is a push of DROP_INVERT radii
  plus a fixed DROP_REACH of the plate: a big drop's crescent reaches a
  little past its far side, and a droplet a tenth its size shows, turned
  over, much the same stretch of plate the big one does, which is how a
  cluster of droplets in the photographs each carry the same small
  picture of the colours round them.

  **A projector focused on the plate** sees none of that, and the research
  (bubbles-and-drops.md in the project's shared files, item 1, with ray
  traces) says why. The projection lens is focused on the dye, not on
  anything through the drop, so nothing is turned over; and it takes in only
  the rays within its aperture. A ray crossing the drop's curved surface a
  fraction u of the way out is bent by about 2u(1 - n_water/n_oil), and once
  that is more than the aperture the lens never sees it: that part of the
  screen is black. So a projected drop is a bright middle out to
  u* = NA / (2 n_water |1 - n_water/n_oil|) of its curved part and black
  beyond it, with at most the slight upright magnification of a lens the
  dye sits just under: M = f/(f - d), about 1.2 for dye a radius under a
  ball of focal length 5.4 radii. Ryu, Zhang and Emeigh (2022) measured the
  black annulus of drops between plates and the same arithmetic gives their
  widths within a few per cent. That is the "dark ring round a bright
  point" of every projected show, thick on a droplet and a hair on a big
  pool; the thin line the camera view draws is only its outer edge.

  **What sets flat**, in both views, is the gap between the glasses, not a
  size of its own (item 3). A drop the glasses do not squeeze, one of
  radius under half the gap, is a sphere; gravity would flatten it only at
  the oil-water capillary length, several millimetres. A bigger drop is a
  disc as thick as the gap with a half-round edge of radius gap/2, so its
  curved band is gap/2 wide whatever its size, and a press (a smaller gap)
  flattens every drop at once and thins every rim, as it does in a dish.
  There is no attempt to join the view to the plate outside at the rim:
  real ones do not either, and the dark line at the contact (the shading,
  below) is where the jump goes.

  The bead mask's blue is a ramp 1 - d/R (d from the bead's centre, R its
  radius), times the bead's fade in red. Its gradient points at the centre
  with length 1/R, so from any point inside, the centre is (1 - h)/|grad h|
  away along it, which finds the drop's middle and its size without a list
  of beads.

  Returns the offset to add (plate uv), r, and R in plate uv (0 where the
  gradient is too flat to say, at a drop's very centre); r = -1 outside
  every drop.

  The mask comes in two shapes. The rings' is square. Once drops are asked for
  (beadDrops, PLAN.md batch 3) it is twice as wide, with each drop's colour
  in the right half, because this pass already binds sixteen sampled textures
  and that is WebGPU's default ceiling for one stage. The shape is read from
  the texture itself rather than from the setting, so a mask and the frame
  that reads it can never disagree about the layout: the setting moves on the
  frame it is changed, the mask only on the next frame the beads are drawn.
*/
const DROP_INVERT: f32 = 3.0;
const DROP_REACH: f32 = 0.06;
/** Radius of the biggest drop the field makes, plate uv: about eight cells of 192 (drops, 18/18, tops out near seven). */
const DROP_BIGGEST: f32 = 0.045;
/*
  The projector. A ray crossing a round surface u of the way out meets it at
  a slope u/sqrt(1 - u^2), and two refractions bend it by about
  2 (1 - n_water/n_oil) times that slope; the lens loses it once that times
  n_water is more than its numerical aperture. So the bright core ends where
  the slope reaches X = NA / (2 n_water (1 - n_water/n_oil)), at
  u* = X / sqrt(1 + X^2) of the curved part. (The research's table uses the
  small-angle form, u* = X, which is the same for a narrow core and says
  nothing near the edge, where a real meniscus always goes steep.)

  Which NA. The lens of an overhead projector alone takes in about 0.05 to
  0.1, which blacks out two thirds of every droplet: drawn that way the
  plate was a field of black doughnuts, and neither photograph of a real
  projected show has that (hairline edges on the pools, small drops as pale
  dots). The lamp is not a point: the condenser fills the lens from a
  spread of directions, so a ray bent less than that spread still gets in.
  The one measurement in the research, Ryu, Zhang and Emeigh's dark annuli
  of drops between plates, was matched by an effective NA of 0.30 to 0.35;
  0.25 sits between that and the bare lens. Oil 1.47 in water 1.333 then
  gives X = 1.0 and a core of 0.71: a droplet ringed in black over its outer
  three tenths round a bright middle, and a pool edged in a hair three
  tenths of half the gap wide.
*/
// DROP_NA and the indices: EDGE_LIGHT_WGSL (plateTransmit.ts), which the closeup reads first.
const DROP_X: f32 = DROP_NA / (2.0 * N_WATER * (1.0 - N_WATER / N_OIL));
const DROP_CORE: f32 = DROP_X / sqrt(1.0 + DROP_X * DROP_X);
/** The upright magnification a projected ball gives the dye just under it, M = f/(f - d) at d = R, f = 5.4R. */
const DROP_MAG: f32 = 1.23;
/*
  Half the gap at rest, as a radius in plate uv: the size at which a drop
  stops being a ball and starts being a pancake. Half of the real 2 mm rest
  gap on the 0.2 m plate (DISH_GAP_METRES / 2 / DISH_METRES = 0.005, matching
  airHalfGap in wgsl/bubbleOptics.ts; PLAN 38r-2). It was 0.016, half the old
  6 mm gap, which kept a three-cell bead (6.25 mm wide at 192) a ball. At
  0.005 (0.96 cells at 192) only droplets under a cell are balls, and the
  median and common beads touch both glasses as pancakes. The gap (0.03 in
  the solver's units at rest) scales it: a press to half the gap halves every
  meniscus.
*/
const DROP_HALF_GAP: f32 = 0.005;
/** Half the gap where the last dropLens call found a drop (it reads it only there). */
var<private> dropRho: f32 = DROP_HALF_GAP;
/** Half the gap at uv, in plate uv. */
fn dropHalfGap(uv: vec2f) -> f32 {
  let g = viewAt(uv).gap;
  return DROP_HALF_GAP * select(1.0, clamp(g / 0.03, 0.3, 3.0), g > 0.001);
}
/*
  The closeup camera's bubble wall still uses the old 6 mm half gap until
  PLAN 38h-18e moves both bubblesDrops.ts and bubbleShape.ts to airHalfGap
  together with airlens and closeupdepth.
*/
const CAM_BUBBLE_HALF_GAP: f32 = 0.016;
fn camBubbleHalfGap(uv: vec2f) -> f32 {
  let g = viewAt(uv).gap;
  return CAM_BUBBLE_HALF_GAP * select(1.0, clamp(g / 0.03, 0.3, 3.0), g > 0.001);
}
// The beads, read at the screen's resolution where a list is bound (38h-17).
${BEAD_SHAPE_WGSL}
/** How much of a drop of radius R (plate uv) is flat on top, for half the
    gap rho: none for a ball (R under rho), and all but its half-round edge,
    rho wide, for a pancake. */
fn dropFlat(R: f32, rho: f32) -> f32 {
  return clamp(1.0 - rho / max(R, 1e-5), 0.0, 0.95);
}
/** Where on its meniscus a point is: 0 on the flat top (or the middle of a
    small drop), 1 at the contact. */
fn dropBand(r: f32, R: f32, rho: f32) -> f32 {
  let f = dropFlat(R, rho);
  return clamp((r - f) / (1.0 - f), 0.0, 1.0);
}
${TRANSMIT_WGSL}
${BUBBLE_SHAPE_WGSL}
${BUBBLE_OPTICS_WGSL}
${FILM_DYE_WGSL}
${DROP_LENS_WGSL}
${VIEW_OPTICS}
`;

/*
  Dye carried by particles, folded into a layer (H1, docs/roadmap.md).

  **In the dye's own space, before the decode, and that is the whole point.**
  The first version folded after it and washed the plate out to a pale cyan,
  because what comes back from `decodeFluid` is
  `lt`, the light *transmitted* through the dye, and an opacity already put
  through `1 − exp(−thickness)`. A particle carries the opposite — a per
  channel *absorbance*, as the raw texture stores. Mixing the two is
  a category error, and it looks like one.

  So the fold happens on the raw sample. The splat holds the sum of every
  particle that landed on a texel: its carried spectrum times its weight in
  rgb, the weight alone in a. `acc.rgb / acc.a` is therefore the spectrum
  they carry, in the same encoded space `raw.rgb / raw.a` is in, because that
  is where it was read at birth. Multiplying it back by the local total gives
  an encoded rgb that decodes through the same Beer–Lambert path as anything
  else on the plate.

  Two things follow. The spectrum is pulled toward what the particles
  carry, which is the part that does not smear: a filament the grid has
  blurred away is still a line of particles holding the colour they were born
  with. And the total is modulated by how they have piled up, mean preserving
  — `cov − 1` is zero where coverage is what it should be — so the plate
  gains structure at the texel scale and no brightness. The modulation is gentle because `raw.a` is the *square root* of
  density (`decodeDensity` squares it), so a tenth here is a fifth of the
  density it stands for.

  Gated on weight, not the setting: an empty texel would divide by zero.
*/
export const PARTICLE_FOLD = /* wgsl */ `
fn foldRaw(raw: vec4f, pt: texture_2d<f32>, uv: vec2f) -> vec4f {
  if (raw.a <= 1e-5) { return raw; }
  let acc = textureSampleLevel(pt, samp, uv, 0.0);
  if (acc.a <= 1e-4) { return raw; }

  /*
    Spectrum and total, and they have to move together.

    decodeFluidRaw divides the channels by the total to get the absorbance
    spectrum, so raw.rgb and raw.a are a ratio and not two independent
    numbers. Scaling one without the other does not make the dye thicker, it
    changes what colour the dye is: scale the total up alone and every
    channel's share falls, which decodes to white; scale it down alone and
    they all rise, which decodes to black. Both were on the plate before this
    was written down — a macro closeup came out as a flat dark red field with
    the picture gone out of it.

    So the spectrum is taken first, mixed toward the particles' carried one,
    and written back multiplied by whatever the total ends up being.
  */
  let spectrum = raw.rgb / raw.a;
  let carried = acc.rgb / acc.a;
  let cov = clamp(acc.a / U.particleNorm, 0.0, 2.0);
  let k = U.particleMix * min(cov, 1.0);
  let total = max(0.0, raw.a * (1.0 + U.particles * (cov - 1.0) * 0.25));
  return vec4f(mix(spectrum, carried, k) * total, total);
}

/*
  The decode, with the particles in it, or in the closeup the front plate's
  fine dye detail, which takes their slot (fineWindow.ts). It fetches what
  decodeFluidDof would (bicubic and the gooey blur, or five defocus taps),
  folds or adds, and decodes. With neither it is decodeFluidDof. Lacing, the
  edge and the relief keep the plain decode: they ask about the dye's shape.
*/
fn decodeFluidParts(t: texture_2d<f32>, pt: texture_2d<f32>, fuv: vec2f, blurFluid: f32, useBlur: bool, dof: f32, layer: i32) -> vec4f {
  let fine = layer == 0 && U.fineWin.z > 0.0;
  let oilN = oilDyeBuf[u32(layer) * 2u + 1u];
  var extra = vec4f(0.0);
  if (U.particles > 0.001 || fine) {
    var raw: vec4f;
    let r = select(dof * 0.022 / (1.5 * U.camZoom), 0.0, dof < 0.02);
    if (r == 0.0) {
      raw = textureBicubic(t, fuv);
      if (useBlur) { raw.a = blurAlpha(t, fuv, blurFluid); }
    } else {
      raw = (tex2(t, fuv)
           + tex2(t, fuv + vec2f(r, 0.0)) + tex2(t, fuv - vec2f(r, 0.0))
           + tex2(t, fuv + vec2f(0.0, r)) + tex2(t, fuv - vec2f(0.0, r))) * 0.2;
    }
    // 50e-6c: the fold asks about the particles on its own line. Inside this
    // branch "not fine" already meant "particles on", so in the whole display
    // the else-if is the old else. It is written out so that the lean display
    // (displayLean.ts), which writes the particles test false for a look that
    // never sets them, can strip foldRaw: with the test only in the outer
    // "particles || fine" the closeup's fine dye kept the whole fold reachable.
    var folded = raw;
    if (fine) { folded = fineRaw(raw, pt, fuv, r); } else if (U.particles > 0.001) { folded = foldRaw(raw, pt, fuv); }
    if (oilN == 0u) { return decodeFluidRaw(folded); }
    extra = max(folded * folded * DENSITY_SCALE - raw * raw * DENSITY_SCALE, vec4f(0.0));
  } else if (oilN == 0u) {
    return decodeFluidDof(t, fuv, blurFluid, useBlur, dof);
  }
  return decodeFluidBodies(t, fuv, dof, layer, extra);
}

/*
  Refraction optics across plate liquid interfaces (PLAN 18e): hairline dark
  rims from light deflected outside the projector pupil (aperture loss). The
  Becke doublets under defocus are not here: they are the whole column's
  light traced to the wall, dye, oil and pour as one map (wallLight0,
  caustic.ts, PLAN 31s-2).

  Named shortcuts:
  1. The column's small-angle deflection θ = |∇OPL| · DISH_REST_GAP · logicalGrid is read
     from .z in oplPupilLoss (plateTransmit.ts, PLAN 18e-2), covering dye, oil, film, gap and
     poured species. A second term stood beside it until 18e-5, a deflection at a hue-gated
     two-dye boundary (PLAN 33a): two dyes in one liquid have no index step between them and no
     surface to slope, so it is gone (the comment where boundaryDiff was, above).
  2. (Boundary Contrast scaled the dye's index until 38u-10; it is defocusShadow's gain now.)
  3. Pupil overlap is approximated by a smoothstep with a 0.15 extinction floor (0.85 max loss),
     weighted by reliefK (Edge Relief × plateAmt) on the path slope.
  4. (The shadowgraph, once here and masked to the dye's edges, is defocusShadow's.)
  5. Layer 1 keeps a painted boundary line (edge1 * boundaryContrast * 1.6 from
     |∇density|, gated on fluid1.a > 0.03) alongside defocusShadow(derived1):
     with both dishes at Δz = 0 at default focus, aperture loss alone darkens edges and
     leaves the back plate's Screen/Multiply separation at 9.9 in npm run mixer (bar > 10,
     11.0 on main, 10.1 with the line), while applying that brightening to Layer 0 clips
     the 90th-percentile thin-dye rim in mixer's mid-grey contrast check (129.5 → 136.4
     without it, 130.9 → 134.7 with it). Tracked in PLAN 18e-1 (with 31a) to replace once
     the two dishes sit at separate heights in the projector's focal cone.
  6. The dye's index is tartrazine's measured dn/dc times each dye's absorbance (dyeDn, PLAN
     38u-10) times Dye Index Boost: at 1, real, a dye-only look's rims, in focus and out, are
     too faint to see, as a real dilute dye's are. One dn/dc and one wavelength: 38u-19.
     Poured liquids' indices are real (PLAN 18d-9): glycerine reads 1.4746 from the shelf, and
     npm run derive measures it.
  7. Clear pours (glycerine into water, no dye) and clear oil drops now deflect by |∇OPL| in
     oplPupilLoss (PLAN 18e-2), drawing their dark rim in focus as well as their Becke lines.
*/
`;
