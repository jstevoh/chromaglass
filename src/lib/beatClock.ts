/**
 * Beats ahead of the microphone.
 *
 * Everything heard through a microphone reaches the visuals late: the
 * capture buffer, the analyser's window and its smoothing, the smoothing on
 * each band, then the wait for a level to cross the onset threshold. Sixty
 * to a hundred and fifty milliseconds, depending on the machine — enough
 * that a kick on the plate lands after the kick in the room. But the beat
 * in a song is the most predictable thing in it. This is a phase-locked
 * clock: it listens to the onsets, settles on a period and a phase, and
 * once it is confident it fires each beat a little *before* the onset would
 * be heard, then quietly absorbs the real onset when it arrives so nothing
 * fires twice. Lose the beat — a breakdown, a rubato passage, silence — and
 * confidence falls away and the clock hands back to plain detection.
 */

import { StillPlaying } from './beatFollow.ts';
import { PlateKick } from './plateKick.ts';

export interface BeatTick {
  /** Fire the kick reaction now. */
  kick: boolean;
  /** The kick came from the clock rather than the microphone. */
  predicted: boolean;
}

const MIN_PERIOD = 300;    // 200 bpm
const MAX_PERIOD = 1000;   // 60 bpm
const ONSET = 0.45;
/**
 * How far from the followed beat, in beats, an onset is no longer that beat
 * played early or late (`follow`), and how far before it is the half beat's
 * neighbourhood. A swung "and" falls two thirds of the way through the beat,
 * 0.33 from the next one, and a straight one at 0.5, so a drum from 0.3 on is
 * an "and", and what falls between the two is nobody's place in the bar.
 */
const OFF_BEAT = 0.15;
const AND_FROM = 0.3;
/**
 * An onset from a level crossing a line, for a caller that has only a level.
 *
 * The show no longer hears its kicks this way (the kick's onset: `update`), but a
 * level is what a synthetic test hands the clock, and the crossing is the
 * old rule exactly: over 0.45 from at or under it.
 */
export class LevelOnsets {
  private last = 0;
  /** `now` if `level` crossed the line on this frame, else null. */
  at(now: number, level: number): number | null {
    const hit = level > ONSET && this.last <= ONSET;
    this.last = level;
    return hit ? now : null;
  }
}

/** Fold an interval into the 60–200 bpm range by halving or doubling. */
const fold = (ms: number): number => {
  let p = ms;
  while (p > MAX_PERIOD) p /= 2;
  while (p < MIN_PERIOD) p *= 2;
  return p;
};

export class BeatClock {
  /** The beat period in ms, 0 while unknown. */
  period = 0;
  /** How sure the clock is of its beat, 0..1. */
  confidence = 0;
  /** Ring of recent onset timestamps (at most 32), avoiding shift() and slice() allocations. */
  private readonly onsets = new Float64Array(32);
  private onsetHead = 0;
  private onsetCount = 0;
  /** Reused scratch for folding and sorting inter-onset intervals in `hear`. */
  private readonly ivs = new Float64Array(6);
  /*
    The kick this clock decided, held for the plate's next solver step
    (lib/plateKick.ts, PLAN 30a-3). The step loop asks it once a frame
    (src/engine/frame/step.ts): a frame that takes no step used to drop its
    kick. It lives on the clock because it is stamped on the clock's own show
    milliseconds: a render's start or end makes a new clock (engine/clocks.ts
    `resetStamps`), and a kick or a stall stamped on the other clock goes with
    it, rather than reading a render's 2^20 ms as a stall or a live page's
    young clock as a kick still in time.
  */
  readonly plate = new PlateKick();
  /** Reused tick returned by `update` so each frame allocates no object. */
  private readonly tick: BeatTick = { kick: false, predicted: false };
  private lastBeat = 0;          // when the last accepted beat fell (ms)
  private predictedAt = 0;       // the next beat the clock expects
  private firedPrediction = false;
  private lastOnsetAt = -Infinity;
  /** The last onset taken, so one reading seen on two frames is one kick. */
  private lastHeard = -Infinity;
  /**
   * Until when an outside tempo is driving.
   *
   * A MIDI clock, a tap or a typed number does not have to be worked out from
   * onsets, so while one is speaking the onsets stop re-timing anything: they
   * are still absorbed (so a heard kick and a clocked one are not two kicks)
   * but they cannot drag the period around, which is the whole point of
   * plugging a clock in. Refreshed every frame by whoever is driving; a beat
   * or two after they stop, the microphone has it back.
   */
  private externalUntil = 0;
  /** The last outside beat taken, so the same one is not re-phased every frame. */
  private externalSeq = -1;

