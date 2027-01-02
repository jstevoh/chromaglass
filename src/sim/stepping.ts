/**
 * How the frame loop steps the solver, and the query-string switches that
 * pin it for a measurement: the step and its catch-up, the pinned rung, the
 * pinned step rate, the lockstep a cloud session reads frames in, and the
 * recovery limits.
 *
 * Moved out of `components/LiquidVisualizer.tsx` (PLAN 19ai-3) unchanged.
 * Each switch is read once, when this module loads, from the page's query
 * string and nothing else, as it was when it was read at the top of the
 * component's module; so is the `?asked` ledger below, which has to be on
 * before the first look asks for a pipeline.
 */
import { SimResolution } from '../types';
import { PipelineCache } from '../gpu/kit';
import { QualityGovernor } from '../lib/governor';
import type { GpuStepParams } from '../gpu/solverTypes';
import { BOIL_BUOY_PER_KG_M3, T_AMBIENT, waterDensity } from '../gpu/lampBoil';
import { DISH_GAP_METRES } from '../lib/turntable';
import { RhythmSheet, stampedVolume, kickRoom } from '../lib/sheet';
import { KICK_HOLD } from '../lib/squish';
import { stepsAsked } from '../lib/pinnedSteps';

/**
 * The largest grid a pinned `?sim=` may ask for.
 *
 * This used to clamp to the context's own texture limit, which is not a safety
 * limit — it is how big a texture the driver will *describe*, not how big a
 * one it can afford. On a machine reporting 8192, `?sim=8192` asks for a
 * gigabyte in a single RGBA32F buffer and more than a dozen of them, and the
 * GPU context is lost: the plate stops, the render loop stops publishing, and
 * everything reading the engine's state freezes on whatever it last said. It
 * takes a documented query parameter to get there, which makes it reachable
 * rather than theoretical.
 *
 * 1024 is one step past the top of the ladder, so there is still room to try a
 * grid finer than the app will choose for itself, and the footprint stays in
 * the low hundreds of megabytes rather than the low gigabytes.
 */
export const MAX_PINNED_GRID = 1024;

/**
 * `?stages` — have the solver time itself stage by stage from the first frame
 * (H0, docs/webgpu-plan.md).
 *
 * The same switch as `chromaglassDebug().webgpu.stageTimings(true)`, for a
 * measurement that wants the page to have been doing it all along rather than
 * from whenever a console line was typed. Diagnostic only: it is read from the
 * query string and nothing else, so no preset or saved look can reach it.
 */
export const STAGE_TIMINGS = (() => {
  try { return new URLSearchParams(window.location.search).has('stages'); } catch { return false; }
})();

/**
 * `?stages=kernels`: time every kernel inside each stage as well (PLAN 52-13a-8).
 *
 * The stage timer says "advect dye" is 57 % of a 768² step and cannot say
 * which of that stage's kernels the time is; this gives each kernel its own
 * pass, which is several hundred pass boundaries a step where `?stages` adds
 * forty, so it is a separate word and not what `?stages` means. Read once at
 * load like the flag above, because the solver sizes its timestamp queries
 * for it when it is built (`gpu/fluid/kernelPass.ts`).
 */
export const KERNEL_TIMINGS = (() => {
  try { return new URLSearchParams(window.location.search).get('stages') === 'kernels'; } catch { return false; }
})();

/**
 * `?debug`: the page is being looked at by someone measuring it. The
 * visualizer builds the GPU pass list for the Simulation readout only then
 * (PLAN.md 14ab-17), so the show never makes it. Read once, like `?stages`.
 */
export const DEBUG_PAGE = (() => {
  try { return new URLSearchParams(window.location.search).has('debug'); } catch { return false; }
})();

/**
 * `?prepare=0`: open the show without building its pipelines ahead
 * (`gpu/prepare.ts`), as it opened before, each one built on the frame that
 * first asks. `npm run startup` opens the show once this way as its control.
 * Diagnostic only, from the query string alone, like `?stages`.
 */
export const PREPARE_OFF = (() => {
  try { return new URLSearchParams(window.location.search).get('prepare') === '0'; } catch { return false; }
})();

