/**
 * Sound learn: the music as a hand on the controls (PLAN §5).
 *
 * The Learn button that binds a control to a fader has a second source: the
 * music. A binding (`SoundBinding` in `midi.ts`, saved in the same map file as
 * the controller's) is one of two things, decided by what it is aimed at:
 *
 *   - a *mapping*, onto a setting: the setting follows a source's level. That
 *     is the patch bay's job already (`sceneMap.ts`), so a mapping is handed to
 *     it as a patch cord on the `bands` source and nothing here does any
 *     arithmetic on settings. `patchesOf` is the whole of that half;
 *   - a *trigger*, onto an action, a preset or a dye: it fires once per onset
 *     of its source. That is what the rest of this file is for.
 *
 * ## Why a trigger does not simply fire on the onset
 *
 * Because an onset is late. By the time the analyser has seen a kick, the
 * kick has been in the room for the capture buffer, the analyser's window and
 * its smoothing: tens of milliseconds, more through a microphone. The beat
 * clock (`beatClock.ts`) already exists to beat that for the show's own kick
 * reactions: it locks to the beat and fires each one a little *before* it is
 * heard. A trigger that waited for the heard onset would land behind the
 * plate's own beat squeeze on the same kick, which reads as the trigger being
 * sloppy.
 *
 * So where the clock has a beat and the source has been landing on it, the
 * trigger fires on the clock's prediction, and the heard onset that follows is
 * absorbed as the same hit. Where it has not — the clock is not locked, or the
 * hit is off the beat (a hat on the "and", a fill, a syncopated kick) — it
 * fires on the heard onset, which is the best that can be done for a hit
 * nothing predicted. A band-energy *mapping* never predicts: a level has no
 * moment to arrive early for.
 *
 * ## Which beats a source is expected on
 *
 * The clock predicts every beat; a source is not on every beat. A four-on-the-
 * floor kick is, a rock kick is on one and three, a backbeat snare on two and
 * four, a hat on every beat and every "and". So each source is predicted from
 * its own recent history against the clock's grid: it is expected on the next
 * beat if it was heard on the last two beats (an every-beat pattern), or on
 * the beats two and four back but not the one before (an every-other-beat
 * pattern, and not on the beats one and three back). Both are asked of the
 * *most recent* slot the pattern says should have hit, so a source that stops
 * stops being predicted within one beat: the most a trigger can fire for a
 * hit that never came is once, when a band stops dead mid-bar, which no
 * prediction can avoid.
 *
 * ## When the music stops
 *
 * Nothing fires. Nothing heard is obvious (an analyser in silence finds no
 * onsets); nothing *predicted* is the part that needs a rule, because the beat
 * clock coasts on for a beat or three after the music stops, by design. A
 * prediction is made only while the music has been sounding in the last half
 * beat — the overall level, against its own range, above a tenth — and in
 * silence or a quiet room the level is at its floor within a few frames. A
 * reading of null (no audio, or the show paused) stops everything and forgets
 * the pattern, so a song that starts again is learned afresh.
 *
 * No DOM, no clock, no random numbers: `npm run learn` drives it with a
 * synthesised song, and the render loop drives it with the live one.
 */

import { SOURCE_NAMES, type AudioReading, type SourceName } from './audioFeatures.ts';
import type { SongEvent } from './songShape.ts';
import { HIT_FEATURES, type HitFeature } from './hitSource.ts';
import { isMapping, triggerable, type MidiAction, type MusicSource, type SoundBinding } from './midi.ts';
import type { SceneMapping } from '../types';

/** What the trigger engine needs of the beat clock, read once a frame. */
export interface ClockView {
  /** The beat period, ms; 0 while the clock has none. */
  period: number;
  /** When the clock expects the next beat, ms, on the same clock as `now`. */
  nextBeat: number;
  /** Whether the show trusts the clock enough to run ahead of the microphone (`BeatClock.isLocked`). */
  locked: boolean;
  /** How far ahead of the heard beat a predicted one fires, ms: the Beat Lead setting. */
  leadMs: number;
  /**
   * The bar grid's latest beat, ms on the same clock as `now` and `nextBeat`,
   * or null when the grid has none. Optional so callers with only a beat clock
   * keep counting fours.
   */
  barBeatAt?: number | null;
  /** The bar grid's beat period, ms; 0 while it has none. */
  barPeriod?: number;
  /**
   * That beat's place in the bar (`BarNow.place`: 0 is the one), or null while
   * the one is not known. Negative values (`OFF_THE_BEAT`, `STRONG_BEAT`,
   * `WEAK_BEAT`) mean the one is not known here and fall back to fours.
   */
  barPlace?: number | null;
  /** Beats in the bar (`BarNow.beats`: 3, 4, or what Link or a DAW tells). */
  barBeats?: number;
}

