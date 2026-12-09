/**
 * Play's hands: what a finger does, read from how it touches.
 *
 * The full phone layout has ten tools and a finger does whatever tool is
 * picked: to blow, pick Blow, then touch. That is an instrument's way, and
 * right for the performer. Play (the owner's Desk v2 design, screen 3a) is
 * for someone listening at home, and its plate is read the way a hand reads
 * a dish of oil: "tap drops · drag streaks · two fingers blow · pinch squeezes ·
 * hold presses", printed over the tray on the first visits. So with Drop on
 * the tray (where Play opens) the touch itself picks the hand:
 *
 *   a tap          a drop of dye where it lands (the dropper)
 *   a drag         a streak: dye smeared along the finger's path and
 *                  carried with it, the bottle's liquid laid under it
 *   a still hold   the cover glass pressed down under the finger (Press)
 *   two fingers    fingertips in the liquid (Finger), or a pinch (Pinch) once
 *                  the pair's span crosses `PINCH_SPAN` either way: together
 *                  presses the cover glass (`+`), apart lifts (`-`) via
 *                  `pinchHand(scale)`
 *   three          a breath on the surface under each (Blow, the real breath
 *                  of PLAN 15g)
 *   four           a flat hand on the cover glass (Press)
 *   five           the dish itself, turned and tipped (the plate's grab,
 *                  engine/nativeFingers.ts; it plays no touches, so Play
 *                  never reads one)
 *
 * The counts are the touch Mac's chords (the owner, 2026-12-08: "three fingers
 * blows, 4 fingers is the press on the glass"), the same on every glass
 * (PLAN 13-native-touch-d): the plate counts the fingers that land together
 * before it plays them, and lends that tool on every screen, so Play reads the
 * count the same way or the two would hand the plate different tools. Two
 * fingers blew here before the chords; a breath is three now, as on the Mac.
 *
 * Each is one of the tools the plate already has (with `pinch` driving
 * `FluidSimulation.coverHand` rather than laying dye or wind). It only says
 * which hand the touch is, so the same touch on the full layout with that
 * tool picked does the same thing.
 *
 * Once a touch has become a streak, a press, a blow or a pinch it stays that
 * until every finger is off: a press that drifts a few pixels is still a press
 * and not a streak, lifting one of two blowing fingers does not turn the
 * other into a dropper halfway through a breath, and once a pair has become a
 * pinch it stays a pinch even if the span returns near 1 or one finger lifts.
 * Fingers landing together are the exception, a Finger, Blow or Press by their count (or
 * pinch once its span changes past `PINCH_SPAN`; three Blow, four Press, read
 * from the count the touch landed with, so one of three lifting does not turn
 * a breath back into fingertips, and a finger joining later changes nothing
 * but a pinch), and so is a press the page
 * read late: a finger whose moves, by their own stamps, went `DRAG_PX` before
 * `HOLD_MS` is a streak, even when the hold's timer ran first (`dragMs`).
 *
 * Blow or Press picked on the tray is that hand for every one-finger touch, as
 * on the full layout: the tap, drag and hold reading is only Drop's. The counts
 * of two and more are every tray's, as the plate's chords are; the pinch only
 * Drop's, as before.
 *
 * On the closeup a pair is the camera instead (`pinches`): the plate reads a
 * pair there as a pinch, zoom and aim, and lets go of both hands, so a tool
 * handed to it then does nothing. The hint says "pinch zooms" there, as the
 * design's notes have it. Three and four are still Blow and Press there.
 *
 * Pure, so `npm run phone` holds it to the hint without a plate.
 */

export type PlayTool = 'dropper' | 'blow' | 'press';
export type PlayHand = PlayTool | 'streak' | 'pinch' | 'finger';

/**
 * Factor by which a two-finger pair's span must widen or narrow from its
 * landing span before the pair stops blowing and becomes a pinch on the
 * cover glass (either `>= PINCH_SPAN` or `<= 1 / PINCH_SPAN`).
 */
export const PINCH_SPAN = 1.2;

/**
 * Map a pinch's span ratio (`now / start`, or trackpad ctrl-wheel scale) to
 * `FluidSimulation.coverHand` in `[-1, 1]`: fingers together (`scale < 1`)
 * presses (`+`), apart (`scale > 1`) lifts (`-`), zero at `1`, odd in
 * `log2(scale)`, square-law gentle near `1` (`<= 0.1` at `1 / PINCH_SPAN`),
 * and saturated to `±1` at `0.5` and `2` (and past them).
 */
