/**
 * The groove: what kind of bar and beat this song has, past the three or four
 * beats and the heaviest half beat the grid already hears (barGrid.ts,
 * barEvidence.ts).
 *
 * What was asked. The owner, having seen the looks press on the heavy beat
 * and answer on the off-beat (PLAN.md 57-33, 57-34): "expand the menu of
 * music types and time signatures that we can detect and take advantage of."
 *
 * Why this is a list of measures and not a list of styles. barEvidence.ts
 * records what was tried: telling reggae from rock by the kick and snare's
 * pattern failed on recordings (of ninety-nine reggae recordings two looked
 * like a textbook one-drop), and measuring where the low end lands worked.
 * A style's name is a bundle of a few things a hand can use, and the same
 * few things turn up under many names. So the reading below holds those
 * things, each one something a hand on the plate does differently for:
 *
 *   beats, groups   how long the bar is and where it is stressed inside.
 *                   Five as three and two, seven as four and three. A hand
 *                   that turns once a bar turns once in five; the accent
 *                   falls on the one and, lighter, on the start of the
 *                   second group.
 *   split, swing    whether the beat divides in two or in three, and where
 *                   its "and" falls. A shuffle, swing, a twelve-eight blues
 *                   and six-eight are all a beat in three. The off-beat hand
 *                   (offbeat.ts) listens half way through the beat today, and
 *                   a shuffle's "and" is two thirds of the way.
 *   feel            the backbeat's pace against the beat. Half-time (trap,
 *                   dubstep, a heavy middle eight) has one snare a bar where
 *                   rock has two, and a two-beat (polka, punk, bluegrass) one
 *                   to every beat. The slow hands, a rock of the dish or a
 *                   drop's hold, go by the backbeat and not by the hats.
 *   floor           a kick as hard on every beat (house, disco, techno).
 *                   There is no heaviest beat to press on, and saying so is
 *                   different from not knowing.
 *   strikes         every place the low end comes down, heaviest first, where
 *                   the grid's `heavy` is only the first: the three strikes
 *                   of a tresillo (son, afrobeats, reggaeton's bass).
 *   phrase          bars to the phrase (four, eight, sixteen), which is how
 *                   long a hold after a drop lasts.
 *
 * Every field is null while the ear is unsure of it, each by itself, and null
 * is what a hand must take to mean "do as you did before this was heard": a
 * bar of four, a straight "and", a backbeat on two and four. A wrong five
 * would put the accent on a different beat every bar, which is worse than no
 * accent, so the ear says nothing rather than guess. That is the rule the
 * grid already keeps, and `npm run groove` holds this module to it twice: a
 * song with no beat at all must leave every field null, and no song may be
 * called something it is not for more than a twentieth of its length.
 *
 * What is here today is the reading's shape and an ear that is always unsure.
 * The check's lines for each field are owed until that field is heard
 * (scripts/checks.json names them); the made songs with the known answers
 * are scripts/groovesongs.mjs.
 *
 * Not listened for, and why: fast uneven bars counted in eighths (a 7/8 as
 * two, two and three, the aksak rhythms of the Balkans and Turkey), because
 * their beats are not the same length and the grid's beat is; and a clave's
 * two-bar pattern, because nothing on the plate yet lasts two bars. Both are
 * in the plan (57-98).
 */
import type { AudioReading } from './audioFeatures.ts';
import type { BarGrid } from './barGrid.ts';

/** The backbeat's pace: one a bar of four, two a bar, or one to every beat. */
export type Feel = 'half' | 'even' | 'double';

/** Beats from one backbeat to the next, for each feel. */
export const BACKBEAT_BEATS: Readonly<Record<Feel, number>> = { half: 4, even: 2, double: 1 };

export interface GrooveNow {
  /** Beats in the bar, where the ear is sure of it. Null while unsure, when the grid's own `beats` stands. */
  beats: 3 | 4 | 5 | 7 | null;
  /**
   * The beats that begin a group inside a bar of five or seven, the one first:
   * [0, 3] is three and two, [0, 2] two and three, [0, 4] four and three.
   * Null in a bar of three or four, and while unsure.
   */
  groups: readonly number[] | null;
  /** Whether the beat divides in two (straight) or in three (a shuffle, swing, twelve-eight, six-eight). */
  split: 2 | 3 | null;
  /** Where in the beat the "and" falls: 0.5 straight, 0.667 a true triplet, between them for a light swing. */
  swing: number | null;
  /** The backbeat's pace against the grid's beat (`BACKBEAT_BEATS`). */
  feel: Feel | null;
  /** True where the kick is as hard on every beat; false where some beats carry more than others. */
  floor: boolean | null;
  /** Where in the bar the low end comes down, in beats from the one (1.5 is the "and" of two), heaviest first. */
  strikes: readonly number[] | null;
  /** Bars to the phrase: 4, 8 or 16. */
  phrase: number | null;
}

export class Groove {
  /** What is heard now. One object for the life of the ear: read it, never keep it. */
  readonly now: GrooveNow = { beats: null, groups: null, split: null, swing: null, feel: null, floor: null, strikes: null, phrase: null };

  /** Another song: everything heard of the last one is let go. */
  reset(): void {
    const now = this.now;
    now.beats = null; now.groups = null; now.split = null; now.swing = null;
    now.feel = null; now.floor = null; now.strikes = null; now.phrase = null;
  }

  /**
   * One reading, after the grid has had it (`grid.update`) and on the same
   * clock. Nothing is heard yet: each field's ear is its own piece of work
   * (PLAN.md 57-91 to 57-94), and until one lands its field stays null.
   */
  listen(reading: AudioReading, time: number, grid: BarGrid): void {
    void reading; void time; void grid;
  }
}
