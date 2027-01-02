/**
 * Shuffle: the show moves on to another look by itself (PLAN 14z-8).
 *
 * The owner asked (2027-01-01) for what Synesthesia and MilkDrop have: star
 * the looks you love (lib/favorites.ts), then let the app move through them on
 * a timer or on a drop. Until this a look changed by itself only when the song
 * did (On a New Song, PLAN 14z), or when a sequence built by hand said so; a
 * DJ set that never stops, or one long song, sat on one look all night.
 *
 * Two settings, both the room's (they are how this show is run, not part of a
 * look, so a Go does not carry them and a fade does not touch them):
 *
 *   lookShuffle       'off' (the default: nothing here runs and every show is
 *                     as it was), 'timer' or 'drop'.
 *   lookShuffleEvery  seconds. On a Timer it is how long a look stays. On a
 *                     Drop it is how long a look stays at least: the change is
 *                     the first drop heard after that long. One dial for both,
 *                     because a floor is what a drop needs anyway: a fast track
 *                     can drop every sixteen bars, and a look that lasts eight
 *                     seconds has not been seen.
 *
 * What this decides, and what it does not. It decides THAT a change is due and
 * WHICH look comes next. The moment the change lands on (this bar, the next
 * phrase) is the Go's own business: the hook hands the look to the same door a
 * hand's Go uses (app/useLookFades.ts), and whatever that door learns about
 * bars applies to a shuffled look as to any other. A drop is already a moment,
 * so a change on a drop asks to land at once.
 *
 * The clock is a class with no timer of its own, fed seconds by whoever owns
 * one (app/useShuffle.ts on the show's clock, `npm run shuffle` on a made-up
 * one), so the check plays an hour of show in a millisecond.
 */
import { favoritePool } from './favorites';
import { pickLook } from './lookPick';
import type { Preset } from '../presets';
import type { GoOn, LookShuffle } from '../types';

/** The dial's ends and where it opens, in seconds: ten seconds is a strobe of looks, ten minutes a slow night. */
export const SHUFFLE_EVERY_MIN = 10;
export const SHUFFLE_EVERY_MAX = 600;
export const SHUFFLE_EVERY_DEFAULT = 60;

/**
 * How late a drop may be acted on, in seconds of the song. The page glances at
 * the song's shape four times a second, so a drop is at most a quarter of a
 * second old when it is seen; one older than this was heard while the shuffle
 * was held (a sequence running, the Design desk up) and is history by now, not
 * a reason to change the look in the middle of whatever came after it. The
 * sequencer's song cues use the same second and a half (lib/scenePacing.ts).
 */
export const SHUFFLE_DROP_FRESH_S = 1.5;

/**
 * Fewer stars than this and the shuffle tours every look instead. One starred
 * look is nothing to move through, and a person who turns Shuffle on before
 * starring anything should see it work, not wonder why it does not.
 */
export const SHUFFLE_MIN_STARS = 2;

/**
 * How long a shuffled look takes to come in. On a timer nothing in the music
 * asked for the change, so it blends in under the song as a new song named by
 * identification does (app/useSongChangeFades.ts): twice the desk's fade, never
 * under four seconds. On a drop the music did ask, now, and the look answers it
 * within the second, as a new song after a gap does.
 */
export const shuffleFadeSeconds = (why: 'timer' | 'drop', deskFade: number): number =>
  why === 'drop' ? 1 : Math.max(4, deskFade * 2);

const clampEvery = (s: number): number =>
  Number.isFinite(s) ? Math.min(SHUFFLE_EVERY_MAX, Math.max(SHUFFLE_EVERY_MIN, s)) : SHUFFLE_EVERY_DEFAULT;

