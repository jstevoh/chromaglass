/*
  What the song asks of the breath on the plate (PLAN 57-31): where the straw
  goes next, how hard it is blown, and the one long breath a drop earns.
  `areaBreath.ts` is the breath itself (how fast air drags a liquid, how wide
  it lands); this is the person holding the straw, who has heard the song.

  What was asked for (the owner, 2026-12-26): "Let's get blowing and rocking
  linked to the music in intelligent ways". The puff (57-20) knew one thing,
  that a snare had been struck. It came from the next place round a circle
  whether the snare was the bar's second beat, its fourth or the ninth of a
  fill, and as hard in a hushed verse as on the drop, so what it answered was
  a drum and not a song. A person with a straw hears four more things, and
  each is a rule here:

  The bar. Two snares in a bar are a question and its answer, and a person
  leans across the dish between them. So the bar is laid round the dish as
  hours are round a clock, and each puff comes from where its beat stands: two
  and four of a bar of four from straight across each other, two and three of a
  waltz a third of the way round. When the bar turns over the clock turns too,
  by `AXIS_TURN`, and blows the other side of the middle. Two breaths from
  opposite sides that each pass the middle on the same hand are a couple: they
  push the plate no one way and turn the liquid between them, one way in this
  bar and back in the next. The first build of this only took turns, each puff
  across from the last, and the ear's ghosts broke it: a drum half heard on
  three sent the four back to the side the two had come from, in three bars of
  thirteen. A place on the clock is the beat's own, whatever was heard between.

  The fill. Strikes closer together than `FILL_BEATS` are a run, and a run is
  one breath with the straw walked round the rim, a step for each strike, the
  air running on along the wall. The walk starts at the third strike and not the
  second: the ear hears a ghost of a drum just before a real one often enough
  (five bars in twenty of a made band song), and a walk begun on two put that
  bar's backbeat out on the rim. A second quick strike is the same breath
  again, from where the straw already is.

  The passage. A build starts held back and is blown harder with every beat,
  and it does not wait for the snare to be heard. A roll under a riser is the
  one place the ear loses the drum: on a made song at 128 not one hit was
  heard in the last three bars and a half before the drop, so a straw that
  only answered snares lay still through the very bars that should lift. So
  through a build the look's own straw swells: one held breath, from
  `AIR_SWELL_FROM` of its full speed to all of it, walked round the rim, and a
  snare harder than the swell still lands as a puff. A breakdown is still,
  because the drums are gone and a hand that goes on blowing says they are
  not. A quiet passage has no rule here on purpose: the
  cord rides Sound Drive, which already carries how loud the passage is against
  the song's loud ones (soundLevels.ts `musicHands`), and a second hand on the
  same lever would be the quiet counted twice.

  The drop. One breath a bar long, the straw walked half round the dish as it
  blows, and the snares under it are let go by: there is one straw.

  How the bar is known. Only from the ear (barGrid.ts), and nowhere here is it
  written how many beats a bar has: a bar is what passes between two times the
  ear's place falls back to the one, and its length is counted as it goes by.
  A waltz turns every three beats as soon as the ear hears one. Until the ear
  has had a whole bar the puffs take turns, across and back, and the pair turns
  every second one; and
  with no beat at all each puff goes on by the golden angle, as every one did.

  Pure, and nothing is made after a cord's straw is: the frame loop calls both
  every step.
*/
import type { BarNow } from './barGrid';
import type { SongShapeState } from './songShape';
import { DRAUGHT_TURN_S, GOLDEN, PUFF_ORBIT, PUFF_SKEW, RIM_ORBIT } from './areaBreath';

/*
  How hard, × the cord's own speed. The drag goes by the square, so a build
  runs from a third of the look's usual push to half again as much.

  BUILD climbs by the square of the beats, slow and then fast, all the way in
  `WIND_BEATS`, or as far as the riser's loudness has got if that is further.
  Both halves of that are 57-30's reading of six produced records: real builds
  are heard two to seven seconds before their drop, and their loudness alone
  reaches the top on one in four. It keeps the most it has reached, because the
  tension wavers from bar to bar and someone building up a breath does not let
  it go.

  The top is 1.25 and not more because the dent the air makes goes by the
  square too, and it is what drew the dark spot the owner saw (airDent.ts).
*/
export const AIR_BUILD_FROM = 0.55;
export const AIR_BUILD_TO = 1.25;
export const AIR_DROP = 1.25;
/** The build's held breath at its start, × the cord's full speed; it ends at 1. */
export const AIR_SWELL_FROM = 0.35;
const WIND_BEATS = 12;
const TENSION_FROM = 0.5;
/** Seconds the breath takes to change with the passage: a chest, not a switch. */
const GAIN_LAG_S = 0.35;
/** A beat while the ear has none, seconds, for the rules that need a length. */
const BEAT_GUESS = 0.5;

