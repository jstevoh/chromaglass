/**
 * The bars `npm run workertake` holds a take to (PLAN 50c-2m), kept apart
 * from the browser that records the takes so their arithmetic can be run in
 * node on every pull request: scripts/rungs-take.mjs (section 1c) feeds them
 * takes whose answers are known. The check itself needs a browser and a plate
 * that draws, so it runs on the Macs' show shard after a merge and by hand in
 * a cloud session; without this file a bar that a healthy Mac cannot meet
 * would first be heard of as a red on main.
 *
 * A take, as the check measures it:
 *   asked    the seconds the take was asked to run
 *   seconds  how long it recorded, by the wall clock
 *   drawn    frames the engine drew while the take recorded, counted where the engine is
 *   drew     seconds from the first to the last time the engine's frame count was seen to rise
 *   still    the longest time with no such rise, from the take's start or between two rises:
 *            the engine's own longest stall
 *   asks     pictures asked of the capture's track in that time (`requestFrame` calls on the page)
 *   file     the saved download, or null when the app saved nothing
 *   frames   pictures in the file (its video packets)
 *   span     seconds from the file's first picture to its last
 *   gap      the longest time between two pictures next to each other in the file
 *   detail   the largest spread of brightness across one picture (`pictureMeasures`)
 *   moved    the largest change of any picture from the first (`pictureMeasures`)
 *   sound    { seconds, whole, loud }: the sound's length, its whole seconds, and how many of
 *            those are over LOUD_DB
 *
 * Two hosts hold different things, so `held` takes which one it is.
 *
 * Software WebGPU (a cloud session). The plate draws a frame every few
 * seconds, far apart, so the take's rate rule keeps every one of them and the
 * asks are held to ASK_SHARE of the frames drawn. The canvas capture keeps
 * only some of what it is asked for (3 pictures of 6 asked on the page, 4 of 6
 * from the worker, 2026-12-24), so the file is held only to more than the one
 * picture a capture takes by itself, and its length is not judged. These are
 * the bars the fix was measured against: the worker take read 0 asks and 1
 * picture for 6 frames drawn before it, 6 asks and 4 pictures after.
 *
 * A real GPU. The take keeps a frame when its next mark is due, the marks a
 * sixtieth of a second apart, and a frame up to 3.3 ms early counts
 * (TAKE_KEEP_SHARE, 0.8 of a picture's time gone; src/lib/takeFrame.ts). What
 * that asks for depends on the screen and on the frames the plate misses:
 *   60 Hz, every refresh drawn             every frame kept, 60 a second
 *   120 Hz, every refresh drawn            every other frame, 60 a second
 *   120 Hz missing every third refresh     60 of the 80 drawn, all a take could hold
 *   120 Hz missing two refreshes of four   all of the 60 drawn
 *   120 Hz under an uneven load            54 to 55 of the 60 drawn, 0.89 to 0.91
 *   any screen                             at most 75 a second (60 / 0.8)
 * Until 50c-2o (2026-12-25) the rule counted 13.3 ms from the last frame kept,
 * and rows three to five read 40, 30 and 40 a second. The first draft of these
 * bars held a GPU take to 0.8 of what it could hold, as the software bars do,
 * and a healthy take on such a screen failed it.
 *
 * The floor, RULE_FLOOR of what the take could hold. A frame's stamp is taken
 * when the frame is tapped, not at its refresh, so a late frame lands nearer
 * the next one than the screen's step. No mark is ever set more than a
 * picture's time after the frame that answered it, so a frame 13.3 ms after
 * the last one kept is always kept. At 60 Hz (16.7 ms steps) the frame after a
 * kept one is therefore kept unless it is over 3.3 ms less late than that one
 * was, and if it is dropped the one after it is kept unless the lateness has
 * fallen by over 20 ms: while the lateness varies by under 20 ms at least
 * every other frame is kept, half of what the take could hold. At 120 Hz
 * (8.3 ms steps) the third frame after a kept one is kept unless the lateness
 * has fallen by over 11.7 ms: at least one in three, 40 a second, 0.67. Run
 * over 200 random takes a setting (60 and 120 Hz, 2 to 12 ms of jitter, none
 * to half of the refreshes missed) the rule read 0.73 at worst and 0.95 on
 * average, where the one before it read 0.61 and 0.86. The floor stays at what
 * the reasoning holds a take to, not at what the dice came to: a Mac's lateness
 * is not a die. Under 0.5 the worker is not asking for the frames it draws.
 *
 * The ceiling, TAKE_MOST a second. A worker that asked at every frame it drew,
 * with no rate rule of its own, would ask 120 a second on a 120 Hz screen and
 * hold the page to every refresh, which is what asking a frame an image was
 * made to stop (PLAN 47p-7c-2w-e-5). A 60 Hz screen and the software plate
 * cannot tell the two apart; the line is the 120 Hz Mac's, and it is unproven
 * on any host that draws fewer than 75 frames a second. The Mac runners'
 * Chromium is headless and may pace its frames at 60, so the check prints the
 * frames drawn a second beside the asks.
 *
 * The pictures. A packet is not a picture: the review made a 12 s file that
 * was black from end to end, with a tone, and its 720 packets passed every
 * bar here. So each picture is decoded to CELLS_W by CELLS_H gray cells, each
 * the average of its area, and two things are read that do not depend on how
 * the file's range is read (the takes are tagged full range, and a reader
 * that takes them for limited range moves every level, so a bar on brightness
 * itself would be a bar on the reader). `detail` is the largest spread of one
 * picture's cells: a black film made with ffmpeg read 2.08, the plate's
 * pictures in the two cloud takes 27 to 33. `moved` is the largest mean change
 * of any picture from the first: one picture of the plate repeated for 12 s
 * read 0.021, the two closest pictures either cloud take held 1.33. At 6400
 * pixels a cell the plate's grain averages out, so `moved` is the fluid
 * moving, not noise. On a GPU the file must also hold KEPT_SHARE of the
 * pictures asked for: a capture that drops some is not red, one picture is.
 *
 * Both of those are the most any one picture reads, so a review of the
 * portrait take (PLAN 50c-2n) wrote a film they pass: one picture of the plate
 * and then black to the end, or two pictures and then the second one held. That
 * is the very fault the proxy can have, a canvas painted at the start and never
 * again. So the second half of the pictures is read by itself: `lateDetail` is
 * the detail its middle picture has (half of them or more hold a picture, so
 * neither one good frame nor one black one decides it), and `lateMoved` is the
 * most any of them changes from the first of that half. A cloud take can hold
 * four pictures, and two of them drawn a frame apart may hardly differ, so
 * `lateMoved` is held only on a GPU, where the half is hundreds of pictures.
 *
 * The length. It is held against when the engine drew, not against the wall
 * clock. A fresh Mac runner has been seen to freeze for about 9 s a few
 * seconds after load; the check waits that out before it presses Record, as
 * film does, but a take that sat through a stall has no pictures for it on
 * either road, and that is the host's, not the take's. So the pictures must
 * span `drew` less SPAN_SLACK_S (film's tolerance), and no two pictures next
 * to each other may be further apart than the engine's own longest stall,
 * `still`, plus the same slack: a film with a hole the engine did not have is
 * red however long its span. A take whose engine hardly drew says nothing
 * about any of this: `enough` says when a take can be judged, and the check
 * runs a take on past the length asked until it can be, up to its cap.
 *
 * The GPU bars are worked from the rule and run against the real `TakeFrames`
 * in rungs. No Mac had run this check when they were written: its first run
 * on the show shard is their first reading on a real GPU.
 */

