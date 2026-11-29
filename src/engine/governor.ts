/**
 * The governor's feed: the quality ladder for what the canvas is drawn for,
 * and the governor rebuilt on it when its rungs change (PLAN 50c, 19ai-10: the
 * frame loop's fourth piece out of React; PLAN 14c for the ladder itself).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` (the block that began "The governor, on
 * the ladder" and ran to the end of `govern`). The refs it read as the
 * effect's closure it now reads from `refs`, destructured under the same
 * names, and `govern` comes back under its own name, bound at the block's old
 * place (after the guards, before `startWith`), so the three places that call
 * it (the guards' forwarding arrow, `reladderRef` and `startWith`) did not
 * change. The guards are built a few lines above and take
 * `govern` as a function that calls it, so that arrow reaches this const once
 * the effect has run past here, as it reached the old one.
 *
 * `ladderKey` moved with it and is nobody else's: grepped, only `govern`
 * read or wrote it. `tier` is the effect's `const` (`detectTier()`, set once
 * before anything here runs), so it comes in as the value it is.
 *
 * `startWith` stayed in the effect: its first line assigns the effect's
 * `renderer`, a GPU object's `let`, which waits for 50c-6 to give that state
 * its home (src/engine/README.md, "How a piece moves"). `reladderRef`'s
 * assignment stayed beside it: it reads `renderer` and `cancelled`, and it is
 * the component's hook for a stage that comes and goes, not the feed.
 *
 * Frame-path cost: none. `govern` runs when the renderer starts, when a stage
 * comes or goes, and when the guards cap the grid; never in a frame. The refs
 * are built once per effect run.
 */
import type { Box } from './types';
import type { PlateRenderer } from '../sim/frameTypes';
import { QualityGovernor } from '../lib/governor';
import { effectiveLadderTier, qualityLadder, type PlatformTier } from '../lib/platform';
import { PINNED_RUNG } from '../sim/stepping';

/** The boxes the feed reads and writes, each the component's ref of the same name, and the effect's tier. */
export interface GovernorRefs {
  governorRef: Box<QualityGovernor | null>;
  stageRef: Box<{ width: number; height: number } | null>;
  gridCapRef: Box<number>;
  /** The effect's `const tier = detectTier()`. */
  tier: PlatformTier;
}

export interface GovernorFeed {
  /** Give the governor the ladder for the canvas's target; `fresh` when the renderer has just started. */
  govern: (r: PlateRenderer, fresh: boolean) => void;
}

export function makeGovernor(refs: GovernorRefs): GovernorFeed {
  const { governorRef, stageRef, gridCapRef, tier } = refs;

  /*
    The governor, on the ladder for what the canvas is drawn for: the
    laptop's screen, or a projector's own pixels when one is attached
    (PLAN.md §14c, `stageLadder` in lib/platform.ts).

    A stage comes and goes during a show, so this runs again when it does
    (`setStage`), and not only when the renderer starts. It used to run
    only here, which was harmless while a stage's rungs were the laptop's
    rungs anyway. Now they are not: a governor left holding the laptop's
    ladder under a stage would read its rungs as shares of the projector.
    The wall window announces its size on every resize and fullscreen
    change, and most of those change nothing the ladder depends on, so a
    new governor is built only when the rungs differ: a new one starts its
    settling period again and forgets a step rate it had given up.

    And when the rungs do differ but the one it is on is still among them,
    it stays on it. A wall window dragged across 1920×1200, or opened on a
    Retina screen and then fullscreened on the projector, gains or loses
    the 1024² rung and nothing else; opening the new ladder at its start
    would drop a plate that had climbed to 768² back to 512² and rebuild
    the solver mid-show (the pre-push review). Attaching or detaching a
    wall changes every rung, so those still open at the start.
  */
  let ladderKey = '';
  const govern = (r: PlateRenderer, fresh: boolean) => {
    const ladderTier = effectiveLadderTier(tier);
    const ladder = qualityLadder(ladderTier, r.info.gpuClass, stageRef.current, gridCapRef.current);
    const key = ladder.rungs.map((x) => `${x.grid}@${x.dpr}`).join(' ');
    if (!fresh && key === ladderKey && governorRef.current) return;
    ladderKey = key;
    const was = fresh ? null : governorRef.current?.rung;
    const keep = was ? ladder.rungs.findIndex((x) => x.grid === was.grid && x.dpr === was.dpr) : -1;
    governorRef.current = QualityGovernor.carry(fresh ? null : governorRef.current, ladder.rungs, PINNED_RUNG ?? (keep >= 0 ? keep : ladder.start), performance.now() * 0.001, PINNED_RUNG !== null);
    // Below whatever ran out of memory before.
    const g = governorRef.current;
    while (g.rung.grid > gridCapRef.current && g.failRung(performance.now() * 0.001)) { /* down a rung */ }
  };

  return { govern };
}
