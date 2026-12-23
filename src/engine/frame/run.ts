/**
 * The loop's run (PLAN 50c-7d-10): what starts, guards and stops the frame,
 * moved here from `components/LiquidVisualizer.tsx` as it was written. With
 * 50c-7d-9 the frame became one engine function (`frame/loop.ts`); what
 * still called it lived in the component's effect: the draw gate, this
 * window's animation frame (`render`), the guarded draw (`draw`), the
 * projector's ask (`askFrame`) and the animation frame's id that the
 * effect's cleanup cancelled. Those are here now, so the engine owns its
 * own loop: a host makes one run, calls `startLoop` and `stopLoop`, and the
 * component only mounts it.
 *
 * Why this stage. The owner asked to speed the move to Metal, so the plate
 * can be climbed for quality on the Mac's own GPU and held at its top
 * resolution. That move runs this engine in two hosts, the page's worker and
 * the Mac app's Dawn helper (50d, 13-native-6b), and neither has a React
 * effect to keep the frame's id, count its errors or heal a frame that keeps
 * throwing. Those three are what keep a show going through a bad frame, so
 * they have to travel with the frame rather than stay behind in the page.
 * The draw gate comes too: it is what draws each image once on a 120 Hz
 * screen (47p-7c-2w), the spare that lets the governor hold the top grid on
 * the MacBook Pro, and the debug report and the step clock read it, so the
 * run makes it and hands it back.
 *
 * This is a move, not a change of behaviour. The gate's make, the guard's
 * two counters, `render`, `draw` and `askFrame` are the effect's lines two
 * spaces to the left, nothing renamed, copied or reordered, comments and
 * all. `animationFrameId` is this function's `let` where it was the
 * effect's, so the five lines that write or cancel it read as they did. The
 * new lines are this head, the refs, and the three small arrows at the foot:
 * `rearm` is the statement the loop's `rearm` ran
 * (`animationFrameId = requestAnimationFrame(render)`), `stopLoop` the
 * `cancelAnimationFrame(animationFrameId)` the effect ran in a render's
 * `begin` and `step` and in its cleanup, and `startLoop` the two together, as
 * a render's `end` ran them.
 *
 * Whose clock (PLAN 50c-7d-11). The move kept the window's
 * `requestAnimationFrame` as the scheduler, because changing the clock is not
 * a move. Now the clock is the host's: `RunRefs.scheduler` asks for the next
 * frame and cancels one asked for, and the seven calls that named
 * `requestAnimationFrame` and `cancelAnimationFrame` name it instead. The
 * page passes nothing and gets `animationFrames`, which is those two calls,
 * so the page and a worker (which has its own `requestAnimationFrame` on a
 * transferred canvas, 50d-0) run exactly as before. The Mac app's Dawn helper
 * has no animation frame at all: its frames come from the display link the
 * native app owns (13-native-6b), so it passes a scheduler that answers on
 * that link's ticks.
 *
 * Why the scheduler and not a `tick()` the host calls. The loop asks for its
 * own next frame, as its last line, from three places (`rearm`, a turned-down
 * offer in `render`, a thrown frame in `draw`), and cancels one in two
 * (`askFrame`, `stopLoop`). A host that pushed ticks instead would have to
 * know which of those the frame was in, and the guard's re-arm after a throw,
 * which is what keeps a show going through a bad frame, would become the
 * host's job in every host. With the ask and the cancel handed in, the loop
 * is the same code on every host and only the clock changes.
 *
 * What a scheduler owes the run. `ask(render)` calls `render(ts)` once, at the
 * host's next refresh, with `ts` the time that refresh began on this engine's
 * `performance.now()` clock (the draw gate's stamp; `refreshStamp` falls back
 * to the time the callback ran for a stamp further than a second behind or
 * ahead of it, and counts it). It returns an id that `cancel` takes; `cancel`
 * of an id already answered, or of 0, does nothing, as
 * `cancelAnimationFrame` does, because `stopLoop` cancels whatever was asked
 * last without knowing whether it has run.
 */
import { wallAsked, plateFrame } from '../../lib/earClock';
import { imageGate, refreshStamp } from '../../lib/drawGate';
import { SELF_HEAL_FRAMES } from '../../sim/stepping';
import { clockIsFixed, showNow } from '../../lib/showClock';
import type { Box } from '../types';
import type { makeGuards } from '../guards';
import type { LoopRefs } from './loop';

