/**
 * An air pocket's light on the projected plate (PLAN 38h-18): the WGSL twin
 * of `src/lib/bubbleOptics.ts`, where the physics, the report that led to it
 * and its named shortcuts are written out. Built into the plate after
 * `DARK_FIELD_WGSL` (darkLight) and `lampField` (pupilPass), and called from
 * the bubble block (`plate/bubblesDrops.ts`), which averages it over the
 * pixel's footprint across the rim.
 *
 * Why a trace and not a band. The bubble was the plate under it, and 0.1 of
 * that past a fixed point of the meniscus (AIR_CORE): two levels, and on the
 * dye-as-light ground both black. The same three facts that set where that
 * point was (the index, the meniscus's tilt, the lens's aperture) say what
 * every other point of the meniscus sends to the lens too: how much of the
 * lamp gets back through the pocket and how far off the aperture it lands,
 * and how much is reflected and trapped in the liquid layer, where, traced
 * back from the lens, it looks along the layer through the liquid's own
 * colour. Each channel at water's own index there, so the band's inner edge
 * keeps the faint colour a real one has (blue bent most).
 */
import {
  AIR_RING_ON_DYE, BUBBLE_BULB_FILL, BUBBLE_NA, DYE_ALBEDO, GUIDE_GAPS, LAMP_BULB_W, LAMP_STRAY_FILL, LAMP_STRAY_W,
  LAMP_WHOLE, N_OIL_RGB, N_WATER_RGB,
} from '../../lib/bubbleOptics';
import { DISH_GAP_FIELD_UV, DISH_REST_GAP } from '../../lib/turntable';
import { DARK_EXPOSURE, RING_IN, RING_MID, RING_OUT } from './plateDarkField';

const f = (v: number) => v.toFixed(6);

/**
 * The lamp as a bent ray finds it, on its own, for a module that holds the
 * lamp's pupil (LAMP_FIELD_WGSL) but not the bubbles: the satellites' splat
 * (PLAN 38h-16m). The plate's shader gets it inside BUBBLE_OPTICS_WGSL.
 */
export const LAMP_PASS_WGSL = /* wgsl */ `
/*
  The lamp a ray bent d aperture radii off the axis finds: the bulb's image
  and the condenser's stray glow round it, each by the pupil overlap, 1 on a
  level plate. lib lampPass, where the glow is written out (PLAN 38h-16j): a
  share of the light, not a displayed value.
*/
fn lampPass(d: vec3f) -> vec3f {
  return ${f(LAMP_BULB_W)} * pupilPass(d, vec3f(${f(BUBBLE_BULB_FILL)}))
    + ${f(LAMP_STRAY_W)} * pupilPass(d, vec3f(${f(LAMP_STRAY_FILL)}));
}
`;

