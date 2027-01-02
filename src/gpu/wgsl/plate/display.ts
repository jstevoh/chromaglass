/**
 * Assembled `DISPLAY_MAIN` fragment shader for the display pass: joins the
 * display stages and finishes the stage with projector dish rims, over-plate
 * polariser and mixer rows, lamp warmth, dish vignette, saturation grade,
 * Ben-Day print and `FsOut` targets (PLAN 50e, moved verbatim from `../plate.ts`).
 */

import { DISPLAY_MIXER_WGSL } from './mixer';
import { DISPLAY_BENDAY_WGSL } from './benDay';
import { DISPLAY_LAYER0_WGSL } from './layer0';
import { DISPLAY_PHASE_CHEM_WGSL } from './phaseChem';
import { MIRRORS_WGSL } from './mirrors';
import { WAX_WGSL } from './wax';
import { BLACK_LIGHT_WGSL } from '../plateBlackLight';
import { FIRE_LIGHT_WGSL } from '../plateFireLight';
import { SIDE_LAMPS_WGSL } from '../plateEdgeLight';
import { CLOCK_GLOW_WGSL } from '../plateClockGlow';
import { DISPLAY_LAYER1_WGSL } from './layer1';
import { DISPLAY_BUBBLES_DROPS_WGSL } from './bubblesDrops';

