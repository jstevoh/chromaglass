import { type RefObject, type Dispatch, type SetStateAction } from 'react';
import { luckyLook } from '../lib/lucky';
import { mashLooks, mashSaid, rollColours, rollMash, type RollKind } from '../lib/mashup';
import { lookPhase } from '../lib/lookBuild';
import { targetLook } from '../lib/lookFade';
import { lookPartsShown } from '../lib/lookParts';
import { keepWall } from '../lib/projectorBank';
import { isNatural, isClearLiquid } from '../lib/liquidColour';
import { stream } from '../lib/rng';
import { canUseMoirePack } from '../lib/tierGates';
import type { VisualizerSettings, LiquidType } from '../types';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import { callOffGo } from '../lib/goWait';
import { detectActivePreset, randomLook } from './shared';

/**
 * Lucky: a whole new look from the bottles on the shelf. It replaces every
 * setting from one click; the 8 s Undo toast puts the plate and settings back
 * if it was pressed by mistake (PLAN 49a).
 */
interface LuckyDeps {
  settings: VisualizerSettings;
  liquidTypes: LiquidType[];
  previousLook: RefObject<{ id: string | null; settings: VisualizerSettings; } | null>;
  pinnedPresetId: string | null;
  settingsRef: RefObject<VisualizerSettings>;
  lookTakesLevels: () => void;
  setPinnedPresetId: Dispatch<SetStateAction<string | null>>;
  visualizerRef: RefObject<LiquidVisualizerHandle | null>;
  setSeedCount: Dispatch<SetStateAction<number>>;
  fadeSettingsTo: (to: VisualizerSettings, seconds: number, back?: boolean, hold?: readonly string[], swapsRing?: boolean) => void;
  fadeSeconds: number;
  backFollowsFront: () => void;
  /** The palette the operator locked, or null: a lock keeps the colours out of a mash and refuses a colour re-roll. */
  paletteLock: number | null;
}

/**
 * What a roll is about to do, for the Undo toast to wrap (usePlateUndo): its
 * title, what it took, and the change itself. No `run` means nothing to undo:
 * the roll only has something to say (a locked palette).
 */
export interface RollPlan { title: string; meta?: string; run?: () => void }

export function useLucky({
  settings, liquidTypes, previousLook, pinnedPresetId, settingsRef, lookTakesLevels,
  setPinnedPresetId, visualizerRef, setSeedCount, fadeSettingsTo, fadeSeconds, backFollowsFront, paletteLock,
}: LuckyDeps) {
  // The room's light from the bottles' colours, but not a clear bottle's white (lib/liquidColour.ts): seven of them would make most rolls white.
  const shelfColours = () => liquidTypes.filter(t => !(isNatural(t) && isClearLiquid(t))).map(t => t.color);
  // The look on the plate: the one pinned, or the built-in its settings still are. Null for a plate that was rolled or built by hand.
  const lookNow = (now: VisualizerSettings) => pinnedPresetId ?? detectActivePreset(now);
  // A mash and a colour re-roll share one stream of their own, so neither moves Randomise's rolls.
  const rand = () => stream('show.mash').float();

  const triggerLucky = () => {
    const next = luckyLook(settings, shelfColours(), undefined, canUseMoirePack());
    previousLook.current = { id: pinnedPresetId, settings: settingsRef.current };
    // A look coming in, like a Go's: a take on the gel or the lumia stops,
    // and a Go still waiting for the bar is called off (lib/goWait.ts).
    callOffGo();
    lookTakesLevels();
    // Fade through useLookFades and release any back plate look before seeding
    // so plate 1 fades into the rolled look and pours its new dyes, never the
    // old back look's (PLAN 16a-stacks-d). No handoff/ringDip: Lucky keeps the
    // straight line of unattended changes (scripts/rowfade.mjs).
    backFollowsFront();
    fadeSettingsTo(next, fadeSeconds);
    setPinnedPresetId(null);
    // Randomize inject style for the evolve: Lucky's own stream, like its roll.
    const allStyles = ['drop', 'spray', 'splatter', 'pour', 'streak'];
    const s1 = stream('show.lucky').pick(allStyles);
    const s2 = stream('show.lucky').pick(allStyles);
    visualizerRef.current?.setInjectStyle([s1, s2]);
    setSeedCount(prev => prev + 1);
  };

  /*
    Mash-up (PLAN 10-mash): parts of another look, taken whole, onto this plate
    (lib/mashup.ts says which settings travel together and why). It goes in as
    a Go does (useLookFades' sendLook), not as Randomise does, because the
    liquid on the glass is kept and has to become the new one: where the dish
    is the other look's, the plate is adopted by that look first, so its pours,
    liquids and areas are what is poured from here, and the handover then turns
    the dyes across the fade instead of leaving the old ones to evaporate under
    the new. The wall stays as the operator built it (keepWall), and so does
    the stack, which lib/mashup never moves. A Go still waiting for the bar is
    called off, as Randomise calls it off: it would land on top of the mix.
  */
  const mashPlan = (): RollPlan => {
    const now = settingsRef.current;
    const lookId = lookNow(now);
    const partner = randomLook(lookId, rand);
    if (!partner) return { title: 'No other look to mash with' };
    const take = rollMash(rand, { locked: paletteLock != null, dyesKnown: lookPartsShown(lookId, now).dyes.length > 0 });
    const mash = mashLooks({ id: lookId, settings: now }, { id: partner.id, settings: targetLook(now, partner.settings) }, take);
    const target = keepWall(mash.settings, now);
    return {
      title: `Mashed with “${partner.name}”`,
      meta: mashSaid(mash.take),
      run: () => {
        previousLook.current = { id: pinnedPresetId, settings: now };
        callOffGo();
        lookTakesLevels();
        if (mash.dishId && mash.dishId !== lookId) visualizerRef.current?.adoptPreset(mash.dishId);
        // Pinned to the dish's look: the mix matches no look's settings any more, and unpinned the sheet would show no parts at all.
        setPinnedPresetId(mash.dishId);
        visualizerRef.current?.handoff(Math.max(1, fadeSeconds), lookPhase(target));
        fadeSettingsTo(target, fadeSeconds, false, [], true);
      },
    };
  };

  /*
    Colours alone: new dyes, new papers and the room's light, and not one
    setting of the liquid, its motion or its light (scripts/mashup.mjs holds
    that). Handed over like a Go's colours, so the dyes already dissolved turn
    to the new ones across the fade. A locked palette is the operator's word
    on colour: it is said, and nothing is rolled.
  */
  const coloursPlan = (): RollPlan => {
    if (paletteLock != null) return { title: 'Palette is locked', meta: 'Unlock it to re-roll the colours' };
    const now = settingsRef.current;
    const lookId = lookNow(now);
    const rolled = rollColours(lookPartsShown(lookId, now).dyes, rand, shelfColours());
    const target = { ...now, ...rolled.patch };
    return {
      title: 'Colours re-rolled',
      meta: rolled.name,
      run: () => {
        previousLook.current = { id: pinnedPresetId, settings: now };
        callOffGo();
        setPinnedPresetId(lookId);
        visualizerRef.current?.handoff(Math.max(1, fadeSeconds), lookPhase(target));
        fadeSettingsTo(target, fadeSeconds, false, [], true);
      },
    };
  };

  /** One roll, by kind: everything (Randomise), parts of another look, or the colours alone. */
  const roll = (kind?: RollKind): RollPlan =>
    kind === 'mash' ? mashPlan() : kind === 'colours' ? coloursPlan() : { title: 'Look randomised', run: triggerLucky };

  return { roll };
}