/**
 * `?swap=0`: make a grid move as it was made before PLAN 47p-7c-2t, the old
 * solver let go and the new one built on the frame, with the move's pipelines
 * left to that frame (`gpu/fluid/move.ts`): `npm run gridmove`'s control.
 * `?swap=beside` turns off only the build beside (the move's pipelines still
 * built behind the show), the control for what the build beside takes away.
 * Diagnostic only, from the query string alone.
 */
export const SWAP_OFF: '' | 'all' | 'beside' = (() => {
  try {
    const v = new URLSearchParams(window.location.search).get('swap');
    return v === '0' ? 'all' : v === 'beside' ? 'beside' : '';
  } catch { return ''; }
})();

/**
 * `?asked`: write down every pipeline the show asks for from the moment it
 * loads (`PipelineLedger.asking`), so `npm run startup` can hold each look's
 * first steps against what was built before the look opened. From the start
 * of the page, because a harness setting it once the page is up is already
 * behind a look whose first step came first. Diagnostic only, like `?stages`.
 */
try {
  if (new URLSearchParams(window.location.search).has('asked')) PipelineCache.ledger().asking = new Map();
} catch { /* no window: nothing to write down */ }

/**
 * `?rung=N` — hold the governor on one rung of its ladder and measure it.
 *
 * A rung is a grid *and* a number of device pixels, and the two are paid for
 * in different places: the grid by the solver, the pixels by everything that
 * draws. `?sim=` could only ever pin the first, because pinning the grid
 * turns the governor off and an ungoverned frame renders at one device pixel
 * whatever the rung says — so the pixels, which is the half the ladder turns
 * out to be wrong about, could not be measured at all.
 *
 * Diagnostic only, read from the query string and nothing else.
 * `npm run ladder` walks it.
 */
export const PINNED_RUNG = (() => {
  try {
    const raw = new URLSearchParams(window.location.search).get('rung');
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  } catch { return null; }
})();

// Which grid the solver should run on. A pinned size is honoured up to the
// smaller of the cap above and the context's texture limit; 'auto' hands the
/** The post chain's level in the engine label, only when it has been spent (see QualityGovernor.postLevel). */
export function postLevelLabel(governor: QualityGovernor | null | undefined): string {
  const level = governor?.postLevel ?? 0;
  return level === 1 ? ' · effects ½' : level === 2 ? ' · effects off' : '';
}

/** The engine readout's label; with a stage it names the share as "of the wall" (PLAN 14c-readout). */
export function engineLabel({ grid, dpr, post, stage }: { grid: number; dpr: number; post?: string | QualityGovernor | null; stage: unknown }): string {
  const suffix = typeof post === 'string' ? post : postLevelLabel(post);
  return `WebGPU · ${grid}² · ${dpr.toFixed(1)}x${stage ? ' of the wall' : ''}${suffix}`;
}

/**
 * The stage draws the show (docs/webgpu-plan.md): there is one engine.
 */

// choice to the frame-time governor.
/**
 * How many times a lost device is asked for again before the screen says it is
 * gone (~2.5 min of backoff: 1, 2, 4, 8, 16, 30, 30, 30, 30 s = 151 s, or
 * 150 s when both devices died young and the 1 s ask was already spent).
 *
 * Chrome refuses an adapter for 120.2 s after two GPU process crashes close
 * together (measured 2026-12-25, PLAN 54r-4f). Eight tries ended at 121.0 s
 * (120.0 s after two young losses), dropping the show onto "The GPU stopped"
 * a fifth of a second before the GPU came back. A ninth 30 s ask clears the
 * refusal with ~30 s to spare while still reaching that page inside 200 s if
 * the GPU is gone for good.
 */
export const RECOVERY_TRIES = 9;

/** How long the recovery ladder waits after failed ask `tries` (0-indexed). */
export const recoveryWaitMs = (tries: number): number => Math.min(30_000, 1000 * 2 ** tries);

/**
 * Total wait left on the recovery ladder starting at ask `tries` (inclusive),
 * before the show stops retrying and puts up "The GPU stopped". Worked out from
 * `RECOVERY_TRIES` and `recoveryWaitMs` so widening the ladder (PLAN 54r-4f)
 * updates the countdown without a second copy of the list.
 */