/** The display pass: the plate as it reaches the wall. */
export const DISPLAY_MAIN = /* wgsl */ `${MIRRORS_WGSL}${WAX_WGSL}${BLACK_LIGHT_WGSL}${FIRE_LIGHT_WGSL}${SIDE_LAMPS_WGSL}${CLOCK_GLOW_WGSL}${DISPLAY_MIXER_WGSL}${DISPLAY_BENDAY_WGSL}${DISPLAY_LAYER0_WGSL}${DISPLAY_PHASE_CHEM_WGSL}${DISPLAY_LAYER1_WGSL}${DISPLAY_BUBBLES_DROPS_WGSL}
  // ── Black water in the dish, and the fires for a lamp (plateFireLight.ts, PLAN 62-2) ──
  if (U.inkWater > 0.001) { outColor = blackWaterOver(outColor, inkLeft(inkFront, max(view.oil, airCover))); }
  if (U.fireLamp > 0.001) { outColor = fireLightOver(outColor, uv); }
  // ── The lamps round the dish: level places black, and what bends their light in (plateEdgeLight.ts, PLAN 62-4) ──
  if (U.edgeLamp > 0.001) {
    var bent = vec3f(0.0);
    // A physical camera keeps a height in the derive pass's z, not a slope (derive.ts), so it has only the walls' light.
    if (sharp0 && U.derivedOn > 0.5 && !(isCamera && U.cameraOn > 1)) {
      bent = edgeLiquid(relief0.xy, oplTheta(near0.z, near0.xy, dyeNormal0));
    }
    outColor = edgeLightOver(outColor, bent, glowFilter * backFilt);
  }

  // ── The chemical clock by its own light: the lamp put out, luminol on the activator alone (plateClockGlow.ts, PLAN 62-5) ──
  if (U.clockGlow > 0.001) { outColor = clockGlowOver(outColor, view.bzu); }

  // ── The black light: the lamp's picture put out, the dyes' own light laid in it (PLAN 62-1) ──
  if (U.uvLamp > 0.001) { outColor = blackLightOver(outColor, glowFilter); }

  // ── The projectors' rims ─────────────────────────────────────────
  if (U.dishSpread > 0.001) {
    var other = 0.0;
    if (U.layerCount > 1) { other = dish1.x; }
    let anyIn = max(dish0.x, other);
    outColor *= mix(1.0, anyIn, U.dishSpread);
    var rims = dish0.y;
    if (U.layerCount > 1) { rims += dish1.y; }
    // The dish's glass wall throws no light of its own (it was a warm glow,
    // PLAN 38h): its steep faces bend the lamp out of the pupil, as a drop's
    // meniscus does, a dark line at the drop band's 0.85.
    outColor *= 1.0 - 0.85 * clamp(rims, 0.0, 1.0) * U.dishSpread;
  }

  // ── Over both plates: the film projector, and the mixer's other rows ──
  if (U.projA.w < 0.5) { outColor *= U.projA.rgb; }
  // The polarising sheets are asked for here, not inside polar, so the lean display (displayLean.ts, 50e-6b)
  // can write this one test false and the whole of polar goes unreachable. polar returned c at
  // polariser <= 0.0, so a draw with the sheets out is the same bytes as before.
  var polarised = outColor;
  if (U.polariser > 0.0) { polarised = polar(outColor, fuv0); }
  outColor = mixSourcesAt(polarised, U.mixPos.y + 1.0, 7.0, uv, uvScreen, fluid0, normal0);

  // ── Lamp warmth ──────────────────────────────────────────────────
  if (U.lampWarmth > 0.001) {
    let vc = (uv - 0.5) * vec2f(aspect, 1.0);
    let vig = 1.0 - smoothstep(0.45, 1.05, length(vc) * 1.25) * 0.45;
    // The tint is the lamp's own colour (the blackbody at the slider's temperature), the whole grade
    // at this setting. The vignette is the dish's and is blended as it always was,
    // 1 - w + w*g*vig, which is tint - (tint - (1 - w)) * (1 - vig); past the old end of the travel
    // (w above 1) it stays full, tint * vig. A separately blended vignette was 4 to 6% too dark in
    // the corners at the shipped looks (the pre-push review).
    let tint = vec3f(U.lampTintR, U.lampTintG, U.lampTintB);
    outColor = outColor * (tint - (tint - vec3f(1.0 - min(U.lampWarmth, 1.0))) * (1.0 - vig));
  }

  // ── The dish ─────────────────────────────────────────────────────
  if (U.dish > 0.001) {
    let dc = (uvScreen - 0.5) * vec2f(aspect, 1.0);
    let dr = length(dc) / 0.5;
    let rimR = mix(1.9, 0.98, U.dish);
    let inside = 1.0 - smoothstep(rimR - 0.015, rimR + 0.01, dr);
    let rim = smoothstep(rimR - 0.035, rimR - 0.01, dr) * (1.0 - smoothstep(rimR - 0.005, rimR + 0.012, dr));
    let shade = 1.0 - smoothstep(rimR * 0.55, rimR, dr) * 0.35 * U.dish;
    outColor = outColor * inside * shade * (1.0 - 0.85 * rim);  // a dark wall, not a glow: see the rims above
  }

  // ── The Exposure: the iris on the plate's light (irisGain, plate/shared.ts) ──
  if (U.exposure > 0.001 && U.lampGround > 0.001) { outColor *= irisGain(); }

  // ── Saturation grade ──────────────────────────────────────────────
  outColor = gradeOut(outColor, U.saturation);

  // ── Ben-Day dots: the finished picture, printed as a comic (benDay) ──
  if (U.benDay > 0.001) {
    let benPx = vec2f(in.pos.x, select(in.pos.y, U.resolution.y - in.pos.y, FLIP_Y < 0.0));
    outColor = benDay(outColor, benPx, U.benDay, benEdge);
  }

  /*
    No film grain here. A noise of 3% was added on the plate every frame with
    no camera (PLAN 38h): a lamp through liquid onto a wall has none. Grain is the camera's or the film stock's, and the post
    chain draws it when either is on (post.ts); the finish's dither keeps
    the 8-bit steps apart.
  */

  var result: FsOut;
  result.color = pictureOut(sceneOf(outColor), U.finishInMain, uvScreen, fragGl, markTex);
  result.aux = vec4f(clamp(auxN, vec2f(-1.0), vec2f(1.0)) * 0.5 + 0.5, auxH, auxB);
  result.share = select(vec4f(wallShare, 1.0), specOut, SPEC_OUT > 0.5);
  return result;
}
`;
