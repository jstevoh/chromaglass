/**
 * Plate Rock's hand: a person tipping the dish with the music, once every
 * two beats, and the slow sway between (PLAN 27a, 27f-2). The frame loop
 * drives it and the plate takes its lean as a tilt (fluid.ts ROCK_FALL);
 * `npm run rides` drives the same code.
 *
 * What was reported (the owner, 2026-10-21): Plate Rock and Beat Squeeze
 * "feel the same". They did, for a reason in this file. The hand was a damped
 * spring at 0.9 Hz shoved on every kick, so the plate tipped on each kick and
 * rang back before the next, a pulse in time with the kick's dye burst and
 * the squeeze's press: three moves on the same beat, read as one.
 *
 * A projectionist rocking a clock glass does not jab it on every kick. The
 * hand tips the dish one way across a half bar and back across the next, the
 * colour running downhill through the clear liquid each way, so the rock is
 * the slow thing on the plate and the kick's own moves are the quick ones.
 * So the hand now leans on the one and on three (the strong beats `BarGrid`
 * finds; the one it presses hardest is the accent's, as before), and only
 * there: two, four and the off-beat kicks leave it moving where it was
 * going. Each lean goes to the other side of an axis that turns a little
 * each time, so over a few bars the rocking swings round the dish as a hand
 * swirling a glass does, and it goes there along the path a hand's reach
 * takes: minimum jerk (Flash and Hogan, 1985, the measured shape of a
 * person's point-to-point arm movement; `reach`), from rest x(τ) = x₀ +
 * (x₁ − x₀)(10τ³ − 15τ⁴ + 6τ⁵), speed a bell that starts and ends at rest. A spring shoved has
 * its fastest moment at the shove, which is the jolt on the kick that read
 * as the squeeze; a reach is fastest half way between beats.
 *
 * Where the grid is unsure of the bar (no beat yet, a fill, a lost lock) the
 * hand leans on the first kick two beats after the last lean (half a second
 * a beat until the grid has a tempo), so the plate never stops rocking
 * because the grid lost the bar. With no kick for ROCK_LEVEL_AFTER it puts
 * the dish down level: a lean held through a silence would slide the colour
 * to one side until the music came back.
 *
 * The slider is how far the hand tips the glass and is applied once, by
 * `rockSwing`, at the end (it was applied twice before 27a, the dial going as
 * its square). The hand's lean before the slider is ROCK_LEAN, half the
 * spring's peak on a full kick: it holds there longer and goes back and forth
 * slower (one swing a bar, where the spring rang at 0.9 Hz), so the colour
 * travels further each way than it did and comes back. The old spring is kept below (`springKick`, `springStep`) so `npm run
 * rides` can print what the rock did before beside what it does now.
 */
import { STRONG_BEAT, type BarNow } from './barGrid';
import type { SongShapeState } from './songShape';
import { SIZE_DROP, hearSong, roundUp, stepRound, throwRound, type RockStyle } from './rockStyles';
import { reach } from './reach.ts';

export type RockHand = {
  /** The lean now, in swing units (rockSwing scales it by the slider), and its speed a second. */
  x: number; y: number; vx: number; vy: number;
  /** The rocking axis's angle; it turns ROCK_TURN with each lean. */
  phase: number;
  /** The reach under way: from (where and how fast), to, how far along (s), and how long it takes. Absent until the first lean. */
  fromX?: number; fromY?: number; fromVX?: number; fromVY?: number; toX?: number; toY?: number; t?: number; dur?: number;
  /** Which side the last lean went (±1), and seconds since it began. */
  side?: number; since?: number;
  /** Bar-paced beat period (s) and two-beat rock-and-return cycle state (PLAN 57-7). */
  beat?: number; stage?: number; curToX?: number; curToY?: number;
  /** The last kick: how hard it leant (0.6 to 1 with the bass, × its accent), and seconds since one was heard. */
  weight?: number; heard?: number;
  /**
   * What the song asks (rockStyles.ts `hearSong`, PLAN 57-30): the style, how
   * far to lean × a steady passage's, a build's tight swing and the most it has
   * climbed, the last drop and whether its throw is owed. Absent until the
   * song is heard, and the hand is then the bar's alone.
   */
  style?: RockStyle; size?: number; tight?: boolean; wound?: number; buildAt?: number; buildFrom?: number; dropAt?: number | null; dropDue?: boolean;
  /** The grid as last heard: how far into the beat (0 to 1, −1 unknown), its period, how far round how many beats of the bar are known, and how many a whole bar has. */
  into?: number; period?: number; barAt?: number; barBeats?: number; barOf?: number;
  /** A sway's or a swirl's lean: its angle, its height now and the lag behind it, and which of the two it is while it is let down. */
  angle?: number; high?: number; rising?: number; going?: RockStyle;
  /** The stroke under way is a drop's throw, and whether the hand tips it back a beat later (a counter-tip) or lets it lie. */
  thrown?: boolean; back?: boolean;
  /** When the last drop was thrown, on the song's clock: the hand rocks wide for a bar from there (`dropSwell`). */
  swellAt?: number;
  /** The hand has leant, so its axis is its own from here and no longer the picture's (`openRock`). */
  opened?: boolean;
};
/** The spring as it was (27a to 27f-2), kept for `npm run rides`'s before. */
export type RockSpring = { x: number; y: number; vx: number; vy: number; phase: number };

