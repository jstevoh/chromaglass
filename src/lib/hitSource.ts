/**
 * The hits and the note, as something a patch can listen to (PLAN 28f).
 *
 * What was asked (the owner, 2026-10-11): use the patch bay so the looks
 * answer the music more by default, and then, "only use things that we can
 * detect quickly and make changes that are appropriate for the music". The
 * song's sections are heard bars late (a breakdown two or three bars after it
 * starts, `npm run shape`), so they are not for the looks. What is heard at
 * once is the bands and their onsets, and the patch bay could hear the bands
 * (the `bands` source: each one's level against its own recent range) but not
 * the onsets: a level is loud between hits too, so a patch that wanted the
 * accent, a bead thrown harder on a harder kick, had nothing to read.
 *
 * Among them, each 0..1:
 *
 *   - **kickHit**, **snareHit**, **hatsHit**: how hard that drum's last hit
 *     was, against its own hardest of late (the analyser's onset strength),
 *     falling away over a quarter of a second, half a beat at 120. Kick hit
 *     is the beat (`reading.beat`, `pulseEar.ts`): the kick's own where a
 *     kick keeps time, the band's attack where none does;
 *   - **anyHit**: the kick's or the snare's, whichever is up;
 *   - **offbeatHit**: how hard the band last answered the song's own weight:
 *     reggae's chop, a rock song's snare, a waltz's two and three (PLAN 57-34).
 *     Not a drum but a place in the bar, so it is told by the bar grid
 *     (`offbeat.ts` has how it is heard), and is 0 while the bar is not known;
 *   - **pitch**: the note the analyser hears, low to high over five octaves
 *     (C1 to C6), glided between notes so a frame of a wrong octave is not
 *     heard, and let go to 0 when there is nothing to hear;
 *   - **noteClass**: which of the twelve notes the lead is playing, C to B,
 *     whatever its octave (PLAN 25i). Not a level but a name, read below;
 *   - **held**: a note, a voice's or a horn's, being held: nothing for a run
 *     of short ones, and more the longer one lasts (PLAN 57-31).
 *
 * ## Why a hit is read when its time moves, at the strength it was given
 *
 * The onset's `hit` flag and `strength` are on the one reading the hit landed
 * on, and the show's loop is handed the newest reading once a frame: a plate
 * drawing at twenty frames a second never sees two readings in three, nor the
 * hits on them (the same loss `songShape.ts` describes for the kick). The
 * onset's time stays on the last hit until the next, so seeing it move is
 * seeing a hit whichever frame it reaches, and `last` (audioFeatures.ts) is
 * the strength that hit had. `npm run soundpatch` counts the difference.
 *
 * ## Why the decay is here and not in the patch
 *
 * The patch bay is arithmetic on the frame it is handed, with no memory of
 * the last frame (`sceneMap.ts`), and should stay that way. A hit is a moment,
 * and a patch reading the moment alone would move its control for one frame;
 * so each hit is held and let fall here, once, and every patch on it gets the
 * same quarter-second shape. The liquid's own time (spreading, settling)
 * carries it from there.
 *
 * Pure: the reading in, values out. The render loop feeds it once a frame and
 * the patch bay reads it on the next (one frame late, a sixtieth of a second).
 */

import type { AudioReading } from './audioFeatures.ts';
import { HarmonyEar } from './harmony.ts';
import { Accent, type BarGrid } from './barGrid.ts';

/**
 * When the reading's last beat began, seconds on the readings' clock: the
 * beat whatever plays it (the kick where a kick keeps time, the band's attack
 * where none does, `pulseEar.ts`), or the kick on a reading without one. The
 * beat clock's ear and Kick hit both read this, so a 1920s record, with no
 * bass drum on it at all, drives the clock and the patches from its banjo.
 */
export function beatAt(reading: AudioReading | null | undefined): number | null {
  return (reading?.beat ?? reading?.onsets?.kick)?.at ?? null;
}