export function recoveryRemainingMs(tries: number): number {
  let total = 0;
  for (let i = Math.max(0, tries); i < RECOVERY_TRIES; i++) total += recoveryWaitMs(i);
  return total;
}

/** Consecutive frames that throw before the stage is rebuilt (about 1.5 s at 60 fps). */
export const SELF_HEAL_FRAMES = 90;

/*
  A pressed look change hands over completely.

  Asked for: "as each preset (or user show) loads, the visuals should shift
  (over the specified time) completely to the new preset and not keep any
  aspects of the previous preset." It used to thin the old dye to 0.45 and
  pour the new palette on top, so every look carried the one before it. Now
  the old dye thins (to HANDOFF_KEEP) through the fade while the new look's
  own seed, worked out once, rises in place at the matching rate, on a plate
  cleared of the old chemistry; its phase and liquids arrive half way. The
  stage never sags darker than either end, and nothing flashes.
*/
/** How much of the old dye is left once the handover is done. */
export const HANDOFF_KEEP = 0.02;

/** How many pours of the new palette arrive through the fade, on top of its seed. */
export const HANDOFF_POURS = 4;

/** Whether Evolve pours whole-plate floods at the peak of a gust. Off: evolve is subtle. */
export const EVOLVE_FLOODS = false;

/** GPU errors within three seconds that mean the stage's objects have gone invalid, not a one-off. */
export const ERROR_STORM = 45;

/**
 * `auto` is the grid 'auto' stands for: the governor's rung of the moment
 * live, its opening rung for a song render (see `QualityGovernor.openingRung`).
 */
export const resolveSimResolution = (setting: SimResolution | undefined, governor: QualityGovernor, maxTexture: number, auto = governor.rung.grid): number => {
  const want = setting === undefined || setting === 'auto' ? auto : setting;
  // A pin is held to what this GPU can actually allocate, so an old saved
  // look or a hand-typed query cannot ask for a texture the device refuses.
  //
  // And to a multiple of 32 (H2c-10): the multigrid's coarse levels and the
  // chessboard pressure sweeps divide evenly by 32. Every rung on every ladder
  // is a multiple of 32 already; this is for `?sim=514`, `?sim=1000` and a
  // saved look that carries one.
  const cap = Math.floor(Math.min(maxTexture, MAX_PINNED_GRID) / 32) * 32;
  return Math.max(64, Math.min(Math.round(want / 32) * 32, cap));
};

// The solver advances at a fixed rate in wall-clock time rather than once per
// rendered frame, so the light show runs at the same speed on a 30 fps laptop,
// a 60 fps desktop and a 120 Hz display. A slow frame catches up by taking
// several steps, capped so a stall can't spiral into a burst of work.
export const SIM_STEP = 1 / 60;

/**
 * The most a solver step's `dt` may be (FluidSimulation's step): 0.05 a
 * sixtieth of a second, so 0.05 a step at sixty, half that at 120 (46e-4)
 * and twice it at thirty (46e-7e). Full Speed is then the same pace a second
 * at every step rate: Speed 0.25 and above runs at it, at 30, 60 and 120.
 *
 * Until 46e-7e thirty kept sixty's 0.05 a step (a share of a sixtieth never
 * above one, `fineShare`), on the reasoning that a step at thirty may not
 * carry twice as far as one at sixty however long it is. So a plate stepping
 * at thirty past Speed 0.125 ran at that ceiling, half as far a second as at
 * sixty, and dried at that pace (the evaporation follows `dt`): the Air,
 * which steps at thirty whenever the governor is under its band, slowed the
 * liquid exactly when a performer turned Speed up. Measured on the lab's
 * GPU solver (`npm run pushrate`, its line 5): one oil drop under a
 * held push went 0.50 as far in a second at thirty as at sixty, and 1.00
 * with this.
 *
 * Why twice is safe, and where it is not. The ceiling was a Courant bound,
 * and on a thin gap every carry is substepped to its fastest face (carryPlan,
 * CARRY_COURANT 0.4 of a cell a substep, up to `carrySubstepsAt` of them);
 * past that the step is capped, and since 53-2 the governor hears the cap
 * and steps the grid down rather than the rate (`npm run carrycap`). The
 * governor already prices thirty as twice sixty's cells a step, which was
 * true below Speed 0.125 and is now true above it. Off a thin gap
 * (WebGL, a look with Thin Gap off: none ships) the old plate advects
 * semi-Lagrangian, which a longer step does not unsettle, only blurs. And
 * below thirty (`?steps=20`, a diagnostic) it is held at thirty's,
 * `stepShare`'s own two.
 */
