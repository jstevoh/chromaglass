/**
 * What the frame is, and the frame handed to whatever draws it (PLAN
 * 50c-7d-8): the last stage of `renderFrame` inside its "there is a plate to
 * draw" test, the blocks under "What the frame is, before anything is drawn"
 * and "The frame, handed to whatever draws it", moved here from
 * `components/LiquidVisualizer.tsx` as they were written.
 *
 * What it does, in the order the frame has always done it. The values that
 * advance once per drawn frame and that the draw only reads: the closeup
 * detail's slide (`flowRate`, `cellClock`), the kaleidoscope's phase, the
 * gloss light's wander and the plate's rock in it, the stage's clocks (gel,
 * moire, shutters, rack), the second layer's throw, the bubbles packed for
 * the draw, the effects' frame and the beads' mask. Then, only while a render
 * asked for it, the checks' digest of the frame. Then the draw itself
 * (`gpu.renderer.drawFrame`, with everything the renderer reads in its
 * `view`), the intro's first plate frame, the projector window and the
 * remote's and the Live Show's copies drawn in this task, and the flash
 * guard's tiles folded into the next frame's gain.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to one engine with two hosts, the page's worker and the Mac app's
 * Dawn helper (50d, 13-native-6b), which the owner asked to speed up so the
 * plate can be climbed on the Mac's own GPU. With this stage out, what
 * `renderFrame` does with a plate to draw is a list of engine calls. It
 * reads only boxes the component already owns, the canvas, the GPU's state
 * (`gpu`) and the stage's clocks, and the frame's ten values (the render in
 * progress, the folded settings, the frame's sound, its real seconds, its
 * show time, its step count, whether the look blends dark, and the macro
 * camera's three), which come in as arguments. It hands nothing back.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered. The arrow's signature is the only new line.
 */