/** How far the clock turns when the bar does: half the golden angle, so the ends of a pair never come back to where they were. */
export const AXIS_TURN = GOLDEN / 2;
/** Strikes closer than this many beats are a fill. Eighths are; a snare on every beat is not. */
export const FILL_BEATS = 0.7;
/** How early a drum may be and still be the coming beat's, beats: an eighth note's ghost before a snare, and a little over. */
const LEADS = 0.6;
/** How long a strike waits for its puff to be harder than the breath it is under, seconds: a gate's attack and a little over. */
const DUE_S = 0.12;
/** How far round a fill's straw goes at each strike: eight to a round. */
export const RIM_STEP = Math.PI / 4;

/** A held breath goes round the dish once in this many bars, a phrase, held to between the two times below, seconds. */
export const DRAUGHT_BARS = 4;
const DRAUGHT_MIN_S = 6, DRAUGHT_MAX_S = 20;

/*
  A drop is heard one to two beats after it lands (songShape.ts waits to be
  sure the low end has stayed). Within DROP_NOW of a beat the breath starts at
  once; later it waits for the next, since a breath between beats reads as a
  mistake; and a drop nobody could answer in DROP_WAIT beats is let go.
*/
const DROP_NOW = 0.35, DROP_WAIT = 3;
/** A step of the song's own clock longer than this is a pause or a skip, seconds. */
const SKIP_S = 1;
/** The breath's length with no bar heard yet, seconds. */
const BREATH_S = 2;
/** Its rise, seconds, and the share of it over which it gives out. */
const BREATH_RISE_S = 0.12, BREATH_FALL = 0.5;
/** How far round the dish it goes. */
export const BREATH_ARC = Math.PI;

const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);

/** The song as the hands with a straw hear it, told once a step. */
export class AirSong {
  /** × the speed of a look's own puffs in this passage. */
  gain = 0.5;
  /** How hard a build's held breath is blowing now, 0 to 1: 0 outside a build. */
  swell = 0.5;
  /** How hard the drop's breath is blowing now, 0 to 1, and how far through it is. */
  breath = 0;
  through = 0.5;
  /** Which breath this is: a straw takes its place when it changes. */
  breaths = 0;
  /** Seconds a held breath takes to go once round. */
  turnS = DRAUGHT_TURN_S + 0.5;
  /** Bars gone by, whether the ear has the bar, and whether it has a beat. */
  bars = 0;
  barKnown = false;
  beatKnown = false;
  /** Seconds a beat. */
  beat = BEAT_GUESS;
  /** How long the last whole bar was, beats; 0 until one has gone by. */
  barBeats = 0;
  /** How far into its bar the song is, beats, or below 0 where the ear has no one. */
  spot = -0.5;

  private heard = false;
  private time = 0.5;
  private place = -1;
  /** The last bar's length as heard, believed or not. */
  private maybe = 0;
  private wound = 0;
  private buildAt = -1;
  private buildFrom = 0;
  private dropAt: number | null = null;
  private dropDue = false;
  private breathLeft = 0;
  private breathS = BREATH_S;
  private into = -1;

  constructor() { this.forget(); }

  forget(): void {
    this.gain = 1; this.swell = 0; this.breath = 0; this.through = 0; this.breaths = 0; this.turnS = DRAUGHT_TURN_S;
    this.bars = 0; this.barKnown = false; this.beatKnown = false; this.beat = BEAT_GUESS; this.barBeats = 0; this.spot = -1;
    this.heard = false; this.time = 0; this.place = -1; this.maybe = 0; this.wound = 0; this.buildAt = -1; this.buildFrom = 0;
    this.dropAt = null; this.dropDue = false; this.breathLeft = 0; this.breathS = BREATH_S; this.into = -1;
  }