/** One trigger, fired. */
export interface SoundFire {
  binding: SoundBinding;
  /** When it fired, ms. */
  at: number;
  /** From the beat clock, ahead of the sound, rather than on the heard onset. */
  predicted: boolean;
}

/**
 * How near a beat an onset has to be to be that beat, as a share of the period.
 *
 * A fifth: 100 ms at 120 bpm. Wide enough for the gap between the clock's own
 * detector and a source's (they hear the same frame through different
 * detectors, a frame or two apart) and for a drummer's push and pull; narrow
 * enough that a sixteenth, a quarter of the beat away, is its own hit and
 * not swallowed as the beat's.
 */
const NEAR = 0.2;
/** With no clock, an onset absorbs nothing, but the pattern still needs a window. */
const NEAR_NO_CLOCK_MS = 60;
/** The music is sounding when the level reached this in the last half beat. See the file comment. */
const SOUNDING = 0.1;
/** How long a heard onset is remembered for the pattern: four beats at 60 bpm, with room. */
const HISTORY_MS = 5000;
/**
 * An onset older than this when first seen is history, not a hit: it is what
 * a source carried before a binding on it existed, or before the show
 * resumed, and firing it would be firing something that happened a while ago.
 */
const STALE_MS = 250;

interface SourceState {
  /** The `at` last seen on this source's onset, seconds, to tell a new onset from the same one. */
  lastAt: number | null;
  /** Heard onset times, ms, newest last. */
  heard: number[];
  /** Beats fired ahead of the sound whose heard onset has not yet arrived, ms. */
  pending: number[];
}

// A source the analyser measures, as against one the beat clock or the song's
// shape keeps: asked of the list of names, so the next kind of source added to
// MusicSource is not taken for a band by a list here that forgot it.
const isNamed = (s: MusicSource): s is SourceName => (SOURCE_NAMES as readonly string[]).includes(s);
const isHit = (s: MusicSource): s is HitFeature => (HIT_FEATURES as readonly string[]).includes(s);

export class SoundLearn {
  private sources = new Map<SourceName, SourceState>();
  /** The beat last decided on, ms; each of the clock's beats is considered once. */
  private decided = -Infinity;
  /** Beats since the clock locked (or the last grid-placed bar fire), for fallback `bar` counting; -1 while unlocked. */
  private beatIndex = -1;
  /** The beat timestamp last fired for `bar`, ms, so transitions never fire on one beat or two beats running. */
  private lastBarBeat = -Infinity;
  /*
    Recent levels and their times, for "has the music been sounding": a ring
    of plain numbers, the oldest at `levelHead`, not a list of `{ t, level }`
    pairs pushed on and shifted off, because a pair was an object made on
    every frame and a list that is shifted at one end and pushed at the other
    is copied to a new store every few frames as it runs out of room (PLAN
    50c-7d-4a). Half a beat is fifteen frames at sixty and ninety at a slow
    song's 750 ms on a 240 Hz screen; the ring doubles if a faster screen
    ever fills it, as the ear's do.
  */
  private levelAt = new Float64Array(256);
  private levelOf = new Float64Array(256);
  private levelHead = 0;
  private levelCount = 0;
  /*
    What `step` hands back and keeps between frames, made once (PLAN
    50c-7d-4a). With one learned trigger, the frame made about a kilobyte of
    garbage here sixty to a hundred and twenty times a second for the whole
    show (`npm run eargc` measured 1,070 to 1,100 B a frame over the clocks'
    own): a fresh `fired` list, the bindings filtered to triggers, the set of
    sources they name and its iterators, the `fire` closure and the level
    pair. The list is cleared and refilled each frame, so a caller reads it
    before the next `step` (the render loop and the harnesses all do, in the
    same breath). The triggers and the sources they name are worked out
    again only when the bindings array changes, remembered by the array
    itself as `patchesOf` remembers its patches: the MIDI hook replaces it
    whenever the map changes and never otherwise.
  */
  private fired: SoundFire[] = [];
  private triggersKnown = false;
  private triggersFor: readonly SoundBinding[] | undefined = undefined;
  private triggers: SoundBinding[] = [];
  private used: SourceName[] = [];
  private patchesFor: readonly SoundBinding[] | null = null;
  private patches: SceneMapping[] = [];

