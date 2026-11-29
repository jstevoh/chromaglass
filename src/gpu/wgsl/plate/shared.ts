/**
 * Shared WGSL includes for both the derive pass and the display composite
 * (PLAN 50e, moved verbatim from `../plate.ts`): uniform and sampler bindings,
 * Catmull-Rom sampling and Beer-Lambert / milk ground helpers, the 5x5 gooey
 * decode, and the full-screen quad vertex stage with `FLIP_Y`.
 */

import { PLATE_STRUCT } from '../plateFields';
import { PH_WGSL } from '../../../lib/phIndicator';
import { PROJECTOR_WGSL } from '../projectors';
import { LIGHT_WGSL } from '../plateLight';
import { SLOPE_WGSL } from '../plateSlope';

/** Bindings every plate shader shares. */
export const HEAD = /* wgsl */ `
${PLATE_STRUCT}
@group(0) @binding(0) var<uniform> U: Plate;
@group(0) @binding(1) var samp: sampler;

const PI = 3.14159265359;
const DENSITY_SCALE = 8.0;

fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureSampleLevel(t, samp, uv, 0.0); }
fn modf2(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
`;

/**
 * Catmull-Rom, which passes through its samples.
 *
 * The B-spline it replaced was reachable through `U.bspline` for as long as
 * there was something to compare against; the difference between them is
 * most of why the plate used to look soft, and `npm run plate` measures the
 * weights themselves rather than the two side by side.
 */
