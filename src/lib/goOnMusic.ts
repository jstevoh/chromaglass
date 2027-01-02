/**
 * Go on the music (PLAN 10-go): when a look change lands.
 *
 * A Go has always been immediate: Space, and the new look starts fading in on
 * the next frame. On a wall in front of a band that is nearly always a little
 * wrong, because a hand is never exactly on the bar. The Mixer's takes already
 * fade in bars; this is the other half, the moment the fade starts. With the
 * room's Go On setting at anything but Now, a Go waits for the next bar line
 * the ear hears (`barGrid.ts`), for the fourth, eighth or sixteenth of them,
 * or for the next section the song's shape hears (`songShape.ts`), and starts
 * there. A section is a drop, taken on the beat it lands on, or any other
 * change of section, taken on the first bar line after the ear hears it.
 * Now is the default and is the Go it always was: nothing here runs.
 *
 * This file is the arithmetic and nothing else, so `npm run goland` can drive
 * it with the same made songs `npm run downbeat` uses, a reading a frame, and
 * ask where each Go landed. `useLookFades` owns the waiting look and the
 * timer; this tells it when.
 *
 * Three things shaped it.
 *
 * What it lands on when the one is not known. The grid says nothing rather
 * than guess, and on recordings it knows the one on about a third of the
 * beats. A Go that refused to land until the one was known would hang on most
 * songs, so it lands on the best line the grid will stand behind: the one; or,
 * in four, a strong beat (the one or three, which the grid knows sooner); or a
 * beat. Counts of four, eight and sixteen bars are still counted in bars from
 * that line, so "in 8 bars" is eight bars long whichever line it started from,
 * and if the one is heard while it waits the count moves onto it. What it
 * landed on is told back (`GoHow`), and the desk marks it, so the operator
 * knows whether the clock helped and how far. With no tempo at all it goes at
 * once, as Now does, and says so.
 *
 * Two clocks. The grid's beats are in seconds on the readings' clock; the
 * timer that starts the fade runs on the show's clock, in milliseconds. On the
 * page the reading is also one ask old: the plate is in a worker, and the
 * handle answers with what the last ask brought back. So the lander keeps the
 * smallest gap it has seen lately between the show's clock and a reading's
 * time, which is the gap of the freshest reading, and places the line on the
 * show's clock with it. `useLookFades` asks often as the line comes close, so
 * the freshest reading is a few milliseconds old. The pass line is one frame
 * (16.7 ms at 60) from the grid's one.
 *
 * The grid changes its mind. Every beat moves `beatAt` and the period a
 * little, and now and then the one moves to another beat. The line waited for
 * is therefore snapped, every reading, to the grid's line nearest the one it
 * had, which follows a drifting tempo and never counts one line twice. Only a
 * line the grid moved to somewhere already behind is given up for the next.
 */
import { MIN_BEAT_CONFIDENCE, type BarNow } from './barGrid.ts';
import type { SongShapeState } from './songShape.ts';
import type { GoOn } from '../types';

/** What a Go landed on: the one, a strong beat, a beat, a section, or nothing the music said. */
export type GoHow = 'one' | 'strong' | 'beat' | 'section' | 'none';

/**
 * The choices as the desk and the phone offer them, in order. The three
 * counts are bare numbers because the row's own label says "Go on" and six
 * words do not fit a phone's width; the last of each is its hover text.
 */
export const GO_ON_OPTIONS: readonly (readonly [GoOn, string, undefined, string])[] = [
  ['now', 'Now', undefined, 'Go at once'],
  ['bar', 'Bar', undefined, 'Go on the next bar'],
  ['bars4', '4', undefined, 'Go in 4 bars'],
  ['bars8', '8', undefined, 'Go in 8 bars'],
  ['bars16', '16', undefined, 'Go in 16 bars'],
  ['section', 'Section', undefined, 'Go at the next section: on a drop, or on the first bar after the song changes'],
];

/** How many bar lines a choice waits for: 1 is the next one. 0 for the choices that count none. */
export const goOnBars = (mode: GoOn): number =>
  mode === 'bar' ? 1 : mode === 'bars4' ? 4 : mode === 'bars8' ? 8 : mode === 'bars16' ? 16 : 0;

/** What the desk says after a Go that the music placed; '' where it placed nothing. */
export const goHowLine = (how: GoHow): string =>
  how === 'one' ? 'Landed on the one'
    : how === 'strong' ? 'Landed on a strong beat'
      : how === 'beat' ? 'Landed on the beat'
        : how === 'section' ? 'Landed with the song' : '';

/** What a lander is told each time it is asked: the song's shape and the bar, as the plate's handle reports them. */
export interface GoHeard {
  now: Pick<SongShapeState, 'section' | 'lastDrop' | 'time'>;
  bar: BarNow;
}