/*
  The hand's lean before the slider, at a full bass: half the old spring's
  peak swing on a full kick (±1.1). Leaning as steeply as the spring's peak
  and holding it for most of a half bar moved the colour three times as far
  as the spring did at the default (`npm run rides`: 0.62 of the plate's
  colour changed in two seconds against 0.20), a look's own stir's worth of
  slide from a dial that had been the background move. At half it moves it
  0.3, half again the spring's, at 2.6 degrees on the default: a gentle tip
  held long enough for the heavy colour to run, which is what a hand rocking
  a dish does. And it no longer drives the colour the cover glass piles at
  the grid's wall (PLAN 27a-6, on the looks that loosen the glass) fast
  enough to cost the carries extra substeps: the 1.38 a step at the default
  that a full-height lean asked, against the plate's 1.00 held still.
*/
export const ROCK_LEAN = 0.55;
/** A lean every this many beats: the one and three. */
export const ROCK_BEATS = 2;
/** The beat the hand counts in before the grid has a tempo, seconds (120 bpm). */
export const ROCK_BEAT_GUESS = 0.5;
/** The share of the time to the next lean the reach takes; the rest the hand holds the glass tipped. */
export const ROCK_REACH = 0.8;
/** How far the rocking axis turns with each lean (radians): 26°, a half turn in about seven bars. */
export const ROCK_TURN = 0.45;
/** With no lean for this long (s) the hand puts the dish down level, over ROCK_LEVEL_MOVE. */
export const ROCK_LEVEL_AFTER = 3;
export const ROCK_LEVEL_MOVE = 1;

/** The kick's shove before the slider, for the old spring: a full kick swings it about ±1.1. */
export const ROCK_SHOVE = 7;
/** The sway between kicks, before the slider: ±0.12 of the swing (it was 0.35; below). */
export const ROCK_SWAY = 0.12;
/*
  How fast the sway wanders, in the noise's units a second. It was 0.11 (and
  0.09 on y), a lean held for five or ten seconds at a time, which through
  the old current moved nothing. As a tilt on a thin gap a lean that long
  slides the colour steadily to one side in silence: held at its far end for
  two seconds at the default Plate Rock it moved the colour 0.52, two and a
  half times what the kicks themselves move (`npm run rides`). A hand holding
  a glass wobbles about every second or two, and the colour it tips one way
  comes back the next, so the sway wanders five times as fast. That alone
  still moved it 0.185, nine tenths of the kicks' 0.205: between kicks the
  hand all but holds the glass still and the kicks are the rock, so the sway
  is a third of what it was.
*/
export const ROCK_SWAY_RATE = 0.55;

/** The sway's noise (−1 to 1 each way) at `t` seconds, for rockSwing. */
export function swayAt(noise: (x: number, y: number) => number, t: number): [number, number] {
  return [noise(t * ROCK_SWAY_RATE, 3.7), noise(7.1, t * ROCK_SWAY_RATE * 0.82)];
}
/*
  Plate Rock past the default goes past real (PLAN 38r-9). The colour a tilt
  slides is Darcy's: its speed goes as the gap's h², so on the real 2 mm gap
  (PLAN 38r) a rocked pool slides a ninth as far as it did on the 6 mm gap the
  looks were tuned on, and full Plate Rock moved the colour 0.105 of the
  plate's in two seconds (`npm run rides`, the Mac), a ninth of a look's own
  stir's 0.871: the top of the dial read as a gentle background move. The
  owner judged the 2 mm films at the default ("that looks fine", 10-31) and
  asked that every dial run from very gentle to very extreme (10-31), with
  settings that may ramp past real on the real law (10-30). So up to the
  default 0.45 the rock is the real 2 mm gap's, and from there to full its
  pull on the colour (and the oil's lift up the same tilt, so a coloured oil
  body keeps its buoyancy against it) rises geometrically to ROCK_PAST, the
  6 mm gap's Darcy pace: (6 mm / 2 mm)² = 9. Full Plate Rock is the old
  swing, and halfway between, 0.72, about three times real.

  Not a steeper tilt: the tilt (and the cover glass that slides on it, and
  the lamp that follows it) stays the hand's, so Frame Sway's glass and the
  rides' dial lines are untouched, and only the gap's mobility for the
  colour's weight goes past nature, which is what changed.
*/
export const ROCK_PAST = (0.006 / DISH_GAP_METRES) ** 2;
/** The dial below which the rock is the real gap's. */
export const ROCK_REAL_TO = 0.45;
/** The rock's pull on the colour for the slider `R`, × the real gap's: 1 up to ROCK_REAL_TO, ROCK_PAST at full. */
export function rockPast(R = 0): number {
  if (!(R > ROCK_REAL_TO)) return 1;
  return ROCK_PAST ** (Math.min(1, (R - ROCK_REAL_TO) / (1 - ROCK_REAL_TO)));
}
/** The swing to the plate's tilt (sinθ) the solver takes: × the swing × (dye − mean) on the old plate's current, the tilt itself on a thin gap. */
export const CUR_ROCK = 0.2;