export const SAMPLING = /* wgsl */ `
fn bicubicSigned(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  let texSize = vec2f(U.gridSize);
  let samplePos = uv * texSize;
  let texPos1 = floor(samplePos - 0.5) + 0.5;
  let f = samplePos - texPos1;

  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2;
  let off12 = w2 / w12;

  let p0 = (texPos1 - 1.0) / texSize;
  let p3 = (texPos1 + 2.0) / texSize;
  let p12 = (texPos1 + off12) / texSize;

  let acc = tex2(t, vec2f(p12.x, p0.y)) * (w12.x * w0.y)
          + tex2(t, vec2f(p0.x, p12.y)) * (w0.x * w12.y)
          + tex2(t, vec2f(p12.x, p12.y)) * (w12.x * w12.y)
          + tex2(t, vec2f(p3.x, p12.y)) * (w3.x * w12.y)
          + tex2(t, vec2f(p12.x, p3.y)) * (w12.x * w3.y);
  let wsum = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return acc / wsum;
}

fn textureBicubic(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  return max(bicubicSigned(t, uv), vec4f(0.0));
}

fn decodeDensity(a: f32) -> f32 { return a * a * DENSITY_SCALE; }

/*
  How much deeper than nominal the liquid is here: the gap between the two
  glasses over its resting 0.03, where the thickness optics is on. Beer and
  Lambert say what light gets through goes as exp(−absorbance × path), and
  the path is the gap: a press pales the colour under the palm, a deep pool
  saturates. Set per layer by the display pass (the front plate's gap is the
  only one it has), 1 everywhere else.
*/
var<private> gapScale: f32 = 1.0;
/*
  The water's share of the gap under the clear film (PLAN §20b), for the one
  decode that leaves gapScale out of its painted thickness (decodeFluidRaw,
  the defocused path): 1 with no film, and outside the front plate's decode.
*/
var<private> filmWater: f32 = 1.0;

/*
  The lamp through the dye (PLAN 18b): what fraction of the lamp, colour by
  colour, gets through the dye the last decode read. Left by every decode
  for the caller to pick up straight after, as gapScale is handed in, so the
  dozen places that decode do not each grow a second return.

  The solver keeps the dye the physical way, as absorbance per channel, and
  the dyes already mix subtractively there. What the picture did with that
  was paint: the dye's tint laid over a black ground at an opacity made from
  the total, with a darkness fudge (x1.7 for dark dyes) and a cap at 0.95, so
  clear water was black and the dye was light. On a projector the dye is a
  filter: the lamp comes up through the gap and Beer and Lambert say what is
  left of it is exp(-absorbance x amount), wavelength by wavelength. Clear
  water passes the whole lamp, a thin wash tints it, a deep pool saturates
  and then goes dark. Nothing is capped and nothing is fudged; the amount is
  the one the opacity is made from without the fudge, so the same pool is
  the same depth of dye on either ground.
*/
var<private> dyeThrough: vec3f = vec3f(1.0);

fn lampThrough(unit: vec3f, amount: f32) -> vec3f {
  // unit is exp(-a) for one unit of the dye, so unit^amount is exp(-a·amount).
  let rgb = pow(max(unit, vec3f(1e-4)), vec3f(max(amount, 0.0)));
  if (U.spectral <= 0.001) { return rgb; }
  return mix(rgb, spectralThrough(unit, max(amount, 0.0)), U.spectral);
}

${LIGHT_WGSL}
fn lightThrough(unit: vec3f, thickness: f32) -> vec3f {
  var base = unit;
  if (U.spectral > 0.001) { base = mix(unit, spectralThrough(unit, gapScale), U.spectral); }
  if (U.transmission <= 0.001) { return base; }
  let th = clamp(thickness * gapScale, 0.35, 4.0);
  var t = pow(max(unit, vec3f(1e-4)), vec3f(th));
  if (U.spectral > 0.001) { t = mix(t, spectralThrough(unit, th), U.spectral); }
  return mix(base, t, U.transmission);
}

fn sampleLayer(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureBicubic(t, uv); }

/*
  The lamp ground at this pixel (PLAN 18b): the lamp at full, through what
  the mixer has under the glass (the LED ring, the gel, the lumia), set by
  the display pass beside bgColor, which stays the black ground the dye was
  always painted on. Two grounds, not one at Lamp Ground's brightness: a
  fader halfway is then half of each picture, where one grey ground under
  both drew the paint lifted by grey and the lamp's half at a quarter (the
  pre-push review).
*/
var<private> lampBg: vec3f = vec3f(1.0);
var<private> milkScatter: f32 = 0.0;
var<private> milkGap: f32 = 1.0;
${PROJECTOR_WGSL}

/**
 * Milky liquids scatter light (Mie / Kubelka-Munk, PLAN 18j).
 *
 * 1. Black Ground (diffuse backscatter):
 *    In two-flux Kubelka-Munk theory, a non-absorbing scattering layer of
 *    thickness d = d_0 * gap (rest gap d_0 = 6.0 mm from DISH_REST_GAP = 0.03
 *    on a 0.2 m plate) has optical scattering depth Sd = sc * (6.0 * gap).
 *    Diffuse reflectance is R_KM = Sd / (1.0 + Sd), exactly conserving energy
 *    (R + T = 1.0). Large fat globules (1-10 um) scatter flat across visible
 *    wavelengths (Mie), providing an opaque white body (R_KM) over the ground
 *    for dyes to sit on as pastel or vibrant colour (PLAN §4).
 */
fn milkDiffuseReflectance(sc: f32, gap: f32) -> f32 {
  if (sc <= 0.001) { return 0.0; }
  let sd = sc * (6.0 * gap);
  return sd / (1.0 + sd);
}

/*
  A decoded dye f over the ground bg, on the ground the look asks for
  (Lamp Ground, PLAN 18b): at 0 the tint painted over bg at its opacity, as
  the plate always drew; at 1 the lamp filtered through the dye, which is
  what a lamp under a dish does; between, the one fading into the other.
  through is the dyeThrough the decode of f left.

  Milky liquids scatter light (PLAN 18j): on the black ground, diffuse
  backscattering provides an opaque white body (Kubelka–Munk) for dye to sit on;
  on the lamp ground, forward extinction and halo attenuate the transmission.
*/
fn onGround(bg: vec3f, f: vec4f, through: vec3f) -> vec3f {
  var painted = mix(bg, f.rgb, f.a);
  if (milkScatter > 0.001) {
    let rKM = milkDiffuseReflectance(milkScatter, milkGap);
    let effBg = mix(bg, vec3f(1.0), rKM);
    painted = mix(effBg, f.rgb, f.a);
  }
  if (U.lampGround <= 0.001) { return painted; }
  return onWall(mixLight(painted, lampBg * through, U.lampGround));
}

/* The bare ground, where no plate is: the black one, the lamp, or between. */
fn groundOf(bg: vec3f) -> vec3f {
  if (U.lampGround <= 0.001) { return bg; }
  return onWall(mixLight(bg, lampBg, U.lampGround));
}

/*
  More or less of the dye than the decode read, as a power of what it lets
  through. Between the decode and the composite a few things scale how much
  dye is at a point, and do it to the opacity: the dish's edge, the
  pigment's grain, the back plate's level in the mixer. On a lamp ground
  each is the amount of dye, so it is the exponent: half the dye, T^0.5.

  The gooey edge's contrast is left out on purpose. It is an opacity curve
  (thin dye thinner, thick dye thicker, so a blob's edge reads crisp on
  black), and as an amount it bent Beer and Lambert itself: with it in, a
  plate of dye twice as deep let through 0.16 of the green where the law
  says 0.09 (npm run lamp). Its blur, which merges blobs, is in the amount
  already, through the density the decode reads.
*/
fn throughScaled(through: vec3f, k: f32) -> vec3f {
  return pow(max(through, vec3f(1e-6)), vec3f(clamp(k, 0.0, 4.0)));
}

/*
  The look's saturation grade, which keeps the hue (PLAN 18l).

  It was mix(luma, c, s) and then a clamp of each channel to 0..1. Most
  looks grade at 1.45, and the dye's colours already sit near the edge of
  what the screen can show, so the push carried most of them past it, and
  the clamp then cut each channel on its own: a soft orange and a deeper
  one both landed on the same clipped orange, an amber leaning to yellow
  turned yellow, and every in-between hue a mixture had made was pressed
  flat onto the gamut's edge. Measured in the lab with the grade at 1
  against 1.45, the plate showed a fifth to two fifths more distinct
  colours (Classic 62 to 75, Velvet Underground 57 to 79).

  So the push is along the line from grey to the colour, and as that line
  reaches the edge of the gamut it eases in short of it (a smooth minimum
  of the asked push and the most that fits, with no channel cut on its
  own), so the hue and the brightness stay and two colours that were
  different stay different. Where the push fits with room to spare it is
  the push asked for, to a fraction of a percent (at twice the room it is
  0.3% short). A gradient crossing the edge stays a gradient (an early
  return to the old push there made a step of 48 bytes in the blue between
  a red of 0.999 and one of 1.0, the pre-push review).

  What the push about grey could not give, a second push gives about the
  colour's brightest channel: that channel stays where it is and the
  others spread away from it, as far as the old clamped push spread them
  and no further, easing in before the dimmest reaches 0. Both pushes move
  every channel by the same scale about the same point, so neither turns
  the hue. (Spread by the whole of the push asked, a near-white paper with
  a faint tint went pink: in npm run benday the white of a wash's paper
  fell from over 60% of it to 20%.) Without it a colour already touching the edge
  (a warm glint at full red, a bright yellow) got no push at all, where
  the old clamp had deepened it, and on Magnet Garden the glints at the
  feet of the ferrofluid's domes stayed bright enough to rival the white
  point on their tops: in npm run spikes 4.0 places half a pitch off the
  tops lit against 16 tops, where the old clamp read 0.5. With the second
  push it reads 0.5 again (the hue still kept).
*/
fn saturate3(c: vec3f, s: f32) -> vec3f {
  // The old push, clamped: what the grade gave before, and still gives at 1 or under.
  let lu = dot(c, vec3f(0.299, 0.587, 0.114));
  let asked = clamp(vec3f(lu) + (c - vec3f(lu)) * s, vec3f(0.0), vec3f(1.0));
  if (s <= 1.0) { return asked; }
  let l = clamp(lu, 0.0, 1.0);
  let d = c - vec3f(l);
  // The largest push that keeps every channel inside 0..1.
  var room = 1e6;
  for (var i = 0; i < 3; i++) {
    if (d[i] > 1e-5) { room = min(room, (1.0 - l) / d[i]); }
    if (d[i] < -1e-5) { room = min(room, l / -d[i]); }
  }
  // A smooth minimum of the push asked and the room, never under no push.
  let k = max(1.0, s / pow(1.0 + pow(s / room, 6.0), 1.0 / 6.0));
  // On the screen's range: a highlight lifted past 1 is white there already.
  let g = clamp(vec3f(l) + d * k, vec3f(0.0), vec3f(1.0));
  // The rest of the push, about the brightest channel, as far as the dimmest
  // allows: to the spread the old clamped push gave (asked), no further.
  let hi = max(g.r, max(g.g, g.b));
  let spread = hi - min(g.r, min(g.g, g.b));
  if (spread < 1e-5 || hi <= 1e-5) { return g; }
  let want = max(asked.r, max(asked.g, asked.b)) - min(asked.r, min(asked.g, asked.b));
  let rest = max(1.0, want / spread);
  let room2 = hi / spread;
  let k2 = max(1.0, rest / pow(1.0 + pow(rest / room2, 6.0), 1.0 / 6.0));
  return clamp(vec3f(hi) + (g - vec3f(hi)) * k2, vec3f(0.0), vec3f(1.0));
}

/*
  The rims, lines, cells, gloss and the closeup's detail are drawn on the
  dye's tint (the meniscus darkens it). On a
  lamp ground the tint is not what is drawn, so what they did is carried
  over as the ratio of the tint's brightness after them to before, where
  there is dye to carry it. A shortcut, named in PLAN 18b: 18e makes these
  edges from refraction (the light the lens's aperture loses), which on the
  lamp ground are dark lines and on the black ground the same light missing.
*/
fn reliefOf(tintNow: vec3f, tintDecoded: vec3f, aDecoded: f32) -> f32 {
  let w = vec3f(0.299, 0.587, 0.114);
  let r = clamp((dot(tintNow, w) + 0.02) / (dot(tintDecoded, w) + 0.02), 0.0, 2.0);
  return mix(1.0, r, smoothstep(0.02, 0.2, aDecoded));
}

/*
  A colour the chemistry makes (the pH indicator, the BZ wave, Liesegang's
  bands), drawn at weight w. Painted, it is laid over what is there; on a lamp
  ground it is one more absorber in the gap, the colour as a filter at the
  same weight, so a BZ front is a pale blue wave through the orange with the
  dye still showing under it.
*/${PH_WGSL}
fn chemOnGround(c: vec3f, painted: vec3f, tint: vec3f, w: f32) -> vec3f {
  if (U.lampGround <= 0.001) { return painted; }
  return mixLight(painted, c * pow(max(tint, vec3f(1e-3)), vec3f(w)), U.lampGround);
}
`;

