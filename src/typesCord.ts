/*
  One patch cord, as a look or a saved file keeps it: what it listens to, what
  it moves and how it shapes the reading on the way. It sits beside types.ts
  because that file had reached the size limit (npm run sizes); types.ts still
  exports it, so nothing that imports it changes. What a hand does (`AreaTarget`),
  the music's roles, the masters and the gate's mode are here with it.
*/
import type { AudioFeature, PatchSource, SceneFeature, VisualizerSettings } from './types.ts';
import type { SourceName } from './lib/audioFeatures';
import type { HitFeature } from './lib/hitSource';
import type { NoteFeature } from './lib/noteVoices';
import type { ModulatorFeature } from './lib/modulators';

/**
 * What a hand does to the liquid (PLAN 25h, 38v-1, lib/areaCords.ts): warms
 * it, stirs it with a paddle, pours into it, picks which bottle pours,
 * presses the glass down on it, blows across it (57-20), lets bubbles go into it (38x-1), opens an air stone in it (57-25), or draws a needle of dye across it (62-1). A cord aimed at an area does it there; a cord
 * with no area does it to the whole plate, whose bottles are the look's dyes.
 * A cord aimed at an area can take nothing else.
 */
export type AreaTarget = 'areaHeat' | 'areaStir' | 'areaPour' | 'areaHue' | 'areaPress' | 'areaBlow' | 'areaAir' | 'areaStone' | 'areaNeedle';

/**
 * A dial a cord can ride as a master (PLAN 38v-1, lib/areaCords.ts
 * `CORD_MASTERS`): the cord's reading is scaled by it, so one knob turns a
 * whole family of cords up or down. Sound Drive is the master of the music's
 * hands, Kick Bloom of the kick's pour.
 */
export type CordMaster = 'audioImpact' | 'kickBloom';

/**
 * Which of the music's hands a cord stands for (PLAN 38v-1, lib/musicCords.ts),
 * so the coarse wiring on the desk and the phone's sliders can find and turn
 * it. Absent on every other cord.
 */
/** The music's hands, by what each did (lib/musicCords.ts); the list is what a file may name. */
export const MUSIC_ROLES = ['pulse', 'heat', 'press', 'bloom', 'stream', 'swell', 'bottle', 'dose', 'spin', 'blow', 'air', 'stone', 'needle'] as const;
export type MusicRole = typeof MUSIC_ROLES[number];

/**
 * How a sound or band cord shapes its reading before it moves a setting or an
 * area (PLAN 30a): `follow` rides the reading directly (with `gain` applied),
 * while `gate` fires a shaped pulse when the gained reading crosses `threshold`.
 */
export type CordMode = 'follow' | 'gate';

