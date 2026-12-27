/**
 * A song render, taken as messages (PLAN 50d-5c-2, 50d-5e-3b).
 *
 * What was wrong. A song render holds the plate through one object,
 * `VisualizerRender` (sim/frameTypes.ts): the renderer calls `begin`, then
 * `step` once a frame and reads the drawn canvas back as a VideoFrame in the
 * same call, then `end`. The mount writes that object into a box
 * (`renderApiRef`) and the handle hands it out (`render()`), which is a
 * function call into the engine: fine while the engine and the renderer are
 * on one thread, impossible once the engine is in a worker. So a worker's
 * handle answered `render()` with null and the Render button said the plate
 * was not ready, for every song, on the path that is to become the default
 * (50d-5f). The message shape has had the words since it was settled
 * (`RenderMsg`, `renderBegun`, `renderFrame`, `done` in `messages.ts`); no
 * host took them.
 *
 * What this is. The engine's side of those words: one `render` message in,
 * one answer out, by the message's id. It calls the same hold the page's
 * renderer calls, so a render in a worker is the page's render and not a
 * second one to keep in step with it. Three things a function call gave for
 * nothing have to be carried here, and they are why this is a module and not
 * four lines in the host's switch:
 *
 *   - The clock and the seed. The hold's contract says its caller owns the
 *     show clock (`beginFixedClock` before `begin`, a tick before every
 *     frame but the first, `endFixedClock` before `end`) and the seed
 *     (`setShowSeed` before `begin`, which lays the look from it). Those are
 *     module state (`lib/showClock.ts`, `lib/rng.ts`), and a worker has its
 *     own copy of every module: the page's renderer fixing the page's clock
 *     fixes nothing here. A render stepped on a free clock draws each frame
 *     at whatever the wall clock says, which is the one thing a render
 *     exists to prevent (the same song and seed must give the same film).
 *     So on the engine's thread this lane is the hold's caller, and does what
 *     the contract asks of one: `begin` carries the seed and the frame rate,
 *     and each `step` after the first ticks. It puts back the seed it found.
 *
 *   - The order. The page awaits `begin` before it steps, but its `finally`
 *     calls `end` without waiting for anything, and a render given up half
 *     way through `begin` (a lost device, a closed tab's cancel) would have
 *     its `end` arrive while `begin` was still waiting on the plate's first
 *     readbacks. Run at once, that `end` would give back a plate not yet
 *     taken, and `begin` would then finish and hold it for good, the live
 *     loop stopped. A function call cannot do that (the caller is suspended
 *     in its own await); two messages can. So the acts run one after another
 *     in the order they came: each waits for the one before it to settle.
 *     With nothing waiting that is one microtask, inside the message's own
 *     task, which matters for `step`: the canvas is only sure to hold what
 *     was drawn until the task ends (the note on `VisualizerRender`), and the
 *     VideoFrame is made from it before then.
 *
 *   - The frame's sound. `step` takes the frame's reading as an argument; a
 *     message carries it as the bands and the onsets' reading an `ear`
 *     carries (`EarBands`, `WireReading`), and it is made back into the
 *     reading the frame reads by the function that does it for an `ear`
 *     (`heardOf`, inbox.ts), so a rendered frame hears through the same
 *     fields a live one does.
 *
 * The drawn frame goes back as a picture by reference (`PictureRef`, kind
 * `bitmap`: the VideoFrame itself, named in the transfer list so the page
 * owns it and nothing is copied). An error (the GPU lost mid-render, a
 * `step` with no render running) is the answer's `error`, which the page's
 * side turns back into the rejection the renderer's `try` already handles.
 *
 * Proven by `npm run renderwire`, which loads this module and the page's
 * side (`components/plateWorkerRender.ts`) into two realms that share
 * nothing, with a pipe between them that copies as postMessage does.
 */
import { beginFixedClock, tickFixedClock, endFixedClock } from '../lib/showClock';
import { showSeed, setShowSeed } from '../lib/rng';
import type { VisualizerRender } from '../sim/frameTypes';
import type { AnswerValue, RenderAct } from './messages';
import { heardOf } from './inbox';

/** What one act answers, and what of it is handed over instead of copied (the drawn frame). */
export interface RenderAnswer { value: AnswerValue; transfer: Transferable[] }