/** A hand at rest, level. */
export function restingHand(): RockHand {
  return { x: 0, y: 0, vx: 0, vy: 0, phase: 0.7 };
}

/** How many leans a show opens with along the picture's long side, two bars of them. */
const OPEN_LEANS = 4;
/**
 * Turns a hand that has not leant yet to the long side of the picture (PLAN
 * 57-32e). `halfW` and `halfH` are the picture's half sides, in any one unit.
 *
 * The axis turns a little with each lean and always set out from the same
 * angle, which put the first four at 66, 92, 117 and 143 degrees: up and down a
 * wide picture, the short way, on every show and every film. By itself that is
 * a slow slide and nobody minded. Then the snare's puffs were aimed down the
 * lean (57-32), and the opening's puffs all went the short way too. Filmed on
 * Embers, whose light is only what its amber lets through, the opening ten
 * seconds were a fifth to a third darker and stayed so for half a minute: the
 * middle of the picture was blown bare, and part of what left it went where
 * the picture does not show. So the first leans are centred on the long
 * side, with the most room to run and come back in, and the axis turns on from
 * there through every other as it did.
 *
 * Asked every frame until the first lean and never after it: a hand already
 * rocking is not turned, not even by a phone tipped on its side. Not only on the
 * first frame, because a plate is framed after its first step (frame/house.ts),
 * and until then an upright phone's says it is wide.
 */
export function openRock(rock: RockHand, halfW: number, halfH: number): void {
  if (rock.opened) return;
  if (rock.dur !== undefined || (rock.high ?? 0) > 0) { rock.opened = true; return; }
  rock.phase = (halfH > halfW ? Math.PI / 2 : 0) - ROCK_TURN * (OPEN_LEANS + 1) / 2;
}

export { reach } from './reach.ts';

/**
 * Bar-paced hand tilt (PLAN 57-7): on a 2 mm thin gap under oil's viscosity,
 * Darcy flow u = (h²/12μ) Δρ g sinθ relaxes in τ ≈ 15 ms, so liquid speed
 * tracks |sinθ(t)|. A slow 1.6-beat hold at ROCK_LEAN (0.55 → 21° at Plate
 * Rock 3) kept |sinθ| high off-beat and left beat lock at 0.06. Each strong
 * beat now drives a two-beat (half-bar) alternating rock-and-return paced by
 * BarGrid's beat period: tip to peak on the strong beat (ROCK_BEAT_RISE),
 * return level before the off-beat (ROCK_BEAT_FALL), then counter-tip to the
 * opposite side (ROCK_BEAT_COUNTER) on the next beat and return level before
 * the next half-bar. Because the hand returns level between beats instead of
 * holding a lean for a full second, the peak hand lean is ROCK_BEAT_LEAN
 * (~8.4° at 0.45, ~18.7° at 1, ~56°–61° at Plate Rock 3), converted through
 * exact sin(θ) capped at ROCK_MAX_ANGLE (70°, sinθ = 0.94 < 1).
 */
const ROCK_BEAT_LEAN = 1.45;
const ROCK_BEAT_RISE = 0.18;
const ROCK_BEAT_HOLD = 0.14;
const ROCK_BEAT_FALL = 0.46;
const ROCK_BEAT_COUNTER = 0.95;
const ROCK_MAX_ANGLE = (70 * Math.PI) / 180;

/**
 * A kick: the hand tips the dish on the strong beats and paces a two-beat
 * alternating rock-and-return by `BarGrid`'s beat period. `place` is the
 * kick's place in the bar, counted from the beat the song lands hardest on
 * (`BarGrid.weighAt`: 0 that beat, 2 the other strong one, STRONG_BEAT one or
 * the other, null where the grid is unsure) and `beat` the grid's beat period
 * in seconds (0 unknown). Whether it leant.
 */
export function kickRock(rock: RockHand, bass01: number, accent: number, place: number | null = null, beat = 0): boolean {
  const b = beat > 0 && Number.isFinite(beat) ? beat : ROCK_BEAT_GUESS;
  const every = ROCK_BEATS * b;
  const since = rock.since ?? Infinity;
  const strong = place === 0 || place === 2 || place === STRONG_BEAT;
  if (!(accent > 0)) return false;
  rock.weight = (0.6 + 0.4 * Math.max(0, Math.min(1, Number.isFinite(bass01) ? bass01 : 0))) * accent;
  rock.heard = 0;
  // A sway and a swirl run with the bar, not from kick to kick (rockStyles.ts): the kick is only how hard, and that there is one.
  if (roundUp(rock)) return false;
  /*
    On a strong beat at least a beat after the last lean (a double kick on the
    one is one lean); anywhere the grid is unsure, two beats after it; and on
    any kick at all once two and a half leans' time has gone by without one,
    so a grid that is sure of the wrong bar cannot hold the hand still.
  */
  const due = place === null ? since >= 0.9 * every : (strong && since >= 0.45 * every) || since >= 2.5 * every;
  if (!due) return false;
  leanRock(rock, rock.size ?? 1, b);
  return true;
}