/** The lines the grid will stand behind now: one of them at `anchor`, `step` seconds apart. */
export interface BarLines {
  anchor: number;
  step: number;
  /** One bar, seconds. */
  bar: number;
  /** One beat, seconds. */
  beat: number;
  how: 'one' | 'strong' | 'beat';
}

/*
  The range of a beat the lander will count by. The grid's own range is
  narrower (`npm run downbeat` holds it to 0.325..0.865 s); this only refuses
  what could not be a beat at all, a zero or a reading from a plate that has
  not answered yet, and so never second-guesses the grid.
*/
const BEAT_MIN_S = 0.2, BEAT_MAX_S = 2;

/**
 * The bar lines in a reading, or null where there is no beat to count by:
 * no tempo, no beat heard yet, or a beat the grid itself is not sure of.
 *
 * `beats` is read and never assumed: it is 3 or 4 today and the groove work
 * (57-95) lets it be 5 or 7. A strong beat only means something in four (the
 * one and three), so in any other bar an unknown one falls back to the beat.
 */
export function barLines(bar: BarNow | null | undefined): BarLines | null {
  if (!bar || !(bar.period >= BEAT_MIN_S && bar.period <= BEAT_MAX_S)) return null;
  if (bar.beatAt === null || bar.beatAt === undefined || !Number.isFinite(bar.beatAt)) return null;
  if (!(bar.beatConfidence >= MIN_BEAT_CONFIDENCE)) return null;
  const beat = bar.period;
  const beats = Number.isFinite(bar.beats) && bar.beats >= 2 && bar.beats <= 12 ? Math.round(bar.beats) : 4;
  const whole = beats * beat;
  if (bar.place !== null && bar.place !== undefined && Number.isFinite(bar.place)) {
    return { anchor: bar.beatAt - bar.place * beat, step: whole, bar: whole, beat, how: 'one' };
  }
  if (beats === 4 && (bar.half === 0 || bar.half === 1)) {
    return { anchor: bar.beatAt - bar.half * beat, step: 2 * beat, bar: whole, beat, how: 'strong' };
  }
  return { anchor: bar.beatAt, step: beat, bar: whole, beat, how: 'beat' };
}

/**
 * The first line after `after`. `beatAt` is the latest beat that fell and can
 * be more than a beat behind the present, so this steps whole lines from the
 * anchor until it is ahead, and never reads `beatAt` as "now".
 */
export const nextLine = (g: BarLines, after: number): number =>
  g.anchor + (Math.floor((after - g.anchor) / g.step + 1e-9) + 1) * g.step;

/** The line nearest `ref`, ahead of it or behind. */
export const lineNear = (g: BarLines, ref: number): number =>
  g.anchor + Math.round((ref - g.anchor) / g.step) * g.step;

/** What the lander says each time it is asked. */
export interface GoPlan {
  /** Land now. */
  fire: boolean;
  /** What it lands on, as far as is known so far. */
  how: GoHow;
  /** When it will land, on the show's clock, ms; null while that is not known (a section, or no reading yet). */
  dueMs: number | null;
  /** Bar lines still to come, the landing one counted; 0 for a section. */
  left: number;
  /** One bar in ms at the tempo heard, for the fade and the ring; 0 while there is none. */
  barMs: number;
  /** One beat in ms; 0 while there is none. */
  beatMs: number;
}

/*
  How long a Go on the bar waits for a tempo before it goes without one. The
  first answer from the plate is one ask old, so one reading is never "no
  tempo"; a third of a second is ten asks, and still reads as the press it was.
*/
export const GO_GRACE_MS = 300;
/*
  How long the readings may stand still before the Go goes without them: the
  show paused, or a plate that has stopped answering. Past two seconds the
  operator has pressed Go and seen nothing happen, which is worse than a Go
  off the bar.
*/
export const GO_STALL_MS = 2000;
/*
  A line the grid moved to more than this far behind the present was not
  missed, it was moved: take the next. A line that is behind by less is the
  one being crossed this reading.
*/
const MOVED_S = 0.05;
/*
  The timer may land this early. Everything that is wrong about the line's
  place on the show's clock is wrong the same way, late: the freshest reading
  is still its frame's own work old, a plate in a worker answers one ask
  later than that, the timer fires on the first ask past the line, and the
  frame that shows the change is drawn after all of it. At 2 ms, half an ask,
  `npm run goland` landed between 0.3 ms early and 6.2 ms late on a plate
  that answers at once and 4.4 to 15.6 ms late on one in a worker, a
  millisecond inside the frame it is held to. At 6 ms the two straddle the
  line instead (the figures that check prints), and the early side is the
  side the frame's own delay takes back.
*/
const EARLY_MS = 6;
/*
  The timer lands only while the last reading is this near the line. A show's
  clock that ran on while the readings stood still (a stall shorter than
  GO_STALL_MS) would otherwise land on a line the music has not reached.
*/
const NEAR_S = 0.25;
/** The gap between the two clocks is kept over two of these windows, so it follows a clock that slips. */
const GAP_WINDOW_MS = 1000;