  /** True while something outside is setting the tempo. */
  driven(now: number): boolean {
    return now < this.externalUntil;
  }

  /** Whether the band it would follow is still playing; here for the same reason `plate` is: a new clock starts a new song. */
  readonly playing = new StillPlaying();
  /** Until when the clock is following a beat worked out from the whole song (`follow`). */
  private followUntil = -Infinity;
  /** The moment the last press was for, ms: the onset heard, or the beat run ahead of. */
  private pressedFor = -Infinity;

  /** True while the beat is the one `follow` hands over, and nothing outside the room is setting it. */
  following(now: number, trust = 1): boolean {
    return trust > 0 && now < this.followUntil && !this.driven(now);
  }

  /**
   * Keep to a beat worked out from the whole song: `beatAt`, when one of its
   * beats fell or will fall, and its period, both in this clock's ms. Called
   * every frame while that beat is sure (`lib/beatFollow.ts` says when), and a
   * quarter of a second after the last call the clock is on its own again.
   *
   * On its own this clock times a beat from the last onset and the gaps
   * between the last few, which a record's four on the floor fits and a band
   * in a room does not: with a live band it held a beat for a quarter of the
   * song, and half of what it pressed fell between the beats.
   *
   * Less than `setExternal`, which is a cable telling the truth: a drum on
   * the half beat still presses the plate (`update`), and an outside tempo wins.
   */
  follow(now: number, period: number, beatAt: number): void {
    if (!(period > 0) || this.driven(now)) return;
    const was = this.following(now);
    this.followUntil = now + 250;
    this.period = fold(period);
    // Sure enough to press on, and not so sure that it goes on by itself: each
    // beat missed takes 0.2, and from 1 a band that stopped dead was still
    // being pressed for three beats after. From here it is one.
    this.confidence = 0.8;
    // The beat of that grid nearest the one already expected, so a beat fired
    // ahead stays fired while its time is refined.
    const near = was ? this.predictedAt : now;
    this.predictedAt = beatAt + Math.round((near - beatAt) / this.period) * this.period;
    // Taking the grid up, that is the beat nearest now: done with if the plate
    // has had it (the "and" before it is not it) or if it is already gone.
    if (!was) {
      this.firedPrediction = Math.abs(this.predictedAt - this.pressedFor) < this.period * AND_FROM
        || now > this.predictedAt + this.period * OFF_BEAT;
    }
    // Kept for when the following stops: the next onset is judged from here,
    // and from a beat minutes old it was taken for whatever beat it fell on.
    this.lastBeat = this.predictedAt > now ? this.predictedAt - this.period : this.predictedAt;
  }

  reset(): void {
    this.followUntil = -Infinity;
    this.pressedFor = -Infinity;
    this.period = 0;
    this.confidence = 0;
    this.onsetHead = 0;
    this.onsetCount = 0;
    this.lastBeat = 0;
    this.predictedAt = 0;
    this.firedPrediction = false;
    this.lastOnsetAt = -Infinity;
    this.lastHeard = -Infinity;
    this.externalUntil = 0;
    this.externalSeq = -1;
  }

  /**
   * Take the tempo from outside.
   *
   * Call every frame with whatever the tempo source is reading, and with null
   * when it is reading nothing. `beatAt` is when a beat actually fell, and is
   * the half that matters: a clock with the right period and the wrong phase
   * puts every kick half a beat late, which is worse than not being locked at
   * all. A source with no phase of its own (a typed bpm) passes null and the
   * clock keeps the bar it is already on.
   *
   * The phase is only re-snapped when `seq` says a *new* beat arrived, so a
   * held reading does not reset the prediction sixty times a second and stop
   * it ever firing.
   */
  setExternal(now: number, reading: { period: number; beatAt: number | null; seq: number } | null): void {
    if (!reading || !(reading.period > 0)) {
      this.externalSeq = -1;
      return;                      // externalUntil simply lapses
    }
    this.externalUntil = now + 250;
    this.period = Math.max(MIN_PERIOD, Math.min(MAX_PERIOD, reading.period));
    this.confidence = 1;
    if (reading.seq !== this.externalSeq) {
      this.externalSeq = reading.seq;
      if (reading.beatAt !== null) {
        // The beat that just arrived *is* the beat, so the prediction is put
        // on it and not on the next one. Aiming at `beatAt + period` looks
        // right and never fires: a MIDI clock sends a beat every beat, so the
        // target was pushed another period into the future a frame before the
        // clock could reach it, every time, for ever. (Measured: locked to
        // 128.0 bpm and fired nothing in twelve seconds.)
        //
        // Absorbed the same way a heard onset is: if the run-ahead already
        // fired for this beat — which is exactly what a non-zero lead makes it
        // do — then it stays fired and this is not a second kick.
        const already = this.firedPrediction
          && Math.abs(reading.beatAt - this.predictedAt) < this.period * 0.3;
        this.lastBeat = reading.beatAt;
        this.predictedAt = reading.beatAt;
        this.firedPrediction = already;
      }
    }
  }

