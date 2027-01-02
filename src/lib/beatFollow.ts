/**
 * When the plate's beat is the song's own (PLAN 14z-15).
 *
 * Two parts of the show listen for the beat. `BeatClock` times it from the
 * last few kicks, and everything that moves on the beat reads it. `BarGrid`
 * scores every tempo against eight seconds of the whole band, and until now
 * only Accent the One and Plate Rock asked it. On records with a drum machine
 * they agree. Ten live shows of bar bands playing rock covers were measured,
 * half from the mixer and half from a microphone in the room, against a beat
 * tracker that hears the whole song at once: the clock's presses were on the
 * beat 45 to 70 % of the time and it pressed about half of the beats, while
 * the grid had most of them right. So where the grid is sure, the clock keeps
 * to the grid's beat (`BeatClock.follow`), and where it is not, the clock is
 * what it was.
 *
 * Every constant was set on four of those shows and a quarter of a public set
 * of studio clips; nothing was set on the other six shows, which are the
 * numbers in the plan's log.
 */
import type { AudioReading } from './audioFeatures.ts';
import type { BarGrid } from './barGrid.ts';
import type { BeatClock } from './beatClock.ts';

/**
 * The grid's confidence, times Beat Prediction, from which its beat is taken
 * up and below which it is let go. Lower than the half the clock asks of
 * itself, because the grid's number is how far its tempo stands clear of the
 * next best, not how often it is right: at half, a show from a mixer was
 * hardly ever followed and nothing was gained; at 0.35 a few per cent fewer
 * beats were pressed than at 0.2, and at 0.12 no more.
 */
const TAKE_UP = 0.2;
const LET_GO = 0.1;
/**
 * How loud the passage must be against the song's loud ones (`Passage`). A
 * band stops and its singer talks, 20 dB under the music, and a voice has a
 * rhythm the grid half believes: following through the talk pressed the plate
 * half as often again as before. Over this, as often as before. Songs stand
 * at 0.84 to 0.95, talk at 0.2 to 0.4.
 */
const LOUD_ENOUGH = 0.55;

/**
 * Whether the band is still playing, by the level alone: how long since the
 * sound was last within `NEAR_DB` of how loud the song has been.
 *
 * The grid and the passage both remember seconds of it, so after a dead stop
 * the plate was pressed four times more into the silence. The last onset
 * cannot say it: in a hall the echo hides most of them, and a rule on onsets
 * let go of songs that were in full swing. What the level is held against
 * comes down a decibel a second, far slower than a hall's tail dies and fast
 * enough for the next song to be softer.
 */
const NEAR_DB = 12;
const STOPPED_S = 0.5;
const HOLD_FALL_DB = 1;

export class StillPlaying {
  private hold = -Infinity;
  private time = -Infinity;
  private loudAt = -Infinity;

  /** `db` is the sound's level at `time`, seconds on the readings' clock. */
  hear(db: number, time: number): boolean {
    const dt = time - this.time;
    // A clock that went back is another song's (the grid starts again too).
    if (!(dt >= 0)) this.hold = -Infinity;
    else if (dt > 0) this.hold -= HOLD_FALL_DB * Math.min(dt, 1);
    this.time = time;
    this.hold = Math.max(this.hold, db);
    if (db > this.hold - NEAR_DB) this.loudAt = time;
    return time - this.loudAt < STOPPED_S;
  }
}

/**
 * Once a frame, after the grid has heard `heard`. `trust` is Beat Prediction
 * (0 while paused or with no sound), and at 0 nothing is followed.
 *
 * `zeroMs` is the clock's time at the readings' nought. Live both are the
 * page's and it is 0; a render's readings keep the song's time. The beat is
 * placed by that and never by how long ago it was from now: a reading is a
 * frame or two old when the loop gets it, and a beat placed from now came
 * late by as much, which two frames' age was enough to make worse than not
 * following at all.
 */
export function followBar(clock: BeatClock, grid: BarGrid, heard: AudioReading | null, passage: number | undefined, trust: number, nowMs: number, zeroMs: number): void {
  if (!heard) return;
  const playing = clock.playing.hear(heard.db[0], heard.time);
  const { beatAt, period, beatConfidence } = grid.now;
  if (!playing || beatAt === null || (passage ?? 1) < LOUD_ENOUGH) return;
  if (beatConfidence * trust < (clock.following(nowMs) ? LET_GO : TAKE_UP)) return;
  clock.follow(nowMs, period * 1000, zeroMs + beatAt * 1000);
}