export const dtCeiling = (dtSeconds: number): number => 0.05 * stepShare(dtSeconds);

/**
 * A step's share of a sixtieth of a second, for what it lays and pushes: one
 * at sixty, a half at 120, two at thirty (PLAN 46e-7b).
 *
 * Everything a step does once that was tuned at sixty, a decay by a fixed
 * factor, a push of a fixed size, a dose of colour, is a sixtieth's worth.
 * Above sixty (46e-4, 46e-7) a step does its share of it, so 120 lays what
 * sixty does a second. Below sixty it was held at one, sixty's own step, on
 * the reasoning that a larger push a step is a stability question a smaller
 * one is not, so thirty laid half a second what sixty does: the Spray's,
 * Splatter's and Streak's throws, the Pour's push, a stream's colour and
 * heat, the dampings held as a sixtieth's, a press's count toward its rim,
 * the Speed Evolve sizes a drop by (twice, the other way). The Air steps at thirty
 * whenever the governor is under its band, so the same hand on the same look
 * poured half as hard there as on the MacBook Pro.
 *
 * Two sixtieths in one step is what sixty does in two: a factor squared, a
 * dose doubled, a hand's push doubled. A hand's push is laid before the step
 * (applyDeltas), so on a thin gap it is momentum the gap carries and lets go
 * of against the glass in real seconds: an impulse, and twice the impulse
 * in a step of twice the length is the same flow a second (the lab's GPU
 * solver: a held hand's flow at thirty 0.99 of sixty's, 0.50 before). What
 * the solver adds within a step it reads as a speed, so those are held at
 * every rate instead (perSecond says how that was measured). Held at two,
 * thirty's, below thirty: the governor never steps slower (STEP_RATES), and
 * `?steps=` below it is a crawl by hand, where six sixtieths' push in one
 * step would be a question nobody has asked.
 */
export const stepShare = (dtSeconds: number): number =>
  Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(2, dtSeconds / SIM_STEP) : 1;

/**
 * A chance a step, from the chance a sixtieth of a second it was tuned at
 * (PLAN 46e-7): the same events a second at any step rate.
 *
 * The frame loop's dice (Evolve's drop, breath, thinning and stroke, the
 * air a music drop lets go of) were each a chance a step, tuned at sixty,
 * so at 120 they came twice as often a second and at thirty half as often.
 * A step rolls once and makes one event at most, so the events a second are
 * the steps a second times the chance: `p` a sixtieth is 60p a second, and
 * a step of `dt` holds it at p × 60 dt. That is `p` itself at sixty
 * (returned as it is, so sixty rolls the same dice against the same odds,
 * byte for byte), half at 120, twice at thirty, and one at most.
 *
 * Not the Poisson form 1 − (1 − p)^(60 dt), which holds the chance of one
 * or more in a sixtieth rather than the count: with one event a step at
 * most, it gives 120 steps a second p(1 − p/4)·120 events a second against
 * sixty's 60p, 2 % more for Evolve's drop at full rate (`npm run toolrate`
 * read 1.020 with it). A chance a step is no stability question: it never
 * pushes harder, only more or less often.
 */
export function chanceIn(p: number, dtSeconds: number): number {
  const s = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds / SIM_STEP : 1;
  if (s === 1 || !(p > 0)) return p;
  return Math.min(1, p * s);
}

/**
 * Whether a hand held `clock` steps (0 on the step it landed) does its
 * once-every-`seconds` thing this step: on the first, then every `seconds`
 * at any step rate (PLAN 46e-7), as `ringDue` (sim/ringsLay.ts) does for the
 * Rings tool. At sixty with `seconds` k sixtieths it is `clock % k === 0`
 * exactly, which is what the dropper's `DROP_EVERY` and the gesture
 * readout's `% 4` were: steps, tuned at sixty, so twice as often at 120.
 * The steps between two is rounded to a millionth, so that a sixth of a
 * second over a 120th, which floating point makes 20.000000000000004, is 20
 * and the twentieth step is not missed.
 */
