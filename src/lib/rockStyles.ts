/**
 * What the song asks of the hand that rocks the plate, and the three ways it
 * can rock (PLAN 57-30). `plateRock.ts` holds the hand itself: its stroke on
 * the strong beats, the tilt it makes and the glass that slides on it. This
 * file holds what the hand hears.
 *
 * What was asked for (the owner, 2026-12-26): the rocking and the blowing
 * linked to the music "in intelligent ways". The hand knew the bar (27f-2,
 * 57-7) and nothing longer: it tipped the dish the same height, the same way
 * round, in a hushed verse, all through a build and on the drop, so the only
 * part of a song it could tell was the beat. A projectionist holding a clock
 * glass hears the passage. They barely move it while the band is quiet, wind
 * it up as the band winds up, throw it once when the beat lands, and hold it
 * near level when the drums are taken away.
 *
 * `SongShape` (songShape.ts) already hears those passages for the desk's
 * status line and the triggers. Here they become three things the hand can
 * use: how far to lean (`rockSize`), whether to wind the swing tight,
 * and the one throw a drop earns.
 *
 * The hand is told, and not a patch cord onto Plate Rock, because a cord may
 * not reach that dial outside the few looks whose frame may move with sound
 * (`FRAME_MOVING_LOOKS`), and because a cord can only make the same rock
 * bigger: the shape of the swing is the half a build is heard in.
 *
 * Pure, and nothing is allocated in it: the frame loop calls it every frame.
 */
import type { RockHand } from './plateRock';
import type { BarNow } from './barGrid';
import type { SongShapeState } from './songShape';
import { windUp } from './songBuild';

/**
 * How the hand rocks:
 *
 *   - **rock**: a tip and a return on every beat, the axis turning a little
 *     each half bar (57-7). Every look that names no style.
 *   - **sway**: one slow lean a bar, over to one side for this bar and to the
 *     other for the next, as a dish is tilted to let a thick liquid run.
 *   - **swirl**: the lean held and its direction run round the dish once a
 *     bar, as a hand swirls a glass of wine: no part of the dish is ever
 *     level, and the low side travels.
 */
export type RockStyle = 'rock' | 'sway' | 'swirl';
export const ROCK_STYLES: readonly RockStyle[] = ['rock', 'sway', 'swirl'];
/** The three as a control names them: id, name, key (none), what it does. The desk, the remote and the phone share it. */
export const ROCK_STYLE_OPTIONS: [RockStyle, string, undefined, string][] = [
  ['rock', 'Rock', undefined, 'Tips to one side and the other on the beat'],
  ['sway', 'Sway', undefined, 'One slow lean a bar, from side to side'],
  ['swirl', 'Swirl', undefined, 'Leans it round and round, once a bar, as a hand swirls a glass'],
];

/*
  How far the hand leans in each passage, × the lean of a steady one.

  STEADY is 1 and is what every look was tuned on, so a song simply playing
  rocks as it did. The rest are set around it.

  QUIET, at the slow intensity's low end. The intensity is `SongShape`'s own,
  loudness times how much of the low end is there, over about eight seconds.
  On `npm run rockbeat`'s made songs a verse and a chorus settle between 0.75
  and 0.97, a breakdown falls to 0.37 and a song's first bars climb from
  nought through 0.35 in four seconds; so the lean grows from QUIET at 0.25 to
  the whole of it at 0.6, and a verse is not made smaller for being a verse.

  BREAKDOWN: the drums are gone and the hand all but puts the dish down. Not
  nought, so a hat the beat clock follows through it still breathes the plate.

  BUILD: from BUILD_FROM as one is heard to BUILD_TO at its top. It starts
  below the steady rock and not at it: a build is heard as a build only if the
  hand first holds back, and it is the climb that is felt, not the height.

  What it climbs on is the build's length and not only its loudness.
  `SongShape`'s tension is how many decibels the top end has risen, of twenty,
  and a made riser starts at 0.5 when it is recognised and reaches 1. Real
  records do not. Read off six produced tracks through the same ear, builds that
  ran into a drop were recognised at 0.2 to 0.6 and ended at 0.23, 0.32, 0.71
  and 0.90, so a hand that wound up by tension alone fell to half its lean on
  two of the four and stayed there. They did agree on how long is left: 2.3 to
  6.7 seconds from being heard as a build to the drop. So each beat of a build
  winds the hand on, all the way in WIND_BEATS (three bars; songBuild.ts, which the air shares), which is what a
  person does who knows a drop is coming and not how loud it will be; and a
  riser that climbs faster than that takes the hand with it.

  It goes by the square of the beats, slow and then fast. By the beats alone
  the first whole bar of a made build was already at 1.19 and 1.23 of a drawn
  lean where the verse is 1.41, so the holding back above was gone before it
  was seen; squared it is 1.05 on both, and the top is where it was. The
  loudness counts from what it was when the build was heard, so one that is
  recognised already loud starts from the same half as every other.

  DROP: a throw a third again the steady lean. At the default Plate Rock
  that is 11 degrees for a beat, where the steady rock is 8. What follows it
  is `dropSwell`, below.
*/
export const SIZE_QUIET = 0.35;
export const SIZE_BREAKDOWN = 0.15;
export const SIZE_BUILD_FROM = 0.5;
export const SIZE_BUILD_TO = 1.1;
export const SIZE_DROP = 1.35;
const QUIET_AT = 0.25, FULL_AT = 0.6;