/**
 * The hand begins a stroke, `size` × a steady passage's lean, on a beat of `b`
 * seconds, from wherever it is and however it is moving. To the other side of
 * an axis that has turned a little, unless it is winding up a build: there the
 * axis stands still and every stroke goes to the same side, which with the
 * counter-tip on the next beat is one side and the other, beat about. (The
 * steady rock's sides run + − − +, the counter-tip and the next lean going the
 * same way, so its swing takes four beats to come round where this takes two.)
 */
function leanRock(rock: RockHand, size: number, b: number): void {
  const lean = ROCK_BEAT_LEAN * size * (rock.weight ?? 1);
  if (!rock.tight || rock.side === undefined) {
    rock.side = -(rock.side ?? -1);
    rock.phase += ROCK_TURN;
  }
  rock.fromX = rock.x; rock.fromY = rock.y; rock.fromVX = rock.vx; rock.fromVY = rock.vy;
  rock.toX = rock.side * lean * Math.cos(rock.phase);
  rock.toY = rock.side * lean * Math.sin(rock.phase);
  rock.t = 0; rock.dur = ROCK_BEAT_RISE * b; rock.beat = b; rock.stage = 0; rock.since = 0; rock.thrown = false;
}

/**
 * One frame of the song, before the frame's kick is taken (PLAN 57-30,
 * rockStyles.ts): the passage sets how far the next lean goes and how tight
 * the swing winds, a drop throws the dish once and lets it go, and a build
 * that has taken its kick away is rocked through on the grid's own beat.
 *
 * A throw is a lean like any other but higher: the hand tips the dish as far
 * as it will go and then as far the other way, and rocks wide for a bar after it
 * (rockStyles.ts `dropSwell`, PLAN 57-30p: thick liquid is carried across by a
 * tip and its return, and one tip alone left it lying on one side). It goes
 * further along the lean the drop's own kick has just begun, where one has (a
 * drop is heard a fraction of a beat after it lands), and not back across the
 * dish against it. A sway and a swirl have no counter-tip, and are the return
 * themselves: `throwRound` lays the throw where they will carry it on.
 *
 * `frameMoves` is a look whose whole picture slides with the rock (Frame Sway
 * up). There a drop stays one throw, let fall level and left.
 */
export function hearRock(rock: RockHand, shape: Readonly<SongShapeState>, bar: Readonly<BarNow>, style: RockStyle = 'rock', frameMoves = false): void {
  const cue = hearSong(rock, shape, bar, style);
  if (cue === 'none') return;
  const b = bar.period > 0 ? bar.period : ROCK_BEAT_GUESS;
  if (cue === 'throw') {
    const begun = rock.stage === 0 || rock.stage === 1, round = style !== 'rock' && !frameMoves;
    const { side, phase } = rock, axis = round ? throwRound(rock) : phase;
    leanRock(rock, SIZE_DROP, b);
    if (round || (begun && side !== undefined)) {
      const lean = hypot(rock.toX as number, rock.toY as number), way = round ? 1 : side as number;
      rock.side = way; rock.phase = phase;
      rock.toX = way * lean * Math.cos(axis); rock.toY = way * lean * Math.sin(axis);
    }
    rock.thrown = true; rock.high = 0;
    rock.back = style === 'rock' && !frameMoves;
    // A sway or a swirl comes up from under the throw at the height it had, not from nothing: the pool is on its way back within the beat.
    if (frameMoves) { rock.rising = 0; rock.swellAt = undefined; } else rock.swellAt = shape.time;
  } else if (!roundUp(rock) && (rock.since ?? Infinity) >= 1.5 * b) {
    leanRock(rock, rock.size ?? 1, b);
  }
}

