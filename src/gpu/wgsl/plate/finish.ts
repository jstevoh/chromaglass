/**
 * The finish pass helpers (PLAN 50e, moved verbatim from `../plate.ts`):
 * mixer proc-amp grade, row blends, corner mark, dimmer and dither, shared by
 * the display pass, `../post.ts`, `../glint.ts` and `../focus.ts`.
 */

import { DITHER_HASH_WGSL } from '../ditherHash';
import { PICTURE_OUT_WGSL } from '../physicalLight';

/**
 * The dimmer, the mark and the dither — the GLSL's FINISH_GLSL, which the
 * plate shares with the post chain's finish.
 *
 * `gl_FragCoord` counts rows up from the bottom and WebGPU's `position`
 * counts them down from the top, so the dither's hash is given the GL's
 * coordinate: the pattern is fixed per pixel and a frame drawn either way has
 * to dither the same (so the hash is ditherHash.ts's, in integers).
 */
export const FINISH_WGSL = /* wgsl */ `
${DITHER_HASH_WGSL}
/*
  The mixer's grade (lib/mixer.ts): brightness, contrast, saturation and hue,
  the four a video proc amp has, applied to one source's picture before it is
  laid over what is under it. The formulas are the CSS filter functions', in
  that order: brightness a gain, contrast about mid-grey, saturation and hue
  the Rec. 709 matrices the filter spec gives. Unlike the filters, nothing is
  clamped to 1 on the way: the plate carries light above 1 into the camera and
  the post chain, and a grade that clipped it would flatten a highlight the
  source had not asked to lose. Below 0 is clamped, since there is no light
  darker than none.

  Skipped at 1, 1, 1 and 0, rather than run as an identity. (x - 0.5) * 1 +
  0.5 is not x in the last bit, and "a look made before the mixer is the same
  picture" is meant to the bit.
*/
fn gradeMix(c: vec3f, g: vec4f) -> vec3f {
  if (g.x == 1.0 && g.y == 1.0 && g.z == 1.0 && g.w == 0.0) { return c; }
  var o = c * g.x;
  o = (o - 0.5) * g.y + 0.5;
  o = mix(vec3f(dot(o, vec3f(0.2126, 0.7152, 0.0722))), o, g.z);
  if (g.w != 0.0) {
    let k = cos(g.w);
    let n = sin(g.w);
    o = vec3f(
      dot(o, vec3f(0.213 + k * 0.787 - n * 0.213, 0.715 - k * 0.715 - n * 0.715, 0.072 - k * 0.072 + n * 0.928)),
      dot(o, vec3f(0.213 - k * 0.213 + n * 0.143, 0.715 + k * 0.285 + n * 0.140, 0.072 - k * 0.072 - n * 0.283)),
      dot(o, vec3f(0.213 - k * 0.213 - n * 0.787, 0.715 - k * 0.715 + n * 0.715, 0.072 + k * 0.928 + n * 0.072)));
  }
  return max(o, vec3f(0.0));
}

/*
  A mixer row laid over what is under it by the blend the operator picked
  (lib/mixer.ts, \`MixBlend\`; PLAN.md §11 step 3). \`c\` is what is under the
  row, \`s\` the row's own graded picture, \`a\` its level times whatever alpha
  it has of its own (the logo's card, the back plate's dye).

  Mode 0 is the row's own way in, which each row keeps where it always was,
  so a caller only asks this for 0 when its own way *is* a plain mix by \`a\`
  (the logo). Screen is written as the mix of the screen formula by \`a\`, not
  as screening \`s·a\`: the two are the same number for light at or under
  white (c + a·s·(1 − c) either way), and writing all four as a mix by \`a\`
  (add aside) makes the level mean the same thing on each: how far from
  what is under the row toward the blend. Add is not clamped here, because a
  frame carries light above 1 into the camera and the post chain and is
  clamped once, at the end. Key is a luma key on the row itself: its dark
  drops out over a soft edge 0.18 wide from \`keyLo\`, the Film Key's own
  width. The film passes its Film Key there, so that control keys the film
  on either of its two ways in; every other row passes 0.18, Film Key's
  default, so that a key on any row starts where the film's does.
*/
fn mixBlendOf(v: f32) -> i32 { return i32(v + 0.5); }

const MIX_KEY_LO = 0.18;
// The back plate as a filter (blendMode 5, layer1.ts): its light and its colour raised to stand in the front's beam.
const FILTER_GAIN = 1.4;
const FILTER_SAT = 1.3;

/*
  A row's named blend (the Mixer's Blend picker: Screen, Add, Multiply, Key)
  stays the operation it is named, on display values, as the second plate's
  Blend Mode does (PLAN 38p-2): it is a chosen operation, not two lights.
  A row's own way (mode 0, in mixSourcesAt and mixLamp) is the physics, and
  that is done on light (plateLight.ts).
*/
fn blendRowKeyed(c: vec3f, s: vec3f, a: f32, mode: i32, keyLo: f32) -> vec3f {
  if (mode == 1) { return mix(c, 1.0 - (1.0 - c) * (1.0 - clamp(s, vec3f(0.0), vec3f(1.0))), a); }
  if (mode == 2) { return c + s * a; }
  if (mode == 3) { return mix(c, c * s, a); }
  if (mode == 4) { return mix(c, s, a * smoothstep(keyLo, keyLo + 0.18, dot(s, vec3f(0.299, 0.587, 0.114)))); }
  return mix(c, s, a);
}
fn blendRow(c: vec3f, s: vec3f, a: f32, mode: i32) -> vec3f { return blendRowKeyed(c, s, a, mode, MIX_KEY_LO); }

/*
  The logo, laid over a picture at level. The finish lays it over the
  finished frame when it is at the top of the mixer's stack, as it always
  was; the display pass lays it in lower down when the operator has moved it
  under the film or a plate, which is a slide in the stack rather than a
  title over the show (lib/mixer.ts).
*/
fn markLayer(color: vec3f, uvScreen: vec2f, level: f32, markTex: texture_2d<f32>) -> vec3f {
  if (level <= 0.001) { return color; }
  let m = (uvScreen - U.markRect.xy) / max(U.markRect.zw, vec2f(1e-4)) * 0.5 + 0.5;
  if (m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0) {
    let mark = tex2(markTex, vec2f(m.x, 1.0 - m.y));
    return blendRow(color, gradeMix(mark.rgb, U.markGrade), mark.a * level, mixBlendOf(U.markBlend));
  }
  return color;
}

/*
  Night (lib/nightLamp.ts, PLAN 62-3) is the last thing the light goes
  through, over the logo too: the glass is on the lens, and a white logo left
  at full over a picture a third as bright is the one thing in the room that
  dazzles. It is after the exposure, which would otherwise open up and hand the
  light back. (Classic with the camera on and no chain finishes in the plate's own pass,
  so there the lens's bloom is of the darker picture, as it is for the dimmer.) A gain on the display's values is exactly a gain on
  the light, since the two are a power apart (physDisplay), and at 1, 1, 1 it
  is the picture to the bit.
*/
fn finishLight(color: vec3f, uvScreen: vec2f, markTex: texture_2d<f32>) -> vec3f {
  return markLayer(color * U.dimmer, uvScreen, U.markOn, markTex) * U.nightLamp;
}

fn ditherOut(outColor: vec3f, fragGl: vec2f) -> vec4f {
  let dth = hashFinish(fragGl) + hashFinish(fragGl + vec2f(17.31, 5.73)) - 1.0;
  let lit = step(1.0 / 255.0, max(outColor.r, max(outColor.g, outColor.b)));
  return vec4f(outColor + dth * lit / 255.0, 1.0);
}

fn finishFrame(outColor: vec3f, uvScreen: vec2f, fragGl: vec2f, markTex: texture_2d<f32>) -> vec4f {
  return ditherOut(finishLight(outColor, uvScreen, markTex), fragGl);
}
${PICTURE_OUT_WGSL}`;