const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);

/** How far the hand leans in this passage, × a steady one's lean. `wound` is how far up its build has wound the hand, 0 to 1. */
export function rockSize(section: SongShapeState['section'], intensity: number, wound: number): number {
  if (section === 'breakdown') return SIZE_BREAKDOWN;
  if (section === 'build') return SIZE_BUILD_FROM + (SIZE_BUILD_TO - SIZE_BUILD_FROM) * clamp01(wound);
  const u = clamp01((intensity - QUIET_AT) / (FULL_AT - QUIET_AT));
  return SIZE_QUIET + (1 - SIZE_QUIET) * u * u * (3 - 2 * u);
}

/*
  After the throw (PLAN 57-30p).

  What was reported: on film the pool's swing was small in the seconds after a
  drop, 10% from side to side on Lava Pop where its strongest was 38%, and 3 and
  1% on Aurora Borealis and Jellyfish Bloom, whose strongest came before the
  drop. The drop is where it should be strongest.

  The throw was one tip, higher than any other, and then nothing: the dish level
  and the next lean an ordinary one. A thin liquid shows that, because it lies
  where the dish does. A thick one does not. It takes three to ten seconds to
  level (`leanSeconds`, coverLean.ts), so what it does in a beat is to run
  toward the low side for as long as there is one, and how far it goes is the
  tilt times how long it is held. A steady rock's counter-tip and the next lean
  go the same way (+ − − +), so its pool is carried across by two strokes at
  once; a sway's holds one side for four beats. One throw of 1.35 is less than
  either, and with no tip back the pool stayed on the side it was thrown to. Read
  over the two bars from each drop (`npm run rockbeat`), Lava Pop's pool swung
  0.74 and 0.82 of its depth where its verse swings 0.83.

  So a drop is a throw there and back, and the hand goes on rocking as wide as
  the throw for a bar before it comes down to the steady lean, which is what a
  person does with a dish of thick oil when they want to see it go: the liquid
  is let run all the way over, and then all the way back. It is done by the
  second bar line after the drop, half a bar after it began to fade.

  Not on a look whose whole picture slides with the rock (Frame Sway). There the
  throw is still one throw and then level, as it was: a wide rock held for a bar
  is the wall heaving, which made the owner sick.
*/
export const SWELL_BARS = 1;
export const SWELL_GONE = 1.4;
/** How much wider than its passage the hand rocks, `bars` after a drop's throw: SIZE_DROP for a bar, 1 by SWELL_GONE. */
export function dropSwell(bars: number): number {
  if (!(bars >= 0)) return 1;
  const u = clamp01((SWELL_GONE - bars) / (SWELL_GONE - SWELL_BARS));
  return 1 + (SIZE_DROP - 1) * u * u * (3 - 2 * u);
}

/*
  A drop is heard a beat and a quarter after it lands where the kick had gone,
  and two and a quarter where the build kept it (`npm run rockbeat` prints
  both): `SongShape` waits until the low end has stayed for half
  a second, so that a fill is not taken for one. The drop's own kick has had
  its lean by then, and the throw is the next beat's. Within DROP_NOW of a beat
  the hand throws at once, carrying on from the stroke that beat began; later
  it waits for the next one, because a throw that lands between beats reads as
  a mistake. A drop nobody could answer in DROP_WAIT beats (the music stopped)
  is let go by.
*/
const DROP_NOW = 0.35;
const DROP_WAIT = 3;

/** What `hearSong` asks the hand to do this frame. */
export type RockCue = 'none' | 'throw' | 'carry';

