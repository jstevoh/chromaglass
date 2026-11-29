/**
 * The Physical light path: the scene carried as unclipped light, and the one
 * place it becomes a picture (PLAN 52-2).
 *
 * What was reported. The owner, 2026-11-28: the looks read as "cartoon versus
 * photograph". The code audit of the same day found the reason that sits
 * under every look: the whole picture is held in display values and the
 * display pass ends in a clamp (saturate3, which holds every channel inside
 * 0..1). A glint, a caustic's focus or two beams crossing are many times the
 * lamp's white on a real wall, and a camera pointed at that wall keeps them
 * as highlights with a shape and a colour; a clamp makes each a flat patch of
 * the brightest value the canvas has, with a hard edge, in whatever hue the
 * clip left. The camera's bloom then sampled that clamped 8-bit picture, so
 * a highlight ten times the lamp spread exactly as much light as one just
 * over the knee. And the camera's roll-off, the film stock's shoulder and the
 * finish each ran on encoded values, three curves that never saw more than 1.
 *
 * What this is. With Light at Physical (settings.lightModel, 0 Classic by
 * default), the passes between the plate and the screen hand each other
 * light: linear, unclipped, in half floats.
 *
 *   display -> lens and focus passes -> camera -> film stock -> FINISH
 *
 * - The display's saturation grade keeps its floor and loses its ceiling
 *   (gradeOut: saturate3 asked with a top of GRADE_TOP lamps), and its
 *   result is decoded once (sceneOf) into the chain's half-float picture.
 * - The lens pass (glitter, side light), each projector's focus, the camera's
 *   depth of field and bloom already summed light (38p); they decoded their
 *   input and encoded their output. On Physical their input is light already
 *   (lightIn) and they hand light on (lightOut), so nothing between the
 *   display and the finish is rounded to 8 bits or cut at 1.
 * - The finish is the only place light becomes a picture (shownOf): the
 *   exposure, one filmic curve (toneCurve), the encode. The dimmer, the mark
 *   and the dither follow as they always did (FINISH_WGSL).
 * - With film stock in the chain the stock's own characteristic curve is the
 *   curve: what it photographed is a print, whose white is the screen's.
 *   The share of the picture the Film Stock dial leaves unphotographed takes
 *   toneCurve there, in the stock's pass, and the finish only encodes.
 *
 * The curve. Below TONE_KNEE of the lamp's white the light is shown as it
 * is, so the body of a look is the picture Classic draws. Above it the
 * colour's brightest channel rolls off along a shoulder that meets the
 * screen's white at TONE_WHITE times the lamp, with no corner at the knee
 * (the slope is 1 on both sides), and the other two channels are scaled
 * with it. So a colour at or under the lamp keeps its hue and its
 * saturation exactly: a dye is the lamp filtered, its brightest channel is
 * the lamp's at most, and a light show is saturated dye from edge to edge,
 * which a curve must not wash out. (The first curve here took the shoulder
 * on luminance and brought what was left past the screen toward white. It
 * read well on paper and `npm run hdr` said what it did to a dye: an
 * orange at the lamp's own level, 1, 0.5, 0.1, lost half its saturation,
 * 0.90 to 0.51, because its red was past the knee while its luminance was
 * not.) Past the lamp is where there is light no dye made, a glint or a
 * caustic's focus, and there the colour moves toward white as it
 * brightens, all the way at TONE_WHITE: what film and an eye both do with
 * a light too bright for them (a hot red goes pink, then white), and what
 * a per-channel clip does not (a hot orange clips to yellow).
 *
 * The cost of a shoulder is that the lamp's own white no longer sits at the
 * top of the screen: at knee 0.5 and white 8, light 1.0 is shown at 0.751,
 * display value 0.878 (224 of 255), and the 31 levels above it hold
 * everything up to eight lamps. That is a photograph's exposure of the wall.
 * A screen that is not HDR has no white above white, so room for highlights
 * can only be taken from the lamp, and how much is taste: the first look
 * drawn both ways (Classic, 58% bare lamp ground, nothing past the lamp)
 * came out the same dyes on a ground 31 levels greyer, for no highlight at
 * all. So the knee is the Light dial's to place (toneKnee): just above 0 it
 * sits at the lamp, the lamp's white stays at the top of the screen and a
 * highlight past it only keeps its hue as it clips; at 1 it is at
 * TONE_KNEE. Classic stays the default until the owner has judged films of
 * both (52-2's judging page). An exposure dial, and metering, are 52-2b.
 *
 * Why not rg11b10ufloat for the picture, as the brief for 52-2 suggested
 * where alpha is not needed. It holds light in 11, 11 and 10 bits with 6-
 * and 5-bit mantissas and no sign: one step is 1/64 of the value in red and
 * green and 1/32 in blue, at every level. Encoded for the screen that is a
 * step of 1.8 levels of 255 at white in red and green and 3.6 in blue, in a
 * picture whose subject is a smooth gradient of dye; rgba16float's step is
 * 1/1024, 0.1 of a level. So the picture stays rgba16float, and rg11b10 is
 * for light that is blurred before anyone sees it (the glare's pyramid, 52-2c).
 *
 * The projector pass stays after the finish and reads the finished picture.
 * A projector is handed an encoded signal and its gain and gamma are the
 * machine's response to that signal, so grading the encoded picture is the
 * physical order, not a shortcut (its beams' sum, 38p-1, is the open part).
 *
 * `npm run hdr` measures the curve on the adapter against the twin below,
 * and the Physical display against Classic on the real plate.
 */

