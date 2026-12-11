/**
 * The patch bay's numbers (PLAN 50c-7d-3): a setting cord's own numbers read
 * off it once, and the picture's fold run on numbers with each setting
 * written once. Beside the bay (sceneMap.ts `PatchBay`), which owns both and
 * calls them from its `fold`, once a frame, sixty to a hundred and twenty
 * times a second.
 *
 * Why it exists. `npm run eargc`'s fold line (50c-7d-1) read Classic at 198 B
 * a frame against 54 with its two live setting cords taken out (Sound
 * Drive's mid on Turbulence Scale, the tonal mids on Oil Tension), about 65 B
 * a cord, and none of it was arithmetic. It was boxed numbers: a fraction
 * that V8 reads or writes through its generic path is handed back, or handed
 * in, as a new heap number every time, and the bay met that path twice over.
 *
 *   - Off the cord. Each look writes its cords as literals with the keys each
 *     needs (a gate's threshold and release, a pour's volume), so a read of a
 *     fraction off one meets a dozen shapes. The bay read a cord's depth twice
 *     a frame, its gain in the reading, and a gated cord's threshold, attack
 *     and release in its gate. The hands found the same (lib/areaCords.ts
 *     `CORD_NUMS`, 50c-7c-8) and read a cord's numbers once a list.
 *   - On the settings. A setting is read and written by a key the code holds
 *     only as a string: a keyed load or store on a hundred-key object, which
 *     is the generic path too. `ride` read the setting and wrote it once a
 *     cord, `land` read it again, and the restore of last frame's keys read
 *     it from the look before the ride read it back: four boxes a cord.
 *
 * What is left on Classic is what cannot go: the two writes (a keyed store of
 * a fraction is handed a box), and the tonal mids read by name off the
 * analyser's reading. Measured by `npm run eargc`'s 50c-7d-3 line, with a
 * real-shaped reading in its sounds: the two cords added 160 B a frame on
 * main and add 48 after.
 */
import { onStep } from './deskPins.ts';
import type { SceneMapping, VisualizerSettings } from '../types';

type Travel = Partial<Record<keyof VisualizerSettings, { min: number; max: number; step?: number }>>;

/** A cord the bay folds this frame: the cord, its reading, its source's impact and its depth, held in a slot the bay keeps. */
export interface LiveCord {
  m: (SceneMapping & { setting: keyof VisualizerSettings }) | null;
  value: number;
  impact: number;
  /** The cord's depth, from the bay's numbers (`BAY_NUMS`), so `ride` does not read it off the cord. */
  depth: number;
}

/*
  A setting cord's numbers, read off the cord once into a Float64Array the
  bay owns, by the cord's place in the lists it folds (the look's, then
  sound learn's), and read again only where a new cord object stands in that
  place. A cord is never written in place (sanitizeSettings and the look fade
  build new objects), so the same object in the same place still has the
  numbers read off it; a look fade, which builds every cord again each frame,
  reads them each frame, which is what every frame did before.
*/
export const B_DEPTH = 0, B_GAIN = 1, B_THRESH = 2, B_ATTACK = 3, B_RELEASE = 4;
export const BAY_NUMS = 5;

export function readBayNums(m: SceneMapping, out: Float64Array, o: number): void {
  out[o + B_DEPTH] = m.depth;
  const gain = m.gain;
  // NaN where the cord has none (or one that is no number), which the reading takes as no gain.
  out[o + B_GAIN] = gain !== undefined && Number.isFinite(gain) ? gain : NaN;
  // As `CordGate.step` reads them off a gated cord: threshold 0..1, attack and release 0 or more.
  out[o + B_THRESH] = Math.max(0, Math.min(1, m.threshold ?? 0));
  out[o + B_ATTACK] = Math.max(0, m.attack ?? 0);
  out[o + B_RELEASE] = Math.max(0, m.release ?? 0);
}