const RANK: Record<GoHow, number> = { none: 0, beat: 1, strong: 2, one: 3, section: 4 };

/**
 * One armed Go, from the press to the landing. Made when the Go is pressed,
 * asked with every reading (`hear`), and dropped when it says `fire`.
 */
export class GoLander {
  private readonly mode: GoOn;
  private readonly armedMs: number;
  private left: number;
  /** The line waited for, on the readings' clock; null until a tempo is heard. */
  private nextAt: number | null = null;
  private lines: BarLines | null = null;
  private how: GoHow = 'none';
  private lastT: number | null = null;
  /** When the readings' clock last moved, on the show's clock. */
  private movedMs: number;
  /** The smallest gap between the clocks in this window and the last, ms. */
  private gapNow = Infinity;
  private gapWas = Infinity;
  private gapFrom: number;
  /** The section and the drop as they were when the Go was armed; undefined until the first reading. */
  private section0: SongShapeState['section'] | undefined;
  private drop0: number | null | undefined;
  /** A Go for the next section has heard one, and now waits for its bar line. */
  private turned = false;
  private done = false;
  /**
   * Two readings in a row whose clock ran on as a clock does. The first
   * reading after a Go can be an old one: a plate that was not being asked
   * keeps the shape it last made, and the next reading is then minutes on,
   * in another section. A Go that took its "where the song is now" from
   * that one would hear the very next reading as the section it was waiting
   * for and land at once, claiming the song (reproduced with a reading at
   * 40 s followed by one at 100 s). So the place a Section Go starts from
   * is only taken once the clock has been seen to move.
   */
  private fresh = false;

  constructor(mode: GoOn, armedMs: number) {
    this.mode = mode;
    this.armedMs = armedMs;
    this.movedMs = armedMs;
    this.gapFrom = armedMs;
    this.left = Math.max(1, goOnBars(mode));
  }

  private plan(fire: boolean, showMs: number): GoPlan {
    if (fire) this.done = true;
    const gap = Math.min(this.gapNow, this.gapWas);
    const g = this.lines;
    const counted = (this.mode !== 'section' || this.turned) && this.nextAt !== null && g !== null && Number.isFinite(gap);
    return {
      fire,
      how: this.how,
      dueMs: fire ? showMs : counted ? (this.nextAt! + (this.left - 1) * g!.bar) * 1000 + gap : null,
      left: this.mode === 'section' && !this.turned ? 0 : this.left,
      barMs: g ? g.bar * 1000 : 0,
      beatMs: g ? g.beat * 1000 : 0,
    };
  }

