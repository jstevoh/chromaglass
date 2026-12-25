/**
 * The parts of a look picked by hand, taken up by the plate (PLAN 59-54).
 *
 * A look's dyes, pour styles, liquids, areas and opening picture can be set
 * in its settings (lib/lookBuild.ts says why there). This is where the plate
 * takes them: `take` records the dyes, the areas and the opening picture under the
 * look's id, where the lay and the music ask for them, and puts the dyes, the
 * styles and the liquids in the boxes the pours read. A part the look leaves
 * empty is the look's own, from the tables under its id, exactly as before.
 *
 * Three callers. The lay, before anything of the look is drawn, from the
 * look's phase when the app sent one (its settings have not arrived yet) and
 * from the settings when it did not (a reseed, a lost device). The handover
 * of a pressed look change, for the same reason. And `watch`, once a frame,
 * for a picker turned on a live plate: it compares the settings it was last
 * shown with these, five strings, and only when the settings object itself is
 * a new one, so a frame with nothing changed pays one comparison.
 *
 * `watch` compares against what the settings last said, not against what was
 * last taken. During a faded look change the plate has already taken the new
 * look's parts from its phase while the settings still hold the old look's;
 * measured against what was taken, that would read as a change and put the
 * old look's parts back under the new look's id.
 *
 * The built-in tables are never written. A built-in with a part set by hand
 * holds it in the boxes and, for the areas and the picture, under its id until
 * the look is next laid or its settings say otherwise; applying the built-in
 * again brings its settings, which are empty, and clears both.
 */
import { pickHarmony } from '../constants';
import { lookBuildOf, LOOK_BUILD_KEYS, type LookBuild, type LookBuildSettings } from '../lib/lookBuild';
import { registerLookOpening } from '../lib/lookOrigin';
import { melodyLine } from '../lib/melodyWalk';
import { registerBuiltDyes } from '../lib/pinnedDyes';
import { plateAreas, registerBuiltAreas } from '../lib/plateAreas';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS } from '../presetPlate';
import type { EngineInbox } from './mount';
import type { Palette } from './palette';
import type { EngineState } from './state';

/** Record a look's hand-picked dyes, areas and opening picture under `id` (or clear them), for the lay and the music to find. */
export function registerLookBuild(id: string, b: Pick<LookBuild, 'dyes' | 'areas' | 'opening'>): void {
  registerBuiltDyes(id, b.dyes);
  registerBuiltAreas(id, b.areas);
  registerLookOpening(id, b.opening);
}

export function makeBuild(state: EngineState, inbox: EngineInbox, harmonyFromContract: Palette['harmonyFromContract']) {
  const {
    presetContractRef, injectStyleRef, plateLiquidsRef, areasRef, areaBottlesRef, melodyLineRef, harmonyRef, harmonyLockRef,
    livePresetRef,
  } = state;
  const { settingsRef } = inbox;
  let shown: Partial<LookBuildSettings> | null = null;

  /** Record `from`'s parts under `presetId` before its lay; the boxes are the lay's to fill (`fill`). */
  const take = (presetId: string, from: Partial<LookBuildSettings> = settingsRef.current): LookBuild => {
    const b = lookBuildOf(from);
    registerLookBuild(presetId, b);
    return b;
  };

  /** The boxes the pours and the music read, from the look's parts or, where it has none, its tables. */
  const fill = (presetId: string, b: LookBuild) => {
    presetContractRef.current = b.dyes ?? PRESET_CONTRACTS[presetId] ?? null;
    injectStyleRef.current = b.pours ?? PRESET_INJECT_STYLES[presetId] ?? ['drop'];
    plateLiquidsRef.current = b.liquids ?? PRESET_LIQUIDS[presetId] ?? [];
    areasRef.current = plateAreas(presetId);
  };

  /**
   * Refill the boxes for the live look and, if its dyes are other than they
   * were, turn the working palette to them: the contract's when the look now
   * has one, a fresh pick when it has none (New after a look with dyes picked
   * by hand, "Its own" on a look with no dyes of its own), which is what a
   * look with no contract is laid in. A pinned palette still decides.
   */
  const retake = (id: string, from: Partial<LookBuildSettings>, journeyOn: boolean): LookBuild => {
    const before = presetContractRef.current;
    const b = take(id, from);
    fill(id, b);
    const contract = presetContractRef.current;
    const same = before === contract || (!!before && !!contract && before.length === contract.length && before.every((d, i) => d === contract[i]));
    if (!same && !harmonyLockRef.current) harmonyRef.current = contract ? harmonyFromContract(contract, journeyOn) : pickHarmony();
    return b;
  };

  /** A picker turned on a live plate: what is poured from here changes, what is on the glass stays. */
  const watch = () => {
    const now = settingsRef.current;
    if (now === shown) return;
    const was = shown;
    shown = now;
    if (!was || LOOK_BUILD_KEYS.every(k => was[k] === now[k])) return;
    const id = livePresetRef.current;
    if (!id) return;
    retake(id, now, (now.hueJourney ?? 0) > 0);
    melodyLineRef.current = melodyLine(id);
    areaBottlesRef.current = true;
  };

  /** The parts in a look's phase when the app sent them, else the settings the plate holds. */
  const partsOf = (phase?: Partial<LookBuildSettings>): Partial<LookBuildSettings> =>
    (phase && phase.lookDyes !== undefined ? phase : settingsRef.current);

  return { take, fill, watch, retake, partsOf };
}

/** What `makeBuild` gives back. */
export type Build = ReturnType<typeof makeBuild>;