import { ringFade } from '../liquidRing';
import { magnetsOnPlate } from '../../gpu/plateUniforms';
import { MAX_BUBBLES } from '../../lib/bubbles';
import { CELL_TRAVEL } from '../../lib/detailFlow';
import { dropsLive } from '../../lib/dropImpact';
import { tapFrameCopies } from '../../lib/frameTaps';
import { introPlateFrame } from '../../lib/intro';
import type { MacroShot } from '../../lib/macroCamera';
import { DEFAULT_OUTPUT } from '../../lib/outputConfig';
import { hypot } from '../../lib/hypot';
import { lampRock, roomSway } from '../../lib/plateRock';
import { streamDraws } from '../../lib/rng';
import { showNow } from '../../lib/showClock';
import { turnClocks, turnLumia } from '../../lib/stageClocks';
import { walkFire } from './firelight';
import { makeEdgeWalk } from './edgelight';
import { GRID_SIZE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import type { FrameDigest } from '../../sim/frameTypes';
import type { VisualizerSettings } from '../../types';
import type { ClockRefs } from '../clocks';
import type { DebugRefs } from '../debug';
import type { GpuState } from '../gpuState';
import type { PointerRefs } from '../pointer';
import type { StartRefs } from '../start';
import type { Folded } from './fold';
import type { StepRefs } from './stepRefs';
import { drawnLogo } from '../../lib/logoMelt';

/**
 * What the frame's last stage reads and writes of the component, each under
 * its own name there: the boxes the steps, the clocks, the debug report, the
 * device's start and the pointer already name, by their shapes, and the rest
 * beside them.
 */
export type PresentRefs = Pick<StepRefs, 'c01' | 'fluidsRef' | 'noise2D' | 'harmonyRef' | 'bubblesRef' | 'beadsRef'
  | 'rockRef' | 'coverRef' | 'paceNowRef' | 'magnetHandRef' | 'markRef' | 'rotationAnglesRef' | 'isAutomatedRef'
  | 'isActiveRef' | 'beatClockRef' | 'kickRef' | 'phraseRef' | 'macroCamRef'>
  & Pick<ClockRefs, 'kaleidoPhaseRef' | 'lampRef' | 'fxFrameRef' | 'flashRef' | 'flashGainRef' | 'modRef'
  | 'audioDataRef' | 'tempoMulRef' | 'loudnessRef' | 'kickCountRef' | 'filmLevelRef' | 'filmGainRef' | 'magnetLookRef'
  | 'clocks' | 'wanderClockRef'>
  & Pick<DebugRefs, 'bubbleDebugRef' | 'outputCfgRef' | 'filmRef' | 'spinVelRef'>
  & Pick<StartRefs, 'isDraftRef' | 'postForceRef' | 'postTestRef' | 'fxSeedRef' | 'fxHoldRef' | 'liquidRingRef'>
  & Pick<PointerRefs, 'layer1ViewRef'> & {
  /** The canvas the plate is drawn on, which the projector and the frame taps copy. */
  canvas: HTMLCanvasElement;
  /** The GPU's state: the renderer that draws the frame, the stage and the projector it streams. */
  gpu: GpuState;
};

/** The render in progress: its frame count, and the digest the checks asked for. */
export interface PresentRendering { frame: number; digestOn: boolean; digest: FrameDigest | null }

/**
 * What the frame is and its draw: made once per effect run beside the macro
 * camera, called once a frame where the blocks stood, right after the macro
 * camera, as the last thing inside the frame's "there is a plate to draw"
 * test.
 */
export function makePresent(refs: PresentRefs) {
  const {
    c01, fluidsRef, noise2D, harmonyRef, bubblesRef, beadsRef, rockRef, coverRef, paceNowRef, magnetHandRef, markRef,
    rotationAnglesRef, isAutomatedRef, isActiveRef, beatClockRef, kickRef, phraseRef, macroCamRef, kaleidoPhaseRef,
    lampRef, fxFrameRef, flashRef, flashGainRef, modRef, audioDataRef, tempoMulRef, loudnessRef, kickCountRef,
    filmLevelRef, filmGainRef, magnetLookRef, clocks, bubbleDebugRef, outputCfgRef, filmRef, spinVelRef, isDraftRef,
    postForceRef, postTestRef, fxSeedRef, fxHoldRef, layer1ViewRef, liquidRingRef, canvas, gpu,
    wanderClockRef,
  } = refs;
  const walkEdge = makeEdgeWalk(clocks.edge);
  return (rendering: PresentRendering | null, currentSettings: VisualizerSettings,
    currentAudioData: Folded['currentAudioData'], realDt: number, time: number, simSteps: number,
    isDarkBlend: boolean, macroOn: boolean, macroAmount: number, shot: MacroShot): void => {
    // ── What the frame is, before anything is drawn ───────
    // These advance once per rendered frame, here and not in the draw
    // below, which made them the renderer's business rather than the
    // show's; the draw only reads them (docs/webgpu-plan.md, P3).

    // How far the macro detail slides with the paint: plate-uv per unit
    // of the cell clock per unit of the solver's velocity, which the
    // shader multiplies the packed flow by. Zero at the plate itself,
    // where the detail holds still, as it always has.
    /*
      A constant, and the clock does the work (lib/detailFlow.ts).

      This was one step's travel over this frame's `realDt`, and the
      closeup's cells slide by the flow times their whole life so far, so
      every frame time that was not exactly a sixtieth moved all of them
      at once: the reported jitter at 6x, where the cells are big enough
      to see. Now the lead plate counts its dye's travel step by step
      (`cellClock`) and the cells slide on that, so nothing measured from
      a frame is in it. It also no longer needs the frame's peak speed,
      which it read off a sparse pass over the grid every frame: the flow
      is packed raw, in half float, which needs no range (pack.ts).
    */
    const flowRate = macroOn ? CELL_TRAVEL : 0;
    const cellClock = fluidsRef.current[0]?.cellClock ?? 0;

    // The kaleidoscope's phase is integrated here rather than in the
    // shader, so a change of rate does not move where the rig already is.
    // See the note in the fragment source.
    if (isActiveRef.current) kaleidoPhaseRef.current += (currentSettings.kaleidoSpin ?? 0) * realDt * 6.283185307179586;

    // The gloss's light wanders slowly, and with Frame Sway up the
    // plate's rock moves it too (lib/plateRock.ts); off by default, as a
    // jump on every kick reads as the frame moving. The hot-spot stays on
    // the stage's axis whatever this does (wgsl/lampField.ts, 38a).
    // The rock's length is kept for the frame's uniforms below, which
    // used to call lampRock a second time and spread its pair into
    // Math.hypot: two fresh arrays a frame for one number (46j-2d).
    let lampRockLen = 0;
    {
      const motion = c01(currentSettings.lampMotion ?? 0);
      const rock = rockRef.current;
      const lamp = lampRef.current;
      const [rockLx, rockLy] = lampRock(rock, currentSettings.plateRock, roomSway(currentSettings));
      lampRockLen = hypot(rockLx, rockLy);
      lamp.x = 0.5 + noise2D(time * 0.021, 11.3) * 0.34 * motion + rockLx;
      lamp.y = 0.5 + noise2D(13.7, time * 0.017) * 0.34 * motion + rockLy;
      lamp.x2 = 0.5 - (lamp.x - 0.5) * 0.7 + noise2D(time * 0.019, 27.1) * 0.3 * motion;
      lamp.y2 = 0.5 - (lamp.y - 0.5) * 0.7 + noise2D(29.3, time * 0.023) * 0.3 * motion;
    }

    turnClocks(clocks, realDt, currentSettings);
    walkFire(clocks.fire, currentSettings, currentAudioData, realDt, shot, rotationAnglesRef.current[0] ?? 0, canvas);
    walkEdge(currentSettings, currentAudioData, realDt, shot, rotationAnglesRef.current[0] ?? 0, canvas,
      bubblesRef.current.bubbles, beadsRef.current.beads, fluidsRef.current[0]?.size ?? GRID_SIZE);
    if (isActiveRef.current) turnLumia(clocks, realDt, currentSettings.lumiaSpeed);

    // Second-layer throw: zoom grows with the setting, drift is a slow
    // Lissajous so the two scales slide past each other.
    {
      const variety = Math.max(0, Math.min(2, currentSettings.layerScaleVariety ?? 0));
      const view = layer1ViewRef.current;
      view.zoom = 1 + variety * 1.6;
      view.dx = Math.sin(time * 0.05) * 0.07 * variety;
      view.dy = Math.cos(time * 0.037) * 0.07 * variety;
    }

    // The bubbles are packed for whoever draws them. Fewer bubbles, not
    // fainter ones: the setting governs how many are on the plate, and
    // each one still has to read as a lens rather than as a smudge, so
    // its strength starts well above zero and climbs slowly. Scaling both
    // by the same number made a plate at the new default nearly
    // invisible — the harness caught it as "0 pixels changed".
    {
      const bubbleAmt = c01(currentSettings.bubbles ?? 0);
      // And the ones blown by hand, or let go by an air stone, on a look with none of its own.
      const fizz = c01(currentSettings.bubbleFizz ?? 0);
      const count = bubbleAmt > 0 || fizz > 0 || bubblesRef.current.anyKept ? bubblesRef.current.pack() : 0;
      bubbleDebugRef.current.count = Math.min(MAX_BUBBLES, count);
      // The liquid's own bubbles are glass as real as the look's. On a plate
      // whose Bubbles is at nothing they would draw at the 0.35 floor, a smudge
      // in place of a lens, so the higher of the two dials says how strongly
      // they read. Fizz's own part is the same at every setting: turning it up
      // makes more bubbles, and used to make each one's ring harder as well, up
      // to the strongest there is, which on a scatter of fine beads is a scatter
      // of black outlines (the owner, 2026-12-25: "too distracting"). With Fizz
      // at nothing this is the number it always was.
      // An air stone's on a look with no Bubbles are the same gas and read as strongly as fizz's (57-25).
      const shown = Math.max(bubbleAmt, fizz > 0 || (bubbleAmt <= 0 && bubblesRef.current.hasStone) ? 0.3 : 0);
      bubbleDebugRef.current.strength = Math.min(0.9, 0.35 + shown * 0.8);
      bubbleDebugRef.current.amount = shown;
    }

    // The frame the effects run on.
    fxFrameRef.current = fxHoldRef.current ?? (fxFrameRef.current + 1) >>> 0;

    // The beads, on the frames they moved (`moved()`; null: the last
    // mask stands), drawn on the GPU (14ab-6). Off, the shader is told 0.
    /*
      The field is told here, too, whether the look wants rings or drops. It
      is told in its step (`stepPlateBeads`), and that was the only place,
      but a frame is drawn before the first step: the page opens, the plate
      is up and the solver is still waiting for its kernels. The field is
      new then, so it says it moved, and it had never been stepped, so it
      still held the 0 it is made with and handed the plate a mask of rings.
      A look of drops builds the rings' kernel behind the show
      (`BeadMask.prepare`), so the plate compiled it on that frame, and made
      the mask's texture square only to make it again twice as wide one step
      later. The Mac's startup check read it on 2027-01-01 as the one
      pipeline built on a frame in Classic's opening (`plate/beadRings`);
      in the cloud `node scripts/openingtime.mjs --bar` read 1 built on a
      frame, and 0 with this line. Setting it is one comparison on a frame
      where it has not changed, and the step's own line stays, because the
      step reads the number before any frame is presented.
    */
    const beadsOn = (currentSettings.beads ?? 0) > 0;
    if (beadsOn) beadsRef.current.drops = currentSettings.beadDrops ?? 0;
    const beadMask = beadsOn ? beadsRef.current.moved() : null;

    const beatPhase = beatClockRef.current?.period > 0
      ? (((time * 1000 - beatClockRef.current.nextBeat) / beatClockRef.current.period) % 1.0 + 1.0) % 1.0
      : 0;

    // ── The frame, handed to whatever draws it ────────────
    // The renderer reads the show's state through `view` and nothing
    // else, which is what lets a second one take the same call
    // (docs/webgpu-plan.md, P3).
    /*
      The checks' digest of this frame (see `FrameDigest`), taken here,
      after everything the frame decides and before it is drawn. Only
      while a render that asked for it is running: live, and in a render
      nobody is comparing, this is one property read.
    */
    if (rendering?.digestOn) {
      const f0 = fluidsRef.current[0];
      const rd = f0?.readDensity, rvx = f0?.readVx;
      const cell = (fx: number, fy: number) => Math.floor(fx * GRID_SIZE) + Math.floor(fy * GRID_SIZE) * GRID_SIZE;
      let settingsHash = 0x811c9dc5;
      const js = JSON.stringify(currentSettings);
      for (let i = 0; i < js.length; i++) { settingsHash ^= js.charCodeAt(i); settingsHash = Math.imul(settingsHash, 0x01000193); }
      rendering.digest = {
        frame: rendering.frame,
        showNow: showNow(),
        realDt,
        simTime: time,
        steps: simSteps,
        canvas: `${canvas.width}x${canvas.height}`,
        grid: f0?.gpu?.N ?? 0,
        layers: fluidsRef.current.length,
        settings: (settingsHash >>> 0).toString(16),
        active: isActiveRef.current,
        evolve: isAutomatedRef.current,
        audioEnergy: currentAudioData?.energy ?? -1,
        audioBass: currentAudioData?.bass ?? -1,
        kick: kickRef.current.kick,
        kicks: kickCountRef.current,
        // What moves the whole frame rather than the liquid (Frame Sway,
        // lib/plateRock.ts): the cover glass's slide handed to the plate
        // (m/s; the liquid goes at half of it), the lamp's share of the
        // rock, and how far the beat turns a kaleidoscope. `npm run render-app` holds them at 0 by default.
        coverVx: coverRef.current.vx,
        coverVy: coverRef.current.vy,
        leanX: coverRef.current.leanX ?? 0,
        leanY: coverRef.current.leanY ?? 0,
        lampRock: lampRockLen,
        beatSway: roomSway(currentSettings),
        loudness: loudnessRef.current,
        tempoMul: tempoMulRef.current,
        phraseDrive: phraseRef.current.drive,
        phraseGust: phraseRef.current.gust,
        phraseDrift: phraseRef.current.drift,
        lfo1: modRef.current.value('lfo1'),
        lfo4: modRef.current.value('lfo4'),
        clockLean: f0?.clockLeanNow ?? 0,
        dt: f0?.dt ?? 0,
        solverSteps: f0?.stepCount ?? 0,
        meanDensity: f0?.meanDensity ?? 0,
        angle: rotationAnglesRef.current[0] ?? 0,
        spin: spinVelRef.current[0] ?? 0,
        rockX: rockRef.current.x,
        rockY: rockRef.current.y,
        lampX: lampRef.current.x,
        lampY: lampRef.current.y,
        // The show's own seconds, the stage clocks (copied as strings so later
        // frames cannot rewrite an earlier digest), the beat's phase and the
        // closeup's cell slide (PLAN 46-0c-g).
        seconds: wanderClockRef.current,
        gel: clocks.gel,
        moire: clocks.moire,
        cut: clocks.cut,
        lumia: clocks.lumia,
        shutters: clocks.shutters.join(','),
        lamps: clocks.lamps.join(','),
        rack: clocks.rack.share.join(','),
        kaleido: kaleidoPhaseRef.current,
        beatPhase,
        flowRate,
        filmLevel: filmLevelRef.current,
        filmGain: filmGainRef.current,
        flashGain: flashGainRef.current,
        shot: `${shot.cx},${shot.cy},${shot.zoom}`,
        harmony: harmonyRef.current.join(','),
        beads: beadsRef.current.beads.length,
        bubbles: bubblesRef.current.bubbles.length,
        diceLay: DICE.lay.draws,
        diceMusic: DICE.music.draws,
        diceEvolve: DICE.evolve.draws,
        dicePalette: DICE.palette.draws,
        diceFluid: f0?.rng.draws ?? 0,
        // The plate's other streams, by name (null: not asked for yet),
        // so a stream that drew once more in one render than the other
        // names itself in render-app's log.
        diceHands: streamDraws('plate.hands'),
        diceLiquids: streamDraws('plate.liquids'),
        diceChemistry: streamDraws('plate.chemistry'),
        diceBeads: streamDraws('plate.beads'),
        diceBubbles: streamDraws('plate.bubbles'),
        diceMacro: streamDraws('plate.macro'),
        diceModulators: streamDraws('plate.modulators'),
        dicePhrasing: streamDraws('plate.phrasing'),
        macroClock: macroCamRef.current.time,
        cellClock: f0?.cellClock ?? null,
        magnetHand: magnetHandRef.current ? `${magnetHandRef.current.x},${magnetHandRef.current.y},${magnetHandRef.current.at}` : 'none',
        magnetLook: magnetLookRef.current ? `${magnetLookRef.current.x},${magnetLookRef.current.y}` : 'none',
        rbCentre: rd?.[cell(0.5, 0.5)] ?? -1,
        rbA: rd?.[cell(0.3, 0.3)] ?? -1,
        rbB: rd?.[cell(0.7, 0.35)] ?? -1,
        rbC: rd?.[cell(0.4, 0.72)] ?? -1,
        rbVx: rvx?.[cell(0.5, 0.5)] ?? -1,
        tip: f0 ? `${f0.drops.trickle},${dropsLive(f0.drops)}` : '',
        fxFrame: fxFrameRef.current,
      };
    }
    const seen = gpu.renderer?.drawFrame({
      settings: currentSettings, time, seconds: wanderClockRef.current, lumiaSeconds: wanderClockRef.current + clocks.lumia, shot,
      macroOn, macroAmount, isDarkBlend,
      flowRate, cellClock,
      // The top glass's lean on the pool (Rock Depth, lib/coverLean.ts).
      leanX: coverRef.current.leanX, leanY: coverRef.current.leanY,
      rotations: rotationAnglesRef.current,
      harmony: harmonyRef.current,
      lamp: lampRef.current,
      magnets: magnetsOnPlate(fluidsRef.current[0]?.lastStep ?? null),
      fires: clocks.fire, edges: clocks.edge,
      gelAngle: clocks.gel, moireTurn: clocks.moire, cutTurn: clocks.cut, shutters: clocks.shutters, lamps: clocks.lamps, rack: clocks.rack.share,
      kaleidoPhase: kaleidoPhaseRef.current,
      layer1: layer1ViewRef.current,
      bubbles: bubbleDebugRef.current,
      bubblePack: { packed: bubblesRef.current.packed, shape: bubblesRef.current.packedShape },
      // The fade up from black on a new device that opened on the kept liquid (PLAN 54r-4, engine/liquidRing.ts).
      dimmerGain: flashGainRef.current * paceNowRef.current.dim * ringFade(liquidRingRef.current, performance.now()),
      filmLevel: filmLevelRef.current,
      filmGain: filmGainRef.current,
      // Drawn from its picture or, on the Mac app's helper, from its pixels (PLAN 13-native-6c-4).
      mark: drawnLogo(markRef.current),
      film: filmRef.current,
      audio: {
        pitchClass: audioDataRef.current?.features?.pitchClass ?? 0,
        brightness: audioDataRef.current?.features?.brightness ?? 0,
        beatPhase,
        // How far the beat may turn and breathe the frame (Frame Sway, lib/plateRock.ts).
        beatSway: roomSway(currentSettings),
      },
      beadMask,
      outputCfg: rendering ? DEFAULT_OUTPUT : outputCfgRef.current,
      postForce: postForceRef.current,
      postTest: postTestRef.current,
      fxFrame: fxFrameRef.current,
      fxSeed: fxSeedRef.current,
    }, fluidsRef.current) ?? null;
    // The intro was covering for this frame: the first with a step in it,
    // or the first at all when the show opens paused. The fade begins on
    // the frame the plate is presented, so the plate is never held back.
    introPlateFrame((fluidsRef.current[0]?.stepCount ?? 0) > 0 || !isActiveRef.current);

    /*
      The projector window, in this task (docs/webgpu-plan.md, P3).

      It used to pull: its own rAF, drawing this canvas into its own. A
      presented WebGPU canvas answers that with black, so the projector
      draws it here instead — in the frame task that drew it, where the
      canvas is readable on either engine — and the mirror keeps only the
      letterbox and its own size.
    */
    const mirror = isDraftRef.current ? undefined : (window as unknown as { __chromaglassMirror?: (c: HTMLCanvasElement) => void }).__chromaglassMirror;
    if (mirror) {
      try { mirror(canvas); } catch { /* the projector window went away mid-frame */ }
    }
    // The remote's Draw and the Live Show, in this task (lib/frameTaps.ts).
    if (!isDraftRef.current) tapFrameCopies(canvas, gpu.stage?.painted ? gpu.projector?.streamCanvas ?? null : null);

    // The flash guard: the tiles the frame just read, folded into the
    // next frame's gain.
    if (seen !== null) flashGainRef.current = flashRef.current.sampleTiles(showNow(), seen);
    else if (flashGainRef.current !== 1) { flashRef.current.reset(); flashGainRef.current = 1; }
  };
}