/**
 * A host's clock for the loop's next frame (PLAN 50c-7d-11): `ask` has
 * `frame` called once at the next refresh with the time it began, on this
 * engine's `performance.now()` clock, and returns an id; `cancel` drops the
 * frame of that id, and does nothing for one already answered or for 0.
 */
export interface FrameScheduler {
  ask(frame: (ts: number) => void): number;
  cancel(id: number): void;
}

/**
 * The page's scheduler, and a worker's: the global animation frame. Looked up
 * when asked, not when this module loads, so the engine still loads in a host
 * that has none (the Mac's Dawn helper, a Node check) and passes its own.
 */
export const animationFrames: FrameScheduler = {
  ask: (frame) => requestAnimationFrame(frame),
  cancel: (id) => cancelAnimationFrame(id),
};

/**
 * What the run reads of the component and the effect, each under its own
 * name there.
 */
export type RunRefs = Pick<LoopRefs, 'governorRef' | 'renderingRef' | 'gpu'> & {
  /** The refresh stamp of the plate's own frame, for the ear; null for an ask. */
  plateTsRef: Box<number | null>;
  /** The guards' self-heal (src/engine/guards.ts), for frames that keep throwing. */
  healStage: ReturnType<typeof makeGuards>['healStage'];
  /** The frame itself (src/engine/frame/loop.ts). */
  renderFrame: () => void;
  /** The host's clock for the next frame; the global animation frame (`animationFrames`) when left out. */
  scheduler?: FrameScheduler;
};

/**
 * The loop's run: made once per effect run, before the debug report and the
 * clocks that read its gate. Hands back the gate, the frame's three ways in
 * and the loop's start and stop.
 */