  /** Forget everything: the pattern, the pending beats, the bar count. */
  reset(): void {
    this.sources.clear();
    this.decided = -Infinity;
    this.beatIndex = -1;
    this.lastBarBeat = -Infinity;
    this.levelHead = 0;
    this.levelCount = 0;
  }

  /**
   * The mappings, as patch cords for the patch bay.
   *
   * Remembered by the bindings array itself, which the MIDI hook replaces
   * whenever the map changes and never otherwise, so the render loop asks
   * every frame and gets the same array back without building one.
   */
  patchesOf(bindings: readonly SoundBinding[] | undefined): readonly SceneMapping[] {
    if (!bindings || bindings.length === 0) return EMPTY;
    if (bindings === this.patchesFor) return this.patches;
    this.patchesFor = bindings;
    this.patches = bindings.filter(b => isMapping(b) && (isNamed(b.source) || isHit(b.source)) && b.target.kind === 'setting').map(b => ({
      // A hit is the patch bay's `hits` source; everything else with a
      // level is a named source or a band.
      source: isHit(b.source) ? 'hits' as const : 'bands' as const,
      feature: b.source as SourceName | HitFeature,
      setting: (b.target as { key: SceneMapping['setting'] }).key,
      depth: b.depth ?? 0,
      layer: 'all' as const,
    }));
    return this.patches;
  }

