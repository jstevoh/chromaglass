/**
 * Has the band stopped, or is this a quiet part of the song? (PLAN 14z-17)
 *
 * A record falls silent between songs. A stage does not: somebody talks, a
 * bass is tuned, the drummer's foot taps, all of it 13 to 36 dB under the
 * band, and the show took it for music. Four recorded concerts heard by the
 * app's own ear had 95 gaps in 42 minutes of them, and in those gaps it
 * called 92 breakdowns and 38 drops: a move the room would see, about three
 * a minute, with nobody playing.
 *
 * Why it happened. `SongShape` holds what it hears against the loudest of the
 * last while, and that reference falls half a decibel a second so a quieter
 * song is soon heard on its own terms. Half a minute of talk is fifteen
 * decibels of that: the band is forgotten, the talk is the song, and a low
 * string plucked in it is the bass coming back.
 *
 * So the band is remembered here, by a slower memory. It lets go at the same
 * half decibel a second while there is a beat, because a beat is a band
 * playing, and a quieter song is learned at the old rate (if its kicks are
 * heard: in a loud hall a song far under the last is learned slowly). Without one
 * it hardly lets go at all: `HOLD_FALL` is a decibel in fifty seconds.
 *
 * A memory that does not let go is dangerous in a show: an input turned down
 * or one squeal of feedback, and every drop after it is refused. So a new
 * level is taken up slowly (`RISE`), and a minute under the line with no
 * break is the level now (`FORGET_S`), whatever it is. Without those two a
 * slow song after the input was turned down 25 dB was refused its drops for
 * 14 minutes; with them it is a minute, and the concerts read the same.
 *
 * What level can tell, and what it cannot. In the four concerts the real
 * breakdowns sat 1 to 13 dB under the band and the false ones 13 to 36 under,
 * so the line is at 13. Nothing else tried told them apart: not the
 * spectrum's shape, the harmony or the hits, talk over a stage being as
 * ragged as a quiet guitar. A drum or a bass string played between songs as
 * hard as in one still reads as the band, and that is most of what is left.
 *
 * Only for a microphone or an audio interface (`AudioReading.live`). A file, a
 * tab or the computer's own sound is a record, whose quiet middle can lie 20
 * dB under its chorus and is still the song, and whose gaps are silent.
 *
 * Pure: readings in, answers out, no clock, nothing allocated.
 */
import type { AudioReading } from './audioFeatures.ts';
import type { SongStart } from './songBoundary.ts';

/** The level is averaged over this long (s): a bar's loud and soft are one level, a stop shows in a second. */
const TAU = 0.7;
/** The memory lets go this fast with a beat going (dB/s), `SongShape`'s own rate... */
const BEAT_FALL = 0.5;
/** ...and this fast without one. */
const HOLD_FALL = 0.02;
/** And takes a louder level up this fast (dB/s)... */
const RISE = 6;
/** ...or this slowly when it is further over than a band goes over itself (dB): that is a squeal or a bang, or an input turned up. */
const BANG_DB = 8;
const BANG_RISE = 1.5;
/** Under the band for this long without a break, this is the level now (s). Of 259 gaps 22 were longer. */
const FORGET_S = 60;
/** A beat is this many kicks in this long (s), `SongShape`'s own word for one. Three, or any beat at all, let the talk teach it. */
const BEAT_KICKS = 4;
const BEAT_S = 4;
/** Further under the band's level than this, it is not the band (dB). */
const STOPPED_DB = 13;
/** Down for this long it has stopped; a dip inside a song is shorter (four of nine real breakdowns had one). */
const GONE_S = 2;
/** The low end this near the band's own is the band's low end (dB), as `SongShape` asks of a drop. */
const LOW_NEAR_DB = 8;

const LEVEL = 0, KICK = 1;
const powOf = (db: number) => Math.pow(10, db / 10);
const dbOf = (p: number) => 10 * Math.log10(p + 1e-30);

export class BandStopped {
  private full = 0;
  private low = 0;
  private fullRef = -Infinity;
  private lowRef = -Infinity;
  /** The last four kicks, the oldest of them at `kickPos`. */
  private readonly kicks = new Float64Array(BEAT_KICKS).fill(-Infinity);
  private kickPos = 0;
  private kickAt: number | null = null;
  private at: number | null = null;
  /** How long the band has played with no low end as loud as its own (s); a stop does not count. */
  private lowFor = 0;
  /** Has it heard anything since it was made or reset? */
  get heard(): boolean { return this.at !== null; }
  /** How long the sound has been too far under the band to be it (s). */
  downFor = 0;
  /** This reading is where it gave the band up, and took the level it hears for it. */
  forgot = false;
  /** It is that far under now. */
  get down(): boolean { return this.downFor > 0; }
  /** And has been for long enough: the band has stopped. */
  get gone(): boolean { return this.downFor >= GONE_S; }

