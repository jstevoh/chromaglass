/**
 * The plate's half of a look faded in by hand, as the page moves it (PLAN
 * 10-go-t): what the `handBlend` act does between solver steps. The dye itself
 * is moved by the step (`frame/stepHandFade.ts`).
 *
 * A timed Go adopts the new look's palette at its first instant and never goes
 * back. A bar can, so the palette is changed when the bar crosses the middle
 * (what is poured next is the nearer look's) and the old one is kept whole in
 * `HandFade.old` and put back if the hand comes back over it. Kept rather than
 * adopted again from its id: the plate may hold a style, a liquid or a picked
 * dye that its look's tables do not, and a look with no palette of its own
 * would pick a new one at random each time the bar crossed.
 */
import type { LookPhase } from '../sim/frameTypes';
import type { HandBlend, HandSide } from '../lib/handFade';
import { showNow } from '../lib/showClock';
import type { Build } from './build';
import type { EngineState } from './state';

/** What a look put in the plate's hands: everything `adoptPreset` changes. */
interface HandPalette {
  id: string; contract: number[] | null; harmony: number[]; styles: string[]; liquids: string[];
  areas: EngineState['areasRef']['current']; melody: EngineState['melodyLineRef']['current'];
}

/** A look in a hand: see `state.ts`, `handFadeRef`. */
export interface HandFade {
  /** Where the page has the bar, and where the dye has got to on its way there. */
  goal: number; at: number;
  side: 0 | 1;
  /** The side whose liquids and ferrofluid are on the glass: the step changes them over. */
  laid: 0 | 1;
  /** How much of the front plate's dye is the new look's, and of the second plate's. Nothing until the bar is far enough in. */
  share: number; rear: number;
  last: number;
  /** The bar is at an end for good: finish the dye and let go. */
  done: boolean;
  from: LookPhase; to: HandSide;
  old: HandPalette;
  new: HandPalette;
  /** Each side's picture, captured the first time it is wanted. */
  seeds: [Float32Array[] | null, Float32Array[] | null];
  /** How many plates the bar moves: all, or the front alone while the back has a look of its own. Settled on its first step. */
  plates: number | null;
  /** Pours of the new palette given since the bar was last at the bottom. */
  poured: number;
}

/** What is in the plate's hands now. */
const paletteNow = (s: EngineState): HandPalette => ({
  id: s.livePresetRef.current, contract: s.presetContractRef.current, harmony: s.harmonyRef.current.slice(),
  styles: s.injectStyleRef.current, liquids: s.plateLiquidsRef.current, areas: s.areasRef.current, melody: s.melodyLineRef.current,
});

function putBack(s: EngineState, p: HandPalette): void {
  s.livePresetRef.current = p.id;
  s.presetContractRef.current = p.contract;
  s.harmonyRef.current = s.harmonyLockRef.current ?? p.harmony.slice();
  s.injectStyleRef.current = p.styles;
  s.plateLiquidsRef.current = p.liquids;
  s.areasRef.current = p.areas;
  s.melodyLineRef.current = p.melody;
  s.areaBottlesRef.current = true;
  s.journeyRef.current = { lead: 0, lastAt: -1 };
}

export function makeHandBlend(
  state: EngineState, build: Build, journeyOn: () => boolean,
  adopt: (id: string, extras?: HandSide['extras']) => void,
): (b: HandBlend | null) => void {
  const { handFadeRef, handoffRef, livePresetRef } = state;
  return (b) => {
    if (!b) { handFadeRef.current = null; return; }
    if (b.start) {
      // A Go or a recolour still running hands the dye to the bar where it stands.
      handoffRef.current = null;
      handFadeRef.current = null;
      const old = paletteNow(state);
      const { from, to } = b.start;
      /*
        The new look is adopted here and the old one put straight back. A
        look's seed is laid from what adopting registers under its id (a saved
        look's own dyes, its hand-picked parts), and the seed goes up from a
        tenth of the way, before the palette changes hands at the middle.
      */
      adopt(to.id, to.extras);
      build.retake(livePresetRef.current, build.partsOf(to.phase), journeyOn());
      const coming = paletteNow(state);
      putBack(state, old);
      handFadeRef.current = {
        goal: 0, at: 0, side: 0, laid: 0, share: 0, rear: 0, last: showNow(), done: false,
        from, to, old, new: coming, seeds: [null, null], plates: null, poured: 0,
      };
    }
    const h = handFadeRef.current;
    if (!h) return;
    h.goal = Math.min(1, Math.max(0, b.at));
    if (b.side !== h.side) {
      h.side = b.side;
      putBack(state, b.side === 1 ? h.new : h.old);
    }
    if (b.done) h.done = true;
  };
}

/**
 * Whether adopting `id` is the bar's own look arriving: the page adopts it for
 * good when the bar reaches the top, and its palette has been on since the
 * middle. Adopting it over again would pick new dyes at random for a look with
 * none of its own, and drop a palette chosen by hand on the way up.
 */
export const handHas = (state: EngineState, id: string): boolean =>
  state.handFadeRef.current?.side === 1 && state.handFadeRef.current.to.id === id && state.livePresetRef.current === id;
