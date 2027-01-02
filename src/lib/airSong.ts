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
  again, from where the straw already is; on a rocked dish it is turned to the
  lean as it is by then, because a ghost before a snare falls on the lean before.

  The passage. A build starts held back and is blown harder with every beat,
  and it does not wait for the snare to be heard. A roll under a riser is the
  one place the ear loses the drum: on a made song at 128 not one hit was
  heard in the last three bars and a half before the drop, so a straw that
  only answered snares lay still through the very bars that should lift. So
  through a build the look's own straw swells: one held breath, from
  `AIR_SWELL_FROM` of its full speed to a little over it, walked round the rim, and a
  snare harder than the swell still lands as a puff. A breakdown is still,
  because the drums are gone and a hand that goes on blowing says they are
  not. A quiet passage has no rule here on purpose: the
  cord rides Sound Drive, which already carries how loud the passage is against
  the song's loud ones (soundLevels.ts `musicHands`), and a second hand on the
  same lever would be the quiet counted twice.

  The drop. One breath a bar long, and the snares under it are let go by: there
  is one straw. It is a front and not a spot (57-32g): blown wide from by the
  dish's rim, one way for the whole bar, while the mouth is carried along that
  rim from one side of the middle to the other, as a card is fanned across a
  table. The first build of it stood half way out and was walked half
  round the dish, blowing along its walk: a straw's spot going round, which on
  film was one more thing moving among the snares and not the bar the song
  turns on (the owner, shown it beside the film without it: "I can barely tell
  the difference").

  How wide (57-32g). A look's own snare is blown from the lips and not through
  a straw (areaBreath.ts `PUFF_WIDE`); a build opens the mouth as it climbs, to
  `GUST_WIDE` by its end; the drop is `FRONT_WIDE`. A cord patched by hand and
  a held note's breath stay the Blow tool's straw.

  The front is narrower than the build's last gust, and that was measured. A
  gust lasts a beat and the next comes from the other side; the front blows
  one way for a bar, and air that hard for that long carries the liquid a
  good part of the way across the dish. What reaches the rim is gone: the
  solver loses colour there (57-32h). In the lab, Comet River's liquid with
  blots of colour out to seven tenths of the radius and nothing feeding them,
  which is the worst case: the drop as it shipped before this (a straw's spot
  walked round, at 35 m/s where this is 56) moved a fifth of the picture
  faster than 20 mm/s
  and lost nothing; a front three straws wide moved nine tenths of it and
  lost 62% of the colour; two straws 23%; 1.8 straws 15%, with nine tenths
  of the picture still moving. That last is what a trial lost at the same
  strength from a spot (16%), and the trial on film kept its colour and was
  the first the drop could be seen in with nothing beside it.

  The lean (PLAN 57-32, airLean.ts). Where the dish is being rocked, all of
  these are blown by its lean. A puff goes down the side the dish is tipping
  to, so the shove and the slide are one; in a quiet passage it goes up it, and
  settles what the lean began. A build's breath comes in gusts, one with each
  lean, from the high rim down it, and grows as the rocking does; a swirl's lean
  has no crest, so its breath runs round with the dish and does not gust.
  A drum with no lean under it steps on from the last puff by its own place in
  the bar: across the dish for a four, a third of the way round in a waltz. The
  drop's front goes the way the dish is thrown. Two and four still answer
  from across the dish, because the lean they are blown along does. A fill
  still walks the rim: it is faster than any hand can rock.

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
import { windUp, type Winding } from './songBuild';
import type { RockHand } from './plateRock';
import { AirLean } from './airLean';
import { DRAUGHT_TURN_S, FRONT_WIDE, GOLDEN, GUST_WIDE, PUFF_ORBIT, PUFF_SKEW, PUFF_WIDE, RIM_ORBIT } from './areaBreath';

/*
  How hard, × the cord's own speed. The drag goes by the square, so a build
  runs from half of the look's usual push to half again as much.

  BUILD climbs as the rocking does, by the one reading they share
  (songBuild.ts `windUp`): slow and then fast, over three bars. That reading is
  what the push should follow, and the push goes by the square of the speed, so
  the speed climbs by the root of it. It climbed by the reading itself until
  Comet River was filmed through a build (2026-12-27): the push then went by the
  fourth power of the beats, a real build is often heard only two or three bars
  before its drop, and its gusts came to 11% to 21% of a puff's push while the
  snares fell to half of theirs: 2 of a build's 10 snares stood clear of the
  river. By the root, 7 of the 10 do, and the last ones before the drop jump
  twice as far as the first (21% to 23% of the picture's width a second against
  10%). The river as a whole runs no faster for it: it speeds up through the
  build by 37% with the air and 39% without, which is within what two takes of
  one song differ by.

  The top is 1.25 and not more because the dent the air makes goes by the
  square too, and it is what drew the dark spot the owner saw (airDent.ts).
  It was left there when a cord's full depth was raised to 56 m/s (57-32g,
  areaBreath.ts): air past 28 m/s is laid flatter and digs no deeper
  (`npm run airdent`), and the fastest a cord goes is held at 70 m/s whatever
  the build asks of it.
*/
export const AIR_BUILD_FROM = 0.7;
export const AIR_BUILD_TO = 1.25;
export const AIR_DROP = 1.25;
/** The build's held breath at its start and at its end, × the cord's full speed. The end stays under a snare's of the same moment (AIR_BUILD_TO), so that snare is still heard to land. */
export const AIR_SWELL_FROM = 0.45;
export const AIR_SWELL_TO = 1.15;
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
/** How soon after a drum its lean may begin and still have its puff, seconds: three frames, as a puff is up in. */
const TURN_S = 0.05;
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
/** How far along the rim the mouth is carried as the drop is blown: three eighths of the way round, from 67 degrees one side of straight upwind to 67 the other, which carries the front across the dish's whole width. */
export const FRONT_ARC = 3 * Math.PI / 4;

const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0);

