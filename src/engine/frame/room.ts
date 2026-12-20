/**
 * The room and the film, read (PLAN 50c-7d-6b): the stage of `renderFrame`
 * that runs right after the chemistry and before the solver's steps, the
 * blocks under "The room", "The room's hands" and "Video Pour", moved here
 * from `components/LiquidVisualizer.tsx` as they were written.
 *
 * What it does, in the order the frame has always done it. One verdict a
 * frame on whether the camera's reading of the room is fresh enough to stir
 * the liquid (Room Drive) or to lay its people's hands (Room Hands), and the
 * same verdict on the film's own reading (Film Drive), so every step this
 * frame stirs from one reading rather than re-deciding. Then the room's
 * hands, once per reading and not once per frame: a person arriving is a
 * drop of their own dye from the working harmony, standing still a press,
 * moving a puff along their way. Last, a playing Video Pour lays the
 * video's dye and its motion on the lead plate.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to one engine with two hosts, the page's worker and the Mac app's
 * Dawn helper (50d, 13-native-6b), which the owner asked to speed up so the
 * plate can be climbed on the Mac's own GPU; the room and the film are the
 * inputs that host will be sent as messages (src/engine/messages.ts). It
 * reads only boxes and functions the component already owns, the two
 * sensors' readings as the component was handed them, and the frame's two
 * values (the folded settings and the frame's real seconds), which come in
 * as arguments. It hands back the four names the steps read, in one object
 * made once and filled each frame (as the clocks do, frame/tick.ts), so the
 * move adds no garbage to a frame.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered. The arrow's signature, `out` and the five lines that fill and
 * return it are the only new lines.
 */
import { PALETTE } from '../../constants';
import { ROOM_STALE_MS } from '../../lib/roomStir';
import type { SceneReading } from '../../lib/sceneSense';
import { clockIsFixed } from '../../lib/showClock';
import { pourVideoFrame, type VideoPourState } from '../../lib/videoFlow';
import { HAND_MOVING, HAND_SETTLE, HAND_STILL_HOLD } from '../../sim/tools';
import type { SentFrame } from '../../sim/frameTypes';
import type { VisualizerSettings } from '../../types';
import type { DebugRefs } from '../debug';
import type { EngineState } from '../state';
import type { Box } from '../types';
import type { StepRefs } from './stepRefs';
import { hypot } from '../../lib/hypot';

/**
 * What the room stage reads and writes of the component, each under its own
 * name there: the boxes the steps already name, by their shapes, the
 * component's gesture as the debug report takes it, and the rest beside them.
 */
export type RoomRefs = Pick<StepRefs, 'c01' | 'fluidsRef' | 'drainFrameRef' | 'harmonyRef' | 'isActiveRef'>
  & Pick<DebugRefs, 'performGesture'> & {
  /** The camera's reading of the room, as the component was handed it (the `sceneRef` prop). */
  sceneRef: Box<SceneReading | null> | undefined;
  /** The film's own reading, as the component was handed it (the `filmSenseRef` prop). */
  filmSenseRef: Box<SceneReading | null> | undefined;
  /** The `at` of the room reading whose hands were last laid. */
  lastHandsAtRef: Box<number>;
  /** The Video Pour's video element, when one is loaded. */
  videoPourRef: Box<HTMLVideoElement | null>;
  /** Its last frame as the page sent it, in a worker (PLAN 50d-5e-2): null while the page's video is paused or gone. */
  pourFrameRef: Box<SentFrame | null>;
  /** The Video Pour's last frame and source (lib/videoFlow.ts). */
  videoFlowRef: Box<VideoPourState>;
  /** The component's read of a video frame at the grid's size, for a solver with no pass of its own. */
  readVideoFrame: (v: CanvasImageSource, S: number) => Uint8ClampedArray | null;
  /** How many frames of the video have been poured (the checks read it). */
  videoPourReadsRef: Box<number>;
};

/** What the steps read of the room and the film this frame. */
export interface RoomRead {
  roomDrive: number;
  roomReading: SceneReading | null;
  filmDrive: number;
  filmReading: SceneReading | null;
}

/**
 * The room and the film: made once per effect run beside the chemistry,
 * called once a frame where the blocks stood, right after the chemistry,
 * inside the frame's "there is a plate to draw" test. Returns the same
 * object every frame, filled.
 */