/**
 * The picture's fold on numbers: the settings the frame's cords on every
 * plate ride, each once, in the order a cord first names it, and each one's
 * value as the cords fold it.
 *
 * Each setting starts at `base`'s value, read once a base and held: `base` is
 * the settings object itself, and a new one is made whenever a value in it
 * changes (React's state; the faders' ride, lib/ride.ts `lay`, copies on a
 * change and hands the same copy back until the next), so a key read off it
 * once still holds while it is the same object. That is the bay's restore's
 * own premise: it copies back only the keys it wrote, trusting every other
 * key of its copy to be `base`'s still. Each cord then rides the running value
 * exactly as the bay's `ride` does (added at its depth times its impact over
 * the setting's travel, clamped after each, in the cords' order, so two cords
 * on one setting add), and `write` puts a stepped setting on its step after
 * the sum, as `land` does, and writes each setting once.
 */
export class PictureFold {
  private readonly keys: (keyof VisualizerSettings)[] = [];
  private vals = new Float64Array(8);
  private count = 0;
  /** `base`'s value of each key, by the same place, and the base it was read off. */
  private readonly baseKeys: (keyof VisualizerSettings | null)[] = [];
  private baseVals = new Float64Array(8);
  private baseIsNum = new Uint8Array(8);
  private baseFrom: VisualizerSettings | null = null;

  /** Ride `base` by the live cords aimed at every plate (`layer` absent or 'all'), holding the result. */
  ride(live: readonly LiveCord[], liveCount: number, base: VisualizerSettings, travelOf: Travel): void {
    const keys = this.keys;
    if (this.baseFrom !== base) {
      this.baseFrom = base;
      for (let k = 0; k < this.baseKeys.length; k++) this.baseKeys[k] = null;
    }
    let n = 0;
    for (let j = 0; j < liveCount; j++) {
      const l = live[j];
      const m = l.m!;
      if ((m.layer ?? 'all') !== 'all') continue;
      const key = m.setting;
      let k = 0;
      while (k < n && keys[k] !== key) k++;
      if (k === n) {
        if (n === this.vals.length) this.grow();
        keys[n] = key;
        if (this.baseKeys[k] !== key) {
          const v = base[key];
          const isNum = typeof v === 'number';
          this.baseIsNum[k] = isNum ? 1 : 0;
          this.baseVals[k] = isNum ? v : 0;
          this.baseKeys[k] = key;
        }
        this.vals[k] = this.baseVals[k];
        n++;
      }
      // The bay's `ride` leaves a setting that is not a number alone.
      if (!this.baseIsNum[k]) continue;
      const travel = travelOf[key]!;
      const moved = this.vals[k] + l.value * l.depth * l.impact * (travel.max - travel.min);
      this.vals[k] = moved < travel.min ? travel.min : moved > travel.max ? travel.max : moved;
    }
    this.count = n;
  }

  /** Does this frame's fold write `key`? */
  writes(key: string): boolean {
    for (let k = 0; k < this.count; k++) if (this.keys[k] === key) return this.baseIsNum[k] === 1;
    return false;
  }

  /**
   * Write each setting the fold rode into `into`, on its step where it has
   * one, naming each in `dirty` from its start; answers how many it named.
   */
  write(into: VisualizerSettings, dirty: (keyof VisualizerSettings)[], travelOf: Travel): number {
    const dst = into as unknown as Record<string, number>;
    let named = 0;
    for (let k = 0; k < this.count; k++) {
      if (!this.baseIsNum[k]) continue;
      const key = this.keys[k];
      const travel = travelOf[key]!;
      dirty[named++] = key;
      dst[key] = travel.step ? onStep(travel, this.vals[k]) : this.vals[k];
    }
    return named;
  }

  private grow(): void {
    const size = 2 * this.vals.length;
    const vals = new Float64Array(size);
    vals.set(this.vals);
    this.vals = vals;
    const bases = new Float64Array(size);
    bases.set(this.baseVals);
    this.baseVals = bases;
    const isNum = new Uint8Array(size);
    isNum.set(this.baseIsNum);
    this.baseIsNum = isNum;
  }
}
