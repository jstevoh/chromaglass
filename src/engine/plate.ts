/**
 * The plate's own helpers, made once (PLAN 50d-5d).
 *
 * After 50d-5c the engine's mount still took forty-one things lent by the
 * component (`MountLends`), most of them closures the component made on
 * every render: the palette walk, the gestures, the lays, the film's
 * read-back, the stage clocks. None of them read React; each read only
 * boxes of the engine's state and its inbox. They now live beside the stages
 * that call them (`palette.ts`, `gesture.ts`, `lay.ts`, `frame/room.ts`) and
 * this makes them, in the order they call each other: the palette first,
 * then the gestures and the lays that pour from it.
 *
 * Made by the host, not by the mount: the component's handle calls the same
 * helpers the frame does (a Go lays through `layPlateRef`, the pad pours
 * through `performGestureBanked`), and Keep Full's hand and the noise keep
 * state of their own, so there must be one of each per plate, shared by both.
 * The component makes it once (`useState(() => makePlate(state, inbox))`)
 * and hands it to `mountEngine`; a worker or the Mac helper makes it the
 * same way beside `makeEngineState` and `makeInbox`.
 */
import { stageClocks } from '../lib/stageClocks';
import { makeReadVideoFrame } from './frame/room';
import { makeGestures } from './gesture';
import { makeHeldGestures } from './heldGestures';
import { makeBuild } from './build';
import { makeLay } from './lay';
import type { EngineInbox } from './mount';
import { makePalette } from './palette';
import type { EngineState } from './state';

/** The plate's helpers, made once per plate from its state and its inbox. */
export function makePlate(state: EngineState, inbox: EngineInbox) {
  const clocks = stageClocks();
  const palette = makePalette(state, inbox, clocks);
  const gestures = makeGestures(state, inbox, palette);
  const build = makeBuild(state, inbox, palette.harmonyFromContract);
  const lay = makeLay(state, inbox, palette, build);
  // A hand's gesture held until a fixed delay after it started (PLAN 54i-2): the handle's
  // `applyGesture` holds through it, the frame's head lets them go.
  const held = makeHeldGestures(inbox.settingsRef, gestures.performGestureBanked);
  return { ...palette, ...gestures, ...lay, ...held, build, readVideoFrame: makeReadVideoFrame(state), clocks };
}

/** What `makePlate` gives back: what the mount and the component's handle call. */
export type PlateHelpers = ReturnType<typeof makePlate>;