/** One step of `dt` seconds: the hand along its bar-paced rock-and-return cycle, resting level on off-beats and in silence. */
export function stepRock(rock: RockHand, dt: number): void {
  if (!(dt > 0) || !Number.isFinite(dt)) return;
  rock.since = (rock.since ?? Infinity) + dt;
  rock.heard = (rock.heard ?? Infinity) + dt;
  // Between strokes a sway or a swirl has the dish; a stroke under way (a drop's throw, or the last before the style changed) is finished first.
  if ((rock.stage ?? 7) === 7 && roundUp(rock)) { stepRound(rock, dt); return; }
  if (rock.dur === undefined || rock.toX === undefined || rock.toY === undefined) { rock.vx = 0; rock.vy = 0; return; }
  const b = rock.beat ?? ROCK_BEAT_GUESS;
  let rem = dt;
  while (rem > 1e-12) {
    const stage = rock.stage ?? 7;
    if (stage === 7) { rock.x = 0; rock.y = 0; rock.vx = 0; rock.vy = 0; return; }
    if (stage === 3) {
      // Level rest on the off-beat until the counter-beat at t = 1 beat.
      const curTime = rock.since - rem;
      const gap = b - curTime;
      if (rem < gap) { rock.x = 0; rock.y = 0; rock.vx = 0; rock.vy = 0; return; }
      rem -= Math.max(0, gap);
      rock.stage = 4;
      rock.fromX = 0; rock.fromY = 0; rock.fromVX = 0; rock.fromVY = 0;
      rock.curToX = -ROCK_BEAT_COUNTER * rock.toX;
      rock.curToY = -ROCK_BEAT_COUNTER * rock.toY;
      rock.t = 0; rock.dur = ROCK_BEAT_RISE * b;
      continue;
    }
    if (stage === 1 || stage === 5) {
      // Brief dwell at the tipped peak so Darcy flow carries the pool before returning level.
      const take = Math.min(rem, Math.max(0, rock.dur - (rock.t ?? 0)));
      rock.t = (rock.t ?? 0) + take;
      rem -= take;
      rock.vx = 0; rock.vy = 0;
      if (rock.t >= rock.dur - 1e-12) {
        rock.stage = stage + 1;
        rock.fromX = rock.x; rock.fromY = rock.y; rock.fromVX = 0; rock.fromVY = 0;
        rock.t = 0; rock.dur = ROCK_BEAT_FALL * b;
      }
      continue;
    }
    const D = Math.max(1e-6, rock.dur);
    const take = Math.min(rem, Math.max(0, D - (rock.t ?? 0)));
    rock.t = (rock.t ?? 0) + take;
    rem -= take;
    const tau = rock.t / D;
    const tx = stage === 0 ? rock.toX : stage === 4 ? (rock.curToX ?? 0) : 0;
    const ty = stage === 0 ? rock.toY : stage === 4 ? (rock.curToY ?? 0) : 0;
    const [x, dx] = reach(rock.fromX ?? 0, (rock.fromVX ?? 0) * D, tx, tau);
    const [y, dy] = reach(rock.fromY ?? 0, (rock.fromVY ?? 0) * D, ty, tau);
    rock.x = x; rock.y = y;
    rock.vx = tau < 1 ? dx / D : 0; rock.vy = tau < 1 ? dy / D : 0;
    if (rock.t >= D - 1e-12) {
      if (stage === 0) {
        rock.stage = 1; rock.t = 0; rock.dur = ROCK_BEAT_HOLD * b;
      } else if (stage === 2) {
        // A throw that is not tipped back is let go: level, and nothing more until the next lean.
        rock.stage = rock.thrown && !rock.back ? 7 : 3; rock.x = 0; rock.y = 0; rock.vx = 0; rock.vy = 0;
      } else if (stage === 4) {
        rock.stage = 5; rock.t = 0; rock.dur = ROCK_BEAT_HOLD * b;
      } else {
        rock.stage = 7; rock.x = 0; rock.y = 0; rock.vx = 0; rock.vy = 0;
        return;
      }
    }
  }
}

/** The old hand's kick (27a to 27f-2): the spring shoved on every kick, each a different way round. */
export function springKick(rock: RockSpring, bass01: number, accent: number): void {
  rock.vx += Math.cos(rock.phase) * bass01 * ROCK_SHOVE * accent;
  rock.vy += Math.sin(rock.phase) * bass01 * ROCK_SHOVE * accent;
  rock.phase += 2.4;
}

/** The old hand's step: a 0.9 Hz spring, damped to a fifth. */
export function springStep(rock: RockSpring, dt: number): void {
  const w = 2 * Math.PI * 0.9, z = 0.22;
  const ax = -w * w * rock.x - 2 * z * w * rock.vx;
  const ay = -w * w * rock.y - 2 * z * w * rock.vy;
  rock.vx += ax * dt; rock.vy += ay * dt;
  rock.x += rock.vx * dt; rock.y += rock.vy * dt;
}

/**
 * The swing the plate takes, for the slider `R` and the sway's noise (−1 to 1
 * each way). The dial scales the dish's tilt angle θ (radians = swing ×
 * (10·HOLD_TILT + CUR_ROCK)) and returns the swing whose `plateSin` is exact
 * sin(θ), capped at ROCK_MAX_ANGLE (70°, sinθ = 0.94 < 1) so steep show tilts
 * stay strictly physical. Between-beat sway stays bounded past R = 1 so random
 * wander does not drown the beat at high Plate Rock.
 *
 * `share` is the room's (Closest Viewers, lib/viewers.ts `viewerShare`), and
 * it is the pull down the slope that takes it (PLAN 59-57c). Plate Rock does
 * not move the frame, but a tipped dish slides every part of its liquid the
 * same way at once, at a speed that goes as sinθ (the film's Darcy slide,
 * mobility × g·sinθ), and that is one direction over the whole picture, the
 * motion a near seat feels as its own. `npm run viewers` measures it beside
 * the beat's press, as the plan asked before anything was scaled: one rock
 * at the dial's 1 changes 0.458 of the picture at its far swing where the
 * whole glass kicked at the default Squeeze changes 0.379, so it reads like
 * the press's and takes the press's rule. The hand tips the dish to the angle
 * whose sine is `share` of the one it had: the liquid slides `share` as fast
 * and so `share` as far a beat, which from `share` the distance crosses the
 * nearest eye as it did from two picture widths back. It is the sine and not
 * the angle that is scaled because the slide goes as the sine: half of a 70°
 * tilt is 35°, whose sine is 0.61 of 70°'s and not a half, and a dial past
 * real would have slid the near room's picture a fifth too far. The cap
 * comes first and the share after, so a dial past real is 28° at Middle and
 * 13.6° at Close, not 70° again. The kick, the hand's return and the sway
 * between beats are the same hand on a smaller tilt; the dial's past-real
 * gain (`rockPast`) is the liquid's mobility and is not the room's to
 * change. With no share (1) the swing is multiplied by one and is the number
 * it was.
 */