/**
 * What holds Shuffle still, whatever the dial says. The show is stopped (there
 * is nothing on the wall to change); a film is being rendered (its frames are
 * counted, and a look changing by chance would be a different film each time);
 * the Design desk is open (the look on the plate is the one being built, and
 * a shuffle would take it away mid-thought); a sequence is running, which is
 * the person's own written order of looks and outranks a random one; or a look
 * is still fading in. While held, the stay starts again, so a show that is let
 * go gets a whole stay before its first change and never a change the moment
 * the desk is shut.
 *
 * The fade is here because a stay is how long a look is SEEN, and a look is not
 * seen until it has arrived. Counting from the moment it was sent went wrong
 * two ways (the check review, 2027-01-02): a Go by hand with an eight second
 * fade, pressed six seconds into a ten second stay, was replaced four seconds
 * into its own fade, because the page only learns that the look changed when
 * the fade ends; and a timer's own change, which takes twice the desk's fade,
 * would be overtaken by the next one whenever the stay was the shorter.
 *
 * And for the same reason a Go that is waiting for the music (lib/goWait.ts,
 * PLAN 10-go) holds it, whoever pressed it: nothing on the plate has changed
 * yet, and any look sent meanwhile would drop the look that waits. An operator
 * who pressed Go for the next section would have lost it to a timer.
 */
export interface ShuffleHolds { isActive: boolean; renderHold: boolean; designing: boolean; sequencerRunning: boolean; fading: boolean; waiting: boolean }
const shuffleStopped = (s: ShuffleHolds): boolean => !s.isActive || s.renderHold || s.designing || s.sequencerRunning;
export const shuffleHeld = (s: ShuffleHolds): boolean =>
  shuffleStopped(s) || s.fading || s.waiting;

/**
 * Is a look Shuffle left waiting for the bar to be called off? Yes once nobody
 * wants it any more: Shuffle is not on a timer now, or one of the holds that
 * say "no changes" has come (not the fade or the wait itself, which are only
 * the change on its way). Asked about Shuffle's own waiting look alone; a
 * hand's Go is a hand's to call off.
 */
export const shuffleDropsWait = (s: ShuffleHolds & { mode: LookShuffle }): boolean => s.mode !== 'timer' || shuffleStopped(s);

/**
 * Everything one glance of the shuffle reads, as plain values, so the whole
 * decision (held or not, a new stay or not, due or not, which look) is one
 * function of them and `npm run shuffle` can ask it anything.
 *
 * `lookId` is the look the show is on or on its way to: the page's pinned look
 * (set the moment a Go begins) and, failing that, the look its settings match.
 * Not the matching look alone: that one is nothing at all once a dial of the
 * look has been moved, and a shuffle that was told "no look is up" picked the
 * look that was up 105 times in 300.
 */
export interface ShuffleMoment extends ShuffleHolds {
  /** Seconds on any steady clock. */
  now: number;
  mode: LookShuffle;
  every: number;
  /** The desk's fade, in seconds (a timer's change takes twice it). */
  deskFade: number;
  /** Where the room's Go On lands a Go (PLAN 10-go): a timer's change goes there too. */
  goOn: GoOn;
  lookId: string | null;
  /** The song shape's own `lastDrop` and `time` (lib/songShape.ts); null and 0 when nothing is heard. */
  lastDrop: number | null;
  songTime: number;
}

/** What a change is picked from, asked for only when one is due (the shelf is not rebuilt four times a second). */
export interface ShuffleShelf {
  all: readonly Preset[];
  starred: readonly string[];
  rand: () => number;
  locked?: (pack: Preset['pack']) => boolean;
}

export class ShuffleClock {
  /** When the look on the plate arrived, on the clock `tick` is fed. Null until the first tick or restart. */
  private since: number | null = null;
  /** The last drop looked at, by its time in the song, so one drop is one change at most. */
  private seenDrop: number | null = null;
  /** The look and the mode at the last `step`, so a change of either is seen. Undefined before the first. */
  private look: string | null | undefined = undefined;
  private mode: LookShuffle | undefined = undefined;

  /**
   * The look on the plate gets its whole stay from now (`step` calls this when
   * the look changed or the shuffle is held).
   */
  restart(now: number): void { this.since = now; }