export function everyDue(clock: number, seconds: number, stepSeconds: number): boolean {
  return clock <= 0 || dueCount(clock, seconds, stepSeconds) > 0;
}

/**
 * How many times a once-every-`seconds` thing falls due on step `clock` of a
 * hand held (PLAN 46e-7b): `everyDue`'s count. One or none at sixty and above,
 * as everyDue; at thirty a throw of a sixtieth is due twice a step, so the
 * Spray, Splatter and Streak throw two sixtieths' drops in one step, as
 * sixty throws them in two. The first step counts back over the one before
 * the press, so it throws as many as every other step does.
 */
export function dueCount(clock: number, seconds: number, stepSeconds: number): number {
  const every = Math.round((seconds / Math.max(1e-6, stepSeconds)) * 1e6) / 1e6;
  return Math.floor(Math.max(0, clock) / every) - Math.floor((Math.max(0, clock) - 1) / every);
}

/**
 * The solver's `dt` as a share of the most a step at sixty may take (0.05),
 * the step's length taken out: 1 at full Speed's ceiling, whatever the step
 * rate (PLAN 46e-7).
 *
 * Evolve's drop and the chemistry's deposit size themselves by `dt / 0.05`,
 * which was the look's Speed when every step was a sixtieth. But `dt`
 * follows the step (`dt = Speed × 0.2 × dt/SIM_STEP`, its ceiling
 * 0.05 × stepShare), so at 120 the same Speed read half: an Evolve drop,
 * rolled per second now, was half the dye at 120, and the chemistry's
 * deposit, already a frame's sixtieths, was halved again. Over the step's
 * own share it is Speed's again. At thirty it read twice the Speed, and
 * since 46e-7 rolls Evolve's dice twice as often a step there, a fast look's
 * drop was twice the dye a second (Acid Trip 0.27 against sixty's 0.13):
 * over `stepShare` (46e-7b) it is Speed's at thirty too.
 */
export const speedShare = (dt: number, dtSeconds: number): number => dt / (0.05 * stepShare(dtSeconds));

/** The chemistry's deposit on a seeded reef, by Speed and the room the dye has left (the frame loop's `chemDt`, 46e-7: `speedShare`, not the step's `dt`). */
export const chemDtOf = (seededReef: boolean, lead: { dt: number; dtSeconds: number }, room: number): number =>
  seededReef ? Math.min(1, Math.max(0.05, speedShare(lead.dt, lead.dtSeconds))) * room : 1;

/**
 * The step's parameters held per second, in place: no new object in the
 * step. The read of every per-step constant (46e-4, in the plan) found these
 * in what `deriveStep` hands the GPU solver as it is:
 *
 *   - the old plate's velocity damping and the current's damping, factors a
 *     step: raised to the step's share of a sixtieth, so the momentum's
 *     memory is as long a second (a square root at 120, squared at thirty);
 *   - vorticity confinement, Vibration, Rain Drip and the old plate's
 *     Turbulence: each a velocity the step adds, which are left as they are
 *     at every rate, because the solver reads each as a speed and not as a
 *     push (46e-7b).
 *
 * The second was a push a step, times the share, until 46e-7b: half at 120
 * (46e-4, 46e-7) and, by the same rule, twice at thirty. Measured on the
 * real solver (`npm run pushrate`, the lab's GPU solver, two seconds of a
 * hand going round), it is the wrong rule on both plates, for two reasons
 * the solver's own comments give:
 *
 *   - on a thin gap, every look's plate, `hsPrep` (wgsl/thinGap.ts) reads
 *     what the step's forces add as the speed they drive the liquid to
 *     against the glass, and applies it as a force over the step's real
 *     seconds: the time is in it already. Vibration's flow at 120 was 0.49
 *     of sixty's, and doubled at thirty it was 2.03; held, 0.99 and 1.01;
 *   - on the old plate a velocity lasts the step it is laid in (`decayVel`
 *     clamps it, wgsl/thinGap.ts says why that went), so a push a step is a
 *     speed a step and the longer step at thirty carries it twice as far by
 *     itself: Vibration held reads 0.98 at 30 and 1.01 at 120, times the
 *     share 1.94 and 0.52. Rain Drip's heavy colour on a thin gap, the body
 *     forces' path: held 1.00 and 1.00, times the share 1.58 and 0.52.
 *
 * Confinement is the one that grows with itself, and the measure is less
 * clean (on a thin gap it adds 4% to a hand's flow at the dial's top): held,
 * 0.94 at thirty and 1.07 at 120; times the share, 1.00 and 0.72. Held, as
 * the others, it is never further than 6% out on a thin gap. What does take
 * the share is what a hand lays before the step (`stepShare`, in the
 * hands' step, engine/frame/stepHands.ts): that is momentum the thin gap
 * carries and lets go of in real seconds, an impulse, and a second of them
 * at thirty reads 0.99 of sixty's.
 *
 * Held, the drip's friction, `exp(-friction · dt)` with the friction read
 * off `drip`, is per second too: scaled with the share it had been the
 * share squared.
 *
 * `npm run halfstep` holds every look to it at 30, 60 and 120.
 */
