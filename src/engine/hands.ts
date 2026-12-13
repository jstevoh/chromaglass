/**
 * The hands on the plate, as the engine keeps them (PLAN 50d-5e-1): the
 * pointer's half that is the engine's.
 *
 * Until 50d-5e-1 the pointer (`pointer.ts`) was one piece: it heard the
 * canvas's mouse and touch events, worked out where on the plate each one
 * was, and wrote the boxes the step reads (the pointer's place and its last,
 * whether it is down, its drop clock and the drops it has laid, every other
 * finger as a hand of its own, the Spin tool's hands). In a worker the events
 * are on the page and the boxes are in the worker, so the first cut copied
 * every event across and replayed it on the worker's canvas. The message set
 * (`messages.ts`, `HandsMsg`) says how it should be: the page maps each
 * pointer to the plate with the last `shot` the engine sent, so the engine
 * never sees the page's pixels, and sends the samples; "the hand's state (its
 * stroke, its clock, the drops it has laid) is the engine's". This file is
 * that state's keeper: it takes `HandSample`s and writes the boxes exactly as
 * the pointer's handlers did, line for line, in the same order.
 *
 * One copy, both ways. The page's own plate runs the same two halves joined
 * by a function call (`attachPointer` hands each sample straight to
 * `makeHands`' `take`), and a worker's runs them joined by a port. So what
 * `npm run phone` and `npm run nativefingers` prove of the page's fingers is
 * proved of the worker's, and there is no second reading of a hand to drift.
 *
 * A sample's place is the plate's uv, unrounded (the pointer's `fluidPointAt`
 * divided by the grid): a hand's cell is its floor, as `getTransformedMousePos`
 * had it, and the Spin tool reads the unrounded point, as `spinHand` did (a
 * pointer rounded to a cell is an angle rounded to a sixtieth of a radian at a
 * third of the plate out). The ids: a touch's own identifier; the mouse is
 * `MOUSE_HAND`; a five-finger grab's turn is `GRAB_HAND`, a hand on the rim at
 * strength 1 that only turns the dish (it lays nothing and is not the
 * selected tool's); `ALL_HANDS` cancelled is every hand let go at once. The Spin tool's hands keep their old names (`mouse`,
 * `touch<id>`, `grab`), which the turntable keys them by.
 *
 * Time. A Spin hand's speed round the middle is its angle over the time
 * between two of its samples, so the time is the sample's own (`at`, the
 * page's clock, which the worker shares, `workerGlobals.ts`) moved onto the
 * live show clock (which is `performance.now()`), not the moment the sample was taken: in a worker the samples
 * that arrive while a frame is being drawn are taken together after it, and
 * stamped at their taking they would read as a hand that stood still and
 * then jumped. On the page a sample is taken in the event's own handler, so
 * the two times are the same to the microsecond and nothing there changes.
 */
import type { Box } from './types';
import type { HandSample } from './messages';
import type { FingerHand } from './pointer';
import type { SpinHand } from '../lib/turntable';
import { showNow, clockIsFixed } from '../lib/showClock';
import { GRID_SIZE } from '../sim/constants';
import { type DropLaid, freshLaid } from '../sim/tools';

/** The mouse's id among the samples (a touch's identifier is never negative). */
export const MOUSE_HAND = -1;
/** A five-finger grab's turn of the dish (`pointer.ts`, `handTurn`): a Spin hand on the rim at strength 1. */
export const GRAB_HAND = -2;
/**
 * Every hand at once: a `cancel` with this id is the pointer's `letGo` (a
 * pair on the closeup taken by the camera, the cover glass's pinch beginning,
 * the last finger off the glass): the pointer and every finger let go and
 * every Spin hand on every layer cleared, whoever's it was, as it always was.
 */
export const ALL_HANDS = -3;

/** The boxes the hands write, and what they read to write them: each the engine state's box of the same name. */
export interface HandRefs {
  activeLayerRef: Box<number>;
  activeToolRef: Box<string>;
  toolAmountRef: Box<number>;
  rotationAnglesRef: Box<number[]>;
  spinHandsRef: Box<SpinHand[]>;
  isMouseDownRef: Box<boolean>;
  mousePosRef: Box<{ x: number; y: number }>;
  lastMousePosRef: Box<{ x: number; y: number } | null>;
  strokeLastRef: Box<{ x: number; y: number } | null>;
  dropClockRef: Box<number>;
  dropLaidRef: Box<DropLaid>;
  primaryTouchRef: Box<number | null>;
  extraHandsRef: Box<Map<number, FingerHand>>;
  spinHandOf: (layer: number) => SpinHand;
}

/** The engine's hands: `take` one sample, `release` them all as the pointer's listeners come off. */
export interface Hands {
  take: (s: HandSample) => void;
  release: () => void;
}

