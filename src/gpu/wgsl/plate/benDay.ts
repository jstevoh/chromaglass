/**
 * Ben-Day five-ink separation, overprints and halftone dot screen
 * (PLAN 50e, moved verbatim from `DISPLAY_MAIN` in `../plate.ts`).
 */

import { BENDAY_OUTLINE_WGSL } from '../plateBenDay';

export const DISPLAY_BENDAY_WGSL = /* wgsl */ `
/*
  Ben-Day dots: the picture printed as a comic panel was, which is what Roy
  Lichtenstein painted by hand at the size of a wall.

  Asked for by the owner after a screenshot of Classic at 2.8x came up covered
  in red dots on white by accident ("kinda cool, Roy Lichtenstein type style,
  but let's reserve this effect for a particular preset and a particular
  control"). The accident is another thread's to stop; this is the effect on
  purpose, behind its own control (benDay), which only the Roy look turns up.

  A comic was printed in a few flat inks on white paper, and a tint was not a
  paler ink but the same ink laid as dots: pink is red dots on white. Ben-Day
  dots, unlike a photograph's halftone, are one size all over a tint, and that
  evenness is the look. So each pixel is read as a printer would separate it:

  - its key: dark is black ink, and anything lit is paper with ink on it.
    Lichtenstein has no shading, so the key is a step, not a ramp;
  - its ink: whichever of the look's inks (BENDAY_RED, _YELLOW, _BLUE) its
    hue is nearest, at full strength, or, where the hue is far from all three,
    two of them printed over each other (benDayInkIndex): green and violet.
    Taking the pixel's own hue instead was the first try, and it printed the
    plate's gradients as gradients (red running through orange into yellow
    across one pool) and the tints as rainbow dots, which is a photograph,
    not a print;
  - its coverage: how much of the pixel is that ink rather than paper,
    (max - min) / max. Little is bare paper, some is the tint (the dots) and
    most is the solid ink.

  Then the line. A panel's shapes are drawn in black before they are coloured,
  so the edge of every solid shape is outlined, and so is the seam where one
  solid ink meets another (benDayEdge, plateBenDay.ts, on each plate's dye).

  The dots sit on the screen, not on the glass, on a square lattice at 45° as
  the screens were, a fixed number of rows down the picture (BENDAY_ROWS), so
  a projector at any resolution prints the same panel and the colour slides
  under a screen that holds still, rather than dots that swim with the plate.
  Their edge is antialiased over a pixel and a half so they do not crawl.

  Called only while the control is up, so at 0 the picture is what it always
  was.
*/
const BENDAY_ROWS: f32 = 32.0;
/** A Ben-Day dot's radius in lattice cells: 0.3 covers 28% of the tint. */
const BENDAY_DOT: f32 = 0.3;
/** A line's half-width, in the lattice's pitch. */
const BENDAY_LINE: f32 = 0.18;
/** The coverage from which a pixel is solid ink. */
const BENDAY_SOLID: f32 = 0.62;
const BENDAY_RED = vec3f(0.89, 0.1, 0.12);
const BENDAY_YELLOW = vec3f(1.0, 0.86, 0.06);
const BENDAY_BLUE = vec3f(0.08, 0.33, 0.78);
/*
  Green and violet, as a printer made them (QA-16).

  The owner, 2026-10-04, from the corner dot on Roy: a green dye "cannot be
  added", it prints as another colour. Snapping every hue to the nearest of
  three inks put a green (120 degrees, the yellow ink is at 52 and the blue
  at 219) on the yellow, and a teal or a violet on the blue: there was no
  green on the press at all.

  A comic had no green ink either. It was printed in transparent process
  inks over white paper, and a colour the press had no ink for was two inks
  laid over each other, each a filter on the light the paper sends back, so
  the overprint is their product. The look's three inks are themselves such
  overprints: its red is magenta over yellow and its blue is cyan with
  magenta over it. So the two missing inks are divided out of them: the
  magenta is RED / YELLOW, (0.89, 0.116, 2.0) clipped to what a filter can
  pass, and the cyan is BLUE / magenta, (0.09, 2.8, 0.78) clipped the same
  way (the look's blue lets through more green than a full magenta would,
  which is the half-strength magenta a comic's blue was). Green is then that
  cyan over the yellow, a clean bright green (0.09, 0.86, 0.05), and not the
  look's blue over its yellow, (0.08, 0.28, 0.05), which is olive going on
  black: the blue already carries the magenta that kills a green, and that
  is why the obvious overprint was not taken. Violet is the magenta with
  the cyan at half, the colourist's chart's 100 % magenta and 50 % cyan,
  laid flat at the colour it reads as from a step back rather than as a
  second screen of dots over the magenta (PLAN 21f).

  Which hues take an overprint is how far they are from the inks: within
  BENDAY_OWN of an ink, the ink alone, as before; past it from both inks
  either side, the two together. The red and yellow inks are 53 degrees
  apart, so no hue between them is past 40 degrees from both: an orange
  still prints red or yellow, Roy's red-against-yellow seams are what they
  were, and red over yellow would only have printed red again (the red ink
  passes almost no green for the yellow to keep). Between yellow and blue
  (167 degrees) everything from a lime to a turquoise prints green; between
  blue and red (139) a purple or a magenta prints violet. A cyan, 39 degrees
  from the blue, stays blue, and a pink stays red.
*/
const BENDAY_MAGENTA = vec3f(0.89, 0.116, 1.0);
const BENDAY_CYAN = vec3f(0.09, 1.0, 0.78);
const BENDAY_GREEN = BENDAY_CYAN * BENDAY_YELLOW;
const BENDAY_VIOLET = BENDAY_MAGENTA * mix(vec3f(1.0), BENDAY_CYAN, 0.5);
/* The inks' own hues, as benDayHue reads them, folded when the shader compiles. */
const BENDAY_RED_HUE: f32 = degrees(atan2(0.8660254 * (BENDAY_RED.g - BENDAY_RED.b), BENDAY_RED.r - 0.5 * (BENDAY_RED.g + BENDAY_RED.b)));
const BENDAY_YELLOW_HUE: f32 = degrees(atan2(0.8660254 * (BENDAY_YELLOW.g - BENDAY_YELLOW.b), BENDAY_YELLOW.r - 0.5 * (BENDAY_YELLOW.g + BENDAY_YELLOW.b)));
const BENDAY_BLUE_HUE: f32 = degrees(atan2(0.8660254 * (BENDAY_BLUE.g - BENDAY_BLUE.b), BENDAY_BLUE.r - 0.5 * (BENDAY_BLUE.g + BENDAY_BLUE.b)));
/** How near an ink's hue (in degrees) a colour prints in that ink alone. */
const BENDAY_OWN: f32 = 40.0;
/** A colour's hue round the colour wheel, in degrees from red toward green. */
fn benDayHue(c: vec3f) -> f32 {
  return degrees(atan2(0.8660254 * (c.g - c.b), c.r - 0.5 * (c.g + c.b)));
}
/** How far apart two hues are round the wheel, in degrees, 0 to 180. */
fn benDayApart(a: f32, b: f32) -> f32 {
  let d = abs(a - b) % 360.0;
  return min(d, 360.0 - d);
}
/**
 * Which ink a colour prints in: 0 red, 1 yellow, 2 blue, and the overprints
 * 3 green (between yellow and blue) and 4 violet (between blue and red).
 */
fn benDayInkIndex(hue: vec3f) -> f32 {
  let h = benDayHue(hue);
  let r = benDayApart(h, BENDAY_RED_HUE);
  let y = benDayApart(h, BENDAY_YELLOW_HUE);
  let b = benDayApart(h, BENDAY_BLUE_HUE);
  let near = min(r, min(y, b));
  if (near > BENDAY_OWN) {
    // Past every ink's own reach: the two inks either side of it. The red
    // and yellow are too close for a hue between them to get here, so it
    // is green beside the yellow and violet beside the red.
    if (y < r) { return 3.0; }
    return 4.0;
  }
  if (r <= y && r <= b) { return 0.0; }
  if (y <= b) { return 1.0; }
  return 2.0;
}
fn benDayInk(hue: vec3f) -> vec3f {
  let i = benDayInkIndex(hue);
  if (i < 0.5) { return BENDAY_RED; }
  if (i < 1.5) { return BENDAY_YELLOW; }
  if (i < 2.5) { return BENDAY_BLUE; }
  if (i < 3.5) { return BENDAY_GREEN; }
  return BENDAY_VIOLET;
}
const BENDAY_EDGE: f32 = 0.5;
${BENDAY_OUTLINE_WGSL}

fn benDay(c: vec3f, px: vec2f, amount: f32, plateEdge: f32) -> vec3f {
  let hi = max(c.r, max(c.g, c.b));
  let lo = min(c.r, min(c.g, c.b));
  let chroma = hi - lo;
  let cover = chroma / max(hi, 1e-4);
  let ink = benDayInk(c);
  let key = smoothstep(0.16, 0.3, hi);
  let pitch = max(4.0, U.resolution.y / BENDAY_ROWS);
  let q = vec2f(px.x + px.y, px.x - px.y) * 0.70710678 / pitch;
  let d = length(fract(q) - 0.5) * pitch;
  let r = BENDAY_DOT * pitch;
  let dotMask = 1.0 - smoothstep(r - 0.75, r + 0.75, d);
  let tint = smoothstep(0.1, 0.22, cover);
  let solid = smoothstep(BENDAY_SOLID - 0.07, BENDAY_SOLID + 0.08, cover);
  let inkMask = max(dotMask * tint, solid);
  let printed = mix(vec3f(1.0), ink, inkMask) * key * (1.0 - plateEdge);
  return mix(c, printed, clamp(amount, 0.0, 1.0));
}
`;