export const HIT_FEATURES = ['anyHit', 'kickHit', 'snareHit', 'hatsHit', 'offbeatHit', 'pitch', 'noteClass', 'timbre', 'harmony', 'majorMinor', 'held'] as const;
export type HitFeature = typeof HIT_FEATURES[number];

/*
  Which note the lead is on, as a cord can read it (PLAN 25i, "colour that
  answers the music"). The colour organ's idea, Castel's and Rimington's and
  behind Wilfred's Lumia: each of the twelve notes has its colour, so a
  melody is heard as a run of colours. A cord on it picks one of an area's
  bottles by the note (AreaHands.picked), and the music's colour is the
  bottle the note chose, not a hue dial turned.

  A name, not a level, and read as one everywhere a level would be shaped:
  no gate (a gate opens on a level crossing a line; C is not louder than B),
  no Sound Impact (a master turns a level down; a note turned down is
  another note), nothing for a MIDI fader or Sound Learn to follow
  (lib/midi.ts MAPPABLE_SOURCES leaves it out).

  Read off `pitchFine`, the melody's own pitch between the bins and above a
  kick's body (lib/pitchFine.ts, PLAN 24.3-place), and not `pitch`, which is
  mostly the bass line's bin (the showreel's song: 72% of frames in the
  octave above C1). A pitch class is the one reading an octave error cannot
  move, which is the error a pitch tracker makes most. A new note is taken
  once it has held for the ear's settle (`pitchSettleS`, eight readings),
  so a frame of a neighbour on a note's attack does not pick a bottle; and
  with no lead heard the last note is kept, as the bottle stays in the hand
  until the next note asks for another. The value is the class's middle,
  (k + ½)/12, so a cord cutting it into an area's bottles never lands on an
  edge between two.
*/
const CLASS_FEATURES: ReadonlySet<string> = new Set(['noteClass']);
/** A reading that names (which note) rather than measures (how much): no gate, no master. */
export const isClassFeature = (f: unknown): boolean => typeof f === 'string' && CLASS_FEATURES.has(f);
/** The settle a new note must hold for when the ear does not say its own: eight readings at 60 a second. */
const NOTE_SETTLE_S = 0.13;

/** What each is called on a panel, the desk's and the phone's alike. */
export const HIT_FEATURE_LABELS: Record<HitFeature, string> = {
  anyHit: 'Any hit (kick or snare)',
  kickHit: 'Kick hit',
  snareHit: 'Snare hit',
  hatsHit: 'Hats hit',
  offbeatHit: 'Off-beat hit (the chop)',
  pitch: 'Pitch',
  noteClass: 'Note (C to B)',
  timbre: 'Timbre (brightness)',
  harmony: 'Harmony change',
  majorMinor: 'Chord (minor to major)',
  held: 'Held note',
};

/** A quarter of a second, half a beat at 120: one hit is mostly gone before the next. */
const HIT_FALL = 0.25;
/** 0.15 s: short enough that a melody's notes are each heard, long enough that a frame of a wrong octave is not. */
const PITCH_GLIDE = 0.15;
/**
 * C1 and C6, as MIDI notes. C1 and not C2 because what the analyser hears as
 * the pitch of a band is mostly its bass line: on the showreel's song (a funk
 * track) 72% of frames were in the octave above C1, and a range from C2 read
 * every one of those as the bottom of its travel.
 */
const PITCH_LOW = 24;
const PITCH_HIGH = 84;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : Number.isFinite(x) ? x : 0);

/*
  A note that is being held (PLAN 57-31). The straw's long breath wants the
  singer's: it should start when a note is leaned on and end with it, where
  Energy, which it rode before, is up through every loud bar and never lets
  go. So this counts how long one note has lasted and answers with that.

  Not until HELD_FROM, two fifths of a second, because a walking bass and most
  melodies change faster than that; all of it HELD_FULL later, so a note held
  a bar is a bigger breath than one held a beat. The note is followed slowly
  (HELD_FOLLOW), so vibrato, a semitone either way at the most, and a singer
  going flat are the same note, while a step to the next one, a whole tone,
  is not. Whatever octave it is heard in is the same note, for the reason
  given above. HELD_GAP lets a consonant or a drum over the note go by: the
  ear loses the pitch for a few readings under a snare. Another note heard in
  its place gets less, HELD_OFF, or a run that keeps coming back to its first
  note would be one long note with gaps in it. Two things count as held that
  were not: the same note struck again and again, since this follows the pitch
  and not the player's fingers, and two notes turned about in sixteenths, a
  trill, which the ear's own pitch hears as one between them.
*/
const HELD_FROM = 0.4, HELD_FULL = 0.9, HELD_NEAR = 0.8, HELD_FOLLOW = 0.4, HELD_GAP = 0.14, HELD_OFF = 0.05;
const HELD_UP = 0.15, HELD_DOWN = 0.45;