export function makeRun(refs: RunRefs) {
  const { governorRef, renderingRef, plateTsRef, gpu, healStage, renderFrame } = refs;
  const scheduler = refs.scheduler ?? animationFrames;
  let animationFrameId = 0;
  /*
    Which offers of a frame are drawn, from either window (PLAN.md §14b,
    lib/drawGate.ts). The projector window asks on every one of its refreshes
    (see __chromaglassFrame below) and this window's animation frames keep
    coming while visible: a running wall clock paces the draws, and with no
    wall up this window draws at its own rate. And none while the GPU still
    has two of the show's frames to finish (PLAN 13-native-1c,
    lib/framesAhead.ts): the engine's draw counts them into `gpu.ahead`.
  */
  const drawGate = imageGate(governorRef, gpu.ahead);
  /*
    The loop, guarded.

    `renderFrame` schedules the next frame as its last line, so anything
    that threw in the fourteen hundred lines before it ended the show: no
    error on screen, no recovery, a still plate until a reload. That was
    the "stops and never comes back" on the live site that no device loss
    explained. Now a frame that throws is logged and the next one is asked
    for regardless; and frames that keep throwing — a second and a half of
    them — are treated like a lost device: the stage is destroyed, which
    runs the recovery that rebuilds everything from scratch. Three of those
    inside a minute and it stops trying, says so as a fatal, and keeps the
    loop alive in case whatever it was clears.
  */
  let frameErrors = 0;
  let lastFrameErrorLog = -Infinity;
  /*
    This window's own animation frame. Offered to the gate first: while the
    projector is asking too, a frame that lands just after one the
    projector's ask drew is turned down, and the next is asked for at once,
    so this window's clock keeps ticking (and keeps being measured) whether
    or not it draws. With no projector asking, every image is drawn once.

    Offered at `ts`, the time its refresh began, not the time this callback
    got to run (lib/drawGate.ts says why at length: a callback that waited
    behind the projector's draw in the same refresh looked like the next
    refresh's once a draw cost more than 0.6 of one). Called with nothing
    when the renderer starts the loop, and then it is now.
  */
  const render = (ts?: number) => {
    if (renderingRef.current) return;
    /*
      A stepped film holds the show clock fixed and hands each frame its
      step's time (PLAN 13-native-film-1, scripts/dawnplate-host.mjs), a
      million milliseconds from the wall's, which `refreshStamp` would
      turn down as a stale clock and replace with the wall's time: the
      frame's interval would then be the encoder's wait, not 1/fps. The
      stamp is judged against the clock it was read from.
    */
    if (!drawGate.offer('frame', refreshStamp(ts, clockIsFixed() ? showNow() : performance.now()))) {
      scheduler.cancel(animationFrameId);
      animationFrameId = scheduler.ask(render);
      return;
    }
    // The ear reads for this frame first, if its own loop has not yet
    // (lib/earClock.ts plateFrame, PLAN.md §14f), so the frame hears itself.
    plateTsRef.current = ts ?? null;
    // Guarded: the whole ear reads here now, and a throw in it must cost
    // this frame its fresh reading, never the loop its re-arm (draw's own
    // guard below is what keeps the plate going).
    if (ts !== undefined) {
      try { plateFrame(ts); } catch (err) { console.error('ChromaGlass: the ear threw reading for the plate\'s frame', err); }
    }
    draw();
  };
  /** One frame, guarded; whichever window asked for it has already been let through the gate. */
  const draw = () => {
    // A song render is drawing the frames (`renderApiRef` below): the
    // browser's frame is not one of them.
    if (renderingRef.current) return;
    try {
      renderFrame();
      frameErrors = 0;
    } catch (err) {
      frameErrors++;
      const now = performance.now();
      if (frameErrors === 1 || now - lastFrameErrorLog > 5000) {
        lastFrameErrorLog = now;
        console.error(`ChromaGlass: a frame threw (${frameErrors} in a row); the loop carries on.`, err);
      }
      if (frameErrors >= SELF_HEAL_FRAMES) {
        frameErrors = 0;
        healStage(`frames keep throwing (${String((err as Error)?.message ?? err).slice(0, 160)})`);
      }
      scheduler.cancel(animationFrameId);
      animationFrameId = scheduler.ask(render);
    }
  };

  /*
    A frame the projector window can ask for (the wall going fullscreen).

    On the page this loop is `requestAnimationFrame` and nothing else (the
    run's default scheduler, `animationFrames` above), and a browser
    stops rAF for a window it considers hidden. The projector window mirrors
    whatever *this* window draws — it pushes, it does not pull, because a
    presented WebGPU canvas answers a pull with black — so the moment this
    window is occluded the wall holds its last frame and the show freezes on
    it. Which is exactly what going fullscreen on the second screen does:
    the wall fills a display, this window is behind it, and the picture
    stops.

    So the window that *is* visible drives. The projector runs its own rAF
    and calls this; the draw gate is what keeps that from becoming a second
    clock when both windows are up (PLAN.md §14b, lib/drawGate.ts).

    The guard here used to compare an ask only with the projector's
    previous ask, 6 ms back. The show's own frames never set it, so with
    both windows visible on two displays' clocks every ask drew a second
    frame in the show's refresh: `npm run wall` measured 119.1 to 120.2
    draws a second against a 60 Hz display, with the projector's clock at
    every phase it tried. Now every draw is stamped whichever window asked, and
    an offer within 0.6 of a refresh of the last draw is turned down, an
    ask here or one of this window's own frames in `render` above, but only
    while both clocks are running. With this window covered its own frames
    have stopped, the wall's clock is the only one, and every ask draws,
    however ragged a busy machine makes them.

    `ts` is the time the projector's refresh began, already on this
    window's clock (CastDisplay converts it), so that an ask waiting behind
    this window's draw in the same refresh is still seen as that refresh's.
    An ask without one (a harness, a projector window from an older build)
    is offered at the time it ran, as before.
  */
  const askFrame = (ts?: number) => {
    if (!gpu.renderer || renderingRef.current) return; // wait on startWith / render (19ak-46e)
    const now = performance.now();
    if (!drawGate.offer('ask', refreshStamp(ts, now))) return;   // this refresh already has a frame
    // The ear reads on the wall's clock: with this window covered its own
    // frames have stopped, and so, until PLAN.md §14a, had its hearing
    // (lib/earClock.ts). The plate asks for the reading at the top of the
    // frame (`hear`, PLAN.md §14f), so this frame hears it; it used to go
    // through React and land a frame later. It reads only while this
    // window's frames are
    // missing, so a visible show hears as it did. And only for an ask the
    // gate let through: the ear takes one reading per drawn frame (its
    // smoothing is per reading), so an ask that draws nothing hears
    // nothing either.
    wallAsked(now);
    plateTsRef.current = null;
    if (animationFrameId) scheduler.cancel(animationFrameId);
    draw();
  };

  /** Asks for the next animation frame, keeping its id where `stopLoop` cancels it (the loop's `rearm`). */
  const rearm = () => { animationFrameId = scheduler.ask(render); };
  /** Cancels the frame asked for, as a render's `begin` and `step` and the effect's cleanup did. */
  const stopLoop = () => { scheduler.cancel(animationFrameId); };
  /** Cancels and asks again, as a render's `end` did: the live loop back. */
  const startLoop = () => { stopLoop(); rearm(); };
  return { drawGate, render, draw, askFrame, rearm, stopLoop, startLoop };
}