/** The song as the hands with a straw hear it, told once a step. */
export class AirSong {
  /** The dish's lean, as the last step left it. */
  readonly lean = new AirLean();
  /** × the speed of a look's own puffs in this passage. */
  gain = 0.5;
  /** How hard a build's held breath is blowing now, × the cord's full speed: 0 outside a build. */
  swell = 0.5;
  /** How far a build has opened the mouth that blows it, 0 to 1: as far as it has climbed. */
  open = 0.5;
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
  private wind: Winding = { wound: 0, buildAt: undefined, buildFrom: 0.5 };
  private dropAt: number | null = null;
  private dropDue = false;
  private breathLeft = 0;
  /** How long the drop's breath is, seconds. */
  breathS = BREATH_S;
  private into = -1;

  constructor() { this.forget(); }

  forget(): void {
    this.lean.forget();
    this.gain = 1; this.swell = 0; this.open = 0; this.breath = 0; this.through = 0; this.breaths = 0; this.turnS = DRAUGHT_TURN_S;
    this.bars = 0; this.barKnown = false; this.beatKnown = false; this.beat = BEAT_GUESS; this.barBeats = 0; this.spot = -1;
    this.heard = false; this.time = 0; this.place = -1; this.maybe = 0; this.wind.wound = 0; this.wind.buildAt = undefined;
    this.dropAt = null; this.dropDue = false; this.breathLeft = 0; this.breathS = BREATH_S; this.into = -1;
  }