  /**
   * One frame: which triggers fire now.
   *
   * `reading` is the analyser's reading for this frame, or null when there is
   * no music to hear (no input, or the show paused). `clock` is the beat
   * clock, or null where there is none. `song` is what the song's shape
   * heard on this frame (`songShape.ts`): its builds, drops and breakdowns
   * fire the triggers bound to them, once each, as heard. Only triggers are
   * looked at; mappings are the patch bay's.
   */
  step(now: number, reading: AudioReading | null, clock: ClockView | null, bindings: readonly SoundBinding[] | undefined, song: readonly SongEvent[] = []): SoundFire[] {
    const fired = this.fired;
    fired.length = 0;
    if (!reading) { this.reset(); return fired; }
    if (!this.triggersKnown || bindings !== this.triggersFor) this.learnTriggers(bindings);
    const triggers = this.triggers;
    if (triggers.length === 0) return fired;

    const period = clock && clock.period > 0 ? clock.period : 0;
    const near = period > 0 ? period * NEAR : NEAR_NO_CLOCK_MS;

    // The song's shape: a moment each, fired as heard, never predicted.
    for (let i = 0; i < song.length; i++) this.fire(song[i].kind, false, now);

    // How loud the music has been lately, for the prediction's "is anything
    // playing" test. Kept for half a beat (a quarter second with no beat).
    if (this.levelCount === this.levelAt.length) this.growLevels();
    {
      const cap = this.levelAt.length, at = (this.levelHead + this.levelCount) % cap;
      this.levelAt[at] = now;
      this.levelOf[at] = reading.level;
      this.levelCount++;
    }
    const keep = (period > 0 ? period : 500) * 0.5;
    while (this.levelCount > 1 && now - this.levelAt[this.levelHead] > keep) {
      this.levelHead = (this.levelHead + 1) % this.levelAt.length;
      this.levelCount--;
    }
    let sounding = false;
    for (let k = 0, cap = this.levelOf.length; k < this.levelCount; k++) {
      if (this.levelOf[(this.levelHead + k) % cap] >= SOUNDING) { sounding = true; break; }
    }

    // ── What was heard ─────────────────────────────────────────────
    const used = this.used;
    for (let u = 0; u < used.length; u++) {
      const name = used[u];
      const st = this.state(name);
      const at = reading.onsets[name]?.at ?? null;
      if (at === null || at === st.lastAt) continue;
      st.lastAt = at;
      const t = at * 1000;
      if (now - t > STALE_MS) continue;
      st.heard.push(t);
      while (st.heard.length > 0 && now - st.heard[0] > HISTORY_MS) st.heard.shift();
      // Already fired for, ahead of the sound: this is that hit arriving.
      const i = st.pending.findIndex(b => Math.abs(t - b) <= near);
      if (i >= 0) { st.pending.splice(i, 1); continue; }
      this.fire(name, false, now);
    }

    // ── What the clock says is coming ──────────────────────────────
    const locked = !!clock && clock.locked && period > 0 && clock.nextBeat > 0;
    if (!locked) {
      this.beatIndex = -1;
      this.decided = -Infinity;
    } else {
      const beat = clock.nextBeat;
      // A beat the clock has moved on to, not the one already decided (the
      // clock re-times its prediction a few milliseconds on every heard beat).
      if (beat - this.decided > period * 0.5 && now >= beat - Math.max(0, clock.leadMs)) {
        this.decided = beat;
        this.beatIndex++;
        if (sounding) {
          this.fire('beat', true, now);
          /*
            The bar trigger fires ahead of the sound on `beat` (the coming
            beat), while `barPlace` is of `barBeatAt` (the latest beat that
            fell), so when the grid knows the one we step forward from
            `barBeatAt` by whole grid periods to place the coming beat — never
            reading `barPlace` as it stands. A negative `barPlace`
            (`STRONG_BEAT`, `WEAK_BEAT`, `OFF_THE_BEAT`) means the one is not
            known here and counts fours like `null`. Once the grid knows the
            one, a coming clock beat that falls between grid beats (for example
            under a double-time clock) stays silent rather than reverting to
            fours; under a half-time clock it fires only on the true ones that
            the clock lands on (every second bar in three), never twice in a
            bar. `minGap` keeps transitions between counting and the grid from
            firing on one beat or two beats running, allowing a single short
            bar, and resetting `beatIndex` on each grid-placed fire lets a
            later loss of the grid continue counting fours from that one.
          */
          const barPlace = clock.barPlace;
          const barBeatAt = clock.barBeatAt;
          const barPeriod = clock.barPeriod ?? 0;
          const barBeats = clock.barBeats ?? 0;
          const barKnown = barPlace != null && barPlace >= 0 && Math.floor(barPlace) === barPlace
            && barBeatAt != null && Number.isFinite(barBeatAt)
            && barPeriod > 0 && barBeats >= 1 && Math.floor(barBeats) === barBeats;
          let wantBar = false;
          if (barKnown) {
            const k = Math.round((beat - barBeatAt) / barPeriod);
            if (Math.abs(beat - (barBeatAt + k * barPeriod)) <= NEAR * barPeriod) {
              wantBar = (((barPlace + k) % barBeats) + barBeats) % barBeats === 0;
            }
          } else {
            wantBar = this.beatIndex % 4 === 0;
          }
          const minGap = barKnown && barBeats <= 1 ? period * 0.5 : Math.min(period, barKnown ? barPeriod : period) * 1.5;
          if (wantBar && beat - this.lastBarBeat > minGap) {
            this.fire('bar', true, now);
            this.lastBarBeat = beat;
            if (barKnown) this.beatIndex = 0;
          }
          for (let u = 0; u < used.length; u++) {
            const name = used[u];
            const st = this.state(name);
            if (!this.expects(st, beat, period, near)) continue;
            st.pending.push(beat);
            this.fire(name, true, now);
          }
        }
      }
    }
    // A predicted beat whose sound never came is let go once it is past, so
    // it cannot absorb a later, real hit.
    for (let u = 0; u < used.length; u++) {
      const name = used[u];
      const st = this.state(name);
      while (st.pending.length > 0 && now - st.pending[0] > near * 2) st.pending.shift();
    }
    return fired;
  }

