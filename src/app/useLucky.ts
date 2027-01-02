import { type RefObject, type Dispatch, type SetStateAction } from 'react';
import { luckyLook } from '../lib/lucky';
import { isNatural, isClearLiquid } from '../lib/liquidColour';
import { stream } from '../lib/rng';
import { canUseMoirePack } from '../lib/tierGates';
import type { VisualizerSettings, LiquidType } from '../types';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import { callOffGo } from '../lib/goWait';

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
}

export function useLucky({
  settings, liquidTypes, previousLook, pinnedPresetId, settingsRef, lookTakesLevels,
  setPinnedPresetId, visualizerRef, setSeedCount, fadeSettingsTo, fadeSeconds, backFollowsFront,
}: LuckyDeps) {
  const triggerLucky = () => {
    // The room's light from the bottles' colours, but not a clear bottle's white (lib/liquidColour.ts): seven of them would make most rolls white.
    const next = luckyLook(settings, liquidTypes.filter(t => !(isNatural(t) && isClearLiquid(t))).map(t => t.color), undefined, canUseMoirePack());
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

  return {
    triggerLucky,
  };
}