export function perSecond(p: GpuStepParams, dtSeconds: number): GpuStepParams {
  const share = stepShare(dtSeconds);
  if (share === 1) return p;
  p.damping **= share;
  p.currentDamp **= share;
  return p;
}

/**
 * `?steps=N` — take N solver steps a second instead of sixty (H2b).
 *
 * How far the liquid travels in a second is `steps per second × dt`, and the
 * loop has always held the first at sixty and scaled the second with the
 * Speed control. So a plate at Speed 0.012 runs the same hundred-odd
 * dispatches a step, sixty times a second, as one at 0.3 — it just multiplies
 * a smaller number in. Slow costs exactly what fast costs.
 *
 * It need not. Hold `dt` and lower the rate instead and the liquid moves the
 * same distance for proportionally less work, and the solver is most of a
 * frame's GPU time. What it cannot do is go too far: below about thirty steps
 * a second a plate stops flowing and starts stepping, and a larger `dt` is a
 * larger displacement per step, which semi-Lagrangian advection survives but
 * does not render faithfully.
 *
 * The governor owns that choice now (`QualityGovernor.stepRate`): it lowers
 * the rate before it gives up a rung or an effect, because this is the only
 * thing it can spend that costs nothing to look at. `?steps=` overrides it,
 * which is how the line above was found in the first place and how it can be
 * found again on a machine that is not this one. `SIM_STEP` stays the rate
 * the show was written against, and the stretch is measured from it.
 */
export const PINNED_STEP_RATE = typeof window === 'undefined' ? null
  : stepsAsked(window.location.search) ?? (lockstepAsked(window.location.search) ? 1 / SIM_STEP : null);

/*
  Why `?lockstep=1` pins the rate at sixty too, when `?steps=` does not say
  otherwise (2026-12-22).

  Lockstep promises that a frame is one solver step, whatever the wall clock
  says, so that two runs of the same page take the same steps and come out
  the same. It kept the first half: each frame's elapsed time became the
  step's, `1 / stepRate`. But the step rate itself was still the governor's,
  and the governor lowers it when frames are slow, which on a cloud session's
  software Vulkan (and on a Mac running five checks at once) they always are,
  each run by its own luck of timing. So a lockstep run's seconds were the
  wall clock's after all, one step removed: `npm run enginehop`'s two bare
  runs, which must agree for its finger line to mean anything, read 0.0236
  and 0.0246 of plate time after the same eighteen frames and seventeen
  steps, at 55.7 and 55.2 steps a second, and their frames stood 1.035 levels
  apart where the bar allows 0.1. Measured on Mesa's lavapipe: two bare runs
  differed in about one run in four (0, 0, 0 and 755 texels; with the sparse
  stencil change of 2026-12-21 reverted, 0, 0, 757 and 0, so not that change).
  It went red on the Mac the morning after a deploy that loaded every shard.

  `npm run enginehelper` had met the same thing (PLAN 13-native-6b-16/18) and
  asked for `steps=60` in its own address. Doing it here instead keeps the
  promise for every harness that asks for lockstep, the ones written after it
  as well as before: the governor's rate is a wall-clock reading, and a
  lockstep frame takes no wall-clock reading. Sixty is the show's own rate
  (`SIM_STEP`) and the Mac's at its screen's rate, so it is the pace the
  checks' bars were set on, not a slower or faster one. No show sends the
  flag; the Mac's own helper checks do, on Metal, where enginehelper's note
  found the pace already sixty, so their bars stand on the pace they were
  set on.
*/
function lockstepAsked(search: string): boolean {
  return new URLSearchParams(search).get('lockstep') === '1';
}