  /**
   * Whether the clock is sure enough of its beat to run ahead of the
   * microphone: it has a period, and either something outside is setting the
   * tempo or its confidence, scaled by how far the show trusts it (Beat
   * Prediction), is at least a half, or it is following the song's own beat.
   *
   * Public because sound learn's triggers (`soundLearn.ts`) fire ahead of the
   * sound on exactly the beats this clock fires ahead on, and two copies of
   * the rule would be two answers to "is the beat locked" on the same frame.
   */
  isLocked(now: number, trust: number): boolean {
    return this.period > 0 && (this.driven(now) || this.following(now, trust) || this.confidence * trust >= 0.5);
  }

  /** The next beat the clock expects, in ms, or 0 while it has no beat. */
  get nextBeat(): number {
    return this.period > 0 ? this.predictedAt : 0;
  }

  /**
   * Once a frame, with the time of a kick heard since the last frame, if one
   * was (`heardAt`, ms, the same clock as `now`; null when none was). `trust`
   * (0..1) is how much the show lets the clock run ahead of the microphone;
   * `leadMs` how far ahead of the heard onset a predicted kick fires — the
   * pipeline's latency plus whatever anticipation the show wants.
   *
   * It used to take the bass level and call an onset where it crossed 0.45.
   * On the show's own band that heard 110 of 158 chorus kicks at 60 fps and
   * 59 at 20 (`npm run kicks`): the chorus's bassline holds the smoothed
   * level over the line from one kick to the next, so there is no crossing
   * to find, and fewer frames a second smooth it over more. The kick's
   * spectral flux (`audioFeatures.ts`, the onset sound learn and the song's
   * shape already use) is a new arrival of low energy, not a level, and a
   * held note makes none.
   *
   * An onset is taken once: the same reading seen on two frames (the loop
   * and the ear do not tick together) carries the same time, and the second
   * is not a second kick.
   *
   * `drum` is whether that onset was a bass drum's. The ear's beat is the kick
   * where a kick keeps time and the band's attacks where none does
   * (`hitSource.ts` `beatAt`), and only a drum is pressed between the beats of
   * a song the clock is following.
   */
  update(now: number, heardAt: number | null, trust: number, leadMs: number, drum = true): BeatTick {
    const onset = heardAt !== null && heardAt > this.lastHeard;
    if (onset) this.lastHeard = heardAt;
    const at = onset ? Math.min(now, heardAt) : now;
    let kick = false;
    let predicted = false;

    // Nothing heard for a while: the clock loses its grip.
    if (now - this.lastOnsetAt > 3000 && this.confidence > 0) {
      this.confidence = Math.max(0, this.confidence - 0.02);
    }

    // A tempo that was told to the show rather than worked out from the room
    // locks whatever `trust` says: Beat Prediction is a judgement about how far
    // to run ahead of a *microphone*, and there is no microphone in a cable
    // from the desk or a hand on a tap button.
    const driven = this.driven(now);
    const locked = this.isLocked(now, trust);
    const following = this.following(now, trust);

    if (onset) {
      this.lastOnsetAt = at;
      if (this.onsetCount === 32) {
        this.onsetHead = (this.onsetHead + 1) & 31;
        this.onsetCount--;
      }
      this.onsets[(this.onsetHead + this.onsetCount) & 31] = at;
      this.onsetCount++;
      while (this.onsetCount > 0 && at - this.onsets[this.onsetHead] > 12000) {
        this.onsetHead = (this.onsetHead + 1) & 31;
        this.onsetCount--;
      }
      // A heard beat the clock already fired for is the same beat: absorb it.
      // (Judged before the onset re-times the clock.)
      let sameBeat = locked && this.firedPrediction && Math.abs(at - this.predictedAt) < this.period * 0.3;
      if (following) {
        // On the song's own beat an onset is that beat, heard before the clock
        // got to it or after; the "and" if a drum played it; and otherwise a
        // guitar, an echo or the crowd, which is not a hand on the glass.
        const beats = (at - this.predictedAt) / this.period, off = Math.abs(beats - Math.round(beats));
        if (off > OFF_BEAT) sameBeat = !(drum && off > AND_FROM);
        else if (!sameBeat && Math.round(beats) === 0) this.firedPrediction = true;
      }
      // Driven from outside, an onset is only ever a thing to absorb. Letting
      // `hear` run would let a loud crowd or a bass note off the grid pull the
      // period away from the clock that is telling the truth. Following, the
      // song's beat is likewise the better answer than its last onset.
      if (!driven && !following) this.hear(at);
      if (!sameBeat) kick = true;
    }

    if (this.period > 0) {
      // Missed: the prediction came and went with no onset near it. Not while
      // driven — a clock is right about the beat whether or not anything in
      // the room happened to be loud on it.
      if (!driven && !following && this.firedPrediction && now > this.predictedAt + this.period * 0.35) {
        this.confidence = Math.max(0, this.confidence - 0.2);
        this.lastBeat = this.predictedAt;               // coast on the clock's own time
        this.predictedAt += this.period;
        this.firedPrediction = false;
      }
      // Keep the prediction ahead of now.
      while (this.predictedAt < now - this.period * 0.35) {
        this.predictedAt += this.period;
        this.firedPrediction = false;
      }
      if (locked && !this.firedPrediction && now >= this.predictedAt - leadMs) {
        this.firedPrediction = true;
        if (!kick) { kick = true; predicted = true; }
      }
    }

    if (kick) this.pressedFor = predicted ? this.predictedAt : at;
    this.tick.kick = kick;
    this.tick.predicted = predicted;
    return this.tick;
  }

