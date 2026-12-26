/*
  Closest Viewers: how near the nearest person sits to the picture.

  What was asked (the owner, 2026-12-24, with the first show on a projector
  a week away): the larger the projection, the more jarring a movement of the
  whole picture is, a big press of the plate above all; is that so, and
  should the show adjust for the size of the wall?

  What matters is not the wall's size in metres but how much of the eye the
  picture fills, which is its width against the distance of whoever sits
  nearest: a picture seen from two of its own widths away fills 28 degrees,
  from one width 53, from half a width 90. The reading on that is consistent
  as far as it goes: a wider field raises presence and simulator sickness
  together in driving simulators, motion in the periphery is what drives
  the feeling of one's own body moving (vection), and the same film on a
  larger screen is judged faster and more arousing. What has not been tested
  anywhere we found is a liquid light show, so the rest of this is geometry
  with those findings as its reason, and the owner's eyes on a wall are the
  judge of the three steps (docs/plan/needs).

  What is risky is motion that is coherent across the whole picture: a press
  of the whole glass (every part of the liquid running outward at once, an
  expanding field), the frame sliding with the music (Frame Sway, which the
  owner found nauseating on a desk screen on 2026-10-11 and which has been
  off by default since), and the dish turning as one (Plate Spin, Auto Spin).
  Local flow, a pool pushing its neighbour or a finger drawing through the
  dye, has no common direction over the field and is left exactly as it is.

  The rule is similarity, and it has one number. Call s the nearest viewer's
  distance over two picture widths: 1 at Far, a half at Middle, a quarter at
  Close. The looks were tuned on a desk screen and a living-room wall, both
  about two widths away or more, so Far is today's picture, untouched. At
  the nearer steps every whole-picture motion is scaled by s, so the nearest
  person sees it cover the same angle and cross the eye at the same angular
  speed as a person two widths back sees it today:

  - A press of the whole glass keeps its depth and its timing and takes s of
    its footprint. In a thin film the liquid under a closing glass runs
    outward at u(R) = R·(dh/dt)/(2h) inside the footprint and falls off as
    R0²/r outside it, so with the same depth and the same stroke a footprint
    of s·R0 seen from s of the distance is the same flow on the retina, at
    every angle. Nothing is painted over the result: it is a smaller real
    press, made by the same `GlassPress` through the same film.
  - The rhythm sheet's dent is not ours to narrow: its width is the sheet's
    bending length for the liquid under it (9 to 27 cells of 128, thick to
    thin; lib/squish.ts `dentRadius`). It is left alone until it is wider
    than the whole-glass press would be at this step, and past that it stays
    as wide as the sheet makes it and goes shallower, by the square of the
    ratio, so it moves the volume of a dent of the allowed width. At Middle
    that changes nothing (the allowance is 32 cells); at Close (16) a thin
    liquid's dent presses to about a third.
  - Frame Sway and the dish's motors are multiplied by s: a slide of the
    picture or a turn of it crosses the nearest eye at the angular speed it
    had from two widths back.

  - The hand's own Press takes the same share of its palm (PLAN 59-57b):
    the Press tool's three discs (sim/pressLay.ts `handPress`) and the press
    a phone, a pad or the room sends (engine/gesture.ts) are s as wide, at
    the depth and the rate the hand gave. A flick of the dish adds s of its
    spin (engine/inbox.ts `flickSpin`), as the motor it tops up runs at s.
  - Plate Rock tips the dish to s of its slope (PLAN 59-57c; lib/plateRock.ts
    `rockSwing`): a tilt slides the whole film one way at a speed that goes
    as sinθ, so it is the sine of the tilt that is s of Far's, taken after
    the 70° cap (28° at Middle and 13.6° at Close when the dial is past
    real), and the slide is s of Far's at every dial.
  - Bass Press, the bass's hand on a Press cord's area, is s as wide
    (PLAN 59-57c; engine/frame/stepMusic.ts), at the depth the bass asks.
  - A held tip, the phone's or the Tilt knobs', is s of its slope (PLAN
    59-57g; lib/handTilt.ts `tipPlate`). It is the player's own, but it
    slides every pool the same way for as long as it is held, and in a
    second changes about as much of the picture as the beat's press does.

  What is not touched: a hand holding the dish on the Spin tool, which turns
  it exactly as far as the finger goes and would feel broken if it did not;
  and what happens at one place and not to the whole picture, a drop's
  crater, a bubble's squeeze, an act's burst of light.

  A number, not three names, so a MIDI knob can ride it and so a room between
  two steps has a setting: s = 2^-v for v from 0 (Far) to 2 (Close), which
  puts the nearest seat at 2^(1-v) picture widths. The desks show the three
  steps.
*/