  /** `rock` is the hand that rocks the dish, or null where Plate Rock is at nothing. */
  hear(shape: Readonly<SongShapeState>, bar: Readonly<BarNow>, dt: number, rock: Readonly<RockHand> | null = null): void {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    this.lean.listen(shape, step);
    this.lean.read(rock);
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

    const building = windUp(this.wind, shape, this.beat), climb = Math.sqrt(this.wind.wound ?? 0);
    const want = shape.section === 'breakdown' ? 0 : building ? AIR_BUILD_FROM + (AIR_BUILD_TO - AIR_BUILD_FROM) * climb : 1;
    const lag = -Math.expm1(-step / GAIN_LAG_S);
    this.gain += (want - this.gain) * lag;
    this.swell += ((building ? AIR_SWELL_FROM + (AIR_SWELL_TO - AIR_SWELL_FROM) * climb : 0) - this.swell) * lag;
    this.open += ((building ? climb : 0) - this.open) * lag;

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
  /** How wide it is blown, × the straw's own footprint (areaBreath.ts `puffAt`). */
  wide = 1;
  /** That this step's air is the drop's front, which stands upwind in the picture whatever its shape (areaBreath.ts `puffAt`). */
  front = false;
  /** Which way the pair turns the liquid this bar: 1 or −1. */
  spin = 1;
  private strikes = 0;
  /** How many this pair has had, while the ear has no bar. */
  private count = 0;
  private last = 0.5;
  /** Quick strikes in a row. */
  private run = 0;
  private breath = 0;
  /** How far a build's straw has wandered along the high rim, radians. */
  private walk = 0.5;
  /** The way a gust or a puff is to go, radians. */
  private way = 0.5;
  /** What part of the bar the last puff was struck for, 0 to 1, or under 0 where the ear had no bar. */
  private part = -0.5;
  /** How far a build's breath rises and falls with the lean, 0 to 1, and the root of the last pull: eased, so that rocking which stops in the middle does not switch the air on. */
  private tied = 0.5;
  private pulled = 0.5;
  /** The drop's breath has found the throw it goes with. */
  private thrown = false;
  /** A strike the straw has not answered yet: when it was heard. */
  private due = -0.5;

  constructor() { this.angle = 0; this.turn = Math.PI; this.orbit = PUFF_ORBIT; this.last = -1e9; this.walk = 0; this.way = 0; this.part = -1; this.tied = 0; this.pulled = 1; this.due = -1e9; }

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
    this.front = false;
    if (own) {
      this.amount *= song.gain;
      const most = this.full * AIR_DROP * song.breath;
      if (song.breath > 0 && Math.abs(most) >= Math.abs(this.amount)) {
        this.amount = most;
        this.sweep(song);
        return;
      }
      /*
        On a rocked dish the swell is a gust a beat, down the lean. The drag
        goes by the square of the speed, so the root of the pull makes the
        shove rise and fall as the lean does.
      */
      const lean = song.lean;
      this.tied += ((lean.rocking ? 1 : 0) - this.tied) * -Math.expm1(-this.dt / GAIN_LAG_S);
      if (lean.rocking) this.pulled = Math.sqrt(lean.pull);
      const swell = this.full * song.swell * (1 + this.tied * (this.pulled - 1));
      if (Math.abs(swell) > Math.abs(this.amount)) {
        // The rim walked round in half the time of a held note's: a phrase's build is two rounds.
        this.amount = swell;
        this.wide = PUFF_WIDE + (GUST_WIDE - PUFF_WIDE) * song.open;
        if (lean.rocking) { this.gust(song); return; }
        this.angle += this.spin * (4 * Math.PI / song.turnS) * this.dt;
        this.rim();
        return;
      }
    }
    /*
      A kick and a snare together: the hands are played before the dish, so the
      lean they fall on is a step behind them, and the breath is turned to it
      before it has filled.
    */
    if (own && song.lean.began && this.run < 2 && this.at > this.last && this.at - this.last <= TURN_S) { this.down(song.lean); this.aim(); }
    if (this.at - this.due <= DUE_S) { this.due = -1e9; this.strike(song, own); }
    else if (!gated) {
      this.angle += (2 * Math.PI / song.turnS) * this.dt;
      this.turn = Math.PI / 2;
      this.orbit = PUFF_ORBIT;
      this.wide = 1;
    }
  }