export function rockSwing(rock: { x: number; y: number }, R: number, swayX: number, swayY: number, share = 1): [number, number] {
  if (!(R > 0) || !Number.isFinite(R)) return [0, 0];
  const sw = Math.min(R, 1);
  const rx = rock.x * R + swayX * ROCK_SWAY * sw;
  const ry = rock.y * R + swayY * ROCK_SWAY * sw;
  const mag = hypot(rx, ry);
  if (!(mag > 1e-12)) return [0, 0];
  const unit = HOLD_TILT * 10 + CUR_ROCK;
  const theta = Math.min(ROCK_MAX_ANGLE, mag * unit);
  const k = (Math.sin(theta) / unit) / mag;
  return [rx * k * share, ry * k * share];
}

/*
  The cover glass (PLAN 27a-1). The tilt above moves only the colour that is
  heavier than the plate's mean, so on a look whose colour is spread evenly a
  rock moved almost nothing (the Mac's controls run on #305: Plate Rock
  visible on 7 looks of 23, and "nothing" on the even ones, Boiling Point,
  Crowd Plate, Red Cabbage, Clock Glass). That is the right answer for the
  weight, and not the whole of what a hand rocking a clock glass shows.

  The top glass is not fixed to the bottom one. It rides on the liquid film,
  nested in the bottom glass's curve, and tipping the pair makes it slide
  downhill on that film until the curve (or the bottom glass's rim) stops it,
  then back when the hand tips the other way. A glass sliding over a film
  drags it with a shear, linear across the gap, so the liquid's column goes
  at half the glass's speed (Couette; it is what Glass Smear already is in
  hsPrep), and everything in it, colour spread evenly or not, goes with it:
  the picture sloshes with the hand.

  The glass is a damped pendulum in the bottom glass's bowl:

      dv/dt = g sinθ − (g/R_c) x − v/τ,     τ = m_A h / μ

  m_A the cover's mass per area (2 mm of glass, 5 kg/m²), R_c the bowl's
  radius of curvature, and τ the film's shear drag
  on it, which the liquid's viscosity sets: 0.45 s on the default light oil
  in the 2 mm middle (1.4 s in the 6 mm gap before PLAN 38r), so the glass swings a few times before it settles, and
  a hundredth of a second in glycerine, so it creeps. It slides only as
  far as the gap between the two glasses' rims lets it (COVER_ROOM), where
  it stops dead: a glass against glass does not bounce.

  It moves the liquid in real seconds, not the plate's: the slide is laid in
  m/s and fluid.ts turns it into the flow's units with the step's seconds
  (as a Blow's breath), so a slow look's picture sloshes as far as a fast
  one's when the same hand rocks it.
*/
export type CoverGlass = {
  x: number; y: number; vx: number; vy: number;
  /** How far it leans on the pool, the film's extra depth at the right and top rim as a share of its rest depth (lib/coverLean.ts); absent, level. */
  leanX?: number; leanY?: number;
};
import { DISH_METRES, DISH_GAP_METRES, thicknessViscosity } from './turntable';
import { hypot } from './hypot';
import { viewerScaled } from './viewers';
/** The cover's mass per area, kg/m²: 2 mm of glass at 2,500 kg/m³. */
export const COVER_KG_M2 = 5;
/*
  The bottom glass's radius of curvature, m, and how far the cover can slide
  before its rim meets the bottom glass's: a 20 cm bowl 6½ cm deep (R_c
  0.11), with a 12 cm cover in it (4 cm each way). The cover swings in it at
  √(g/R_c), 1.5 Hz, and lightly damped (on the default oil a swing falls to a
  third in 2.8 s, four swings), so how far a rock drives it is mostly how close the hand's
  0.9 Hz is to that. In a shallow clock glass it is close and the cover
  rings out to the rim on any rock at all: a 20 cm glass 3 cm deep (0.18,
  1.2 Hz) with 3 cm of room drove it there from Plate Rock 0.2 on, and on
  an evenly coloured plate in the lab (`npm run rides`) 0.2 slid the
  picture 9.4 cells and the default 0.45 as far, so the dial did nothing
  past its first fifth. A deeper bowl both holds the cover more firmly
  (R_c sinθ, two fifths less far for a tilt) and swings it further from the
  hand, so the dial reaches the rim only near its top: 3.7 cells at 0.2,
  8.7 at the default, 13.5 at full, each within an eighth of where the
  glass's slide says the liquid should be. A bowl that deep is a
  dish for a liquid show rather than a watch glass, which is what the
  projectionist would pick for a cover that answers the hand.
*/
export const BOWL_RADIUS = 0.11;
export const COVER_ROOM = 0.04;
/*
  The plate's sinθ as the solver takes it, from the hold's tilt (the swing ×
  HOLD_TILT, and the phone's) and the rock's swing: the hold × 10 and the
  rock × CUR_ROCK (fluid.ts takes both; LiquidVisualizer's step). The cover
  is tipped by the same, and `npm run rides` drives it through this too.
*/
export const HOLD_TILT = 0.004;
export function plateSin(hold: number, swing: number): number {
  return hold * 10 + swing * CUR_ROCK;
}
/**
 * The solver's rock for a step (FluidSimulation's params): the plate's sinθ
 * each way, and the slider's past-real gain, rockPast(R), which the frame loop
 * sets on every plate beside the swing it hands them all (FluidSimulation's
 * rockGain). Not the plate's own settings: one Plate Rock tips the whole
 * stack, so a patch aimed at one plate's Plate Rock would change its slide
 * and not its swing.
 */
