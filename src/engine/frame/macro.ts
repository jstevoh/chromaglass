/**
 * The macro camera and its film exposure (PLAN 50c-7d-8): the stage of
 * `renderFrame` that runs right after the housekeeping and the plates'
 * turning and before what the frame is, the blocks under "Macro camera" and
 * "Macro film exposure", moved here from `components/LiquidVisualizer.tsx`
 * as they were written.
 *
 * What it does, in the order the frame has always done it. How far in the
 * camera is, from the Macro Zoom alone (`macroZoomOf`, `macroAmountOf`); on
 * the way in, a fresh subject; while the plate is live and not draining, the
 * camera's move on the active layer's dye and flow, with the music's say in
 * it (bass, beat, treble, energy and Frame Sway) and the hand's aim; then the
 * shot pulled toward the middle by how far along the travel in it is, or the
 * plate-wide framing when the zoom is at 1. Then the film's exposure: the
 * plate's density histogram, read every third cell, gives the level where the
 * densest seventh begins and a near-peak level, the level is held under the
 * patch the camera actually shows, and the film's level and gain are slewed
 * toward them so the exposure drifts rather than pumps.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to one engine with two hosts, the page's worker and the Mac app's
 * Dawn helper (50d, 13-native-6b), which the owner asked to speed up so the
 * plate can be climbed on the Mac's own GPU. This stage reads only boxes the
 * component already owns and the canvas, and the frame's three values (the
 * folded settings, the frame's sound and its real seconds), which come in as
 * arguments. It hands back the three names what the frame is and the draw
 * read (`macroOn`, `macroAmount`, `shot`) in one object made once here and
 * refilled each frame, so the move adds no garbage to a frame.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered. The arrow's signature and the four lines that refill and return
 * the view are the only new lines.
 */
import { roomSway } from '../../lib/plateRock';
import { ferroDropAt, type MacroShot } from '../../lib/macroCamera';
import { GRID_SIZE, dishSpreadOf, macroAmountOf, macroZoomOf } from '../../sim/constants';
import { filmGainOf, filmLevels } from '../../sim/filmExposure';
import type { VisualizerSettings } from '../../types';
import type { ClockRefs } from '../clocks';
import type { PointerRefs } from '../pointer';
import type { Box } from '../types';
import type { Folded } from './fold';
import type { StepRefs } from './stepRefs';

/**
 * What the macro camera reads and writes of the component, each under its
 * own name there: the boxes the steps, the clocks and the pointer already
 * name, by their shapes, and the rest beside them.
 */
export type MacroRefs = Pick<StepRefs, 'fluidsRef' | 'drainFrameRef' | 'activeLayerRef' | 'isActiveRef' | 'kickRef'
  | 'macroCamRef'>
  & Pick<ClockRefs, 'camBassRef' | 'macroShotRef' | 'lastMacroOnRef' | 'filmLevelRef' | 'filmGainRef'>
  & Pick<PointerRefs, 'onAimRef'> & {
  /** The canvas the plate is drawn on: the shot's span is its shape. */
  canvas: HTMLCanvasElement;
  /** The exposure's density histogram, one array for the life of the component. */
  filmHistRef: Box<Uint32Array>;
};

/** What the camera hands the rest of the frame: one object, refilled each frame. */
export interface MacroView {
  /** The zoom is past the plate: the closeup's behaviours are on. */
  macroOn: boolean;
  /** How far along the travel in, 0 at the plate to 1 at twice. */
  macroAmount: number;
  /** The frame's shot (centre and zoom on the plate), `macroShotRef`'s value this frame. */
  shot: MacroShot;
}

/** Seconds between coarse ferrofluid phase reads while Follow tracks a drop (PLAN 29e). */
const PHASE_POLL_S = 0.2;
/** Ease rate (per second) smoothing the tracked drop centre between coarse phase reads. */
const DROP_EASE_RATE = 10;

/**
 * The macro camera and its exposure: made once per effect run beside the
 * housekeeping, called once a frame where the blocks stood, right after the
 * housekeeping, inside the frame's "there is a plate to draw" test.
 */