type DrumOnset = { at: number | null; last?: number; strength?: number } | undefined;

const F_ANY = 0, F_KICK = 1, F_SNARE = 2, F_HATS = 3, F_PITCH = 4, F_NOTE = 5, F_TIMBRE = 6, F_HARMONY = 7, F_MAJOR_MINOR = 8, F_HELD = 9, F_OFFBEAT = 10;

export class HitSource {
  // Held in Float64Arrays so per-frame float64 updates do not box HeapNumbers under pointer compression.
  private readonly v = new Float64Array(11);
  /** The note being listened to before it is taken (a class 0..11; -1 when none), and for how long, in seconds. */
  private noteK = -1;
  private noteHeld = 0;
  /** The note being held (0..12, whatever its octave; -1 with none), for how long, and how long since it was last heard, seconds. */
  private readonly hold = new Float64Array([-1, 0, 0]);
  private readonly hitAt = new Float64Array([NaN, NaN, NaN, NaN]);
  /**
   * The last kick's weight in the bar (Accent the One, barGrid.ts), for the
   * press that is a cord on this kick (`setMasters`). Its own, and not the
   * plate's: the plate's kick is the beat clock's, which may lead the drum
   * (Beat Lead), and this one is the drum as it was heard, which is what
   * opens the cord's gate.
   */
  readonly accent = new Accent();
  private pitchHeard = false;
  private last: number | null = null;
  private readonly harmonyEar = new HarmonyEar();

  /** Forget: a stop, a render starting, a new stream. */
  reset(): void {
    this.v.fill(0);
    this.noteK = -1;
    this.noteHeld = 0;
    this.hold[0] = -1; this.hold[1] = this.hold[2] = 0;
    this.hitAt.fill(NaN);
    this.pitchHeard = false;
    this.last = null;
    this.harmonyEar.reset();
    this.accent.reset();
  }

  private applyDrumOnset(slot: number, featIdx: number, o: DrumOnset, time: number): void {
    if (!o || o.at === null) return;
    const prev = this.hitAt[slot];
    if (o.at === prev) return;
    // An onset from long before this source began listening is history, not a hit.
    const stale = Number.isNaN(prev) && o.at < time - HIT_FALL * 4;
    this.hitAt[slot] = o.at;
    if (!stale) {
      const s = clamp01(o.last ?? o.strength ?? 0);
      if (s > this.v[featIdx]) this.v[featIdx] = s;
    }
  }