/** The Record button's rate (`useRecorder`'s default `fps`): the pictures a second a take is made of. */
export const TAKE_FPS = 60;
/** The fewest frames the engine must draw during a take for the take to say anything. */
export const MIN_DRAWN = 6;
/** A GPU: the fewest frames the engine must draw for each second asked: a plate under 5 a second is no host to judge a film on. */
export const GPU_DRAWN_PER_S = 5;
/** A GPU: the share of the length asked that the engine must have been seen drawing over. */
export const DREW_SHARE = 0.5;
/** Software: of the frames a take could ask for, the share it must, less EDGE for the frames at its two ends. */
export const ASK_SHARE = 0.8;
/** The frames at a take's two ends that are drawn before the take holds its frames or after it lets go. */
export const EDGE = 2;
/** A GPU: of the pictures a take could hold, the least share the take's rate rule asks for on a screen of up to 120 Hz. */
export const RULE_FLOOR = 0.5;
/** A GPU: the most pictures a second the rate rule can ask for, TAKE_FPS over the rule's TAKE_KEEP_SHARE (rungs holds the two equal). */
export const TAKE_MOST = 75;
/** A GPU: of the pictures asked for, the share the file must hold: half, so a capture that drops some is not red, one picture is. */
export const KEPT_SHARE = 0.5;
/** The cells a picture is read as, each the average of its area: 6400 pixels of a 1280 by 720 take. */
export const CELLS_W = 16;
export const CELLS_H = 9;
/** The least spread of brightness across one picture's cells, in levels of 255: a black film read 2.08, the plate 27 to 33. */
export const MIN_DETAIL = 8;
/** The least mean change of some picture from the first, in levels of 255: one picture repeated read 0.021, the closest real pair 1.33. */
export const MIN_MOVED = 0.25;
/** film's tolerance on a take's length (`notAShow` in scripts/film.mjs). */
export const SPAN_SLACK_S = 2.5;
/** film's bar for a band that plays: over this in at least LOUD_SHARE of the seconds. */
export const LOUD_DB = -50;
export const LOUD_SHARE = 0.8;