export function makeRoom(refs: RoomRefs) {
  const {
    c01, fluidsRef, drainFrameRef, harmonyRef, isActiveRef, performGesture, sceneRef, filmSenseRef,
    lastHandsAtRef, videoPourRef, pourFrameRef, videoFlowRef, readVideoFrame, videoPourReadsRef,
  } = refs;
  const out: RoomRead = { roomDrive: 0, roomReading: null, filmDrive: 0, filmReading: null };
  return (currentSettings: VisualizerSettings, realDt: number): RoomRead => {
    // ── The room ───────────────────────────────────────────
    // One verdict per frame on whether the camera has anything to say, so
    // every solver step this frame stirs from the same reading rather than
    // re-deciding. A reading that has stopped arriving is not the room.
    const roomDrive = c01(currentSettings.sceneDrive ?? 0);
    const roomHands = c01(currentSettings.sceneHands ?? 0);
    let roomFresh: SceneReading | null = null;
    if ((roomDrive > 0 || roomHands > 0) && isActiveRef.current && drainFrameRef.current <= 0) {
      const r = sceneRef?.current ?? null;
      if (r && r.ready && !clockIsFixed() && performance.now() - r.at < ROOM_STALE_MS) roomFresh = r;
    }
    const roomReading = roomDrive > 0 ? roomFresh : null;

    /*
      The film, as a force.

      Until now the projector was a slide: light through the dye and
      nothing else. A film has motion in it — a pan, a crowd, a cut — and
      the same analysis that reads a room reads a reel, so the same stir
      puts it in the liquid.

      Read once a frame, like the room's, and only when something is
      asking for it: with Film Drive at zero the sensor is not even
      running, so a film that is only a slide costs exactly what it
      always did.
    */
    const filmDrive = c01(currentSettings.filmDrive ?? 0);
    let filmReading: SceneReading | null = null;
    if (filmDrive > 0 && isActiveRef.current && drainFrameRef.current <= 0) {
      const r = filmSenseRef?.current ?? null;
      if (r && r.ready && !clockIsFixed() && performance.now() - r.at < ROOM_STALE_MS) filmReading = r;
    }

    // ── The room's hands ───────────────────────────────────
    // Everyone the sensor is holding is a projectionist. Standing still is
    // a palm on the top glass, so the film thins exactly as the Press tool
    // does, and lifts into spokes (with Fingering) when they move on; moving is a puff along
    // the way they are going; arriving is a drop of their own dye.
    //
    // The dye is the point. A track's id picks from the working harmony,
    // which is already the preset's palette contract narrowed by whatever
    // the sequencer and the hue journey have done to it, so a person gets
    // a colour that is stable across a set and never one the preset was
    // not allowed. Lose the track and they come back as someone else,
    // which reads as a new dancer rather than as a fault.
    //
    // Once per reading, not once per frame: the sensor runs at 20 Hz and a
    // 120 Hz machine should not press six times as hard as a 20 Hz one.
    if (roomFresh && roomHands > 0 && roomFresh.at !== lastHandsAtRef.current) {
      lastHandsAtRef.current = roomFresh.at;
      const harmony = harmonyRef.current;
      for (const p of roomFresh.people) {
        if (p.age < HAND_SETTLE && !p.fresh) continue;
        const speed = hypot(p.vx, p.vy);
        const size = Math.min(1, p.area * 8);
        const color = PALETTE[harmony[p.id % harmony.length]]?.hex; // a 43d picture dye: none

        if (p.fresh) {
          performGesture({ tool: 'drop', x: p.x, y: p.y, color, layer: 0, amount: roomHands * (0.35 + 0.4 * size) });
          continue;
        }
        if (p.still > HAND_STILL_HOLD) {
          performGesture({ tool: 'press', x: p.x, y: p.y, layer: 0, amount: roomHands * (0.3 + 0.7 * size) });
        } else if (speed > HAND_MOVING) {
          performGesture({
            tool: 'blow', x: p.x, y: p.y,
            dx: p.vx / speed, dy: p.vy / speed,
            layer: 0, amount: roomHands * Math.min(1, 0.25 + speed * 2.5),
          });
        }
      }
    }


    // ── Video Pour (Transparency & Optical Flow) ──
    /*
      The video's dye and its motion as flow (lib/videoFlow.ts). On the
      WebGPU solver the frame goes to the GPU and is worked out there
      (PLAN 14ab-2): this was a 192² getImageData, a 147 KB copy and
      thirty-six thousand addDensity calls every frame, and every row of
      the deltas sent across each step. Otherwise it runs here as it did.
    */
    if (videoPourRef.current && !videoPourRef.current.paused && videoPourRef.current.readyState >= 2) {
      videoPourReadsRef.current++;
      const fluid = fluidsRef.current[0];
      if (fluid) pourVideoFrame(fluid, videoPourRef.current, videoFlowRef.current, readVideoFrame, realDt);
    } else if (pourFrameRef.current) {
      /*
        In a worker the video plays on the page, which sends each new frame
        it shows (PLAN 50d-5e-2) and takes the last one back when it pauses.
        The last one is poured every frame, as the page pours its video's
        current frame every frame whether the video moved on or not: the dye
        a frame lays goes by the frame's time (`realDt`), so pouring only the
        frames that arrive would pour a 30 fps video at half the page's rate.
        Its motion comes out the same too: a frame poured twice differs from
        itself by nothing, as the page's video does between two of its frames.
      */
      videoPourReadsRef.current++;
      const fluid = fluidsRef.current[0];
      const f = pourFrameRef.current;
      if (fluid) pourVideoFrame(fluid, f.picture, videoFlowRef.current, readVideoFrame, realDt, f.source);
    }
    out.roomDrive = roomDrive;
    out.roomReading = roomReading;
    out.filmDrive = filmDrive;
    out.filmReading = filmReading;
    return out;
  };
}

/**
 * The film's read-back for a solver with no pass of its own (PLAN 50d-5d):
 * the frame drawn at the grid's size into a 2D canvas made on first use, and
 * its pixels read. It was a closure in the component, lent to this stage
 * (`readVideoFrame` in `RoomRefs`); it moved here word for word, made once
 * per plate by `plate.ts`. A worker has `OffscreenCanvas` and no `document`:
 * that change is 50d-5e's, not a move's.
 */
export function makeReadVideoFrame({ videoFlowCtxRef }: Pick<EngineState, 'videoFlowCtxRef'>) {
  /** The frame drawn at the grid's size and read back, for a solver with no pass of its own; null when it cannot be read (another origin's video). */
  const readVideoFrame = (v: CanvasImageSource, S: number): Uint8ClampedArray | null => {
    if (!videoFlowCtxRef.current) {
      const c = document.createElement('canvas');
      c.width = S; c.height = S;
      videoFlowCtxRef.current = c.getContext('2d', { willReadFrequently: true });
    }
    const ctx = videoFlowCtxRef.current;
    if (!ctx) return null;
    try {
      ctx.drawImage(v, 0, 0, S, S);
      return ctx.getImageData(0, 0, S, S).data;
    } catch { return null; }
  };
  return readVideoFrame;
}