export interface RenderLane {
  /** Take one act of a `render` message. Resolves with its answer, rejects with what the hold threw. */
  take: (act: RenderAct) => Promise<RenderAnswer>;
  /** Whether a render holds this thread's clock and seed now (the checks, and the host's close). */
  held: () => boolean;
  /**
   * The host is going (the worker's `close`): give back the clock and the
   * seed if a render still holds them. The plate is not given back, since
   * what unmounts it does that; this is for a host that closes and opens
   * again in one realm (the checks, and a helper that outlives its plate).
   */
  close: () => void;
}

/**
 * `hold` is asked when a render begins, and the render keeps what it was
 * given: the mount writes the hold when the stage comes up and clears it
 * when it goes, and a rebuild (a lost device, a new resolution) is a new
 * mount with a new hold. The page's renderer keeps its own the same way
 * (`hooks/useSongRender.ts` takes `render()` once), and that is what makes a
 * lost GPU say so: the old mount's hold answers "the GPU was lost during the
 * render", for good. Asked for afresh at every act, as this was until
 * 50d-5e-3c, a rebuild that finished between two frames put a hold in the box
 * that had begun nothing: its `step` failed as "step with no render running",
 * which tells the owner nothing, and its `settle` passed with half the song
 * drawn. Only `end` asks again, as the page's does, for whichever plate is up
 * now; a hold that began nothing takes an `end` as nothing to do.
 */
export function makeRenderLane(hold: () => VisualizerRender | null): RenderLane {
  /** The render that holds the clock: the plate it began on, the seed to put back, and whether its first frame is drawn. */
  let run: { plate: VisualizerRender; seedBefore: number; stepped: boolean } | null = null;
  /** The last act taken, settled or not: the next waits for it (the header's "the order"). */
  let last: Promise<unknown> = Promise.resolve();

  const giveBack = () => {
    if (!run) return;
    endFixedClock();
    setShowSeed(run.seedBefore);
    run = null;
  };

  const act = async (a: RenderAct): Promise<RenderAnswer> => {
    switch (a.act) {
      case 'begin': {
        const plate = hold();
        if (!plate) throw new Error('the plate is not up, so there is nothing to render');
        // A second `begin` with no `end` between (the loop render's second
        // pass ends first, but a caller need not): the seed to put back is
        // still the one the first found.
        const seedBefore = run ? run.seedBefore : showSeed();
        if (typeof a.seed === 'number') setShowSeed(a.seed);
        beginFixedClock(a.fps);
        run = { plate, seedBefore, stepped: false };
        try {
          const laid = await plate.begin({ fps: a.fps, width: a.width, height: a.height, stepRate: a.stepRate, grid: a.grid, lookId: a.lookId, digest: a.digest });
          return { value: { what: 'renderBegun', grid: laid.grid, lookId: laid.lookId, stepRate: laid.stepRate }, transfer: [] };
        } catch (err) {
          // The plate was never taken: nothing will send an `end` that
          // means anything, so the clock goes back here.
          giveBack();
          throw err;
        }
      }
      case 'step': {
        if (!run) throw new Error('step with no render running');
        // Frame 0 is drawn at the clock's start; every later frame is one tick on.
        if (run.stepped) tickFixedClock();
        run.stepped = true;
        const frame = await run.plate.step(heardOf(a), a.timestampUs, a.durationUs);
        return {
          value: { what: 'renderFrame', picture: { kind: 'bitmap', bitmap: frame, width: frame.displayWidth, height: frame.displayHeight } },
          transfer: [frame as unknown as Transferable],
        };
      }
      case 'settle': {
        const plate = run?.plate ?? hold();
        if (!plate) throw new Error('the plate is not up, so there is nothing to settle');
        await plate.settle();
        return { value: { what: 'done' }, transfer: [] };
      }
      case 'end':
        // The caller's order: the clock and the seed first, then the plate
        // (hooks/useSongRender.ts's `finally`), so the live loop's first
        // frame is drawn on the wall clock. An `end` with no render running
        // is the renderer's `finally` after a `begin` that failed: the
        // plate's own `end` is still called, as the page calls it.
        giveBack();
        hold()?.end();
        return { value: { what: 'done' }, transfer: [] };
    }
  };

  return {
    take: (a) => {
      const mine = last.then(() => act(a));
      last = mine.catch(() => {});
      return mine;
    },
    held: () => run !== null,
    close: giveBack,
  };
}