  /** An onset was heard: refine period and phase, or find a beat to begin with. */
  private hear(now: number): void {
    if (this.period === 0) {
      // Find a period: the last few inter-onset intervals, folded into range,
      // must agree with one another. Runs only when an onset arrives and fills
      // the reused `ivs` buffer sorted in place (no array/sort garbage).
      const n = this.onsetCount;
      if (n < 4) return;
      const ivs = this.ivs;
      let len = 0;
      for (let i = n - 1; i > 0 && len < 6; i--) {
        const cur = this.onsets[(this.onsetHead + i) & 31];
        const prev = this.onsets[(this.onsetHead + i - 1) & 31];
        ivs[len++] = fold(cur - prev);
      }
      for (let i = 1; i < len; i++) {
        const v = ivs[i];
        let j = i - 1;
        while (j >= 0 && ivs[j] > v) { ivs[j + 1] = ivs[j]; j--; }
        ivs[j + 1] = v;
      }
      const med = ivs[Math.floor(len / 2)];
      let agree = 0;
      for (let i = 0; i < len; i++) {
        if (Math.abs(ivs[i] - med) < med * 0.12) agree++;
      }
      if (agree >= 3) {
        this.period = med;
        this.lastBeat = now;
        this.predictedAt = now + med;
        this.firedPrediction = false;
        this.confidence = 0.35;
      }
      return;
    }
    // A known beat: how far is this onset from where a beat should fall?
    const since = now - this.lastBeat;
    const k = Math.max(1, Math.round(since / this.period));
    const expected = this.lastBeat + k * this.period;
    const err = now - expected;
    if (Math.abs(err) < this.period * 0.3) {
      // On the beat (or a multiple of it): nudge the period, snap the phase.
      // (Pulling the phase a third of the way instead, PLAN 14d's proposal,
      // was measured on the show's band by `npm run kicks` and did no better:
      // a lead spread of 18 ms at 20 fps against 13 snapped, 5 against 6 at
      // 60, though more beats ran ahead, 183 of 256 against 170 at 20.)
      if (k <= 2) this.period += ((since / k) - this.period) * 0.15;
      this.period = Math.max(MIN_PERIOD, Math.min(MAX_PERIOD, this.period));
      this.lastBeat = now;
      this.predictedAt = now + this.period;
      this.firedPrediction = false;
      this.confidence = Math.min(1, this.confidence + (k === 1 ? 0.15 : 0.05));
    } else {
      // Off the beat: a syncopation, a fill, or a new tempo. Lose a little
      // faith; enough of these and the clock starts over.
      this.confidence = Math.max(0, this.confidence - 0.08);
      if (this.confidence <= 0.05) {
        this.period = 0;
        if (this.onsetCount > 4) {
          this.onsetHead = (this.onsetHead + this.onsetCount - 4) & 31;
          this.onsetCount = 4;
        }
      }
    }
  }
}