  /** A drum has been struck: the straw is moved to where this one is blown from. */
  private strike(song: AirSong, own: boolean): void {
    const gap = this.at - this.last, n = ++this.strikes;
    this.last = this.at;
    this.run = gap < FILL_BEATS * song.beat ? this.run + 1 : 0;
    /*
      The dish between two leans has none to go down (a kick that was not
      heard, the third beat of a waltz): the breath then steps on from the
      last one by as much of the bar as has gone by, half of it from two to
      four and a third from two to three. Measured from the last and not from
      the bar's own clock, which put a two and its four on one side.
    */
    const lean = song.lean, down = own && lean.rocking;
    // A look's own snare is blown from the lips; a cord patched by hand is the Blow tool's straw, as it was wired.
    this.wide = own ? PUFF_WIDE : 1;
    const beat = Math.floor(song.spot + LEADS), part = song.barKnown && song.barBeats > 0 ? beat / song.barBeats : -1;
    if (down) {
      if (lean.aimed) this.down(lean);
      else this.way = this.angle + this.turn + (this.full < 0 ? Math.PI : 0) + 2 * Math.PI * (part >= 0 && this.part >= 0 && part !== this.part ? part - this.part : 0.5);
    }
    this.part = part;
    if (this.run === 1) {
      // The same breath again, down the lean as it is by now: a ghost before a snare had the snare blown back up its own.
      if (down && lean.aimed) this.aim();
      return;
    }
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
      const bar = song.bars + (beat >= song.barBeats ? 1 : 0);
      this.angle = bar * AXIS_TURN + 2 * Math.PI * beat / song.barBeats;
      this.spin = bar % 2 ? 1 : -1;
      this.count = 0;
    } else {
      this.angle += Math.PI;
      if (this.count >= 2) { this.angle += AXIS_TURN; this.spin = -this.spin; this.count = 0; }
      this.count++;
    }
    this.turn = Math.PI + this.spin * PUFF_SKEW;
    // The bar has said which side of the middle; the lean says the way.
    if (down) this.aim();
  }

  /** The way a drum is blown: down the lean, or up it where the passage is quiet. */
  private down(lean: AirLean): void { this.way = lean.coming + (lean.against ? Math.PI : 0); }

  /** Stands the straw so that its air goes `way`, whichever end of it the cord blows from. */
  private aim(): void { this.angle = this.way + (this.full < 0 ? Math.PI : 0) - this.turn; }

  /** A build's gust: from the high rim down the lean, the straw wandering along that rim so no two come from one place. */
  private gust(song: AirSong): void {
    this.walk = (this.walk + (4 * Math.PI / song.turnS) * this.dt) % (2 * Math.PI);
    this.turn = Math.PI + PUFF_SKEW * Math.sin(this.walk);
    this.orbit = RIM_ORBIT;
    this.way = song.lean.way;
    this.aim();
  }

  /** Out by the wall, blowing along it and a little in, the way it is walking, so the air runs on into where it goes next. */
  private rim(): void {
    this.turn = this.spin * (Math.PI / 2 + PUFF_SKEW / 2);
    this.orbit = RIM_ORBIT;
  }

  /**
   * The drop's breath: a front. The mouth stands out by the rim, upwind, and
   * blows one way across the dish for the whole bar while it is carried along
   * that rim by `FRONT_ARC`, so the air crosses the picture as a band that
   * passes over it and not as a spot that goes round in it. Which way: back
   * across the dish from the last puff, until the dish is thrown, and then
   * down the throw, which begins a step after the breath does (the hands are
   * played before the dish), so the front may still be turned while it rises.
   */
  private sweep(song: AirSong): void {
    if (this.breath !== song.breaths) {
      this.breath = song.breaths;
      this.thrown = false;
      this.way = this.angle + this.turn + (this.full < 0 ? Math.PI : 0) + Math.PI;
    }
    if (!this.thrown && song.lean.thrown && song.through * song.breathS < BREATH_RISE_S) { this.thrown = true; this.way = song.lean.coming; }
    this.orbit = RIM_ORBIT;
    this.wide = FRONT_WIDE;
    this.front = true;
    this.angle = this.way + Math.PI + this.spin * FRONT_ARC * (song.through - 0.5);
    this.turn = this.way + (this.full < 0 ? Math.PI : 0) - this.angle;
  }
}