import { SCREEN_TOP_MAX } from '../../lib/screenRange';

/** Where the shoulder starts with Light at 1, as a share of the lamp's white (light); at Light 0+ it starts at the lamp. */
export const TONE_KNEE = 0.5;

/** The knee the Light dial (0 to 1) asks for: the lamp's white at none, TONE_KNEE at full. */
export function toneKnee(light: number): number {
  return 1 - (1 - TONE_KNEE) * Math.max(0, Math.min(1, light));
}
/** The light, in lamps, that meets the screen's white. */
export const TONE_WHITE = 8;
/** The finish's exposure on Physical: a gain on the light before the curve (52-2b gives it a dial). */
export const PHYSICAL_EXPOSURE = 1;

/** The smallest stretch of the screen the shoulder is given: at Light 0+ the knee is at the lamp and there is none, which would divide by nothing. */
const TONE_SPAN_MIN = 1e-4;

/** The shoulder on one number with its knee at `knee`, the CPU's twin of toneShoulder below. */
export function toneShoulder(x: number, knee = TONE_KNEE): number {
  if (x <= knee) return Math.max(0, x);
  const span = Math.max(1 - knee, TONE_SPAN_MIN);
  const s = (x - knee) / span;
  const q = (TONE_WHITE - knee) / span;
  return Math.min(1, knee + span * (s * (1 + s / (q * q))) / (1 + s));
}

/** How far a colour whose brightest channel is `m` lamps has gone to white: none at the lamp, all at TONE_WHITE, with no corner at the lamp. */
export function toneWhiten(m: number): number {
  if (m <= 1) return 0;
  const t = Math.min(1, Math.log(m) / Math.log(TONE_WHITE));
  return t * t;
}

/** The whole curve on a colour of light, the CPU's twin of toneCurve below. */
export function toneCurve(l: readonly [number, number, number], knee = TONE_KNEE): [number, number, number] {
  const c = l.map((v) => Math.max(0, v)) as [number, number, number];
  const m = Math.max(c[0], c[1], c[2]);
  if (m <= knee) return c;
  const top = toneShoulder(m, knee);
  const t = toneWhiten(m);
  return c.map((v) => { const d = v * (top / m); return d + (top - d) * t; }) as [number, number, number];
}