/**
 * One frame of listening: sets how far the hand leans and how tight it winds,
 * and answers whether it should throw the dish now (a drop) or carry a build's
 * swing on by itself, which it does on the grid's beat when there is no kick
 * to lead it, since most builds take the kick away.
 */
export function hearSong(rock: RockHand, shape: Readonly<SongShapeState>, bar: Readonly<BarNow>, style: RockStyle): RockCue {
  rock.style = style;
  const building = windUp(rock, shape, bar.period > 0 ? bar.period : BEAT_GUESS);
  rock.tight = building;
  rock.size = rockSize(shape.section, shape.intensity, rock.wound ?? 0);
  // Wide after a drop's throw, unless the song has already gone on to take the beat away or wind up again.
  if (rock.swellAt !== undefined && !building && shape.section !== 'breakdown') {
    rock.size *= dropSwell((shape.time - rock.swellAt) / ((bar.period > 0 ? bar.period : BEAT_GUESS) * (bar.beats ?? 4)));
  }

  // Where the grid's beat is now: nought on the beat, to one. Unknown (−1) before there is a tempo.
  const known = bar.period > 0 && bar.beatAt !== null;
  let beats = known ? (shape.time - (bar.beatAt as number)) / bar.period : -1;
  const whole = Math.floor(beats);
  const into = known ? beats - whole : -1;
  const crossed = known && (rock.into ?? -1) - into > 0.5;
  rock.into = into;
  rock.period = known ? bar.period : 0;
  // How far round the bar it is, and how much of the bar that is good for: all its beats, two (which half, not which), or one.
  const base = bar.place ?? bar.half;
  rock.barBeats = !known ? 0 : bar.place !== null ? bar.beats : bar.half !== null ? 2 : 1;
  rock.barOf = bar.beats;
  if (base !== null) beats += base;
  rock.barAt = known ? beats - rock.barBeats * Math.floor(beats / rock.barBeats) : 0;

  if (shape.lastDrop !== null && shape.lastDrop !== (rock.dropAt ?? null)) rock.dropDue = true;
  rock.dropAt = shape.lastDrop;
  if (rock.dropDue) {
    const beat = known ? bar.period : 0.5;
    if (shape.time - (shape.lastDrop ?? -Infinity) > DROP_WAIT * beat) rock.dropDue = false;
    else if (crossed || (into >= 0 && into < DROP_NOW)) { rock.dropDue = false; return 'throw'; }
  }
  return crossed && building ? 'carry' : 'none';
}

/*
  Sway and swirl.

  Both are the same thing: a lean of steady height and an angle that runs on
  with the bar, once a bar for a swirl and half that for a sway, which reads it
  along one axis (so out to one side on this bar's one and to the other on the
  next's). A sine is what a hand does when it rocks without stopping: Flash and
  Hogan's reach is a stroke from rest to rest, and there is no rest in these.

  Heights before the slider. What moves is the liquid's slide, which on the
  2 mm gap goes with sinθ at every moment, so its travel is the lean times how
  long it is held. The rock's stroke, 1.45 high and over in 0.46 of a beat,
  carries the colour 0.67 lean-beats each way. A sway carries it 2.5 × its
  height each way (four beats of a half sine), so at 0.6 it is over twice as
  far, a slow heave across the dish, at half the rock's speed. A swirl moves it
  round a circle 1.3 × its height across, so at 0.75 it is about one: further
  than the rock, never stopping, and never away from where it began.

  In a build a sway runs at twice the pace, as the rock's own swing closes up
  from four beats to two, and its axis, which otherwise turns as the rock's
  does, stands still. A swirl keeps its pace and only grows. It ran at twice the
  pace too, and on film that put the drop the wrong way round: Red Cabbage's
  picture slid at 13% of its width a second in the build and 8% after the drop.
  Worked out by the hand's own path on the same record, it was the cover glass
  (`stepCover`), which slides on its film and takes the whole picture along: at
  twice the pace it ran at 1.55 of the steady passage's speed through the build,
  and at one pace at 0.79, with the drop's throw at 1.60 the fastest thing in the
  song. The liquid's own ring hardly cares (0.87 and 0.84).
*/
export const SWAY_LEAN = 0.6;
export const SWIRL_LEAN = 0.75;
/** How far a sway's axis turns in a bar, radians: the rock's ROCK_TURN is a half bar's. */
const SWAY_TURN = 0.45;
/** With no kick for this long (s) the lean is let down: `plateRock.ts`'s ROCK_LEVEL_AFTER. */
const ROUND_AFTER = 3;
/** The beat before the grid has one, seconds: `plateRock.ts`'s ROCK_BEAT_GUESS. */
const BEAT_GUESS = 0.5;
/*
  The angle is run at the bar's pace and drawn to the bar's place, not set to
  it: the grid finds the one some bars into a song and may move it, and an
  angle that jumped would throw the dish. It is drawn at no more than PULL of
  its own pace, so a swirl never stops or turns back to find the one, and a
  half bar's error is gone in four bars.
*/
const PULL = 0.35;