  /**
   * A reading, and the show's clock when it was read. `heard` is null, or has
   * no time, where the plate has nothing to say yet.
   */
  hear(heard: GoHeard | null | undefined, showMs: number): GoPlan {
    if (this.done || this.mode === 'now') { this.how = this.done ? this.how : 'none'; return this.plan(true, showMs); }
    const t = heard && heard.now && Number.isFinite(heard.now.time) ? heard.now.time : null;

    if (t !== null) {
      // The readings' clock starting again is a new song or a new source: the
      // lines counted on the old clock mean nothing on this one. A Go waiting
      // for a section takes it as the section it was waiting for.
      if (this.lastT !== null && (t < this.lastT - 0.5 || t > this.lastT + 5)) {
        this.nextAt = null; this.lines = null;
        this.gapNow = Infinity; this.gapWas = Infinity; this.gapFrom = showMs;
        this.fresh = false;
        if (this.mode === 'section' && this.section0 !== undefined) { this.how = 'section'; return this.plan(true, showMs); }
      } else if (this.lastT !== null && t !== this.lastT) {
        this.fresh = true;
      }
      if (this.lastT === null || t !== this.lastT) this.movedMs = showMs;
      this.lastT = t;
      if (showMs - this.gapFrom > GAP_WINDOW_MS) { this.gapWas = this.gapNow; this.gapNow = Infinity; this.gapFrom = showMs; }
      this.gapNow = Math.min(this.gapNow, showMs - t * 1000);
    }

    // Nothing is listening: go, as Now would, and claim nothing.
    if (showMs - this.movedMs >= GO_STALL_MS) { this.how = 'none'; return this.plan(true, showMs); }

    if (this.mode === 'section') {
      if (t === null || !heard) return this.plan(false, showMs);
      if (this.section0 === undefined) {
        if (this.fresh) { this.section0 = heard.now.section; this.drop0 = heard.now.lastDrop ?? null; }
        return this.plan(false, showMs);
      }
      if (!this.turned) {
        const dropped = heard.now.lastDrop !== null && heard.now.lastDrop !== undefined && heard.now.lastDrop !== this.drop0;
        // A drop is heard on the beat it lands on: that beat is the moment.
        if (dropped) { this.how = 'section'; return this.plan(true, showMs); }
        if (heard.now.section === this.section0) return this.plan(false, showMs);
        /*
          Any other section is heard some way into it (a breakdown about
          five seconds in, on the made songs), at no particular place in the
          bar. Landing there would be the off-the-bar change this setting
          exists to end, so the look takes the next bar line instead, which
          is still within a bar of the section heard. With no tempo there is
          no line to take and it lands as it is heard.
        */
        this.turned = true;
        this.how = 'section';
        const lines = barLines(heard.bar);
        if (!lines) return this.plan(true, showMs);
      }
    }

    const g = heard ? barLines(heard.bar) : null;
    if (g) this.lines = g;

    if (this.nextAt === null) {
      if (g && t !== null) {
        this.nextAt = nextLine(g, t);
        if (!this.turned) this.how = g.how;
      } else if (this.turned) {
        return this.plan(true, showMs);
      } else if (showMs - this.armedMs >= GO_GRACE_MS) {
        this.how = 'none';
        return this.plan(true, showMs);
      }
      return this.plan(false, showMs);
    }
    if (t === null) return this.plan(false, showMs);

    if (g) {
      let line = lineNear(g, this.nextAt);
      if (line < t - MOVED_S && Math.abs(line - this.nextAt) > MOVED_S) line = nextLine(g, t);
      this.nextAt = line;
      // The best the grid has said of this line stands: the one heard once
      // is still the one when the next reading is unsure again.
      if (RANK[g.how] > RANK[this.how]) this.how = g.how;
    }

    const whole = this.lines ? this.lines.bar : 0;
    // The reading has reached the line. For the last line this is the late
    // way in (the timer below is the usual one); for the others it is the count.
    while (t >= this.nextAt) {
      this.left -= 1;
      if (this.left <= 0) { this.left = 1; return this.plan(true, showMs); }
      if (!(whole > 0)) break;
      this.nextAt += whole;
    }

    const p = this.plan(false, showMs);
    if (this.left === 1 && p.dueMs !== null && showMs >= p.dueMs - EARLY_MS && t >= this.nextAt - NEAR_S) return this.plan(true, showMs);
    return p;
  }
}

/*
  How often the waiting Go asks the plate where the bar is. 33 ms is the pace
  the fade itself ticks at and is plenty for the count and the ring. Over the
  last quarter of a second it asks every 4 ms: the landing is held to one
  frame (16.7 ms at 60), a plate in a worker answers one ask late, and the gap
  between the two clocks is only as good as the freshest answer seen, so the
  asks have to be close together exactly when the answer matters. A quarter
  of a second and not a tenth: at a tenth the close asks saw six frames, and
  the freshest of six left a plate in a worker landing up to 15.6 ms late in
  `npm run goland`, inside the frame it is held to with a millisecond to
  spare; fifteen frames bring the worst to the figure that check prints.
*/
export const GO_ASK_MS = 33;
export const GO_ASK_NEAR_MS = 4;
export const GO_NEAR_MS = 250;
/** The pace to ask at after a plan that did not land (`npm run goland` drives the lander at this pace too). */
export const goAskEvery = (plan: GoPlan, showMs: number): number =>
  plan.left === 1 && plan.dueMs !== null && plan.dueMs - showMs < GO_NEAR_MS ? GO_ASK_NEAR_MS : GO_ASK_MS;

/**
 * A fade's length when its Go landed on the music, so that it ends on the
 * music too (PLAN 10-go: "with the fade in bars"). The operator's seconds,
 * moved to the nearest whole number of bars; under three quarters of a bar,
 * to the nearest whole number of beats, and never under one. A cut stays a
 * cut, and with no tempo the seconds are the seconds.
 *
 * At 120 in four the choices 1, 2, 4 and 8 s are two beats and one, two and
 * four bars exactly, so nothing moves; at 100 a 2 s fade becomes one bar, 2.4 s.
 */
export function fadeOnTheBar(seconds: number, barMs: number, beatMs: number): number {
  if (!(seconds > 0) || !(barMs > 0) || !(beatMs > 0)) return seconds;
  const ms = seconds * 1000;
  const bars = ms / barMs;
  if (bars >= 0.75) return Math.max(1, Math.round(bars)) * barMs / 1000;
  return Math.max(1, Math.round(ms / beatMs)) * beatMs / 1000;
}