export function pinchHand(scale: number): number {
  if (!(scale > 0) || !Number.isFinite(scale) || scale === 1) return 0;
  const u = Math.log2(scale);
  if (u === 0) return 0;
  return -Math.sign(u) * Math.min(1, u * u);
}

/**
 * How far a finger travels, in CSS pixels, before a tap is a drag. A
 * fingertip on glass wanders two or three pixels while it rests and a
 * thumb more; 14 is past the wander and well short of any stroke drawn on
 * purpose (a streak a hand means is a centimetre or more, 40 px and up).
 */
export const DRAG_PX = 14;

/**
 * How long a still finger rests before it is a press: past a tap (a tap is
 * down and up in about 100–200 ms) and under the half second at which a
 * held touch reads as "I am holding this" on every phone's own UI
 * (iOS's long press is 500 ms).
 */
export const HOLD_MS = 450;

export interface Finger {
  /** How far it has gone from where it landed, at most, in CSS pixels. */
  travel: number;
  /** How long it has been down, in milliseconds. */
  ms: number;
  /**
   * How long after landing it first went `DRAG_PX`, in milliseconds, by the
   * touch events' own clock (`Event.timeStamp`); absent while it has not.
   *
   * Why it is carried and not just `travel`: the hold is read by a timer
   * (a finger held still sends no moves), and a page that is late drawing a
   * frame delivers its touch moves late. Chrome holds `touchmove` for the
   * next animation frame, so on a page taking 100 ms a frame the timer at
   * `HOLD_MS` fires with the finger's moves still queued behind it, and a
   * drag that went 14 px in its first 90 ms was read as a press (measured:
   * a page blocked 100 ms each frame read 3 drags of 4 as presses, 200 ms
   * read all 4; the Mac's `show` shard read one on the owner's runner while
   * the other shards drew beside it). The move's own stamp says when the
   * finger really went, whatever the page was doing.
   */
  dragMs?: number;
}

/**
 * The hand for the fingers now down, given the hand the touch already is
 * (`was`, 'dropper' when a touch begins), what the tray has picked, whether the
 * plate is in closeup zoom (`pinches`), for a pair the current span over the
 * landing span (`span`, defaulting to 1), and the touch's count (`most`: how
 * many fingers landed together in its first touchstart, which is the plate's
 * chord, since the plate plays a chord's fingers as one touchstart; defaulting
 * to those down now).
 *
 * The count and not every finger the touch ever had: a finger that joins later is
 * one more hand of the tool the plate already lent, as on the Mac, so reading it
 * here as a new count handed the plate a tool it had not lent (found in review).
 * The pinch is the exception, as it was: a pair, however it landed, whose span
 * opens or closes past `PINCH_SPAN` is the cover glass's.
 */
export function playHand(
  picked: PlayTool,
  was: PlayHand,
  fingers: readonly Finger[],
  pinches = false,
  span = 1,
  most = fingers.length,
): PlayHand {
  if (fingers.length === 0) return picked;
  // A pinch stays a pinch until every finger is off.
  if (was === 'pinch') return 'pinch';
  const n = most;
  const pair = fingers.length === 2 && n <= 2;
  // On the closeup a pair is the camera, and the plate lets go of both hands for it.
  if (pair && pinches) return was;
  if (pair && picked === 'dropper' && span > 0 && (span >= PINCH_SPAN || span <= 1 / PINCH_SPAN)) return 'pinch';
  if (n >= 2) return n === 2 ? 'finger' : n === 3 ? 'blow' : 'press';
  if (picked !== 'dropper') return picked;
  const [f] = fingers;
  // A press the page read before it read the moves that had already made the
  // touch a drag (`Finger.dragMs`): the finger went before the hold was due,
  // so it is the streak it was. A real press that drifts went `DRAG_PX` only
  // after `HOLD_MS` and stays a press.
  // A negative one is two clocks disagreeing, not a finger, so it is no drag.
  if (was === 'press' && f.dragMs !== undefined && f.dragMs >= 0 && f.dragMs < HOLD_MS) return 'streak';
  if (was !== 'dropper') return was;
  if (f.travel >= DRAG_PX) return 'streak';
  if (f.ms >= HOLD_MS) return 'press';
  return 'dropper';
}