/**
 * Where a drop throws a sway or a swirl: the axis, radians, of a throw to its
 * plus side. The lean that follows has to carry the pool on from the throw and
 * not back over it, which on thick liquid takes as long again as the throw did.
 *
 * A swirl's pool trails the hand round the dish by up to a quarter turn, so a
 * throw a quarter turn ahead of the hand sends it straight across the middle,
 * and the swirl comes round to meet it.
 *
 * A sway is thrown to the side this bar leans to, and its angle is put where
 * the grid says it is, so that the other side's lean is the next bar's: the
 * throw one way, then a long wide lean the other. It may be put there and not
 * drawn there (PULL) because the throw has the dish: the sway's height is
 * nought, and starts again under it. Left where it was, a sway coming out of a
 * short build, where it runs at twice the pace, could go on leaning the way it
 * was thrown for a bar more, and pile the pool against its stop.
 */
export function throwRound(rock: RockHand): number {
  if (rock.style !== 'sway') return (rock.angle ?? 0) + Math.PI / 2;
  rock.angle = (Math.PI / (rock.barOf ?? 4)) * (rock.barAt ?? 0);
  return rock.phase;
}

/** Whether the hand still has a round lean up: the style asks for one, or one is being let down after a change of style. */
export function roundUp(rock: RockHand): boolean {
  return (rock.style !== undefined && rock.style !== 'rock') || (rock.high ?? 0) > 1e-4;
}

/** One step of `dt` seconds of a sway or a swirl. The caller has no stroke under way. */
export function stepRound(rock: RockHand, dt: number): void {
  const b = rock.period && rock.period > 0 ? rock.period : BEAT_GUESS;
  const round = rock.style === 'sway' || rock.style === 'swirl';
  // A look's style changed under a lean: it is let down along the way it was going.
  if (round) rock.going = rock.style;
  const sway = rock.going === 'sway';
  const playing = round && ((rock.heard ?? Infinity) < ROUND_AFTER || rock.tight === true);
  const want = playing ? (sway ? SWAY_LEAN : SWIRL_LEAN) * (rock.size ?? 1) * (rock.weight ?? 1) : 0;
  // Two lags of half a beat one after the other: the lean rises and falls with no corner in it.
  const k = 1 - Math.exp(-dt / (0.5 * b));
  rock.rising = (rock.rising ?? 0) + (want - (rock.rising ?? 0)) * k;
  rock.high = (rock.high ?? 0) + (rock.rising - (rock.high ?? 0)) * k;
  if (want === 0 && rock.high < 1e-4) { rock.high = 0; rock.rising = 0; rock.x = 0; rock.y = 0; rock.vx = 0; rock.vy = 0; return; }

  // A bar is a turn for a swirl and half a one for a sway, which goes twice as fast in a build. In a waltz that is three beats (PLAN 57-33).
  const bar = rock.barOf ?? 4;
  const perBeat = ((2 * Math.PI) / bar) * (sway ? (rock.tight ? 1 : 0.5) : 1);
  let angle = (rock.angle ?? 0) + (perBeat * dt) / b;
  if (rock.barBeats && rock.barBeats > 0) {
    // The bar's place repeats every `span` of angle: a beat's worth while only the beat is known, a whole bar's (or a turn) when the one is.
    const span = Math.min(2 * Math.PI, perBeat * rock.barBeats);
    const off = perBeat * (rock.barAt ?? 0) - angle;
    const err = off - span * Math.round(off / span);
    const most = (PULL * perBeat * dt) / b;
    angle += Math.max(-most, Math.min(most, err * (1 - Math.exp(-dt / b))));
  }
  rock.angle = angle % (4 * Math.PI);
  if (sway && !rock.tight) rock.phase += (SWAY_TURN * dt) / (bar * b);

  const along = rock.high * Math.cos(rock.angle);
  const x = sway ? along * Math.cos(rock.phase) : along;
  const y = sway ? along * Math.sin(rock.phase) : rock.high * Math.sin(rock.angle);
  rock.vx = (x - rock.x) / dt; rock.vy = (y - rock.y) / dt;
  rock.x = x; rock.y = y;
}