  update(r: AudioReading): void {
    const dt = this.at === null ? 0 : Math.max(0, Math.min(0.25, r.time - this.at)), k = this.at === null ? 1 : 1 - Math.exp(-dt / TAU);
    this.at = r.time;
    const kick = r.onsets.kick.at;
    if (kick !== null && kick !== this.kickAt) {
      this.kickAt = kick;
      this.kicks[this.kickPos] = kick;
      this.kickPos = (this.kickPos + 1) % BEAT_KICKS;
    }
    this.full += (powOf(r.db[LEVEL]) - this.full) * k;
    this.low += (powOf(r.db[KICK]) - this.low) * k;
    const fall = (r.time - this.kicks[this.kickPos] <= BEAT_S ? BEAT_FALL : HOLD_FALL) * dt;
    this.fullRef = this.follow(dbOf(this.full), this.fullRef, fall, dt);
    this.lowRef = this.follow(dbOf(this.low), this.lowRef, fall, dt);
    this.downFor = dbOf(this.full) < this.fullRef - STOPPED_DB ? this.downFor + dt : 0;
    if (this.lowEnd(dbOf(this.low))) this.lowFor = 0; else if (!this.down) this.lowFor += dt;
    this.forgot = this.downFor >= FORGET_S;
    if (this.forgot) { this.fullRef = dbOf(this.full); this.downFor = 0; }
    if (this.forgot || this.lowFor >= FORGET_S) { this.lowRef = dbOf(this.low); this.lowFor = 0; }
  }

  private follow(db: number, ref: number, fall: number, dt: number): number {
    if (ref === -Infinity) return db;
    return db > ref ? Math.min(db, ref + (db - ref > BANG_DB ? BANG_RISE : RISE) * dt) : Math.max(db, ref - fall);
  }

  /** Is the sound within `d` dB of the band's own level? */
  near(d: number): boolean { return dbOf(this.full) >= this.fullRef - d; }

  /** Is a low end this loud the band's, and not a string being tuned? */
  lowEnd(lowDb: number): boolean { return lowDb >= this.lowRef - LOW_NEAR_DB; }

  reset(): void {
    this.full = this.low = this.downFor = this.lowFor = this.kickPos = 0;
    this.fullRef = this.lowRef = -Infinity;
    this.kicks.fill(-Infinity);
    this.kickAt = this.at = null;
    this.forgot = false;
  }
}

/** The band must have been away this long for its return to be a new song (s). */
const GAP_S = 4;
/** And have played this long before that, as `SongBoundary` asks of a song (s). */
const SONG_S = 20;
/** It is back when the sound is this near its own level (dB)... */
const BACK_DB = 10;
/** ...for this long (s)... */
const BACK_S = 1;
/** ...with this many hits in it. */
const BACK_HITS = 2;
/** One stop this long and the feed is a stage: from then on only the band's return is a song (s). */
const STAGE_S = 16;
/** No reading for this long, or the clock gone back, and it is another feed, as `SongShape` has it (s). */
const NEW_FEED_S = 1.5;
/** One start to a song, whichever rule heard it (s). */
const ONE_START_S = 10;

/**
 * Where a live band's next song starts (PLAN 14z-16).
 *
 * `SongBoundary` waits for silence and then for sound, which is right for
 * records. On a stage it heard 8 of 64 songs start, and fired 23 times on
 * the talk before one. The band coming back to its own level after seconds
 * away is the start: 44 of 64, at the cost of waiting until it is loud, three
 * seconds in at the middle, so a soft opening is called where the band comes in.
 *
 * The old rule is listened to as well until the first long stop has shown the
 * feed to be a stage, because a record played to a microphone falls silent
 * between songs and may open softly, which only the old rule hears in time.
 */
export class LiveSongStart {
  private readonly band = new BandStopped();
  private at: number | null = null;
  private played = 0;
  private due = false;
  private backFor = 0;
  private hits = 0;
  private from = 0;
  private stage = false;
  private last = -Infinity;

  /** One reading, and what `SongBoundary` said of it. */
  update(r: AudioReading, old: SongStart | null): SongStart | null {
    const start = this.back(r) ?? (this.stage ? null : old);
    if (!start || r.time - this.last < ONE_START_S) return null;
    this.last = r.time;
    return start;
  }

  private back(r: AudioReading): SongStart | null {
    const { band } = this, hit = r.onsets.kick.hit || r.onsets.level.hit;
    if (this.at !== null && (r.time < this.at || r.time - this.at > NEW_FEED_S)) this.reset();
    const dt = this.at === null ? 0 : Math.min(0.25, r.time - this.at);
    this.at = r.time;
    band.update(r);
    if (band.forgot) { this.due = false; this.played = 0; }
    if (!band.down) this.played += dt;
    if (band.downFor >= STAGE_S) this.stage = true;
    if (band.downFor >= GAP_S) {
      if (this.played >= SONG_S) this.due = true;
      this.played = 0;
    }
    if (!this.due) return null;
    if (!band.near(BACK_DB)) { this.backFor = this.hits = 0; return null; }
    if (this.backFor === 0) this.from = r.time;
    this.backFor += dt;
    if (hit) this.hits++;
    if (this.backFor < BACK_S || this.hits < BACK_HITS) return null;
    this.due = false;
    this.backFor = this.hits = 0;
    return { startedAt: this.from, at: r.time, onBeat: hit };
  }

  reset(): void {
    this.band.reset();
    this.at = null;
    this.played = this.backFor = this.hits = 0;
    this.due = this.stage = false;
    this.last = -Infinity;
  }
}