  /** One frame: the analyser's reading (or null: nothing to hear), its clock in seconds, and the bar grid that has heard it, for where in the bar it falls. */
  update(reading: AudioReading | null, time: number, bar?: BarGrid): void {
    // A clock that jumped is a new stream: a hit timed on the old one is not a hit on this one.
    if (this.last !== null && (time < this.last - 0.5 || time > this.last + 5)) this.reset();
    const dt = this.last === null ? 0 : Math.min(0.25, Math.max(0, time - this.last));
    this.last = time;
    const v = this.v;
    const fall = Math.exp(-dt / HIT_FALL);
    v[F_KICK] *= fall;
    v[F_SNARE] *= fall;
    v[F_HATS] *= fall;
    v[F_OFFBEAT] *= fall;
    const onsets = reading?.onsets;
    if (onsets) {
      // Kick hit is the beat, whatever plays it (`pulseEar.ts`): on a record
      // with no kick drum the band's attack carries it, as the beat clock's.
      const kick = reading!.beat ?? onsets.kick, was = this.hitAt[0];
      this.applyDrumOnset(0, F_KICK, kick, time);
      if (bar && kick && kick.at !== null && kick.at !== was) this.accent.hear(bar, kick.at);
      this.applyDrumOnset(1, F_SNARE, onsets.snare, time);
      this.applyDrumOnset(2, F_HATS, onsets.hats, time);
      if (bar) this.applyDrumOnset(3, F_OFFBEAT, bar.offbeat, time);
    }
    v[F_ANY] = Math.max(v[F_KICK], v[F_SNARE]);

    const midi = reading?.pitch ?? 0;
    if (reading && !reading.silent && midi > 0) {
      const to = clamp01((midi - PITCH_LOW) / (PITCH_HIGH - PITCH_LOW));
      v[F_PITCH] = this.pitchHeard ? v[F_PITCH] + (to - v[F_PITCH]) * (1 - Math.exp(-dt / PITCH_GLIDE)) : to;
      this.pitchHeard = true;
    } else if (!reading || reading.silent) {
      // Nothing to hear: no note to hold, so a patch on it lets go rather
      // than pushing its control for as long as the show runs silent.
      this.pitchHeard = false;
      v[F_PITCH] *= Math.exp(-dt / PITCH_GLIDE);
    }

    const fine = reading?.pitchFine ?? 0;
    if (reading && fine > 0) {
      const k = ((Math.round(fine) % 12) + 12) % 12;
      const settle = Math.min(0.25, Math.max(0.03, reading.pitchSettleS ?? NOTE_SETTLE_S));
      if (this.noteK === k) this.noteHeld += dt;
      else { this.noteK = k; this.noteHeld = 0; }
      if (this.noteHeld >= settle - 1e-9) v[F_NOTE] = (k + 0.5) / 12;
    } else {
      // A rest, or a reading with no lead in it: the last note stays taken, and the next starts afresh.
      this.noteK = -1;
      this.noteHeld = 0;
    }

    const hold = this.hold, heard = reading !== null && !reading.silent && fine > 0;
    const off = heard && hold[0] >= 0 ? ((fine - hold[0] + 6) % 12 + 12) % 12 - 6 : 12;
    if (Math.abs(off) < HELD_NEAR) {
      hold[0] = (hold[0] + off * -Math.expm1(-dt / HELD_FOLLOW) + 12) % 12;
      hold[1] += dt + hold[2];
      hold[2] = 0;
    } else if ((hold[2] += dt) > (heard ? HELD_OFF : HELD_GAP) || hold[0] < 0) {
      hold[0] = heard ? fine % 12 : -1;
      hold[1] = hold[2] = 0;
    }
    const heldTo = clamp01((hold[1] - HELD_FROM) / HELD_FULL);
    v[F_HELD] += (heldTo - v[F_HELD]) * -Math.expm1(-dt / (heldTo > v[F_HELD] ? HELD_UP : HELD_DOWN));

    this.harmonyEar.update(reading, time, dt);
    v[F_TIMBRE] = this.harmonyEar.timbre;
    v[F_HARMONY] = this.harmonyEar.harmony;
    v[F_MAJOR_MINOR] = this.harmonyEar.majorMinor;
  }

  /** One feature's value now, 0..1; 0 for a name it does not have. */
  value(feature: string): number {
    switch (feature) {
      case 'anyHit': return this.v[F_ANY];
      case 'kickHit': return this.v[F_KICK];
      case 'snareHit': return this.v[F_SNARE];
      case 'hatsHit': return this.v[F_HATS];
      case 'offbeatHit': return this.v[F_OFFBEAT];
      case 'pitch': return this.v[F_PITCH];
      case 'noteClass': return this.v[F_NOTE];
      case 'timbre': return this.v[F_TIMBRE];
      case 'harmony': return this.v[F_HARMONY];
      case 'majorMinor': return this.v[F_MAJOR_MINOR];
      case 'held': return this.v[F_HELD];
      default: return 0;
    }
  }
}