// `?warp=N` (diagnostic) lifts the catch-up cap so a slow renderer can still
// take many solver steps per frame: the sim never runs ahead of wall-clock,
// it just stops falling behind. Used to capture developed frames on machines
// that render at a few fps.
export const SIM_MAX_CATCHUP = (() => {
  if (typeof window === 'undefined') return 4;
  const warp = Number(new URLSearchParams(window.location.search).get('warp'));
  return Number.isFinite(warp) && warp >= 1 ? Math.min(240, Math.round(warp)) : 4;
})();

/*
  `?lockstep=1` (diagnostic, the checks' software runs only): a frame is one
  solver step long, whatever the wall clock says.

  Live, a frame's elapsed time is the wall clock's, and on a GPU that is a
  sixtieth of a second and a step. On a cloud session's software WebGPU a
  frame is one step and two to fifteen seconds (PLAN.md 19l), and everything
  the frame loop moves by elapsed time moved all of it: the lamp's wander,
  the gel wheel, the plate's rotation, the phrasing. Measured 2026-10-27 with
  `npm run bubbles`' two photographs of a slowed plate: 21.5% of its pixels
  moved across one step taking 7.4 s, 26.8% across three steps in 15 s, 34.3%
  across six in 23 s; the Mac, in its 1.2 s and 72 steps, moves 4 to 8%. What
  moved was the wall clock, not the liquid. So the software plate was a Mac
  plate with every wall-clock thing on it run fast, and a check that read it
  read neither.

  With the flag each frame's elapsed time is exactly the step it takes, so a
  software plate is the Mac's plate in slow motion: `npm run bubbles`' plate
  developed for 540 steps is the plate the Mac develops in nine seconds. What
  it does not reach: the show's own intervals (Evolve's six-second drift, the
  sequencer) and whatever stamps `showNow()`, which stay the wall clock's,
  and sound, which plays in real time. A harness asks for it through
  `engineQuery({ lockstep: true })` (scripts/frame.mjs), which a GPU never
  sends, so nothing a Mac measures moves.
*/
export const LOCKSTEP = typeof window !== 'undefined' && lockstepAsked(window.location.search);

/**
 * The lasting current on the CPU half-grid (M = S/2): buoyancy from water's
 * real density (Kell 1975, PLAN §36e-2), warm Gauss-Seidel projection, and
 * bilinear upsampling into the logical velocity grid (kept for scripts/plateboil.mjs --part=zero).
 */