  /** The level ring at twice the room, oldest first. */
  private growLevels(): void {
    const cap = this.levelAt.length, at = new Float64Array(cap * 2), of = new Float64Array(cap * 2);
    for (let k = 0; k < this.levelCount; k++) {
      at[k] = this.levelAt[(this.levelHead + k) % cap];
      of[k] = this.levelOf[(this.levelHead + k) % cap];
    }
    this.levelAt = at;
    this.levelOf = of;
    this.levelHead = 0;
  }

  /** Every trigger bound to `source`, fired at `now`, into the frame's list. */
  private fire(source: MusicSource, predicted: boolean, now: number): void {
    const triggers = this.triggers;
    for (let i = 0; i < triggers.length; i++) if (triggers[i].source === source) this.fired.push({ binding: triggers[i], at: now, predicted });
  }

  /**
   * The bindings that are triggers (mappings are the patch bay's) and the
   * analyser's sources they name, each once in the order first named, worked
   * out when the bindings array changes.
   */
  private learnTriggers(bindings: readonly SoundBinding[] | undefined): void {
    this.triggersKnown = true;
    this.triggersFor = bindings;
    this.triggers = bindings ? bindings.filter(b => !isMapping(b)) : [];
    const used: SourceName[] = [];
    for (const b of this.triggers) if (isNamed(b.source) && !used.includes(b.source)) used.push(b.source);
    this.used = used;
  }

  /** Is this source expected on `beat`? See "Which beats a source is expected on". */
  private expects(st: SourceState, beat: number, period: number, near: number): boolean {
    const heardNear = (t: number) => st.heard.some(h => Math.abs(h - t) <= near);
    // Heard on this beat already (the clock ran late, or the lead is zero):
    // it has fired, and must not fire again.
    if (heardNear(beat)) return false;
    const on = (k: number) => heardNear(beat - k * period);
    if (on(1) && on(2)) return true;                       // every beat
    // Every other beat, and only that: heard two and four beats back and
    // *not* one and three. Without the "not three", a kick that had been on
    // every beat and stopped would look like an every-other-beat pattern one
    // beat later (silent last beat, hits two and four back) and be promised a
    // second time; measured in a breakdown where the drums drop out under a
    // pad (`npm run learn`), which is exactly when it would show.
    return !on(1) && on(2) && !on(3) && on(4);
  }

  private state(name: SourceName): SourceState {
    let s = this.sources.get(name);
    if (!s) { s = { lastAt: null, heard: [], pending: [] }; this.sources.set(name, s); }
    return s;
  }
}

const EMPTY: readonly SceneMapping[] = [];

/**
 * What a fired trigger may do to the show.
 *
 * Narrower than what a pad may do, on purpose. A pad bound to a dye calls
 * `selectDye`, which sets the colour *and* picks up the dropper: pressing a
 * dye pad is a hand saying "I am about to paint with this". A hats trigger is
 * not a hand, and on the same path it snatched whatever tool the performer was
 * holding — the magnet, a finger — four times a second. So the music gets the
 * colour and nothing else: `dye` changes the selected liquid's colour and
 * leaves the tool alone, and this interface has no way to reach the tool.
 */
export interface TriggerHost {
  action: (action: MidiAction) => void;
  preset: (presetId: string) => void;
  setlist?: (index: number) => void;
  /** The selected liquid takes this palette colour. The tool is not touched. */
  dye: (paletteIndex: number) => void;
}

/**
 * Run one fired trigger against the show.
 *
 * An action a beat must not press is refused here as well as when a binding is
 * learned or loaded: bindings arrive in files and in storage written by older
 * builds, and this is the last door before the show. A mapping is never fired
 * (the patch bay folds it), so it does nothing here. Returns what it did, for
 * `npm run learn` to read.
 */
export function runTrigger(b: SoundBinding, host: TriggerHost): 'action' | 'preset' | 'setlist' | 'dye' | null {
  const t = b.target;
  switch (t.kind) {
    case 'action':
      if (!triggerable(t.action)) return null;
      host.action(t.action);
      return 'action';
    case 'preset': host.preset(t.presetId); return 'preset';
    case 'setlist': host.setlist?.(t.index); return 'setlist';
    case 'dye': host.dye(t.paletteIndex); return 'dye';
    default: return null;
  }
}