/**
 * What a take's pictures hold. `bytes` is every picture's gray cells laid end
 * to end, `cells` to a picture. `detail` is the largest standard deviation of
 * one picture's cells (how much picture there is in it: a black or a flat
 * frame has none); `moved` is the largest mean absolute difference of any
 * picture's cells from the first picture's (whether the film ever shows
 * anything but its first frame). `lateDetail` and `lateMoved` read the second
 * half of the pictures by itself: the middle one's detail, and the largest
 * change from that half's own first picture. All four are in levels of 255.
 */
export function pictureMeasures(bytes, cells = CELLS_W * CELLS_H) {
  const pictures = Math.floor(bytes.length / cells);
  const half = Math.floor(pictures / 2);
  const late = [];
  let detail = 0;
  let moved = 0;
  let lateMoved = 0;
  for (let p = 0; p < pictures; p++) {
    let sum = 0;
    let diff = 0;
    let lateDiff = 0;
    for (let i = 0; i < cells; i++) {
      const v = bytes[p * cells + i];
      sum += v;
      diff += Math.abs(v - bytes[i]);
      lateDiff += Math.abs(v - bytes[half * cells + i]);
    }
    const mean = sum / cells;
    let sq = 0;
    for (let i = 0; i < cells; i++) sq += (bytes[p * cells + i] - mean) ** 2;
    const spread = Math.sqrt(sq / cells);
    detail = Math.max(detail, spread);
    moved = Math.max(moved, diff / cells);
    if (p >= half) { late.push(spread); lateMoved = Math.max(lateMoved, lateDiff / cells); }
  }
  // The lower of the two middle ones when their number is even, so exactly half black is black.
  late.sort((a, b) => a - b);
  const lateDetail = late.length ? late[Math.floor((late.length - 1) / 2)] : 0;
  return { pictures, detail, moved, lateDetail, lateMoved };
}

/**
 * Whether the engine drew enough during a take for the take to be judged. On
 * software that is MIN_DRAWN frames. On a GPU it is GPU_DRAWN_PER_S for each
 * second asked, seen over DREW_SHARE of the length asked: both are held
 * against the length asked, not the take's own, so a take the check ran on
 * past a stall can still come to be judged.
 */
export function enough(t, software) {
  if (software) return t.drawn >= MIN_DRAWN;
  return t.drawn >= Math.max(MIN_DRAWN, GPU_DRAWN_PER_S * t.asked) && t.drew >= DREW_SHARE * t.asked;
}

/**
 * What a take must hold to be a film of what its engine drew. `could` is the
 * most pictures it can: a frame drawn is a picture, up to the take's rate.
 * `least` and `most` are the asks' two bounds and `fewest` the pictures the
 * file must hold, returned so the check can print each bar beside its reading.
 */
export function held(t, software) {
  const could = Math.min(t.drawn, TAKE_FPS * t.seconds);
  const least = (software ? ASK_SHARE : RULE_FLOOR) * could - EDGE;
  const most = software ? Infinity : TAKE_MOST * t.seconds + EDGE;
  // Software: more than the one picture a capture takes by itself. A GPU: the share of what was asked, and that too.
  const fewest = software ? 2 : Math.max(2, KEPT_SHARE * t.asks);
  return {
    could,
    least,
    most,
    fewest,
    judged: enough(t, software),
    asks: t.asks >= least && t.asks <= most,
    kept: t.frames / Math.max(1, could),
    pictures: !!t.file && t.frames >= fewest && t.detail >= MIN_DETAIL && t.moved >= MIN_MOVED
      && t.lateDetail >= MIN_DETAIL && (software || t.lateMoved >= MIN_MOVED),
    length: !!t.file && t.span >= t.drew - SPAN_SLACK_S && t.gap <= t.still + SPAN_SLACK_S,
    sound: !!t.file && t.sound.whole > 0 && t.sound.seconds >= t.seconds - SPAN_SLACK_S && t.sound.loud >= LOUD_SHARE * t.sound.whole,
  };
}