/*
  On a screen with headroom (PLAN 52-3, lib/screenRange.ts) the screen's top
  is `top` times its white instead of its white, and the curve is the same
  rule about that top: the knee at the dial's share of it, the shoulder
  meeting it at TONE_WHITE lamps, and a colour going to white past it. The
  lamp's white is then under the knee wherever the screen has room for it
  (at Light 1 and two stops of headroom the knee is at the lamp), so the
  lamp is shown at the screen's white, where an SDR screen has to put it
  under, and the light above it is shown as light above white. Under the
  knee the light shown is the light, as on SDR: the body of a look is the
  same picture on either screen.

  At top 1 these are not used at all (`toneCurveTo` hands over to
  toneCurve, and the finish takes its old path): the same arithmetic in
  another arrangement is not the same bits on a compiler that fuses, and an
  SDR screen is promised today's picture to the bit.
*/

/** The shoulder on one number toward a screen whose top is `top` times its white (`knee` the dial's share), the CPU's twin of toneShoulderTo below. */
export function toneShoulderTo(x: number, knee: number, top: number): number {
  if (top <= 1) return toneShoulder(x, knee);
  const k = knee * top;
  if (x <= k) return Math.max(0, x);
  const span = Math.max(top - k, TONE_SPAN_MIN * top);
  const s = (x - k) / span;
  const q = (TONE_WHITE - k) / span;
  return Math.min(top, k + span * (s * (1 + s / (q * q))) / (1 + s));
}

/** The whole curve toward a screen whose top is `top` times its white, the CPU's twin of toneCurveTo below. */
export function toneCurveTo(l: readonly [number, number, number], knee: number, top: number): [number, number, number] {
  if (top <= 1) return toneCurve(l, knee);
  const c = l.map((v) => Math.max(0, v)) as [number, number, number];
  const m = Math.max(c[0], c[1], c[2]);
  if (m <= knee * top) return c;
  const shown = toneShoulderTo(m, knee, top);
  const w = m <= top ? 0 : Math.min(1, Math.log(m / top) / Math.log(TONE_WHITE / top)) ** 2;
  return c.map((v) => { const d = v * (shown / m); return d + (shown - d) * w; }) as [number, number, number];
}

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

/**
 * The functions every pass on the path shares. Each reads `U.lightModel`,
 * the Light dial as a float: 0 Classic, above it Physical with the knee
 * that much of the way from the lamp to TONE_KNEE; and negative, which only
 * the post chain's finish is ever told, the same dial with the curve
 * already taken (the film stock's). So the struct of any shader that
 * includes this names it so.
 * Self-contained: it does not need LIGHT_WGSL, because the focus pass has
 * its own toLinear and never included it.
 */