export interface SceneMapping {
  /** Absent on anything saved before there was more than one source. */
  source?: PatchSource;
  /** A room/film feature, an audio one, a named source or an LFO/envelope ('shape'), depending on the source. */
  feature: SceneFeature | AudioFeature | SourceName | HitFeature | NoteFeature | ModulatorFeature;
  /**
   * Any numeric setting — the same list a MIDI fader can learn — or, on a
   * cord aimed at an area, what the hand does there (`AreaTarget`).
   */
  setting: keyof VisualizerSettings | AreaTarget;
  /** How far the feature moves it, as a share of the setting's travel. −1..1. */
  depth: number;
  /**
   * Which plate it lands on, or every one of them.
   *
   * Only meaningful for the settings the solver reads — how a layer moves and
   * evolves. A setting that describes the finished picture is global whatever
   * you aim it at, which is why the panel will not let you aim one.
   */
  layer?: number | 'all';
  /**
   * Which of the look's areas of the dish it works in (an index into its
   * `PRESET_AREAS`, lib/plateAreas.ts), or absent for the whole plate as
   * before. With one, `setting` is an `AreaTarget`: the hand works there and
   * the rest of the plate is left as the look has it (PLAN 25h).
   */
  area?: number;
  /**
   * Whether the cord rides its reading continuously (`'follow'`) or fires a
   * shaped pulse when the reading crosses `threshold` (`'gate'`, PLAN 30a).
   * Absent on a whole-plate cord reads as `'follow'` even if `threshold`,
   * `attack` or `release` are present; an area cord keeps `CordGate`'s rule.
   */
  mode?: CordMode;
  /**
   * Multiplier on the cord's reading before the threshold and before it rides
   * the setting (`0..1` after clamping, absent = 1; PLAN 30a). Lets a quiet
   * band or room hit cross its gate without moving the whole app's sensitivity.
   */
  gain?: number;
  /**
   * Custom frequency edges `[loHz, hiHz]` dragged on the live spectrum strip
   * for a `bands` cord (PLAN 30a). When present on a `bands` cord it wins over
   * `feature`; the panel still writes `feature` as the named band holding the
   * drag's middle so an older build falls back cleanly.
   */
  band?: [number, number];
  /**
   * The cord's gate (PLAN 25h / 30a): it opens when the gained reading
   * crosses `threshold` (0..1), rises to the hit's height over `attack`
   * seconds (2%–98% rise time) while open and falls over `release` (98%–2%
   * fall time) once the reading drops back. Read on whole-plate cords when
   * `mode === 'gate'` and on area cords (`CordGate`, lib/areaCords.ts).
   */
  threshold?: number;
  attack?: number;
  release?: number;
  /*
    How a hand acts (PLAN 38v-1, lib/areaCords.ts). Read only on a cord aimed
    at a hand (`AreaTarget`); absent, each is what the hand did before it had
    one, so a cord saved before reads as it did.
  */
  /** The hand's reach, as a share of its area's radius (the plate's half-width with no area): absent, the whole area. 0.02..1. */
  size?: number;
  /**
   * A pour that brings liquid from a dropper rather than washing dye over the
   * reach. Following, the dropper pours `volume` drops' worth a second at full;
   * gated, each hit lays a slug of `volume` drops' worth (lib/dropImpact.ts
   * `DROP_AMOUNT` each) and a dose of the bottle's own liquid.
   */
  volume?: number;
  /** How many drops a gated slug is split into, scattered over the reach (1..16). */
  drops?: number;
  /** How far the hand roams its area or the plate as it acts, 0 (its middle) to 1 (out to the reach). */
  wander?: number;
  /**
   * Where on the dish a hand with no area works (`area === undefined`), in
   * radii from the middle: `[x, y]`, across and down, kept inside the dish
   * (`hypot <= 1`; PLAN 57-24, lib/areaCords.ts `cleanPlace`). Absent, the hand
   * works the middle `(0, 0)` as before. Ignored on area cords, Bottle, Blow
   * (whose straw moves round the dish by the song) and Air stone (which stays
   * where it lies).
   */
  at?: [number, number];
  /** Which bottle along the hand reaches for, after the one picked or in turn (a whole number). */
  bottle?: number;
  /** The dials this cord rides as masters (`CordMaster`), each scaling its reading. */
  masters?: CordMaster[];
  /** Which of the music's hands this cord is (`MusicRole`), for the desk's wiring and the phone. */
  role?: MusicRole;
  /** Optional bottle/reagent id poured by an areaPour cord (`38v-3`, e.g. `'soap'` or `'reagent'`). */
  liquid?: string;
  /**
   * Transient crossfade of a hand cord's reading during a look fade
   * (`lib/lookFade.ts` `crossfadePatches`, PLAN 38x-7): when two looks carry a
   * hand of the same `role` aimed at the same act and place with different
   * readings (a treble Bottle cord and a timbre Bottle cord), the fade carries
   * them as one cord whose depth walks linearly and whose reading blends `from`
   * weighted `1 - k` and `to` weighted `k`. Absent at both ends of the fade and
   * dropped by `sanitizePatch`.
   */
  readingFade?: {
    from: { source?: PatchSource; feature: SceneMapping['feature']; band?: [number, number]; gain?: number };
    to: { source?: PatchSource; feature: SceneMapping['feature']; band?: [number, number]; gain?: number };
    k: number;
  };
}
