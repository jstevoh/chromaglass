/**
 * Firelight and black water on the plate (PLAN 62-2). lib/fireLamp.ts says
 * what the fire is and how the song feeds it; this one lays its light, a pixel
 * at a time, and the ink in the dish it shines through.
 *
 * Laid just before the black light, over everything the lamp made: the
 * picture so far is what the dish does to a white lamp, and a fire under the
 * same dish is the same picture times the fire's light at each place. That
 * holds for a rim or a glint too, which are the lamp's light bent.
 *
 * Firelight 0 to 1 is a crossfade between two lamps on two dimmers, as UV
 * Lamp is, and past 1 is more fuel (in the uniforms already).
 *
 * Black Water. The dish is full of water with India ink in it, and what is
 * poured pushes it aside: a syrup thins it, and oil and air, which do not mix
 * with water, have none in them at all. So with a dark dish the light comes
 * through only where something has been poured, and a clear drop is a window.
 * The ink's own law is Beer's: how much is left at a place is exp(-k a) for a
 * dye of absorbance a, since the same pour that brings the colour displaces
 * the ink, and what gets through is exp(-A share). The absorbance asked is the
 * mean of the three bands: an amber takes nearly all of the blue while it is
 * still a wash, so asking the strongest band called any trace of it a pour,
 * and within five seconds of music the whole dish was one soft lit sheet
 * (80% of it lit). By the mean a wash stays dark and a fold is a window.
 *
 * The fires are brighter than the wall's white over themselves. As with the
 * black light, the light is held to white by its brightest channel on a soft
 * shoulder, so a bright flame stays orange and does not clip to yellow.
 */
import { FIRE_LIGHTS } from '../../lib/fireLamp';

/** The ink's absorbance through the whole dish at Black Water 1: about one part in a hundred gets through. */
export const INK_ABS = 4.6;
/**
 * How quickly a pour's own colour says it has pushed the ink aside. Low enough
 * that syrup stirred thin through the ink is black again, as real ink closes
 * over a little syrup: at 2.6 a dish stirred for five seconds was a lit wash
 * from edge to edge, with nothing dark left for the fire to be seen against.
 */
export const INK_THIN = 1.4;

export const FIRE_LIGHT_WGSL = /* wgsl */ `
/* The front dish's own transmission, display-encoded as dyeThrough is, kept for the ink that was pushed aside. */
var<private> inkFront: vec3f = vec3f(1.0);

/* The fires' light at a place in the frame, linear, the white lamp being 1. */
fn firesAt(uv: vec2f) -> vec3f {
  let short = max(1.0, min(U.resolution.x, U.resolution.y));
  var sum = vec3f(0.0);
  for (var i = 0; i < ${FIRE_LIGHTS}; i++) {
    let at = U.fireAt[i];
    let d = (uv - at.xy) * U.resolution / (short * max(at.z, 0.01));
    let s = 1.0 + dot(d, d);
    sum += U.fireLight[i].rgb / (s * s);
  }
  return sum;
}

/* What the black water lets by: through is the dish's own transmission as drawn, clear the share of the gap that is oil or air. */
fn inkLeft(through: vec3f, clearing: f32) -> f32 {
  let taken = -log(lightOf(clamp(through, vec3f(1e-4), vec3f(1.0))));
  let share = exp(-${INK_THIN.toFixed(2)} * (taken.r + taken.g + taken.b) / 3.0) * (1.0 - clamp(clearing, 0.0, 1.0));
  return exp(-U.inkWater * ${INK_ABS.toFixed(2)} * share);
}

/* The picture with the ink standing in the dish. */
fn blackWaterOver(c: vec3f, ink: f32) -> vec3f {
  return soapEncode(soapDecode(clamp(c, vec3f(0.0), vec3f(1.0))) * ink);
}

/* The picture with the fires for a lamp. */
fn fireLightOver(c: vec3f, uv: vec2f) -> vec3f {
  let lit = soapDecode(clamp(c, vec3f(0.0), vec3f(1.0))) * mix(vec3f(1.0), firesAt(uv), min(U.fireLamp, 1.0));
  let top = max(lit.r, max(lit.g, lit.b));
  let held = select(top, 0.7 + 0.3 * (1.0 - exp(-(top - 0.7) / 0.3)), top > 0.7);
  return soapEncode(lit * (held / max(top, 1e-5)));
}
`;
