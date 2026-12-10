/**
 * Display fragment outputs and Mixer source helpers — LED platform, gel wheel,
 * Wilfred lumia, film frame, under-glass lamp and above-glass source stack
 * (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { FILM_FRAME_WGSL } from '../plateFilm';
import { LAMP_MIX_WGSL } from '../plateLamp';

export const DISPLAY_MIXER_WGSL = /* wgsl */ `
struct FsOut {
  @location(0) color: vec4f,
  @location(1) aux: vec4f,     // for the camera: normal.xy (biased), dye height, bubble mask
  @location(2) share: vec4f,   // B's share (gpu/focus.ts)
};

/*
  The mixer's stack (lib/mixer.ts).

  Six sources can move: the LED ring (mixPos.x), the back plate (.y),
  the film (.z) and the logo (.w), the gel wheel (mixPos2.x) and the lumia
  (mixPos2.y), each told its row in the stack of seven, 0 at the bottom. The
  front plate cannot move; it is the glass the lamp shines through, at row
  mixPos2.z, and every row under it is the lamp.

  Everything is still drawn in one pass, so an order is a matter of *where in
  this pass* a source is laid in, and there are three places:

    - under the front plate, as the lamp: only the LED ring, the gel and the
      lumia can be there, built bottom up into the light the glass is lit by;
    - between the front plate and the back plate: whatever sits below the back
      plate, laid in before it, and so under the hot-spot, the droplets and the
      bubbles too, which belong to the glass;
    - over both plates, where the film always went: whatever sits above the
      back plate, in order. The logo at the very top is left to the finish, as
      it always was, so it stays over the post chain's effects and out of the
      dimmer, which is what a title over the show wants.

  At the order the shader always had (the ring, the gel and the lumia the lamp
  in that order, then the front plate, the back plate, the film and the logo)
  the lamp is built in the order it always was and the second place is empty,
  and the film is laid in where it always was, with the same arithmetic, so
  the picture does not change.
*/
fn mixLevelled(under: vec3f, over: vec3f, level: f32) -> vec3f {
  // A fader of light, its level a dimmer's (levelShare), exact at both ends
  // (plateLight.ts): mix(a, b, 1) may be written a + (b - a) * 1, which is
  // not b in the last bit.
  return mixLight(under, over, levelShare(level));
}

/** The LED platform's light at uv: its wheel of colour, graded, and the bevel toward its rim. */
fn ledLight(uv: vec2f) -> vec3f {
  let centered = (uv - 0.5) * U.resolution;
  let raw = select(ledColor(fract(atan2(centered.y, centered.x) / (2.0 * PI) + 0.5 + U.ledAngle)), U.ledColor, U.ledMode == 0);
  let lc = gradeMix(raw, U.mixGrade[0]);
  let dist = length(centered);
  let maxR = max(U.resolution.x, U.resolution.y) * 0.8;
  let bevel = 1.0 - smoothstep(maxR * 0.5, maxR, dist) * 0.8;
  return lc * bevel;
}

/** The gel wheel's colour at uv: four segments turning, graded, soft where one meets the next. */
fn gelColor(uv: vec2f) -> vec3f {
  let aspect = U.resolution.x / max(1.0, U.resolution.y);
  let gc = (uv - 0.5) * vec2f(aspect, 1.0);
  let ga = fract(atan2(gc.y, gc.x) / (2.0 * PI) + U.gelAngle);
  let seg = ga * 4.0;
  let gi = i32(floor(seg));
  let gf = fract(seg);
  var g0 = U.gel3;
  var g1 = U.gel0;
  if (gi == 0) { g0 = U.gel0; g1 = U.gel1; }
  else if (gi == 1) { g0 = U.gel1; g1 = U.gel2; }
  else if (gi == 2) { g0 = U.gel2; g1 = U.gel3; }
  return gradeMix(mix(g0, g1, smoothstep(0.86, 1.0, gf)), U.mixGrade[4]);
}

/** The lumia's light at uv: Wilfred's slow folded sheets, in two of the look's dyes, graded. */
fn lumiaLight(uv: vec2f) -> vec3f {
  let aspect = U.resolution.x / max(1.0, U.resolution.y);
  let lp = uv * vec2f(aspect, 1.0) * 1.35;
  let lt = U.time * 0.035;
  let h = fbm3(lp + vec2f(lt * 0.7, -lt * 0.4)) * 0.6 + fbm3(lp * 2.1 - vec2f(lt * 0.3, lt * 0.5)) * 0.4;
  let sheet = pow(abs(sin(h * 9.42 + lt)), 3.0);
  let veil = 0.25 + 0.75 * fbm3(lp * 0.6 + vec2f(lt * 0.2, lt * 0.15));
  let lcol = gradeMix(mix(U.lumiaA, U.lumiaB, smoothstep(0.25, 0.75, fbm3(lp * 0.7 + lt))), U.mixGrade[5]);
  return lcol * (0.12 + 0.9 * sheet) * veil;
}

${FILM_FRAME_WGSL}
${LAMP_MIX_WGSL}

/** A beam over the plate, k of its light: it adds, as light (plateLight.ts). */
fn screenOver(c: vec3f, light: vec3f, k: f32) -> vec3f { return displayOf(lightOf(c) + lightOf(light) * levelShare(k)); }

/**
 * The movers whose place is in [lo, hi), laid over color bottom first. Only
 * ever asked for rows above the front plate: the rows under it are the lamp
 * (mixLamp), not beams.
 *
 * Above the glass the LED ring and the lumia are beams of their own, screened
 * over what is under them. The gel is a filter in front of the lens, the
 * same gelFilter as under the glass.
 */
fn mixSourcesAt(color: vec3f, lo: f32, hi: f32, uv: vec2f, uvScreen: vec2f, fluid0: vec4f, normal0: vec3f) -> vec3f {
  var c = color;
  for (var p = 0; p < 7; p++) {
    let fp = f32(p);
    if (fp < lo || fp >= hi) { continue; }
    if (U.ledPlatform != 0 && U.mixPos.x == fp) {
      let m = mixBlendOf(U.mixBlend.x);
      if (m == 0) { c = screenOver(c, ledLight(uv), U.mixLevel.x); } else { c = blendRow(c, ledLight(uv), U.mixLevel.x, m); }
    }
    if (U.gelWheel > 0.001 && U.mixPos2.x == fp) {
      let m = mixBlendOf(U.mixBlend.y);
      if (m == 0) { c *= gelFilter(uv); } else { c = blendRow(c, gelColor(uv), U.gelWheel, m); }
    }
    if (U.lumia > 0.001 && U.mixPos2.y == fp) {
      let m = mixBlendOf(U.mixBlend.z);
      if (m == 0) { c = screenOver(c, lumiaLight(uv), U.lumia); } else { c = blendRow(c, lumiaLight(uv), U.lumia, m); }
    }
    /*
      The film lands on the front plate's dye, tinted by it and bent by its
      surface, as far as the front plate is there: by its level. At a level
      of 0 there is no glass in the front projector's gate, so nothing tints
      or bends the film, which is what a projector showing the film alone
      needs (PLAN.md §16b, lib/plateSources.ts). Before, the tint read the
      dye at full strength whatever the level, and the film-alone projector
      printed the front plate's liquid into the film: 10 a channel on
      average, 171 at worst, on the lab plate.
    */
    if (U.mixPos.z == fp) { c = filmOver(c, uv, vec4f(fluid0.rgb, fluid0.a * U.mixLevel.y), normal0); }
    if (U.mixPos.w == fp && fp < U.mixPos2.w) { c = markLayer(c, uvScreen, U.mixLevel.w, markTex); }
  }
  return c;
}
`;