export function makeHands(refs: HandRefs): Hands {
  const {
    activeLayerRef, activeToolRef, toolAmountRef, rotationAnglesRef, spinHandsRef, isMouseDownRef, mousePosRef,
    lastMousePosRef, strokeLastRef, dropClockRef, dropLaidRef, primaryTouchRef, extraHandsRef, spinHandOf,
  } = refs;

  /*
    A hand on the Spin tool (PLAN §22): where it is from the dish's middle as
    the audience sees it, in plate widths. The plate's cells turn with the
    liquid (`rotationAnglesRef`), so the point is turned back out by that
    angle; the hand's angle is then the room's, and its speed round the middle
    is what the dish is asked to turn at (lib/turntable.ts, SpinHand).
  */
  const spinHand = (id: string, s: HandSample, landing: boolean, amount = toolAmountRef.current) => {
    const fx = s.x - 0.5, fy = s.y - 0.5;
    const a = rotationAnglesRef.current[activeLayerRef.current] || 0;
    const dx = fx * Math.cos(a) - fy * Math.sin(a), dy = fx * Math.sin(a) + fy * Math.cos(a);
    const hand = spinHandOf(activeLayerRef.current);
    // On a render's fixed clock every sample of a tick is that tick, as before the split (a SpinHand ignores a step under 0.1 ms).
    const t = clockIsFixed() ? showNow() : Math.min(showNow(), s.at);
    if (landing) hand.down(id, dx, dy, t, amount); else hand.move(id, dx, dy, t, amount);
  };
  const spinLetGo = (id?: string) => {
    for (const h of spinHandsRef.current) { if (!h) continue; if (id === undefined) h.clear(); else h.up(id); }
  };
  const cell = (s: HandSample) => ({ x: Math.floor(s.x * GRID_SIZE), y: Math.floor(s.y * GRID_SIZE) });

  const mouse = (s: HandSample) => {
    const p = cell(s);
    if (s.phase === 'move') {
      lastMousePosRef.current = { ...mousePosRef.current };
      mousePosRef.current = p;
      // The Spin tool turns the dish under the pointer and touches no liquid; other tools act per step (PLAN 15g-9).
      if (activeToolRef.current === 'spin' && isMouseDownRef.current) spinHand('mouse', s, false);
    } else if (s.phase === 'down') {
      lastMousePosRef.current = { ...p };
      mousePosRef.current = p;
      isMouseDownRef.current = true;
      // A fresh press's own clock and count, even if no step has run since
      // the last let go (the step loop's reset needs a step with no hand).
      dropClockRef.current = 0;
      dropLaidRef.current = freshLaid();
      if (activeToolRef.current === 'spin') spinHand('mouse', s, true);
    } else {
      isMouseDownRef.current = false;
      spinLetGo('mouse');
    }
  };

  /*
    Fingers, each one a hand (extraHandsRef). The first finger down is the
    pointer (so everything that follows the pointer, the magnet and the
    performance recorder, follows one finger), every other finger a hand of
    its own; when the pointer's finger lifts and others are still down, the
    oldest of them becomes the pointer, stroke and clock and all, so a hand
    that keeps one finger on the glass keeps the magnet.
  */
  const finger = (s: HandSample) => {
    const id = s.id;
    if (s.phase === 'down') {
      const p = cell(s);
      // Every finger on the Spin tool is a hand on the dish; two go round together.
      if (activeToolRef.current === 'spin') spinHand(`touch${id}`, s, true);
      if (primaryTouchRef.current === null) {
        primaryTouchRef.current = id;
        isMouseDownRef.current = true;
        dropClockRef.current = 0;
        dropLaidRef.current = freshLaid();
        // From here, not from where the last finger lifted: the recorder's
        // first gesture of a touch takes its direction from this.
        lastMousePosRef.current = { ...p };
        mousePosRef.current = p;
      } else if (id !== primaryTouchRef.current) {
        extraHandsRef.current.set(id, { ...p, stroke: null, clock: 0, laid: freshLaid() });
      }
    } else if (s.phase === 'move') {
      const { x, y } = cell(s);
      if (activeToolRef.current === 'spin') { spinHand(`touch${id}`, s, false); return; }
      if (id === primaryTouchRef.current) {
        lastMousePosRef.current = { ...mousePosRef.current };
        mousePosRef.current = { x, y };
      } else {
        const h = extraHandsRef.current.get(id);
        if (!h) return;
        h.x = x; h.y = y;
      }
    } else {
      spinLetGo(`touch${id}`);
      if (id === primaryTouchRef.current) {
        const next = extraHandsRef.current.entries().next();
        if (next.done) {
          isMouseDownRef.current = false;
          primaryTouchRef.current = null;
        } else {
          // The oldest other finger takes over the pointer, stroke and clock
          // and all, so it carries on rather than landing a fresh drop.
          const [nid, h] = next.value;
          extraHandsRef.current.delete(nid);
          primaryTouchRef.current = nid;
          mousePosRef.current = { x: h.x, y: h.y };
          lastMousePosRef.current = { x: h.x, y: h.y };
          strokeLastRef.current = h.stroke;
          dropClockRef.current = h.clock;
          dropLaidRef.current = h.laid;
        }
      } else {
        extraHandsRef.current.delete(id);
      }
    }
  };

  /*
    A five-finger grab's turn: a hand on the dish's rim, turned as the
    grabbing hand turns, at strength 1 (turntable.ts), not the selected
    tool's Amount, which at Pour's 0.1 turned the dish a tenth as fast.
  */
  const grab = (s: HandSample) => {
    if (s.phase === 'up' || s.phase === 'cancel') { spinLetGo('grab'); return; }
    spinHand('grab', s, s.phase === 'down', 1);
  };

  return {
    take: (s) => {
      if (s.id === ALL_HANDS) {
        isMouseDownRef.current = false;
        primaryTouchRef.current = null;
        extraHandsRef.current.clear();
        spinLetGo();
      } else if (s.id === MOUSE_HAND) mouse(s);
      else if (s.id === GRAB_HAND) grab(s);
      else finger(s);
    },
    /*
      The fingers are let go of with their listeners; a mouse button held
      through a rebuild is left as it always was, down until its mouseup.
    */
    release: () => {
      if (primaryTouchRef.current !== null) isMouseDownRef.current = false;
      primaryTouchRef.current = null;
      extraHandsRef.current.clear();
    },
  };
}