  hear(shape: Readonly<SongShapeState>, bar: Readonly<BarNow>, dt: number): void {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const known = bar.period > 0 && bar.beatAt !== null;
    this.beatKnown = known;
    this.beat = known ? bar.period : BEAT_GUESS;

    /*
      The bar has turned over when the ear's place falls back; the place it
      fell from is how many beats that bar had. A length that differs from the
      one before is believed the second time running: the ear changing its mind
      about which beat is the one, or a stumble that skips a beat, makes one
      short bar and not a song in three.
    */
    const place = known && bar.place !== null ? bar.place : -1;
    if (place >= 0 && this.place > place) {
      this.bars++;
      const long = this.place + 1;
      if (place === 0) {
        if (this.barBeats === 0 || this.maybe === long) this.barBeats = long;
        this.maybe = long;
      }
    }
    this.place = place;
    this.barKnown = place >= 0;
    if (!known) { this.barBeats = 0; this.maybe = 0; }
    this.turnS = this.barBeats > 0
      ? Math.max(DRAUGHT_MIN_S, Math.min(DRAUGHT_MAX_S, DRAUGHT_BARS * this.barBeats * this.beat))
      : DRAUGHT_TURN_S;

    const building = shape.section === 'build';
    if (!building) { this.wound = 0; this.buildAt = -1; }
    else {
      if (this.buildAt < 0) { this.buildAt = shape.time; this.buildFrom = Math.max(TENSION_FROM, shape.tension); }
      const by = clamp01((shape.time - this.buildAt) / this.beat / WIND_BEATS), from = this.buildFrom;
      this.wound = Math.max(this.wound, by * by, from < 1 ? clamp01((shape.tension - from) / (1 - from)) : 0);
    }
    const want = shape.section === 'breakdown' ? 0 : building ? AIR_BUILD_FROM + (AIR_BUILD_TO - AIR_BUILD_FROM) * this.wound : 1;
    const lag = -Math.expm1(-step / GAIN_LAG_S);
    this.gain += (want - this.gain) * lag;
    this.swell += ((building ? AIR_SWELL_FROM + (1 - AIR_SWELL_FROM) * this.wound : 0) - this.swell) * lag;

    /*
      A breath belongs to the song it was drawn for. Nobody calls this while the
      show is paused, so a breath stopped in the middle would be let out into
      the silence half a minute later (seen in review, played by hand: 1.4 s of
      a drop's air with no music on). It is let go when the clock has jumped,
      when the music has stopped, and when the song it answered is forgotten.
    */
    const jumped = this.heard && !(shape.time >= this.time && shape.time - this.time < SKIP_S);
    this.time = shape.time;
    if (jumped || shape.section === 'quiet' || shape.lastDrop === null) { this.breathLeft = 0; this.dropDue = false; }
    if (jumped) this.dropAt = shape.lastDrop;

    // A drop heard before these hands were told of any is one they missed, not one to answer.
    if (this.heard && shape.lastDrop !== null && shape.lastDrop !== this.dropAt) this.dropDue = true;
    this.dropAt = shape.lastDrop;
    this.heard = true;
    const beats = known ? (shape.time - (bar.beatAt as number)) / bar.period : -1;
    const into = known ? beats - Math.floor(beats) : -1, crossed = this.into - into > 0.5;
    this.into = into;
    // Not `into`: a drum on the beat is often heard a frame before the ear has counted that beat, a whole beat past the last one.
    this.spot = this.barKnown ? place + beats : -1;
    if (this.dropDue) {
      if (shape.time - (shape.lastDrop ?? -Infinity) > DROP_WAIT * this.beat) this.dropDue = false;
      else if (!known || crossed || into < DROP_NOW) {
        this.dropDue = false;
        this.breathS = this.barBeats > 0 ? this.barBeats * this.beat : BREATH_S;
        this.breathLeft = this.breathS;
        this.breaths++;
      }
    }
    this.breathLeft = Math.max(0, this.breathLeft - step);
    const gone = this.breathS - this.breathLeft;
    this.through = gone / this.breathS;
    this.breath = this.breathLeft > 0 ? Math.min(1, gone / BREATH_RISE_S, (1 - this.through) / BREATH_FALL) : 0;
  }
}

/**
 * One cord's straw: where it stands and which way it blows (`turn`, from
 * straight outward, radians). The hands write `amount`, `full`, `at` and `dt`
 * and call `step`, which answers in `amount`: fractions handed over in fields
 * and not as arguments, which are boxed (areaCords.ts `CordGate`).
 */
