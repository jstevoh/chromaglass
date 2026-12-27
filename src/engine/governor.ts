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
import { makeWallShare } from './wallShare';

const STEP_MEMO_KEY = 'chromaglass-governor-steps';
const MAX_MEMO_ENTRIES = 64;

interface StoredMemoEntry {
  stepAt: Record<number, number>;
  leftAt: Record<number, number>;
  /** The rung the plate last held (`StepMemo.held`): the one the next launch opens on. Absent in entries written before it. */
  held?: { grid: number; dpr: number };
  /** The step rate (steps a second) `stepAt` was measured in (`StepMemo.rate`). Absent in entries written before it, read as sixty's (53-2b-4). */
  rate?: number;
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
  const memo: StepMemo = entry.held ? { stepAt: entry.stepAt, leftAt: entry.leftAt, held: entry.held } : { stepAt: entry.stepAt, leftAt: entry.leftAt };
  if (typeof entry.rate === 'number' && Number.isFinite(entry.rate) && entry.rate > 0) memo.rate = entry.rate;
  return memo;
}

function saveStepMemo(gpu: string, look: string, memo: StepMemo): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const store = readMemoStore();
    const entry: StoredMemoEntry = { stepAt: memo.stepAt, leftAt: memo.leftAt, at: Date.now() };
    if (memo.held) entry.held = memo.held;
    if (typeof memo.rate === 'number' && Number.isFinite(memo.rate) && memo.rate > 0) entry.rate = memo.rate;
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
    the solver mid-show (the pre-push review).

    Attaching or detaching a wall changes every rung, and those used to
    open at the start, or on a rung that happened to be spelled the same.
    On the owner's laptop with a 4K projector that read as a fault (PLAN
    13-native-1h-2m, 2026-12-24): the wall closed, and the laptop's plate
    stood at half its size, 663x342 of 1326x684, at 4 s and still at 24 s,
    and was whole again only by 44 s. The laptop's ladder at two pixels a
    point is 768²@2 512²@2 512²@1 … and opens on 512²@1, a quarter of its
    pixels, because a launch does not yet know what the GPU can carry. The
    plate had long since climbed to 512²@2 before the wall came up. The
    wall's ladder has no rung spelled 512²@2, so coming back found nothing
    to keep and opened the laptop as a launch does: on its start, with the
    whole settling period and a climb ahead of it, on a GPU it had already
    proven a minute earlier. `npm run rungsreturn` reproduces it on the
    model (left on 512²@2, back on 512²@1).

    So each ladder remembers the rung it was left on, and when a stage
    comes or goes the ladder that returns opens there, in the same call.
    The memory is used only across that boundary, where the rungs mean
    different pixels and a same-spelled rung is a coincidence: between two
    sizes of one wall the rule above still holds, since there the rung the
    governor stands on is the fresher fact (it may have fallen since). It
    is keyed by the ladder's own spelling, so a wall of another size, or a
    grid cap that has taken a rung away, finds no memory and opens as
    before; and a renderer started fresh clears it, because that may be
    another GPU and its launch decides. The rung remembered is one this
    GPU held on this ladder, so no price is being guessed: if the plate
    has grown heavier since, the governor steps down from there by its
    ordinary rule, as it would have had the wall never come up.

    What this does not cover: a launch with the wall already up has no
    laptop rung to return to, so closing that wall opens the laptop as a
    launch would (the check holds that as it is, so a change shows). And
    it does not explain why the climb took over twenty seconds on the Mac
    where the model takes about ten; that is a reading for the Mac
    (docs/plan/needs/13-native-1h-2n-mbp.md).

    One wall to another of a different size has a rule before "keep the
    rung": the same rung is a share of fewer pixels there, and a plate that
    had fallen to half of a 4K wall was drawn at a quarter of its pixels
    when the projector changed to 1920x1080 (PLAN 13-native-1h-2o).
    `wallShare.ts` says which rung keeps the pixels, and why. It is asked
    before the early return, because two walls can differ in pixels and
    share a ladder: 4K and 2560x1440 are both too large for the 1024² rung,
    so their rungs are spelled alike and nothing here would have run.
  */
  let ladderKey = '';
  let ladderStaged = false;
  const leftOn = new Map<string, { grid: number; dpr: number }>();
  const wallShare = makeWallShare();
  let currentGpu = '';
  let currentLook = livePresetRef?.current || 'classic';
  let launchedAt = -Infinity;
  const govern = (r: PlateRenderer, fresh: boolean) => {
    currentGpu = r.info.renderer || r.info.gpuClass;
    currentLook = livePresetRef?.current || 'classic';
    const ladderTier = effectiveLadderTier(tier);
    const ladder = qualityLadder(ladderTier, r.info.gpuClass, stageRef.current, gridCapRef.current);
    const key = ladder.rungs.map((x) => `${x.grid}@${x.dpr}`).join(' ');
    const now = performance.now() * 0.001;
    const was = fresh ? null : governorRef.current?.rung;
    const at = (rung: { grid: number; dpr: number } | null | undefined) =>
      rung ? ladder.rungs.findIndex((x) => x.grid === rung.grid && x.dpr === rung.dpr) : -1;
    const keep = at(was);
    const fitted = PINNED_RUNG === null ? wallShare.open(stageRef.current, ladder.rungs, was, now) : -1;
    if (was && key === ladderKey && (fitted < 0 || fitted === keep)) {
      wallShare.settled(stageRef.current, was, now);
      return;
    }
    const staged = stageRef.current !== null;
    if (fresh) leftOn.clear();
    else if (was && ladderKey) leftOn.set(ladderKey, { grid: was.grid, dpr: was.dpr });
    const back = at(was && staged !== ladderStaged ? leftOn.get(key) : null);
    ladderKey = key;
    ladderStaged = staged;
    const g = QualityGovernor.carry(fresh ? null : governorRef.current, ladder.rungs, PINNED_RUNG ?? (back >= 0 ? back : fitted >= 0 ? fitted : keep >= 0 ? keep : ladder.start), now, PINNED_RUNG !== null);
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
    wallShare.settled(stageRef.current, g.rung, now);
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