export function makeMacro(refs: MacroRefs) {
  const {
    fluidsRef, drainFrameRef, activeLayerRef, isActiveRef, kickRef, macroCamRef, camBassRef, macroShotRef,
    lastMacroOnRef, filmLevelRef, filmGainRef, onAimRef, canvas, filmHistRef,
  } = refs;
  const view: MacroView = { macroOn: false, macroAmount: 0, shot: macroShotRef.current };
  let phaseClock = PHASE_POLL_S;
  let phaseGpu: unknown = null;
  let dropHasGoal = false;
  let dropHasCur = false;
  const dropGoal = { x: 0, y: 0 };
  const dropCur = { x: 0, y: 0 };
  return (currentSettings: VisualizerSettings, currentAudioData: Folded['currentAudioData'],
    realDt: number): MacroView => {
    // ── Macro camera ──────────────────────────────────────
    // Locks the frame onto one bead of dye. Off, this stays at the plate-wide
    // framing (centre 0.5,0.5 at zoom 1) and costs nothing.
    /*
      How far in we are, from the zoom alone.

      This used to be `macroMode === true` and nothing else, which made the
      zoom slider inert until a toggle somewhere else was found and turned
      on — and made the closeup a cut rather than a move: one frame at the
      plate, the next at six times on a bead, with a different exposure,
      a different depth of field and a different silhouette.

      The zoom is the control now. At 1 the frame is the whole plate; past
      it the camera picks a subject and pushes in, and `macroAmount` carries
      how far along that travel we are so the closeup's own behaviours can
      fade in over it instead of switching. Fully in by two times, which is
      about where a bead is big enough for any of them to read.

      And the zoom alone: `macroMode` no longer floors it at 4x (PLAN
      QA-32c, the Close-up button gone; see macroZoomOf).
    */
    const wantZoom = macroZoomOf(currentSettings);
    const macroAmount = macroAmountOf(currentSettings);
    const macroOn = wantZoom > 1.005;
    if (macroOn !== lastMacroOnRef.current) {
      lastMacroOnRef.current = macroOn;
      if (macroOn) macroCamRef.current.reset();   // pick a fresh subject on the way in
    }
    if (macroOn && fluidsRef.current.length > 0) {
      if (isActiveRef.current && drainFrameRef.current === 0) {
        const subject = fluidsRef.current[activeLayerRef.current] ?? fluidsRef.current[0];
        const maxDim = Math.max(canvas.width, canvas.height) * 1.5;
        const camBass = currentAudioData ? Math.min(1, currentAudioData.bass / 70) : 0;
        const mode = currentSettings.macroCamera ?? 'hold';
        const gpu = subject.gpu;
        const followFerro = mode === 'follow' && (currentSettings.phaseAmount ?? 0) > 0.002 && !!gpu?.phaseIsLive && !!gpu.readPhaseAsync;
        if (gpu !== phaseGpu || !followFerro) {
          phaseGpu = gpu;
          phaseClock = PHASE_POLL_S;
          dropHasGoal = false;
          dropHasCur = false;
        }
        if (followFerro && gpu.readPhaseAsync) {
          const dt = Math.max(0, Math.min(0.25, realDt));
          phaseClock += dt;
          const ask = phaseClock >= PHASE_POLL_S;
          if (ask) phaseClock = 0;
          if (gpu.readPhaseAsync(ask) && gpu.rbPhaseView && gpu.rbPhaseSize) {
            const found = ferroDropAt(gpu.rbPhaseView, gpu.rbPhaseSize);
            if (found) {
              dropGoal.x = found.x;
              dropGoal.y = found.y;
              dropHasGoal = true;
              if (!dropHasCur) {
                dropCur.x = found.x;
                dropCur.y = found.y;
                dropHasCur = true;
              }
            } else {
              dropHasGoal = false;
              dropHasCur = false;
            }
          }
          if (dropHasGoal && dropHasCur) {
            const k = 1 - Math.exp(-DROP_EASE_RATE * dt);
            dropCur.x += (dropGoal.x - dropCur.x) * k;
            dropCur.y += (dropGoal.y - dropCur.y) * k;
          }
        }
        const drop = dropHasCur ? dropCur : null;
        macroShotRef.current = macroCamRef.current.update(
          { density: subject.readDensity, vx: subject.readVx, vy: subject.readVy, size: GRID_SIZE, drop },
          realDt,
          {
            zoom: wantZoom,
            chase: currentSettings.macroChase ?? 0.6,
            hold: Math.max(0.5, currentSettings.macroHold ?? 5),
            floor: filmLevelRef.current,
            energy: currentAudioData ? Math.min(1, currentAudioData.energy) : 0,
            sync: currentSettings.macroSync ?? 0,
            // How far the music may move the frame (Frame Sway, lib/plateRock.ts):
            // the sync's punch-in, push and tremor ride it, as the plate's own
            // sway does; 0 by default, so the song times the cuts and moves nothing.
            sway: roomSway(currentSettings),
            bass: camBass,
            beat: kickRef.current.kick,
            treble: currentAudioData ? Math.min(1, currentAudioData.treble / 70) : 0,
            spanX: canvas.width / maxDim,
            spanY: canvas.height / maxDim,
            mode,
            aimX: currentSettings.macroAimX ?? 0.5,
            aimY: currentSettings.macroAimY ?? 0.5,
            onLand: onAimRef.current,
          },
        );
        camBassRef.current = camBass;
      }
      /*
        Off the middle over the travel in, not at the first notch: the
        camera goes to its subject at any zoom, and at 1.1x the frame
        moved a fifth of the plate, a lurch on the slider's first step.
      */
      const raw = macroShotRef.current;
      macroShotRef.current = { ...raw, cx: 0.5 + (raw.cx - 0.5) * macroAmount, cy: 0.5 + (raw.cy - 0.5) * macroAmount };
    } else {
      phaseClock = PHASE_POLL_S;
      dropHasGoal = false;
      dropHasCur = false;
      macroShotRef.current = { cx: 0.5, cy: 0.5, zoom: 1, whip: 0 };
    }
    const shot = macroShotRef.current;
    /*
      The dishes as this frame draws them, beside the camera (PLAN 50d-5e-1e).
      The settings here are the corded ones; every hand on the plate has only
      the settings as they were set. With the kick on Dish Spread the wall's
      dish jumped and the colour landed where it had been, 112 cells away.
      Both branches above made this object this frame, so it is written to in
      place.
    */
    shot.dishSpread = dishSpreadOf(currentSettings);

    // ── Macro film exposure ───────────────────────────────────
    // The solver spreads dye into a wash whose absolute density depends on
    // the preset, the audio and how long it has been running. A closeup
    // needs a *subject*, so read the plate's own density histogram each
    // frame and expose for it: everything under the level where the top
    // fifth of the plate begins renders as bare ground, and the range
    // above it is stretched to full opacity. Slewed, so exposure drifts
    // rather than pumping.
    if ((macroOn || (currentSettings.exposure ?? 0) > 0.001) && fluidsRef.current.length > 0) {
      const f0 = fluidsRef.current[activeLayerRef.current] ?? fluidsRef.current[0];
      // The histogram's walk is sim/filmExposure.ts's, which the lab reads too (`npm run gelpool`).
      const read = filmLevels(f0.readDensity, GRID_SIZE, filmHistRef.current);
      let level = read.level;
      /*
        Never above what is in the frame.

        The level is the plate's: where its densest seventh begins. Zoomed
        far in, the frame is a small patch of that plate, and on a look
        that fills evenly the patch can sit wholly under the level, so all
        of it rendered as bare ground. Measured (npm run controls), Macro
        Zoom at 16 turned Poster 1969, Fractal Dream and Clock Glass black.
        So the level stays under the patch actually being shown.
      */
      if (macroOn) {
        const maxDim = Math.max(canvas.width, canvas.height) * 1.5;
        const hx = 0.5 * canvas.width / maxDim / Math.max(1, shot.zoom);
        const hy = 0.5 * canvas.height / maxDim / Math.max(1, shot.zoom);
        let inView = 0, n = 0;
        for (let sj = -3; sj <= 3; sj++) {
          for (let si = -3; si <= 3; si++) {
            const gx = Math.floor((shot.cx + si / 3 * hx) * GRID_SIZE);
            const gy = Math.floor((shot.cy + sj / 3 * hy) * GRID_SIZE);
            if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) continue;
            inView += Math.max(0, f0.readDensity[gx + gy * GRID_SIZE]);
            n++;
          }
        }
        if (n > 0) level = Math.min(level, 0.6 * inView / n);
      }
      // filmGainOf floors the spread: a nearly flat histogram would otherwise
      // produce a huge gain and a hard-edged, binary-looking frame.
      const slew = 1 - Math.exp(-2.5 * Math.min(0.25, realDt));
      filmLevelRef.current += (level - filmLevelRef.current) * slew;
      filmGainRef.current += (filmGainOf(level, read.peakBin) - filmGainRef.current) * slew;
    }
    view.macroOn = macroOn;
    view.macroAmount = macroAmount;
    view.shot = shot;
    return view;
  };
}