export function rockStep(
  holdX: number,
  holdY: number,
  swingX: number,
  swingY: number,
  gain = 1,
  out?: { rockX: number; rockY: number; rockGain?: number },
): { rockX: number; rockY: number; rockGain: number } {
  const rockX = plateSin(holdX, swingX);
  const rockY = plateSin(holdY, swingY);
  if (out) {
    out.rockX = rockX;
    out.rockY = rockY;
    out.rockGain = gain;
    return out as { rockX: number; rockY: number; rockGain: number };
  }
  return { rockX, rockY, rockGain: gain };
}
const G = 9.81;
/**
 * The film's shear drag on the cover, 1/τ (per second), μ/(m h), for the
 * look's Thickness: at the cover's live gap and its own mass a square metre
 * (PLAN 38r-5: Cover Weight in grams over its area), the rest gap and a 2 mm
 * float glass when not given.
 */
export function coverDrag(thickness: number, density = 1000, grams?: number, gap = DISH_GAP_METRES): number {
  // A gram at the least: a weightless glass has no inertia to drag, so it simply rides the film.
  const m = Number.isFinite(grams) ? Math.max(1, grams!) / 1000 / (Math.PI * (DISH_METRES / 2) ** 2) : COVER_KG_M2;
  return (density * thicknessViscosity(thickness)) / (m * Math.max(1e-5, gap));
}
/**
 * One step of `dt` seconds: the plate tipped by `tiltX`, `tiltY` (the sinθ
 * the solver takes, plateSin) and the film's drag `drag` (coverDrag).
 * The drag is taken implicitly, so glycerine's 30 per second is as steady
 * as the oil's 0.7 at any step.
 */
export function stepCover(c: CoverGlass, tiltX: number, tiltY: number, drag: number, dt: number, room = COVER_ROOM): void {
  /*
    A tilt that is not a number (a phone's reading gone bad) is level, and a
    glass that has become one starts again at rest: the cover integrates
    what it is given, so one NaN would otherwise stay in it, and in the
    liquid it drags, for the rest of the show.
  */
  if (!Number.isFinite(tiltX)) tiltX = 0;
  if (!Number.isFinite(tiltY)) tiltY = 0;
  if (![c.x, c.y, c.vx, c.vy].every(Number.isFinite)) { c.x = 0; c.y = 0; c.vx = 0; c.vy = 0; }
  /*
    A cover with no room is seated in the bottom glass's rim: it cannot slide
    and drags nothing (Frame Sway at 0, `coverRoom`). Held at rest outright,
    so not even a rounding error's drift reaches the film.
  */
  if (!(room > 0)) { c.x = 0; c.y = 0; c.vx = 0; c.vy = 0; return; }
  const w2 = G / BOWL_RADIUS;
  c.vx = (c.vx + dt * (G * tiltX - w2 * c.x)) / (1 + dt * drag);
  c.vy = (c.vy + dt * (G * tiltY - w2 * c.y)) / (1 + dt * drag);
  c.x += c.vx * dt; c.y += c.vy * dt;
  const r = hypot(c.x, c.y);
  if (r > room) {
    // Against the rim: held there, and what was going outward stops.
    const nx = c.x / r, ny = c.y / r;
    c.x = nx * room; c.y = ny * room;
    const out = c.vx * nx + c.vy * ny;
    if (out > 0) { c.vx -= out * nx; c.vy -= out * ny; }
  }
}