export function stepCurrentCpu(
  M: number,
  S: number,
  cvx: Float32Array,
  cvy: Float32Array,
  cpr: Float32Array,
  cdv: Float32Array,
  density: Float32Array,
  temp: Float32Array,
  vxOut: Float32Array,
  vyOut: Float32Array,
  p: GpuStepParams,
): void {
  const boiling = (p.heat ?? 0) > 1e-4;
  for (let j = 1; j < M - 1; j++) {
    for (let i = 1; i < M - 1; i++) {
      const k = i + j * M;
      const q = Math.min(S - 2, i * 2) + Math.min(S - 2, j * 2) * S;
      const t = boiling ? 0 : Math.max(0, Math.min(50, temp[q]));
      const dd = Math.tanh(density[q] - p.meanDensity);
      const upright = Math.max(0, Math.min(1, p.plateUpright ?? 0));
      let fx = p.rockX * dd;
      let fy = p.rockY * dd + upright * p.currentBuoy * t;
      const tx = 0.5 - (i + 0.5) / M, ty = 0.5 - (j + 0.5) / M;
      const r = Math.sqrt(tx * tx + ty * ty);
      if (r > 1e-4) { fx += (tx / r) * p.currentGrav * dd; fy += (ty / r) * p.currentGrav * dd; }
      let vx = cvx[k] * p.currentDamp + fx * (1 - p.currentDamp);
      let vy = cvy[k] * p.currentDamp + fy * (1 - p.currentDamp);
      const s = Math.sqrt(vx * vx + vy * vy);
      if (s > p.maxCurrent) { vx *= p.maxCurrent / s; vy *= p.maxCurrent / s; }
      if (boiling && upright > 0 && p.currentBuoy > 0 && temp[q] > 0) {
        const dRho = Math.max(0, waterDensity(T_AMBIENT) - waterDensity(T_AMBIENT + temp[q]));
        vy += upright * p.currentBuoy * (dRho * BOIL_BUOY_PER_KG_M3) * (1 - p.currentDamp);
      }
      cvx[k] = vx; cvy[k] = vy;
    }
  }
  for (let i = 0; i < M; i++) { cvx[i] = cvy[i] = cvx[i + (M - 1) * M] = cvy[i + (M - 1) * M] = 0; cvx[i * M] = cvy[i * M] = cvx[M - 1 + i * M] = cvy[M - 1 + i * M] = 0; }
  for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
    const k = i + j * M;
    cdv[k] = -0.5 * (cvx[k + 1] - cvx[k - 1] + cvy[k + M] - cvy[k - M]) / M;
  }
  for (let it = 0; it < 10; it++) {
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const k = i + j * M;
      cpr[k] = (cdv[k] + cpr[k - 1] + cpr[k + 1] + cpr[k - M] + cpr[k + M]) * 0.25;
    }
    for (let i = 0; i < M; i++) { cpr[i] = cpr[i + M]; cpr[i + (M - 1) * M] = cpr[i + (M - 2) * M]; cpr[i * M] = cpr[1 + i * M]; cpr[M - 1 + i * M] = cpr[M - 2 + i * M]; }
  }
  for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
    const k = i + j * M;
    cvx[k] -= 0.5 * (cpr[k + 1] - cpr[k - 1]) * M;
    cvy[k] -= 0.5 * (cpr[k + M] - cpr[k - M]) * M;
  }
  for (let j = 1; j < S - 1; j++) {
    const y = j * 0.5 - 0.25, j0 = Math.max(0, Math.min(M - 2, Math.floor(y))), fyy = Math.max(0, Math.min(1, y - j0));
    for (let i = 1; i < S - 1; i++) {
      const x = i * 0.5 - 0.25, i0 = Math.max(0, Math.min(M - 2, Math.floor(x))), fxx = Math.max(0, Math.min(1, x - i0));
      const k = i0 + j0 * M;
      const ux = (cvx[k] * (1 - fxx) + cvx[k + 1] * fxx) * (1 - fyy) + (cvx[k + M] * (1 - fxx) + cvx[k + M + 1] * fxx) * fyy;
      const uy = (cvy[k] * (1 - fxx) + cvy[k + 1] * fxx) * (1 - fyy) + (cvy[k + M] * (1 - fxx) + cvy[k + M + 1] * fxx) * fyy;
      vxOut[i + j * S] += ux;
      vyOut[i + j * S] += uy;
    }
  }
}

/**
 * Press the rhythm sheet (lib/sheet.ts) with the live cover gap (PLAN 38r-17),
 * pushing out from under it as much liquid as the stamped bowl closed over the same reach.
 */
export function pressSheetKick(
  sheet: RhythmSheet,
  size: number,
  x: number,
  y: number,
  amount: number,
  r128: number,
  nu: number,
  curve: number,
  coverMetres: number | undefined,
): void {
  sheet.h0 = coverMetres ?? DISH_GAP_METRES;
  sheet.setLiquid(nu);
  const u = (x + 0.5) / size, v = (y + 0.5) / size;
  sheet.pressVolume(u, v, stampedVolume(amount, r128 / 128), r128 / 128, KICK_HOLD, kickRoom(u, v, curve));
}