export class Straw {
  /** The cord's amount this step, and back out with the song in it. */
  amount = 0.5;
  /** The cord's depth with its masters on it: what its amount is at a full hit. */
  full = 0.5;
  /** The hands' clock and this step, seconds. */
  at = 0.5;
  dt = 0.5;
  angle = 0.5;
  turn = 0.5;
  orbit = 0.5;
  /** Which way the pair turns the liquid this bar: 1 or −1. */
  spin = 1;
  private strikes = 0;
  /** How many this pair has had, while the ear has no bar. */
  private count = 0;
  private last = 0.5;
  /** Quick strikes in a row. */
  private run = 0;
  private breath = 0;
  private from = 0.5;
  /** A strike the straw has not answered yet: when it was heard. */
  private due = -0.5;

  constructor() { this.angle = 0; this.turn = Math.PI; this.orbit = PUFF_ORBIT; this.last = -1e9; this.from = 0; this.due = -1e9; }

  /**
   * One step. `gated` is a puff a hit, and `struck` that it was hit this step;
   * without a gate it is a held breath whose straw is walked round. `own` is a
   * look's own hand (role `blow`), which hears the passage and the drop: a cord
   * someone patches by hand does what it was wired to and no more.
   */
  step(song: AirSong, gated: boolean, struck: boolean, own: boolean): void {
    /*
      A gate opens over a few steps (its attack), so on the step a snare is
      heard its puff is still softer than a build's swell, and the swell is
      what blows. The strike is kept until the puff is the harder of the two,
      which is when the straw is moved. Taken only on its own step it was lost:
      six snares in a build moved the straw for none of them.
    */
    if (struck) this.due = this.at;
    if (own) {
      this.amount *= song.gain;
      const most = this.full * AIR_DROP * song.breath;
      if (song.breath > 0 && Math.abs(most) >= Math.abs(this.amount)) {
        this.amount = most;
        this.sweep(song);
        return;
      }
      const swell = this.full * song.swell;
      if (Math.abs(swell) > Math.abs(this.amount)) {
        // The rim walked round in half the time of a held note's: a phrase's build is two rounds.
        this.amount = swell;
        this.angle += this.spin * (4 * Math.PI / song.turnS) * this.dt;
        this.rim();
        return;
      }
    }
    if (this.at - this.due <= DUE_S) { this.due = -1e9; this.strike(song); }
    else if (!gated) {
      this.angle += (2 * Math.PI / song.turnS) * this.dt;
      this.turn = Math.PI / 2;
      this.orbit = PUFF_ORBIT;
    }
  }

  /** A drum has been struck: the straw is moved to where this one is blown from. */
  private strike(song: AirSong): void {
    const gap = this.at - this.last, n = ++this.strikes;
    this.last = this.at;
    this.run = gap < FILL_BEATS * song.beat ? this.run + 1 : 0;
    if (this.run === 1) return;
    if (this.run > 1) {
      this.angle += this.spin * RIM_STEP;
      this.rim();
      this.count = 2;
      return;
    }
    this.orbit = PUFF_ORBIT;
    if (!song.beatKnown) {
      this.angle = n * GOLDEN;
      this.spin = n % 2 ? 1 : -1;
      this.count = 0;
    } else if (song.barKnown && song.barBeats > 0) {
      // The beat it was struck for: a drum half a beat early leads into the next (LEADS), and one before the next bar's one is that bar's.
      const at = Math.floor(song.spot + LEADS), bar = song.bars + (at >= song.barBeats ? 1 : 0);
      this.angle = bar * AXIS_TURN + 2 * Math.PI * at / song.barBeats;
      this.spin = bar % 2 ? 1 : -1;
      this.count = 0;
    } else {
      this.angle += Math.PI;
      if (this.count >= 2) { this.angle += AXIS_TURN; this.spin = -this.spin; this.count = 0; }
      this.count++;
    }
    this.turn = Math.PI + this.spin * PUFF_SKEW;
  }

  /** Out by the wall, blowing along it and a little in, the way it is walking, so the air runs on into where it goes next. */
  private rim(): void {
    this.turn = this.spin * (Math.PI / 2 + PUFF_SKEW / 2);
    this.orbit = RIM_ORBIT;
  }

  /** The drop's breath: from across the dish, walked round by `BREATH_ARC` as it blows, along its walk and a little in. */
  private sweep(song: AirSong): void {
    if (this.breath !== song.breaths) { this.breath = song.breaths; this.from = this.angle + Math.PI; }
    this.orbit = PUFF_ORBIT;
    this.angle = this.from + this.spin * BREATH_ARC * song.through;
    this.turn = this.spin * (Math.PI / 2 + PUFF_SKEW);
  }
}