export const PHYSICAL_WGSL = /* wgsl */ `
fn physicalOn() -> bool { return U.lightModel != 0.0; }
fn toneKnee() -> f32 { return 1.0 - ${f(1 - TONE_KNEE)} * clamp(abs(U.lightModel), 0.0, 1.0); }
fn physLight(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.0)), vec3f(2.2)); }
fn physDisplay(l: vec3f) -> vec3f { return pow(max(l, vec3f(0.0)), vec3f(1.0 / 2.2)); }

/* What a picture between two passes holds, as light: itself on Physical, decoded on Classic. */
fn lightIn(c: vec3f) -> vec3f {
  if (physicalOn()) { return max(c, vec3f(0.0)); }
  return physLight(c);
}
/* Light, as the picture between two passes holds it. */
fn lightOut(l: vec3f) -> vec3f {
  if (physicalOn()) { return max(l, vec3f(0.0)); }
  return physDisplay(l);
}
/* The display's own colour (display values, past 1 where the plate is brighter than the lamp) into that picture. */
fn sceneOf(c: vec3f) -> vec3f {
  if (physicalOn()) { return physLight(c); }
  return c;
}

fn toneShoulder(x: f32) -> f32 {
  let knee = toneKnee();
  if (x <= knee) { return max(x, 0.0); }
  let span = max(1.0 - knee, ${TONE_SPAN_MIN});
  let s = (x - knee) / span;
  let q = (${f(TONE_WHITE)} - knee) / span;
  return min(1.0, knee + span * (s * (1.0 + s / (q * q))) / (1.0 + s));
}

/* Light to the light the screen shows: itself under the knee, its brightest channel on the shoulder above (hue and saturation kept), and past the lamp toward white. */
fn toneCurve(l: vec3f) -> vec3f {
  let c = max(l, vec3f(0.0));
  let m = max(c.r, max(c.g, c.b));
  if (m <= toneKnee()) { return c; }
  let top = toneShoulder(m);
  let d = c * (top / m);
  if (m <= 1.0) { return d; }
  let t = min(1.0, log(m) / ${f(Math.log(TONE_WHITE))});
  return mix(d, vec3f(top), t * t);
}

/* Light as the film or the sensor is given it: the exposure, then the curve. */
fn tonedOf(l: vec3f) -> vec3f { return toneCurve(l * ${f(PHYSICAL_EXPOSURE)}); }

/*
  A picture between passes as the display values the finish lays the dimmer
  and the mark on. A negative lightModel says the picture has been through
  a curve already (the film stock's own, wgsl/post.ts) and is only encoded:
  two shoulders, one after the other, put a print's white at the lamp's 224.
*/
fn shownOf(c: vec3f) -> vec3f {
  if (U.lightModel < 0.0) { return physDisplay(c); }
  if (U.lightModel > 0.0) { return physDisplay(tonedOf(c)); }
  return c;
}

/* The curve toward a screen whose top is top times its white (PLAN 52-3): the knee at the dial's share of the top, white at TONE_WHITE lamps, whitening past the top. Never asked at top 1. */
fn toneShoulderTo(x: f32, top: f32) -> f32 {
  let knee = toneKnee() * top;
  if (x <= knee) { return max(x, 0.0); }
  let span = max(top - knee, ${TONE_SPAN_MIN} * top);
  let s = (x - knee) / span;
  let q = (${f(TONE_WHITE)} - knee) / span;
  return min(top, knee + span * (s * (1.0 + s / (q * q))) / (1.0 + s));
}
fn toneCurveTo(l: vec3f, top: f32) -> vec3f {
  if (top <= 1.0) { return toneCurve(l); }
  let c = max(l, vec3f(0.0));
  let m = max(c.r, max(c.g, c.b));
  if (m <= toneKnee() * top) { return c; }
  let shown = toneShoulderTo(m, top);
  let d = c * (shown / m);
  if (m <= top) { return d; }
  let t = min(1.0, log(m / top) / log(${f(TONE_WHITE)} / top));
  return mix(d, vec3f(shown), t * t);
}
/*
  shownOf for a screen whose top is top times its white. Classic stays cut
  at the lamp's white, which is the screen's white here as it always was
  (the 8-bit canvas cut it; a half-float one would not). After a film
  stock the stock's own curve has met white already, and is only encoded.
*/
fn shownOn(c: vec3f, top: f32) -> vec3f {
  if (top <= 1.0) { return shownOf(c); }
  if (U.lightModel < 0.0) { return physDisplay(c); }
  if (U.lightModel > 0.0) { return physDisplay(toneCurveTo(c * ${f(PHYSICAL_EXPOSURE)}, top)); }
  return min(c, vec3f(1.0));
}
/*
  Display values in sRGB's primaries, as the same display values in Display
  P3's: decoded with the path's own gamma (physLight), the 3x3 from Rec. 709
  to P3 primaries at D65 (each row sums to 1, so a grey stays the grey it
  was), and encoded again. A colour inside sRGB is the same colour on the
  P3 canvas; nothing in the scene is wider than sRGB yet (52-3b).
*/
fn p3Display(c: vec3f) -> vec3f {
  let l = physLight(c);
  let p = vec3f(
    dot(l, vec3f(0.8224621, 0.1775380, 0.0)),
    dot(l, vec3f(0.0331941, 0.9668058, 0.0)),
    dot(l, vec3f(0.0170827, 0.0723974, 0.9105199)));
  return physDisplay(p);
}
`;