/** The blur the gooey edge is made of, and the decode every plate goes through. */
export const DECODE = /* wgsl */ `
const W5 = array<f32, 25>(
  0.00296902, 0.01330621, 0.02193823, 0.01330621, 0.00296902,
  0.01330621, 0.05963430, 0.09832033, 0.05963430, 0.01330621,
  0.02193823, 0.09832033, 0.16210282, 0.09832033, 0.02193823,
  0.01330621, 0.05963430, 0.09832033, 0.05963430, 0.01330621,
  0.00296902, 0.01330621, 0.02193823, 0.01330621, 0.00296902
);

fn blurAlpha(t: texture_2d<f32>, fuv: vec2f, blurFluid: f32) -> f32 {
  if (U.derivedOn > 0.5 && blurFluid * U.gridSize < 0.5) {
    let d = blurFluid * 1.554;
    let k = vec3f(0.19138, 0.61724, 0.19138);
    var acc = 0.0;
    for (var j = 0; j < 3; j++) {
      for (var i = 0; i < 3; i++) {
        acc += k[i] * k[j] * tex2(t, fuv + vec2f(f32(i - 1), f32(j - 1)) * d).a;
      }
    }
    return acc;
  }
  var result = 0.0;
  for (var j = -2; j <= 2; j++) {
    for (var i = -2; i <= 2; i++) {
      let offset = vec2f(f32(i), f32(j)) * blurFluid;
      // Plain bilinear here, not the bicubic: twenty-five taps whose whole
      // purpose is to blur.
      let a = tex2(t, fuv + offset).a;
      result += a * W5[(j + 2) * 5 + (i + 2)];
    }
  }
  return result;
}

fn decodeFluid(t: texture_2d<f32>, fuv: vec2f, blurFluid: f32, useBlur: bool) -> vec4f {
  dyeThrough = vec3f(1.0);
  let raw = textureBicubic(t, fuv);
  var rawAlpha = raw.a;
  if (useBlur) { rawAlpha = blurAlpha(t, fuv, blurFluid); }

  let totalDensity = decodeDensity(rawAlpha);
  if (totalDensity < 0.001 / DENSITY_SCALE) { return vec4f(0.0); }

  let absTotalDensity = decodeDensity(raw.a);
  if (absTotalDensity < 0.001 / DENSITY_SCALE) { return vec4f(0.0); }

  let norm = 1.0 / absTotalDensity;
  let unit = vec3f(
    exp(-decodeDensity(raw.r) * norm),
    exp(-decodeDensity(raw.g) * norm),
    exp(-decodeDensity(raw.b) * norm),
  );
  let lt = lightThrough(unit, absTotalDensity);

  let darkness = 1.0 - max(lt.r, max(lt.g, lt.b));
  let exposed = max(0.0, totalDensity - U.filmLevel) * U.filmGain;
  let m = clamp(U.macroOn, 0.0, 1.0);
  /*
    Colour Body: dye that reads as a solid body of colour rather than a
    tint the light shows through. Thin dye goes opaque sooner, and its
    colour is pushed away from grey, so a thin wash is still the colour
    itself, not a paler one. At 0 this is the dye as it always was.
  */
  let body = clamp(U.colourBody, 0.0, 1.0);
  let amount = mix(mix(totalDensity * 2.8, exposed, U.exposure), exposed, m) * gapScale * (1.0 + 3.0 * body);
  if (U.lampGround > 0.001) { dyeThrough = lampThrough(unit, amount); }
  // Written out as it always was, not as amount × the fudge: the same
  // product in another order can round a byte apart, and at Lamp Ground 0
  // the picture is today's to the byte (npm run lamp).
  let thickness = mix(mix(totalDensity * 2.8, exposed, U.exposure), exposed, m) * (1.0 + darkness * 1.7) * gapScale * (1.0 + 3.0 * body);
  var alpha = 1.0 - exp(-thickness);
  alpha = min(mix(0.95, 0.995, m), alpha);
  var ltBody = lt;
  if (body > 0.001) {
    let l = dot(lt, vec3f(0.299, 0.587, 0.114));
    ltBody = clamp(vec3f(l) + (lt - vec3f(l)) * (1.0 + 0.8 * body), vec3f(0.0), vec3f(1.0));
  }

  return vec4f(ltBody, alpha);
}

${SLOPE_WGSL}
fn gradNormal(g: vec2f) -> vec3f { return normalize(vec3f(-g * 0.9, 1.0)); }

/*
  No line is drawn where two dyes meet, on the wall or in a photographed
  look (PLAN 18e-5).

  One was: Boundary Contrast, 0.35 in every look and up to 0.9 in some, read the lit colour on a cross of four taps 1.65 cells out
  and drew a line where it changed. It began as a bright seam. When the light
  was put under the glass (38h-2) the line became a deflection, the colour
  step bending the lamp's light out of the aperture: a dark band, 78% of the
  light gone at the dial's upper half, over the four or five cells the taps
  span. The owner, on Comet River (the dial at 0.6): "I don't really like the
  super thick black lines around things. Where does this even come from?"
  (2026-11-13).

  Two dyes in one liquid do not bend light where they meet. A dye at these
  strengths moves water's index in the fourth decimal place, the two liquids
  mix, and there is no surface between them to slope: no step in index and no
  meniscus, so nothing for the aperture to lose. What the boundary does is
  absorb with both dyes where they overlap (Beer-Lambert, which decodeFluid
  already draws: orange over violet is a dark red). A dark rim is real only
  where the index steps (oil in water, a clear pour, an air pocket's wall),
  drawn from the surface's slope (refractionOptics, meniscus) and, out of
  focus, from the optical path (defocusShadow); 18e-2 is the oil's own rim.
  A thinner or fainter line is not here either: at any width it is a line
  the liquid does not make. npm run holeline asks that the dial moves nothing
  in focus.

  The closeup's relief reads the optical path too (camLap, plateTransmit.ts,
  PLAN 18e-7), not this colour step: up close it had shaded every seam
  between two dyes darker, with the dial.
*/
`;

