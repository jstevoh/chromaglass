/**
 * The black light on the plate (PLAN 62-1): lib/blackLight.ts's model, a pixel
 * at a time. That module says what was asked, where every number comes from and
 * what is left out; this one says how the plate uses it.
 *
 * Laid after the back plate, the bubbles and the drops (plate/display.ts), and
 * not with the water's own glow in the covers: the plate is drawn front first
 * and the back dish filters what is there, so a glow laid in the covers would
 * be filtered by the dish underneath it. A bubble needs nothing here, since the
 * air is already cut out of the dye this reads.
 *
 * Two plates. The tube is under both dishes, so its light reaches the front
 * one through whatever the back one has absorbed, and the back one's glow
 * reaches the lens through the front one's colour. Each plate's decode leaves
 * its transmission in a private here (uvFront in layer0.ts, uvBehind in
 * layer1.ts, both behind the same gate as this), because by the time the glow is
 * laid each dish's dye is only a colour in the picture.
 *
 * The white lamp goes out as the tube comes in: UV Lamp 0 to 1 is a crossfade
 * between two real lamps on two real dimmers, and past 1 is more tubes. So the
 * picture the lamp made is scaled, all of it (a rim, a glint and a bubble are
 * the lamp's light too), and the glow is added to what is left.
 *
 * Brighter than the wall's white. A deep pool under three tubes passes 1, and
 * clipping each channel by itself would turn orange to yellow and green to
 * white, which is the one thing a glowing dye never does. The light is held to
 * white by its brightest channel, on a soft shoulder from 0.7, so it keeps its
 * colour.
 */
import { BAND_ABS, BAND_LIGHT, UV_ABS, UV_EXPOSURE, UV_LEAK } from '../../lib/blackLight';

const v3 = (v: readonly number[]): string => `vec3f(${v.map((n) => n.toFixed(4)).join(', ')})`;

/** One band's line of the sum: what the inks take from it, and what they give it. */
const bandLine = (band: number): string => `
  light += slabGlow(a, soot + dot(inks, ${v3(BAND_ABS.map((ink) => ink[band]))})) * (
    ${BAND_LIGHT.map((ink, i) => `${v3(ink[band])} * took.${'xyz'[i]}`).join(' + ')});`;

export const BLACK_LIGHT_WGSL = /* wgsl */ `
/* Each plate's own transmission, display-encoded as dyeThrough is; 1 where there is no dye or no plate. */
var<private> uvFront: vec3f = vec3f(1.0);
var<private> uvBehind: vec3f = vec3f(1.0);

/* The white lamp's share still burning: 1 with UV Lamp at 0. */
fn lampLeft() -> f32 { return 1.0 - clamp(U.uvLamp, 0.0, 1.0); }

fn slabGlow(a: f32, b: f32) -> f32 {
  let d = b - a;
  // The divisor is kept off zero as well as the branch: select works both sides out.
  let far = (exp(-a) - exp(-b)) / select(d, 1.0, abs(d) < 1e-3);
  return select(far, exp(-0.5 * (a + b)), abs(d) < 1e-3);
}

/* A plate's glow in linear light (rgb) and the share of the tube it lets by (a); level is the mixer's, the dye's own share. */
fn uvGlow(through: vec3f, level: f32) -> vec4f {
  let taken = max(-log(lightOf(max(through, vec3f(1e-4)))), vec3f(0.0)) * level;
  let soot = min(taken.r, min(taken.g, taken.b));
  let inks = taken.bgr - soot;
  let took = inks * ${v3(UV_ABS)};
  let a = soot + took.x + took.y + took.z;
  var light = vec3f(0.0);${[0, 1, 2, 3, 4, 5].map(bandLine).join('')}
  return vec4f(max(light, vec3f(0.0)), exp(-a));
}

fn blackLightOver(c: vec3f, filter0: vec3f) -> vec3f {
  let front = uvGlow(uvFront, U.mixLevel.y);
  let back = uvGlow(uvBehind, 1.0);   // its level is in uvBehind already
  let filt = lightOf(pow(clamp(filter0, vec3f(0.0), vec3f(1.0)), vec3f(U.mixLevel.y)));
  let lamp = soapDecode(clamp(c, vec3f(0.0), vec3f(1.0)));
  let glow = ${UV_EXPOSURE.toFixed(1)} * (front.rgb * back.a + back.rgb * filt) + ${v3(UV_LEAK)} * front.a * back.a;
  let lit = lamp * lampLeft() + glow * U.uvLamp;
  let top = max(lit.r, max(lit.g, lit.b));
  let held = select(top, 0.7 + 0.3 * (1.0 - exp(-(top - 0.7) / 0.3)), top > 0.7);
  return soapEncode(lit * (held / max(top, 1e-5)));
}
`;