/**
 * The end of a pass that may finish the frame (the display, the lens pass,
 * the focus passes), after FINISH_WGSL: mode 1 finishes (the dimmer, the
 * mark, the dither), 2 only dithers (into the camera's 8-bit scene, which is
 * Classic's alone: on Physical the camera's scene is half float and nothing
 * is dithered into it), 0 hands the picture on as it is.
 *
 * Mode 1 finishes for the screen it is drawn on (PLAN 52-3): with the
 * uniforms' `screenTop` above 1 the curve meets that top instead of the
 * screen's white (shownOn), and with `screenGamut` at 1 the finished
 * display values are given in Display P3's primaries. A pass whose uniforms
 * never set them reads 0 for both, and takes the finish it always took,
 * the same text: that is every SDR screen, the projector's sources, the
 * lab and the phone.
 */
export const PICTURE_OUT_WGSL = /* wgsl */ `
fn screenTop() -> f32 { return clamp(U.screenTop, 1.0, ${f(SCREEN_TOP_MAX)}); }
fn pictureOut(c: vec3f, mode: i32, uv: vec2f, fragGl: vec2f, markTex: texture_2d<f32>) -> vec4f {
  if (mode == 1) {
    let top = screenTop();
    if (top <= 1.0 && U.screenGamut < 0.5) { return finishFrame(shownOf(c), uv, fragGl, markTex); }
    var shown = finishLight(shownOn(c, top), uv, markTex);
    if (U.screenGamut > 0.5) { shown = p3Display(shown); }
    return ditherOut(shown, fragGl);
  }
  if (mode == 2 && !physicalOn()) { return ditherOut(c, fragGl); }
  return vec4f(c, 1.0);
}
`;

/** The most the Physical grade lets a channel reach. In the display's own values, where the grade runs (sceneOf decodes them after it): TONE_WHITE lamps is 2.57 there and 64 is some 9,400 lamps, so it never binds where saturate3's 1 always did, and a half float holds it. */
export const GRADE_TOP = 64;

/**
 * The display's saturation grade, with its ceiling lifted on Physical.
 *
 * Classic's (saturate3, wgsl/plate.ts) holds every channel inside 0..1 and
 * is careful about both ends: a push that would take a channel under none
 * or past the screen's white is eased off so the hue is kept. The floor is
 * physics (there is no negative light) and Physical keeps it; the ceiling
 * is the canvas's, and on Physical it is the finish's to deal with, so the
 * same function is asked with `top` at GRADE_TOP instead of 1. At
 * top 1 the arithmetic is Classic's, constant for constant.
 *
 * (The first Physical grade was the bare push, the luminance plus s times
 * the difference, cut at none. Every look's Saturation is past 1, and on a
 * lamp ground the bare push took a dye's weakest channel under none where
 * saturate3 eases off: a green read 12, 42, 1 on Classic and 7, 46, 0 on
 * Physical, far under the knee, where the two must be one picture.)
 *
 * After saturate3 in the display's text, with the path's own functions.
 */
export const GRADE_WGSL = /* wgsl */ `
fn gradeOut(c: vec3f, s: f32) -> vec3f {
  if (physicalOn()) { return saturate3(c, s, ${f(GRADE_TOP)}); }
  return saturate3(c, s, 1.0);
}
`;

/** What the display's shader takes besides the finish: the grade and the path's functions. */
export const DISPLAY_LIGHT_WGSL = `${GRADE_WGSL}${PHYSICAL_WGSL}`;