/** The dial's ends: 0 is Far (the default, today's picture), 2 is Close. */
export const VIEWERS_FAR = 0, VIEWERS_MIDDLE = 1, VIEWERS_CLOSE = 2;
/** The dial's default: Far, where nothing is scaled. */
export const VIEWERS_DEFAULT = VIEWERS_FAR;
/** The three steps the desks and the phone show, in the dial's order. */
export const VIEWERS_NAMES = ['Far', 'Middle', 'Close'] as const;
/** How far back, in picture widths, the looks were tuned: Far's nearest seat. */
export const VIEWERS_TUNED_WIDTHS = 2;
/** The whole-glass press's widest disc, cells of a 128 plate (`KICK_RADII[0]`, lib/squish.ts): the widest any kick's press may be at Far. */
export const VIEWERS_REACH = 64;

/** The dial, clamped, with a NaN or a missing value read as Far. */
export function closestViewers(v: number | undefined): number {
  return Number.isFinite(v) ? Math.max(VIEWERS_FAR, Math.min(VIEWERS_CLOSE, v as number)) : VIEWERS_DEFAULT;
}

/**
 * The share of a whole-picture motion the room keeps: 1 at Far, a half at
 * Middle, a quarter at Close (the nearest seat's distance over two picture
 * widths; the file's head says why that one number is the rule).
 */
export function viewerShare(v: number | undefined): number {
  const c = closestViewers(v);
  // Exactly 1 at Far, not 2^-0 through a pow: every caller multiplies by
  // this, and the default has to be today's arithmetic to the last bit.
  return c <= 0 ? 1 : Math.pow(2, -c);
}

/** How far the nearest seat is, in picture widths: 2 at Far, 1 at Middle, a half at Close. */
export function viewerWidths(v: number | undefined): number {
  return VIEWERS_TUNED_WIDTHS * viewerShare(v);
}

/** The angle the picture's width fills at the nearest seat, degrees: 28 at Far, 53 at Middle, 90 at Close. */
export function viewerAngle(v: number | undefined): number {
  return 2 * Math.atan(0.5 / viewerWidths(v)) * 180 / Math.PI;
}

/** The step's name for a readout: the nearest of Far, Middle and Close. */
export function viewerName(v: number | undefined): string {
  return VIEWERS_NAMES[Math.round(closestViewers(v))];
}

/** The readout the desks and the phone show: the step and what it means, "Close · 90°". */
export function viewerReadout(v: number | undefined): string {
  return `${viewerName(v)} · ${Math.round(viewerAngle(v))}°`;
}

/**
 * Frame Sway (or any amount that slides or turns the whole picture) as the
 * room allows it: the amount times the room's share. At Far it is the
 * amount itself.
 */
export function viewerScaled(amount: number, v: number | undefined): number {
  const s = viewerShare(v);
  return s === 1 ? amount : amount * s;
}

/*
  The whole-glass press's radii at the last share asked for. A kick lands a
  few times a second at most, but `GlassPress` keeps a bowl per set of radii
  and finds it by the array, so the same share has to hand back the same
  array or every kick would cut a new bowl.
*/
let lastShare = 1;
let lastFrom: readonly number[] | null = null;
let lastRadii: number[] = [];

/**
 * A kick's press (`kickPress`, lib/squish.ts) as the room allows it.
 *
 * At Far it is the press handed in, the same object. Nearer, a whole-glass
 * press (three discs) keeps its depth and takes the room's share of its
 * footprint, and the rhythm sheet's dent (one radius) is left alone unless it
 * is wider than that footprint, when it presses shallower by the square of
 * the ratio (the file's head).
 */
export function softenPress<P extends { radii: number[]; share: number }>(press: P, v: number | undefined): P {
  const s = viewerShare(v);
  if (s === 1) return press;
  if (press.radii.length === 1) {
    const reach = VIEWERS_REACH * s;
    const r = press.radii[0];
    if (!(r > reach)) return press;
    return { ...press, share: press.share * (reach / r) * (reach / r) };
  }
  if (s !== lastShare || press.radii !== lastFrom) {
    lastShare = s;
    lastFrom = press.radii;
    // Whole cells, never under two: the bowl is cut on the grid, and a disc of one cell is no bowl.
    lastRadii = press.radii.map((r) => Math.max(2, Math.round(r * s)));
  }
  return { ...press, radii: lastRadii };
}