/*
  Frame Sway (the owner, 2026-10-11): "I'm getting nauseous watching the
  visuals. It moves around the x/y axis with sounds ... like the whole plate
  moves around under the camera. Make the liquids and their interactions the
  main focus, not the overall movement of the plates or cameras."

  What moved was the cover glass above. On a thin gap it drags the film at
  half its slide, and the film is the whole picture: every kick at the
  default Plate Rock slid all of it a few cells one way and swung it back at
  the bowl's 1.5 Hz (`npm run framesway` measures it, per frame, on a song's
  kicks). That is a real clock glass rocked by a hand, and it is also exactly
  a camera shake, which is what a viewer's stomach reads it as. The tilt
  itself stays: it moves only the colour heavier than the plate's mean, a
  pool sliding downhill through clear liquid while the rest holds still,
  which is the liquid's own motion and what the rock is for (27a).

  So the cover sits seated by default and the dial says how loose it is: the
  room between the two glasses' rims, from none (the cover held in the
  bottom glass's rim, as a clamped clock glass is) to the 4 cm `COVER_ROOM`
  the cover had. The other things that moved the whole frame with the beat
  ride the same dial (LiquidVisualizer: the lamp following the rock; the
  plate shader: a kaleidoscope's turn and breath on the beat, the closeup's
  crinkle pulsing with it), so one dial, off by default, is everything that
  moves the frame rather than the liquid.
*/
/** The Frame Sway dial's default: the frame holds still and the liquid moves. */
export const FRAME_SWAY_DEFAULT = 0;
/** The dial, clamped, with a NaN read as off. */
export function frameSway(v: number | undefined): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : FRAME_SWAY_DEFAULT;
}
/**
 * The dial as the room allows it: clamped as above, times the share the
 * room's Closest Viewers gives a whole-picture movement (lib/viewers.ts: 1
 * from two picture-widths back, a half from one, a quarter from half). What
 * every reader of the dial that moves the picture takes, so the frame's
 * slide, the lamp's follow, the camera's push and the dish's slosh all come
 * down together. It takes the settings and not the two numbers because one
 * of its callers is the simulation's file, which is held at its size
 * (`npm run sizes`): the call there is shorter than the one it replaced.
 */
export function roomSway(s: { frameSway?: number; closestViewers?: number }): number {
  return viewerScaled(frameSway(s.frameSway), s.closestViewers);
}
/*
  The looks that may move the frame with the music (the owner, 2026-10-11,
  the morning after: "it's ok if the whole plate moves (or other global
  changes) with a small subset of presets. I just don't want this kind of
  look to be a default across all presets.").

  So a look may, by name, and only these: a look on this list may set Frame
  Sway above 0 and may patch the sound (the `sound`, `bands` or `hits`
  source) onto a dial that moves the whole frame (`FRAME_MOTION`,
  lib/drift.ts: the rock, the press, the kaleidoscope, the turntable, the
  lamp's swing). Every other look holds the frame still and the music moves
  its liquid. `npm run framesway` holds every shipped look to it, and holds
  the list to `FRAME_MOVING_MOST` names, so it cannot quietly become the
  default by growing.

  Bass Drop, because it is the one look about the drop: its kick has thrown
  the plate since it was written (as a patch that read nothing, until 28f),
  and its Beat Squeeze presses the whole dish. Oil Wheel is not on it: its
  band patched onto the dish's motor, and a real oil wheel turns at its
  motor's speed whatever the band does, so that patch went into the liquid.

  Red Cabbage joined it with PLAN 57-30. A tilt moves only the colour heavier
  than the rest, so on a look of one even colour the hand that now follows the
  song can hardly be seen; the liquid's own slosh is what shows it, and the
  slosh takes the rock only as far as Frame Sway (`rockAccel`, lib/slosh.ts).
  Its Frame Sway is small, and `npm run framesway` and `npm run rockbeat` hold
  its slide under Bass Drop's, the one the owner already lives with.
  The owner watched its films and called it comfortable (57-30n).

  Three were filmed on a real record and two were left out. Crowd Plate's whole
  picture slid twice as fast as before from the first bar to the last (5% of
  its width a second to 10%), with no build or drop to be seen in it. Soap
  Film's slid no faster, but nothing in it could be tied to the song. Room on
  the list is not a reason to fill it.
*/
export const FRAME_MOVING_LOOKS: ReadonlySet<string> = new Set(['bass-drop', 'red-cabbage']);
/** How many looks the list may ever hold: a handful, never the norm. */
export const FRAME_MOVING_MOST = 4;
/** The room the cover has to slide in for the dial: none seated, `COVER_ROOM` at full. */
export function coverRoom(sway: number | undefined): number {
  return COVER_ROOM * frameSway(sway);
}
/**
 * How far the plate's rock moves the lamp, in plate widths across and up: a
 * tipped plate lit from a new side, a twentieth of the plate at the spring's
 * full swing, for Plate Rock and Frame Sway (none by default; above).
 */
export function lampRock(rock: { x: number; y: number }, plateRock: number | undefined, sway: number | undefined): [number, number] {
  // Held at 1 although Plate Rock now runs to 3 (PLAN 27h-1): the plate's own tip
  // goes on to its extreme, but the lamp is part of the frame, and the frame
  // moving with the music is Frame Sway's to allow, at its own top.
  const k = (Number.isFinite(plateRock) ? Math.max(0, Math.min(1, plateRock as number)) : 0) * frameSway(sway);
  return [rock.x * 0.05 * k, rock.y * 0.05 * k];
}