export const BUBBLE_OPTICS_WGSL = /* wgsl */ `
/*
  Half the gap at uv, in plate uv: the radius of a pocket's meniscus, the
  size below which a pocket is a ball. The real gap (DISH_GAP_METRES, 2 mm at
  rest, 0.005 of the plate), for the projector and the closeup's camera
  alike (PLAN 38h-18e). The camera's was 0.016, the old 6 mm gap: a pocket of
  air ten cells across on the 384 grid was drawn a ball, its whole radius one
  soft gradient, where a real one is a flat window with a wall a millimetre
  wide.
*/
fn airHalfGap(uv: vec2f) -> f32 {
  let g = viewAt(uv).gap;
  return 0.5 * ${f(DISH_GAP_FIELD_UV)} * select(${f(DISH_REST_GAP)}, g, g > 0.001);
}
const N_WATER_RGB: vec3f = vec3f(${N_WATER_RGB.map(f).join(', ')});
const N_OIL_RGB: vec3f = vec3f(${N_OIL_RGB.map(f).join(', ')});
const GUIDE_GAPS: f32 = ${f(GUIDE_GAPS)};
/** How much of the dark-field ring a pocket's wall catches on the dye-as-light ground (see bubbleLight). */
const AIR_RING_ON_DYE: f32 = ${f(AIR_RING_ON_DYE)};
/** Oil share (0..1) at the current bubble's rim, read from view0 before calling bubbleLight (PLAN 38h-18b). */
var<private> bubbleOil: f32 = 0.0;
/** Colourless haze (milk) optical depth across one gap at the current bubble's rim (PLAN 38h-16q). */
var<private> bubbleHaze: f32 = 0.0;
/*
  The bulb's light where it lands once the lens is focused past the liquid
  (PLAN 38h-16ap, wgsl/bubbleCaustic.ts), set by the caller before bubbleLight:
  the light as a share of the lamp's, how much of the layer's dye it crossed,
  and how far to take it, 0 the picture in focus. A module variable, as the
  oil share above is, so the laws that call bubbleLight still read it as it was.
*/
var<private> bubbleLanded: vec3f = vec3f(0.0);
/*
  What one whole gap of the liquid that landed light crossed lets through
  (PLAN 38h-16cw). Not the liquid on this pixel's line: at the opening dial the
  light has come two millimetres sideways by the time it lands, more than the
  whole of a small bubble, so where two dyes met under one its light was
  tinted by whichever the pixel happened to stand on.
*/
var<private> landedThr: vec3f = vec3f(1.0);
/** The share of the bulb's light that reaches this point past the bubble, through the liquid round it (wgsl/bubbleShade.ts, 38h-16cu). */
var<private> bubbleSpill: vec3f = vec3f(0.0);
fn bubbleIndex(oil: f32) -> vec3f {
  return mix(N_WATER_RGB, N_OIL_RGB, clamp(oil, 0.0, 1.0));
}
${LAMP_PASS_WGSL}
/*
  The lamp light the liquid layer carries, as a ray trapped in it sees it
  (lib layerLight, where the balance is written out and its one outside
  number, DYE_ALBEDO, is sourced; PLAN 38h-16l). x is what the dye takes from
  the lamp's beam across one gap (its optical depth, per channel), haze any
  colourless scatter's. A suspended pigment scatters broadly in proportion to
  its particle amount (mean extinction across the three lamp lines, 1/3 each,
  times DYE_ALBEDO 0.16 from Di Ninni et al. 2010), capped per channel at its
  own extinction (1.0, energy conservation: single-scattering albedo <= 1;
  PLAN 38h-16n, pigment half). On grey dye that reduces to DYE_ALBEDO * dye.
  The share of scattered light running flatter than the critical angle,
  sqrt(1 - 1/n²), is caught between the glass faces and runs along the layer
  until the dye absorbs it or it meets another surface (1/GUIDE_GAPS per
  gap). What the lens's aperture takes of that carried light, against what
  it takes of the lamp on a level plate, is the number in front: a share of
  the light, like lampPass. Nothing in clear liquid, where nothing scatters.
*/
const DYE_ALBEDO: f32 = ${f(DYE_ALBEDO)};
fn dyeScatter(x: vec3f) -> vec3f {
  let dye = max(x, vec3f(0.0));
  let s = DYE_ALBEDO * dot(dye, vec3f(1.0 / 3.0));
  return min(vec3f(s), dye);
}
/*
  Light scattered into the guide outward along the layer from the current
  bubble's rim (PLAN 38h-16o), replacing the level layer's w * mean inside
  layerLight while non-negative. Negative asks for the level layer itself,
  so dyeVeil (called before the bubbles block) and any caller outside the
  projector loop still evaluate the uniform steady state.
*/
var<private> guideMet: vec3f = vec3f(-1.0);
/*
  Lamp light reflected into the liquid guide by another pocket's meniscus wall
  (PLAN 38h-16p, 38h-16p-2), added in linear light after layerLight * layerSrc
  in bubbleLight so wallGuideLight can carry each lamp's own angular cone
  (LAMP_WHOLE * lampPass under bright field, darkLight's two-zone ring under
  Dark Field) without multiplying the ring's irradiance in a second time. Zero
  outside the projector loop so dyeVeil and isolated bubbles stay unchanged.
*/
var<private> guideWalls: vec3f = vec3f(0.0);
/*
  The share of the lamp's light a trapped guide ray (s = 0.80, the centre of
  the trapped band) picks up from hitting another pocket's half-round meniscus
  wall at horizontal incidence cosine cosB in liquid of index n (PLAN 38h-16p).

  Most of the light (~99.6%) does not refract directly into the neighbour's
  air pocket: it reflects off the lower half of the neighbour's curved wall
  (Fresnel R, total past the critical angle), turns steeply downward, crosses
  the bottom glass (1 - R_glass) and meets the lamp cone. Averaged uniformly
  over the ray's arrival height z in [0, 1] and vertical direction (up or
  down), integrated over the in-plane angle chord inside the lamp cone
  (rMax = NA * (LAMP_STRAY_FILL + 1) under bright field, NA * (RING_OUT + 1)
  when Dark Field is fully on) with the exact half-round wall Jacobian
  dz = 0.25 * sp / (n * inPlane) * du and 4 midpoint taps. Returns zero when
  the conserved lateral sine n * sinTh * sinB misses rMax.

  Under Dark Field (PLAN 38h-16p-2), the lamp is the ring condenser's two
  zones (RING_IN..RING_MID and RING_MID..RING_OUT, each with its own gel,
  U.ringInner and U.ringOuter, exposed by DARK_EXPOSURE through darkLight),
  evaluated per colour channel inside the chord integral so each zone keeps
  its own slanted cone and width. Scaling the bulb's arc by the ring's total
  share gave the right sum on the bulb's narrow cone (0.053 radians off
  straight ahead instead of 0.108, brightest straight ahead instead of beside
  it, and identical widths for red inner and blue outer gels). Standalone
  U.darkField > 0.001 lets displayLean.ts fold the ring branch out when Dark
  Field is off, leaving bright-field looks unchanged.
*/
fn wallGuideLight(cosB: f32, n: vec3f) -> vec3f {
  let cb = clamp(cosB, 0.0, 1.0);
  let s = 0.80;
  let c = 0.60;
  let sinTh = 2.0 * s * c;
  let cosThAbs = abs(2.0 * c * c - 1.0);
  let sinLat = sinTh * sqrt(max(0.0, 1.0 - cb * cb));
  let sinLatAir = n * sinLat;
  var rMax = ${(BUBBLE_NA * (LAMP_STRAY_FILL + 1)).toFixed(6)};
  if (U.darkField > 0.001) {
    let dfOnW = clamp(U.darkField, 0.0, 1.0);
    rMax = select(${(BUBBLE_NA * Math.max(LAMP_STRAY_FILL + 1, RING_OUT + 1)).toFixed(6)}, ${(BUBBLE_NA * (RING_OUT + 1)).toFixed(6)}, dfOnW >= 0.999);
  }
  if (all(sinLatAir >= vec3f(rMax))) { return vec3f(0.0); }
  let uMax = min(
    sqrt(max(vec3f(0.0), vec3f(rMax * rMax) - sinLatAir * sinLatAir)),
    sqrt(max(vec3f(0.0), vec3f(1.0) - sinLatAir * sinLatAir))
  );
  let inPlane = sqrt(max(1e-4, 1.0 - sinLat * sinLat));
  let du = 0.25 * uMax;
  var intU = vec3f(0.0);
  for (var k = 0; k < 4; k++) {
    let u = (f32(k) + 0.5) * du;
    let sinAir = sqrt(sinLatAir * sinLatAir + u * u);
    let siG = min(sinAir / n, vec3f(1.0));
    let ciG = sqrt(max(vec3f(0.0), vec3f(1.0) - siG * siG));
    let coG = sqrt(max(vec3f(0.0), vec3f(1.0) - sinAir * sinAir));
    let rsG = (n * ciG - coG) / max(n * ciG + coG, vec3f(1e-6));
    let rpG = (ciG - n * coG) / max(ciG + n * coG, vec3f(1e-6));
    let Tgl = select(vec3f(0.0), vec3f(1.0) - 0.5 * (rsG * rsG + rpG * rpG), sinAir < vec3f(1.0));
    let d = sinAir / DROP_NA;
    var passU = vec3f(0.0);
    if (U.darkField > 0.001) {
      let dfOnW = clamp(U.darkField, 0.0, 1.0);
      let ringU = vec3f(darkLight(d.r).r, darkLight(d.g).g, darkLight(d.b).b);
      if (dfOnW >= 0.999) {
        passU = ringU;
      } else {
        passU = mix(${f(LAMP_WHOLE)} * lampPass(d), ringU, dfOnW);
      }
    } else {
      passU = lampPass(d);
    }
    intU += passU * Tgl;
  }
  intU *= 2.0 * du;
  var total = vec3f(0.0);
  for (var ud = 0; ud < 2; ud++) {
    let dz = select(-cosThAbs, cosThAbs, ud == 1);
    let hx = sinTh * cb;
    let hz = -inPlane - dz;
    let hl = max(sqrt(hx * hx + hz * hz), 1e-6);
    let sp = hx / hl;
    let cp = hz / hl;
    if (sp <= 0.0 || cp >= 0.0) { continue; }
    let ci = sp * sinTh * cb - cp * dz;
    if (ci <= 0.0) { continue; }
    let si = sqrt(max(0.0, 1.0 - ci * ci));
    let st = n * si;
    let ct = sqrt(max(vec3f(0.0), vec3f(1.0) - st * st));
    let rs = (n * ci - ct) / max(n * ci + ct, vec3f(1e-6));
    let rp = (vec3f(ci) - n * ct) / max(vec3f(ci) + n * ct, vec3f(1e-6));
    let R = select(vec3f(1.0), 0.5 * (rs * rs + rp * rp), st < vec3f(1.0));
    total += 0.5 * R * (0.25 * sp / (n * inPlane)) * intU;
  }
  if (U.darkField > 0.001) { return total; }
  return ${f(LAMP_WHOLE)} * total;
}
fn layerLight(x: vec3f, n: vec3f, haze: f32) -> vec3f {
  let dye = max(x, vec3f(0.0));
  let ext = dye + vec3f(max(haze, 0.0));
  let w = (dyeScatter(dye) + vec3f(max(haze, 0.0))) / (ext + vec3f(1.0 / GUIDE_GAPS));
  let kept = sqrt(vec3f(1.0) - vec3f(1.0) / (n * n));
  // The beam's mean strength through the depth of the layer; its series where the depth is too small to divide by.
  let mean = select((vec3f(1.0) - exp(-ext)) / max(ext, vec3f(1e-6)), vec3f(1.0) - 0.5 * ext, ext < vec3f(1e-3));
  let met = select(guideMet, w * mean, guideMet < vec3f(0.0));
  return ${f(LAMP_WHOLE * BUBBLE_NA * BUBBLE_NA / 4)} / (n * n) * met / (vec3f(1.0) - w * kept);
}
/*
  The dye's own scattered light seen directly by the lens over dyed liquid
  (lib dyeVeil, PLAN 38h-16s, 38h-16n): single scatter from the lamp's beam
  attenuated on its way to the top glass, plus trapped light from layerLight
  scattered once back into the lens cone, both fed from dyeScatter so the
  veil and the trapped ring agree. Zero in clear liquid (x = 0).
*/
fn dyeVeil(x: vec3f, n: vec3f) -> vec3f {
  let dye = max(x, vec3f(0.0));
  let s = dyeScatter(dye);
  let t = exp(-dye);
  let kept = sqrt(vec3f(1.0) - vec3f(1.0) / (n * n));
  let mean = select((vec3f(1.0) - t) / max(dye, vec3f(1e-6)), vec3f(1.0) - 0.5 * dye, dye < vec3f(1e-3));
  let single = ${f(LAMP_WHOLE * BUBBLE_NA * BUBBLE_NA / 4)} / (n * n) * s * t;
  let fromGuide = s * mean * kept * layerLight(dye, n, 0.0);
  return single + fromGuide;
}
/*
  Where a ball shows the liquid beneath it, in ball radii from its axis, for
  the line at s (radii from the axis), index n, ball = R/ρ: lib ballSeen,
  where the trace is written out (PLAN 38h-16c). A ball floats against the
  upper glass, a diverging lens over the liquid under it, so each line lands
  further out than it went in and the dye beneath shows upright, squeezed.
  Held at the last line that gets out of the dish (flat is half its bend): past
  it the ray is trapped in the layer and lands nowhere (lib, PLAN 38h-16db).
*/
fn ballSeen(s: f32, n: f32, ball: f32) -> f32 {
  let flat = 0.5 * asin(1.0 / n);
  let ss = clamp(s, 0.0, sin(flat) / sqrt(n * n - 2.0 * n * cos(flat) + 1.0));
  let th = asin(ss);
  let ta = asin(n * ss);
  let e = min(2.0 * ta - th, 1.5707963);
  let below = max(0.0, 2.0 / max(ball, 1e-3) - 1.0 - cos(e));
  return sin(e) + 0.5 * below * tan(2.0 * (ta - th));
}
/*
  The share of a ray inside the liquid that leaves through the dish's outer
  face at the sine sinAir (its angle in the air outside), against what a ray
  going straight out leaves: lib faceLeaves. What does not leave is reflected
  back into the layer. It falls from 1 to nothing on Fresnel's curve as the
  ray leaves ever flatter: in oil 0.93 at sine 0.9, 0.69 at 0.98, 0 at 1 and
  past it.
*/
fn faceLeaves(sinAir: vec3f, n: vec3f) -> vec3f {
  let co = sqrt(max(vec3f(0.0), vec3f(1.0) - sinAir * sinAir));
  let ci = sqrt(max(vec3f(0.0), vec3f(1.0) - (sinAir * sinAir) / (n * n)));
  let rs = (n * ci - co) / (n * ci + co);
  let rp = (ci - n * co) / (ci + n * co);
  let r0 = (n - vec3f(1.0)) / (n + vec3f(1.0));
  let leaves = (vec3f(1.0) - 0.5 * (rs * rs + rp * rp)) / (vec3f(1.0) - r0 * r0);
  return select(vec3f(0.0), min(leaves, vec3f(1.0)), sinAir < vec3f(1.0));
}
/*
  The light the lens takes from a point of a pocket's meniscus.
  s: the sine of the meniscus's tilt there (dropBand: 0 on the flat middle,
  1 at the outline); ball: R/ρ for a pocket narrower than the gap, 1 for a
  pancake; liq: the liquid round the pocket as one gap of it decodes (its
  colour and opacity on the dye-as-light ground), through: the lamp's share
  through that gap of it; bg: the dye-as-light ground; lampC: the lamp here.
*/
fn bubbleLight(s: f32, ball: f32, liq: vec4f, through: vec3f, bg: vec3f, lampC: vec3f) -> vec3f {
  let ss = clamp(s, 0.0, 1.0);
  let ci = sqrt(max(0.0, 1.0 - ss * ss));
  // The liquid's share of the gap on this line: the corners of a pancake's wall, the gap round a ball.
  let share = clamp(1.0 - min(ball, 1.0) * ci, 0.0, 1.0);
  let n = bubbleIndex(bubbleOil);
  let st = n * ss;
  let refr = st < vec3f(1.0);
  // Fresnel, unpolarised, liquid to air; 1 past the critical angle.
  let ct = sqrt(max(vec3f(0.0), vec3f(1.0) - st * st));
  let rs = (n * ci - ct) / (n * ci + ct);
  let rp = (vec3f(ci) - n * ct) / (vec3f(ci) + n * ct);
  let Rf = select(vec3f(1.0), 0.5 * (rs * rs + rp * rp), refr);
  // Crossing the pocket: bent twice the same way, δ in the liquid, n sin δ under the dish.
  let delta = 2.0 * (asin(min(st, vec3f(1.0))) - asin(ss));
  let sinOut = n * sin(delta);
  let T = (vec3f(1.0) - Rf) * (vec3f(1.0) - Rf);
  /*
    Then the dish's own outer face, which is glass to air and reflects like
    any other (PLAN 19ak-59, 19ak-74d). It was a yes or no: a ray left whole
    until it ran flatter than the critical angle and from there was trapped
    whole, so the wall went from the thin dye's glow to the trapped ring's in
    one step, no width at all, at sine 1 (s 0.56 in oil, 0.70 in water). The
    pixels cannot hold a step: which side of it a pixel's eight points fell
    on changed from pixel to pixel round the circle, and the ring was drawn
    in beads, 8.8 levels of them on the clock-glass dish (npm run
    bubbleround, bar 8). A real face takes back a growing share before that
    angle, in oil a tenth of the ray by s 0.53 and half by 0.556, so the ring
    rises along the wall instead of jumping, and the beads are 5.9. What the
    face keeps is trapped.
  */
  let leaves = faceLeaves(sinOut, n);
  let lampW = select(vec3f(0.0), T * leaves, refr);
  // The wall's own reflection still takes the yes or no at the critical angle (the shortcut lib meniscusRay names).
  let trapped = vec3f(2.0 * ss * ci) >= vec3f(1.0) / n;
  let guided = select(vec3f(0.0), Rf, trapped) + select(vec3f(0.0), T * (vec3f(1.0) - leaves), refr);
  /*
    Under the lamp: the bulb's disc and the condenser's glow slid off the
    aperture by the bend (lampPass), or the ring's light under Dark Field.
    lampPass is a share of the light and lampC a colour on the screen's
    curve, so the share goes onto that curve before it multiplies: lampC ·
    pass^(1/2.2) is the colour of lampC's light times pass. Multiplied as it
    stood (before 38h-16j), a band passing half the lamp's light was drawn at
    half the screen's level, a fifth of the light, and the glow's 0.015 of the
    light far off the bulb drawn as 0.015 was black where the drops' band,
    under the same lamp, is the 0.15 photographs show.
  */
  var bulb = displayOf(lampW * lampPass(sinOut / DROP_NA));
  // Each channel at its own bend, so the lit band's edges keep the faint fringes a real one has.
  let ring = vec3f(darkLight(sinOut.r / DROP_NA).r, darkLight(sinOut.g / DROP_NA).g, darkLight(sinOut.b / DROP_NA).b) * lampW;
  let thr = max(through, vec3f(1e-4));
  let lampIn = lampC * pow(thr, vec3f(share));
  /*
    Focused past the liquid, the bulb's light is not where it crossed the
    wall but where its bend carried it by then, crowded or thinned. The
    condenser's glow comes from every side, so it stays where it was, through
    this line's liquid. The bulb's part comes off here and is added below as a
    light of its own, through the dye it did cross: its own wedge (the share in
    y) of its own liquid (landedThr). It was laid here on this line's dye with
    the difference taken back out, and in deep dye that was a division by next
    to nothing: gray and lilac wedges where two dyes met under a small bubble.
  */
  if (bubbleLanded.z > 0.0) {
    let glow = lampW * ${f(LAMP_STRAY_W)} * pupilPass(sinOut / DROP_NA, vec3f(${f(LAMP_STRAY_FILL)}));
    bulb = displayOf(mix(lightOf(bulb), glow, bubbleLanded.z));
  }
  let dfOn = clamp(U.darkField, 0.0, 1.0);
  /*
    The wall as a mirror (PLAN 38h-16l). The share the wall reflects was
    dropped under the lamp, as if every reflected ray left for the dark room.
    Under 45° of tilt it does, upward. Past 45° it heads down and outward,
    (sin 2φ, -cos 2φ), and where that is not trapped (2·s·c under 1/n: in
    water s past 0.912, where the reflection is total) it crosses the liquid
    to the bottom glass and leaves toward the lamp at sine n·sin 2φ: the wall
    shows the lamp by reflection, through the same lampPass, the glow from
    s 0.943 and the bulb from 0.984 in water. That is the thin bright thread
    a real bubble carries at its very outline, outside the dark ring. Its
    path through the dye: the wedge over the wall, half of the share, then
    the rest of the gap along the slant, 1/|cos 2φ| longer.
  */
  let sinM = n * (2.0 * ss * ci);
  let lampM = select(vec3f(0.0), Rf, vec3<bool>(ss > ci) & (sinM < vec3f(1.0)));
  let pathM = 0.5 * (share + (2.0 - share) / max(2.0 * ss * ss - 1.0, 1e-3));
  /*
    Focused past the liquid the thread goes too (PLAN 38h-16ar): the bulb's
    light off the wall leaves at the slants the aperture takes, so by then it
    is spread over the same disc as the rest of the bulb's, half a millimetre
    each way at the opening dial, and a line a pixel wide drawn at full
    strength was a hard bright outline no such projector throws. The
    condenser's glow in it stays. Its bulb light, two or three hundredths of
    what a ball bends, is dropped and not spread: a stated shortcut, for the
    landed pass (bubbleCaustic.ts) follows only the light that crosses.
  */
  let mirrorPass = mix(lampPass(sinM / DROP_NA), ${f(LAMP_STRAY_W)} * pupilPass(sinM / DROP_NA, vec3f(${f(LAMP_STRAY_FILL)})), bubbleLanded.z);
  let mirror = displayOf(lampM * mirrorPass);
  let ringM = vec3f(darkLight(sinM.r / DROP_NA).r, darkLight(sinM.g / DROP_NA).g, darkLight(sinM.b / DROP_NA).b) * lampM;
  let lampMirror = lampC * pow(thr, vec3f(pathM)) * mix(mirror, ringM, dfOn);
  /*
    The trapped band (PLAN 38h-16l, 38h-16q, 38h-16r). Its ray cannot reach
    the lamp, and read 0 of 255 in every channel from s 0.72 to 0.88 in the
    lab. What it does reach is the light the dye and milk round the pocket
    have scattered into the layer (layerLight, fed bubbleHaze from the
    pocket's rim): faint, filtered by the wedge of dye over the wall, and
    nothing in clear, milk-free liquid. Under the dark-field stop the stop
    blocks only the bulb's direct cone, not the guide: the ring condenser
    still feeds the layer across RING_IN..RING_OUT at the bulb's radiance
    (exposed by DARK_EXPOSURE to match darkLight), tinted by the two zones.
    The three reach the lens as light, so they add as light.
  */
  let ringIrr = ${f((RING_MID * RING_MID - RING_IN * RING_IN) / (BUBBLE_BULB_FILL * BUBBLE_BULB_FILL))} * U.ringInner
    + ${f((RING_OUT * RING_OUT - RING_MID * RING_MID) / (BUBBLE_BULB_FILL * BUBBLE_BULB_FILL))} * U.ringOuter;
  let layerSrc = mix(vec3f(1.0), ringIrr * ${f(DARK_EXPOSURE / LAMP_WHOLE)}, dfOn);
  // guideWalls already carries the lamp's cone (LAMP_WHOLE under bright field, darkLight's ring under Dark Field),
  // so add it in linear light after layerLight * layerSrc; kept separate so scripts/bubbleoptics.mjs still sees
  // displayOf(guided * layerLight(-log(lightOf(thr)), n, bubbleHaze) * layerSrc) intact, and skipped when zero.
  var layerDisp = displayOf(guided * layerLight(-log(lightOf(thr)), n, bubbleHaze) * layerSrc);
  if (any(guideWalls > vec3f(0.0))) {
    layerDisp = displayOf(lightOf(layerDisp) + guided * guideWalls);
  }
  let lampLayer = lampC * pow(thr, vec3f(0.5 * share)) * layerDisp;
  /*
    And, focused past the liquid, the light that missed the bubble. The lamp's
    cone is wider, that far past, than a small ball is, so the liquid round it
    lights its middle too. Without it the smallest bubbles were black dots at
    the dials a show opens with (PLAN 38h-16cu). Under the dark-field stop
    there is no such cone.
  */
  let spill = lightOf(lampC * (1.0 - dfOn)) * (${f(LAMP_BULB_W)} * bubbleLanded.z * bubbleSpill);
  // The bulb's light the bubble did bend, where it lands and through the liquid it crossed (above).
  let landed = lightOf(lampC * (1.0 - dfOn)) * (${f(LAMP_BULB_W)} * bubbleLanded.z * bubbleLanded.x * lightOf(pow(max(landedThr, vec3f(1e-4)), vec3f(bubbleLanded.y))));
  let lampT = displayOf(lightOf(lampIn * mix(bulb, ring, dfOn)) + lightOf(lampMirror) + lightOf(lampLayer) + spill + landed);
  // On the dye-as-light ground: the corners' thin dye, and the trapped share's view along the layer.
  let a = clamp(liq.a, 0.0, 0.999);
  let thin = mix(bg, liq.rgb, 1.0 - pow(1.0 - a, share));
  let deep = mix(bg, liq.rgb, 1.0 - pow(1.0 - a, GUIDE_GAPS));
  var glow = mix(thin, deep, guided);
  /*
    And the lamp outside the lens's cone. A ground where clear liquid is
    black and dye is light is, optically, dark field: the lamp's light comes
    up from directions the lens cannot see, so only what the liquid scatters
    or bends reaches it (plateDarkField.ts). A pocket's meniscus bends it in
    wherever the bend lands the ring on the aperture: the band of the wall
    between the window and the trapped ring. At Dark Field 0 the plate's dye
    fronts are not lit this way yet (they are at Dark Field 1): that is the
    shortcut, PLAN 38h-18d.
  */
  // Through the corners' liquid on its way: pale where the wall is thin, the liquid's colour where it thickens.
  let hue = liq.rgb / max(max(liq.rgb.r, max(liq.rgb.g, liq.rgb.b)), 1e-3);
  let tinted = ring * mix(vec3f(1.0), hue, 1.0 - pow(1.0 - a, share));
  /*
    At the ring's own radiance: darkLight opens the eye up for a dark ground
    (DARK_EXPOSURE), which the Dark Field dial needs because there the ring is
    all the light; on the dye-as-light ground the dye lights the frame and the
    eye is set by it, so the wall gets the ring as it is, its brightest the
    flat lamp's white (no light made). Exposed, every wall clipped to one flat
    white from its first bend to the trapped ring: a drawn outline.
  */
  glow += tinted * max(AIR_RING_ON_DYE, dfOn) * mix(${f(1 / DARK_EXPOSURE)}, 1.0, dfOn);
  /*
    And the lamp through the window, on every ground (PLAN 38h-19d). Read
    beside real shows (an overhead projector's, filmed: Liquid Loops 1969,
    a 2016 show on a dark ground, the dye-on-black liquid light of others),
    every pocket's inside is the lamp, even where the ground round it is
    black dye: a show's black is a dense dye in bright field, and air holds
    none of it, so the lamp's beam crosses the pocket straight to the lens.
    Drawn black there, the bubble read as a hole, the inverse of every
    footage frame; the owner chose this reading on 2026-12-11. So on the
    dye-as-light ground the window adds the bulb's light, through the
    corners' liquid and off the aperture by the bend exactly as on the lamp
    (lampIn, bulb), the band dimming the same way and the trapped ring left
    the liquid's own light. Not under Dark Field, whose stop takes the
    direct beam (the window is dark there, and the ring is added above).
    Added as light, so the wall's own glow keeps its colour on the band; the
    lamp ground's crossfade then runs from this to lampT as it did from glow.
  */
  let lampDirect = lampIn * bulb * (1.0 - dfOn);
  // Both the wall's mirror and the layer's guided light exist on the dye-as-light ground too (PLAN 38h-16r).
  let onDye = displayOf(lightOf(glow) + lightOf(lampDirect) + landed + lightOf(lampMirror) + lightOf(lampLayer));
  if (U.lampGround <= 0.001) { return onDye; }
  return onWall(mixLight(onDye, lampT, U.lampGround));
}
`;