  /**
   * Is a change due? `now` in seconds on any steady clock; `lastDrop` and
   * `songTime` are the song shape's own (lib/songShape.ts `lastDrop`, `time`),
   * null and 0 when nothing is heard. Answers why, and restarts itself when it
   * does, so the caller only has to act.
   */
  tick(now: number, mode: LookShuffle, every: number, lastDrop: number | null = null, songTime = 0): 'timer' | 'drop' | null {
    // A drop is marked as seen in every mode and whether or not it is acted on,
    // so turning On a Drop on, or a look's stay running out, never fires on a
    // drop that is already behind us.
    const newDrop = lastDrop !== null && lastDrop !== this.seenDrop;
    if (newDrop) this.seenDrop = lastDrop;
    if (this.since === null || now < this.since) this.since = now;
    if (mode === 'off') return null;
    if (now - this.since < clampEvery(every)) return null;
    if (mode === 'drop') {
      const age = songTime - (lastDrop ?? 0);
      if (!newDrop || age < 0 || age > SHUFFLE_DROP_FRESH_S) return null;
    }
    this.since = now;
    return mode;
  }

  /**
   * One glance: what to send now, or null. This is all the page's hook does
   * (app/useShuffle.ts reads the moment and sends the answer), so every rule
   * is here where the check can reach it:
   *
   * - a look that changed since the last glance, by anyone (a hand's Go, a new
   *   song, Surprise Me, this shuffle's own), or a mode that did, starts the
   *   stay again: a look someone has just chosen is not replaced a second later;
   * - held (`shuffleHeld`) the stay starts again too and nothing is sent. A
   *   drop that goes by meanwhile needs no marking here: the first glance
   *   after the hold marks it, with a whole stay still to run;
   * - otherwise the clock is asked, and when a change is due the next look is
   *   picked from the shelf, never the look the show is on. `on` is where in the
   *   music it lands: a timer knows nothing of the song, so its change goes
   *   where the room's Go On says, and a drop is the moment itself, so waiting
   *   for the next bar after it would only be late.
   */
  step(m: ShuffleMoment, shelf: () => ShuffleShelf): { id: string; seconds: number; on: GoOn } | null {
    const moved = m.lookId !== this.look || m.mode !== this.mode;
    this.look = m.lookId;
    this.mode = m.mode;
    if (moved) this.restart(m.now);
    if (shuffleHeld(m)) { this.restart(m.now); return null; }
    const why = this.tick(m.now, m.mode, m.every, m.lastDrop, m.songTime);
    if (!why) return null;
    const s = shelf();
    const next = shufflePick(s.all, s.starred, s.rand, { currentId: m.lookId, locked: s.locked });
    return next ? { id: next.id, seconds: shuffleFadeSeconds(why, m.deskFade), on: why === 'timer' ? m.goOn : 'now' } : null;
  }
}

/**
 * The looks a shuffle moves through: the starred ones, when there are enough
 * of them that can be played, otherwise all of `all`.
 */
export function shufflePool(all: readonly Preset[], starred: readonly string[], locked: (pack: Preset['pack']) => boolean = () => false): readonly Preset[] {
  const stars = favoritePool(all, starred).filter(p => !p.settings.macroMode && !locked(p.pack));
  return stars.length >= SHUFFLE_MIN_STARS ? stars : all;
}

/**
 * The next look: a pick from the pool by the show's one picker (lib/lookPick.ts),
 * so it never lands on the look that is up, stays off the liquids the show has
 * just played (with the shared memory: a shuffle does not bring back what a new
 * song or Surprise Me showed a minute ago), and never opens a pack this copy
 * does not have.
 */
export function shufflePick(
  all: readonly Preset[], starred: readonly string[], rand: () => number,
  { currentId = null, locked = () => false }: { currentId?: string | null; locked?: (pack: Preset['pack']) => boolean } = {},
): Preset | undefined {
  return pickLook(shufflePool(all, starred, locked), rand, { currentId, locked });
}
