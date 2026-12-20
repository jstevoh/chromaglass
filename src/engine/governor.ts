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
import { QualityGovernor, type StepMemo } from '../lib/governor';
import { SOLVER_BUILD } from '../lib/appVersion';
import { effectiveLadderTier, qualityLadder, type PlatformTier } from '../lib/platform';
import { PINNED_RUNG } from '../sim/stepping';

const STEP_MEMO_KEY = 'chromaglass-governor-steps';
const MAX_MEMO_ENTRIES = 64;

interface StoredMemoEntry {
  stepAt: Record<number, number>;
  leftAt: Record<number, number>;
  /** The rung the plate last held (`StepMemo.held`): the one the next launch opens on. Absent in entries written before it. */
  held?: { grid: number; dpr: number };
  at: number;
}

/*
  How long after a launch a look arriving still opens on its held rung
  (PLAN 47p-7c-2s). The renderer can come up before the saved look is
  applied, so the first `govern` may read the memo of a look that is
  about to be replaced; the look that arrives a moment later is the one
  the launch is for. Ten seconds is about the earliest a governor could
  have climbed by itself (`UP_AFTER_S` of fast frames after its settling),
  and `openOnHeld` declines anyway once it has moved. After that a look
  change only swaps the memory: the plate is mid-show, and a new grid is
  a rebuild the climb will make, or not, on what it measures.
*/
const LOOK_AT_LAUNCH_S = 10;

interface StoredStepMemos {
  build: string;
  entries: Record<string, StoredMemoEntry>;
}

const memoKey = (gpu: string, look: string) => `${gpu}\0${look}`;

function readMemoStore(): StoredStepMemos {
  const empty: StoredStepMemos = { build: SOLVER_BUILD, entries: {} };
  if (typeof localStorage === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(STEP_MEMO_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<StoredStepMemos>;
    if (!parsed || typeof parsed !== 'object' || parsed.build !== SOLVER_BUILD || !parsed.entries || typeof parsed.entries !== 'object') {
      // Solver build changed (or schema mismatch): drop stale measurements so the new solver measures once.
      localStorage.removeItem(STEP_MEMO_KEY);
      return empty;
    }
    return { build: SOLVER_BUILD, entries: { ...parsed.entries } };
  } catch {
    return empty;
  }
}

function readStepMemo(gpu: string, look: string): StepMemo | null {
  const entry = readMemoStore().entries[memoKey(gpu, look)];
  if (!entry) return null;
  return entry.held ? { stepAt: entry.stepAt, leftAt: entry.leftAt, held: entry.held } : { stepAt: entry.stepAt, leftAt: entry.leftAt };
}

function saveStepMemo(gpu: string, look: string, memo: StepMemo): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const store = readMemoStore();
    const entry: StoredMemoEntry = { stepAt: memo.stepAt, leftAt: memo.leftAt, at: Date.now() };
    if (memo.held) entry.held = memo.held;
    store.entries[memoKey(gpu, look)] = entry;
    const keys = Object.keys(store.entries);
    if (keys.length > MAX_MEMO_ENTRIES) {
      keys.sort((a, b) => (store.entries[a]?.at ?? 0) - (store.entries[b]?.at ?? 0));
      for (const old of keys.slice(0, keys.length - MAX_MEMO_ENTRIES)) delete store.entries[old];
    }
    localStorage.setItem(STEP_MEMO_KEY, JSON.stringify(store));
  } catch {
    // Private browsing / quota errors leave in-memory measurements untouched.
  }
}

/** The boxes the feed reads and writes, each the component's ref of the same name, and the effect's tier. */
export interface GovernorRefs {
  governorRef: Box<QualityGovernor | null>;
  stageRef: Box<{ width: number; height: number } | null>;
  gridCapRef: Box<number>;
  /** The effect's `const tier = detectTier()`. */
  tier: PlatformTier;
  /** The look currently on the plate (`livePresetRef`), for per-look step memory (PLAN 47p-7c-2s). */
  livePresetRef?: Box<string>;
  /** Non-null while a look crossfade is handing over, so transition frames do not wipe the incoming look's memo. */
  handoffRef?: Box<unknown>;
}

export interface GovernorFeed {
  /** Give the governor the ladder for the canvas's target; `fresh` when the renderer has just started. */
  govern: (r: PlateRenderer, fresh: boolean) => void;
  /** Keep the governor's step memory matched to the live look and crossfade state; zero allocations on steady frames. */
  syncLook: () => void;
}

export function makeGovernor(refs: GovernorRefs): GovernorFeed {
  const { governorRef, stageRef, gridCapRef, tier, livePresetRef, handoffRef } = refs;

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
  let currentGpu = '';
  let currentLook = livePresetRef?.current || 'classic';
  let launchedAt = -Infinity;
  const govern = (r: PlateRenderer, fresh: boolean) => {
    currentGpu = r.info.renderer || r.info.gpuClass;
    currentLook = livePresetRef?.current || 'classic';
    const ladderTier = effectiveLadderTier(tier);
    const ladder = qualityLadder(ladderTier, r.info.gpuClass, stageRef.current, gridCapRef.current);
    const key = ladder.rungs.map((x) => `${x.grid}@${x.dpr}`).join(' ');
    if (!fresh && key === ladderKey && governorRef.current) return;
    ladderKey = key;
    const was = fresh ? null : governorRef.current?.rung;
    const keep = was ? ladder.rungs.findIndex((x) => x.grid === was.grid && x.dpr === was.dpr) : -1;
    const g = QualityGovernor.carry(fresh ? null : governorRef.current, ladder.rungs, PINNED_RUNG ?? (keep >= 0 ? keep : ladder.start), performance.now() * 0.001, PINNED_RUNG !== null);
    governorRef.current = g;
    if (PINNED_RUNG === null && (fresh || !was)) {
      g.loadMemo(readStepMemo(currentGpu, currentLook));
      g.onMemo = (memo) => saveStepMemo(currentGpu, currentLook, memo);
      // Open on the rung this GPU and look last held, not the ladder's start and a ten-second climb (PLAN 47p-7c-2s).
      g.openOnHeld();
      launchedAt = performance.now() * 0.001;
    }
    // Below whatever ran out of memory before.
    while (g.rung.grid > gridCapRef.current && g.failRung(performance.now() * 0.001)) { /* down a rung */ }
  };

  const syncLook = () => {
    const g = governorRef.current;
    if (!g || PINNED_RUNG !== null) return;
    g.setHandover(Boolean(handoffRef?.current));
    const look = livePresetRef?.current || 'classic';
    if (look === currentLook) return;
    currentLook = look;
    g.loadMemo(currentGpu ? readStepMemo(currentGpu, look) : null);
    if (performance.now() * 0.001 - launchedAt < LOOK_AT_LAUNCH_S) g.openOnHeld();
  };

  return { govern, syncLook };
}