/** A full-screen triangle, and the uv the GLSL's vertex stage produced. */
export const VERT = /* wgsl */ `
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

/*
  Which way up this pass stores its picture (docs/webgpu-plan.md, P3).

  A WebGPU render target's first row is its top, and a full-screen quad's
  uv.y of 1 lands there — so a pass that samples at uv.y 1 reads the *last*
  row, and a picture handed from one pass to the next comes out upside down. Drawn straight to the canvas that never shows, which is why it took
  the camera being switched on to see it: the mark moved from seven tenths
  down the screen to two tenths.

  So a pass writing into a texture another pass will sample flips its clip
  space, which puts uv.y 0 in row 0 — the convention WebGL's own framebuffers
  have, and the one every consumer here and in the parity harnesses already
  assumes. Drawing to the canvas, it does not flip.

  (No backticks in this comment: one inside a WGSL comment ends the
  TypeScript template literal holding it.)

  An override constant rather than a uniform: the two pipelines differ by a
  sign that never changes within a pass, and the harnesses go on compiling
  the unflipped one without knowing this exists.
*/
override FLIP_Y: f32 = 1.0;
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  // Two triangles' worth of corners, as the quad the GLSL draws.
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  // The same uv the GLSL's vertex stage produces, not flipped: the film grain
  // hashes it, so a flip here would be a different grain. WebGPU's frame comes
  // out of memory the other way up, which the harness turns over when it
  // compares.
  out.uv = xy * 0.5 + 0.5;
  return out;
}
`;
