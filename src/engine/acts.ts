/**
 * The handle's acts, made once (PLAN 50d-5d-1).
 *
 * What the app may ask of the plate (`LiquidVisualizerHandle`, `handle.ts`):
 * a Go, the palette and its lock, the layers' report, a snapshot for Undo and
 * its restore, a theme's pour, the back plate's look, the stage's size, a
 * title as ink. They were the component's `useImperativeHandle`, about four
 * hundred lines that React made again as new closures on every render, and
 * none of them read React: each reads and writes boxes of the engine's state
 * and its inbox, or calls the plate's own helpers (`plate.ts`). So they live
 * here beside the stages, made from the same three things, once per plate:
 * the component makes them with `useState` and gives them as its handle, and
 * a worker (50d-5e) or the Mac helper answers its asks from the same object.
 *
 * Two things are the page's and come in `page`: `emit` (the engine's voice,
 * which the back plate's refusal and the stage's `staged` event speak
 * through), and the film. (The stage's flag was React's setter and the sound
 * a box the page filled, both lent, until 50d-5d-2 made the one an event and
 * the other the inbox's `ear`, which a pour's strength reads.) The film's
 * six acts make a `<video>` on the document, open the camera and ask the
 * browser's picker for a window (`components/plateFilm.ts`): a worker has no
 * document, so they stay on the page, and the frame reads only what they leave
 * in `filmRef`, as it did. The acts are moved verbatim: the same bodies, the
 * same comments, the same order.
 */
import { harmonyColor, PALETTE_RGB, pickHarmony } from '../constants';
import { dyeRoomOf, lookTarget as dyeLookTarget } from '../lib/dyeTarget';
import { dropMoveClone, dropMoveReset } from '../lib/dropMoves';
import { queueInkTitle } from '../lib/inkTitleRun';
import { seedPourImage } from '../lib/pourMapBridge';
import { rgbToHex } from '../lib/layerSwatch';
import { stepDisplacement } from '../lib/detailFlow';
import { motionFromGrid, motionOf, type LayerMotion, type PlateMotion } from '../lib/liquidMotion';
import { zonesFromLayers, type ZoneLayerGrid } from '../lib/plateZones';
import { lookOrigin, registerSavedPresetOrigin } from '../lib/lookOrigin';
import { melodyLine, type MelodyLine } from '../lib/melodyWalk';
import { plateAreas, type PlateArea } from '../lib/plateAreas';
import { clockIsFixed, showNow } from '../lib/showClock';
import { rackDeck, rackStage } from '../lib/stageClocks';
import { lookBuildOf } from '../lib/lookBuild';
import { registerLookBuild } from './build';
import { LIQUIDS_BY_ID, PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, WORKING_DYES } from '../presetPlate';
import { GRID_SCALE, GRID_SIZE, macroAmountOf } from '../sim/constants';
import { DICE, harmonyWithin, PALETTE_COUNT, windowOf } from '../sim/dice';
import { handleNoteVoiceEvent } from '../sim/noteVoicesStep';
import { applyPlateSnapshot, buildPlateSnapshot, type PlateSnapshotData } from '../sim/plateSnapshot';
import { c01 } from './gesture';
import type { FilmActs, LiquidVisualizerHandle, PlateSnapshot } from './handle';
import type { Emit } from './inbox';
import type { EngineInbox } from './mount';
import { recolourHandoff } from './paletteRecolour';
import { handHas, makeHandBlend } from './handBlend';
import type { PlateHelpers } from './plate';
import type { EngineState } from './state';
import { hypot } from '../lib/hypot';

/** What the acts take from the page that holds the plate (this file's header says why each). */
export interface ActsPage {
  emit: Emit;
  film: FilmActs;
}

/** The plate's handle: every act the app may ask of it, made once per plate. */
export function makeActs(state: EngineState, inbox: EngineInbox, plate: PlateHelpers, page: ActsPage): LiquidVisualizerHandle {
  const {
    drainFrameRef, fluidsRef, harmonyRef, backLookRef, harmonyLockRef, journeyRef, paletteWindowRef,
    presetContractRef, backDyesRef, backHandoffRef, beadsRef, bubblesRef, dropMoveRef, externalTiltRef, modRef,
    inkTitleRef, markRef, videoFlowRef, videoPourRef, areaBottlesRef, areasRef, injectStyleRef,
    plateLiquidsRef, dishSpinRef, liquidSpinRef, rotationAnglesRef, spinVelRef, livePresetRef, kickCountRef,
    songShapeRef, melodyLineRef, noteVoicesRef, songEventsRef, voiceDropsRef, barGridRef, autoEventsRef,
    frameBubblesRef, paceTargetRef, macroCamRef, governorRef, reladderRef, resizeRef, stageRef, drawnRectRef,
    lastMacroOnRef, renderApiRef, wallPointRef, laidPresetRef, handoffRef, handFadeRef,
  } = state;
  const {
    activeLayerRef, settingsRef, isActiveRef, clearTriggerRef, drainTriggerRef, seedCountRef, lastClearTrigger,
    lastDrainTrigger, lastSeedCount, audioDataRef,
  } = inbox;
  const { clocks, floodPour, harmonyFromContract, harmonyOf, layPlateRef, applyGestureAt, actAt, build } = plate;
  const { emit, film } = page;
  // Whether a stage holds the plate, told to the page (PLAN 50d-5d-2): the setter it lent before.
  const setStaged = (staged: boolean) => emit({ type: 'event', at: performance.now(), event: { event: 'staged', staged } });
  const backFree = () => !(stageRef.current || backLookRef.current.active);
  // Reused scratch for `motionReport` so listening at 20 Hz allocates nothing per report (PLAN 61a-4).
  const motionSlots: LayerMotion[] = [];
  const motionLayers: LayerMotion[] = [];
  const motionOut: PlateMotion = { speed: 0, turning: 0, driftX: 0, driftY: 0 };
  const acts: LiquidVisualizerHandle = {
    render: () => renderApiRef.current,
    governor: () => governorRef.current,
    drawnRect: () => drawnRectRef.current?.() ?? null,
    /*
      Numbers, not a photograph.

      `npm run shelf`'s sibling instrument reads this several times a second,
      and a readback of the plate at that rate would cost more than the show
      it is supposed to accompany. The solver already keeps a mean and a mean
      colour; the only new work is sampling the density it has already read
      back at a few fixed places, so four voices can be lit by four different
      parts of the glass instead of all by the same average.
    */
    plateReading: (voices: number) => {
      const fluid = fluidsRef.current[0];
      if (!fluid) return null;
      const d = fluid.readDensity;
      if (!d || !d.length) return null;
      const cells: number[] = [];
      const n = Math.max(1, voices);
      for (let i = 0; i < n; i++) {
        // A ring inside the dish, turning slowly, so the voices are lit by
        // different weather rather than by one spot that may never get wet.
        const a = (i / n) * Math.PI * 2 + showNow() * 0.00002;
        const rr = 0.28 * GRID_SIZE;
        const x = Math.round(GRID_SIZE / 2 + Math.cos(a) * rr);
        const y = Math.round(GRID_SIZE / 2 + Math.sin(a) * rr);
        const idx = Math.max(0, Math.min(d.length - 1, x + y * GRID_SIZE));
        cells.push(Number.isFinite(d[idx]) ? d[idx] : 0);
      }
      /*
        And how the plate is moving: its mean speed and its mean turn, from
        the flow already read back, every eighth cell each way. The
        instrument's pulse and its air follow these, so a stirred plate
        sounds busier than a still one.
      */
      const vx = fluid.readVx, vy = fluid.readVy;
      let speed = 0, curl = 0, m = 0;
      if (vx?.length && vy?.length) {
        for (let j = 8; j < GRID_SIZE - 8; j += 8) {
          for (let i = 8; i < GRID_SIZE - 8; i += 8) {
            const k = i + j * GRID_SIZE;
            const u = vx[k], v = vy[k];
            if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
            speed += hypot(u, v);
            // Turn about the middle: r × v, normalised by r.
            const rx = i - GRID_SIZE / 2, ry = j - GRID_SIZE / 2;
            curl += (rx * v - ry * u) / Math.max(1, hypot(rx, ry));
            m++;
          }
        }
      }
      const c = fluid.meanColor;
      return {
        wetness: Number.isFinite(fluid.meanDensity) ? fluid.meanDensity : 0,
        colour: [c?.[0] ?? 0, c?.[1] ?? 0, c?.[2] ?? 0] as [number, number, number],
        cells,
        flow: m ? speed / m : 0,
        swirl: m ? curl / m : 0,
      };
    },
    injectImage: (imageData: ImageData) => {
      const layer = activeLayerRef.current;
      const fluid = fluidsRef.current[layer];
      if (fluid) {
        fluid.injectImage(imageData);
        if (layer === 0) seedPourImage(imageData, rotationAnglesRef.current[0] ?? 0);
      }
    },
    /*
      PLAN 14ab-1: the pour paused and played its video on every frame. The
      app called this once a frame with the same element, and this paused
      whatever was pouring before taking the new one, so the one video was
      paused and played sixty times a second: a stutter on Chrome, and on
      Safari a play() promise refused every frame. The frame loop reads the
      video itself (below, "Video Pour"), so this is now a hand-over, called
      once: the same element again only makes sure it is playing.
    */
    pourVideo: (video: HTMLVideoElement) => {
      if (videoPourRef.current === video) {
        if (video.paused) video.play().catch(() => { /* plays on the next gesture */ });
        return;
      }
      videoPourRef.current?.pause();
      videoPourRef.current = video;
      videoFlowRef.current.source = null;   // the last video's frame is no reference for this one's motion
      video.play().catch(() => { /* plays on the next gesture */ });
    },
    stopPourVideo: () => {
      if (videoPourRef.current) {
        videoPourRef.current.pause();
        videoPourRef.current = null;
      }
    },
    // A title as ink at the solver's grid, swept away by the wash (PLAN 37x-10, lib/inkTitleRun.ts).
    pourText: (rows, opts) => queueInkTitle(inkTitleRef.current, rows, opts),
    kicks: () => kickCountRef.current,
    songShape: () => ({ now: { ...songShapeRef.current.now }, bar: { ...barGridRef.current.now }, events: songEventsRef.current.slice() }),
    // Off the closeup the camera is not running, and the centre it last had is
    // from some earlier closeup: an aim written from it would move the aim the
    // owner set to a place nobody is looking at.
    macroCentre: () => (lastMacroOnRef.current ? macroCamRef.current.centre : null),
    pace: (sample) => { paceTargetRef.current = { activity: sample.activity, dim: sample.dim }; },
    pour: (gust = 0.8) => {
      const energy = Math.min(1, audioDataRef.current?.energy ?? 0);
      floodPour(c01(gust), energy, frameBubblesRef.current, DICE.pour, DICE.pour);
    },
    stepDyes: () => {
      const w = paletteWindowRef.current;
      const n = presetContractRef.current?.length ?? 0;
      paletteWindowRef.current = { size: w.size ?? Math.max(1, Math.min(3, n > 1 ? n - 1 : 1)), lead: w.lead + 1 };
      if (harmonyLockRef.current) return;
      const contract = presetContractRef.current;
      if (contract) harmonyRef.current = harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0);
    },
    applyPreset: (presetId: string, extras, phase) => {
      // A user's preset carries its own dyes and injection styles; register
      // them under its id so seeding and adoption find them like a built-in.
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      else if (extras && !extras.contract) delete PRESET_CONTRACTS[presetId];
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      // Before the lay: the lay asks what this id is a copy of.
      if (extras && 'fromPreset' in extras) registerSavedPresetOrigin(presetId, extras.fromPreset);
      layPlateRef.current(presetId, false, phase);
    },
    /*
      What is on each layer.

      A layer was "Layer 1" and "Layer 2" and nothing else: no way to tell an
      empty one from a full one, which dyes were on it, or whether it was
      contributing anything to what you can see. So switching between them was
      blind, and anything that happened to change at the same time looked like
      the switch having done it — which is exactly the confusion this is here
      to remove.

      Both numbers come from sums the solver already keeps, so this costs a
      read of two fields per layer and nothing per frame.
    */
    layerReport: () => fluidsRef.current.slice(0, Math.max(1, Math.round(settingsRef.current.layerCount ?? 1))).map((f, i) => ({
      index: i,
      // How full it is. The scale is generous: a plate reads as busy long
      // before its mean density approaches one.
      fill: Math.max(0, Math.min(1, (f?.meanDensity ?? 0) / 0.35)),
      colour: f ? rgbToHex(f.meanColor[0], f.meanColor[1], f.meanColor[2]) : '#000000',
    })),
    motionReport: () => {
      const fluids = fluidsRef.current;
      const count = Math.min(fluids.length, Math.max(1, Math.round(settingsRef.current.layerCount ?? 1)));
      motionLayers.length = 0;
      // Frozen or draining, the frame does not step the solver (`step.ts`), so the last step's rate and
      // velocity stay where they were: a held picture went on reading as moving. Still is 0 (docs/link.md).
      const held = !isActiveRef.current || drainFrameRef.current > 0;
      for (let i = 0; i < count; i++) {
        const f = fluids[i];
        const p = f?.lastStep;
        if (!p || (f.gpu && f.gpu.rbDyeLanded < 0)) continue;
        let slot = motionSlots[motionLayers.length];
        if (!slot) {
          slot = { speed: 0, turning: 0, driftX: 0, driftY: 0, fill: 0, angle: 0 };
          motionSlots[motionLayers.length] = slot;
        }
        const sec = p.magnetSeconds ?? 1 / 60;
        const perUnit = !held && sec > 0 ? stepDisplacement(p.dt, p.advection, f.gpu?.N ?? f.size) / sec : 0;
        // Read the mirror `syncFromGpu` already refreshes via ReadGate — no extra GPU readback or dispatch.
        motionFromGrid(f.readDensity, f.readVx, f.readVy, f.size, f.thinGap, perUnit, slot);
        slot.fill = Math.max(0, Math.min(1, (f.meanDensity ?? 0) / 0.35));
        slot.angle = rotationAnglesRef.current[i] ?? 0;
        motionLayers.push(slot);
      }
      return motionLayers.length ? motionOf(motionLayers, motionOut) : null;
    },
    zonesReport: () => {
      const fluids = fluidsRef.current;
      const count = Math.min(fluids.length, Math.max(1, Math.round(settingsRef.current.layerCount ?? 1)));
      const grids: ZoneLayerGrid[] = [];
      for (let i = 0; i < count; i++) {
        const f = fluids[i];
        if (!f || (f.gpu && f.gpu.rbDyeLanded < 0)) continue;
        grids.push({
          rgba: f.gpu ? f.gpu.rbDyeView : null,
          r: f.gpu ? null : f.densityR,
          g: f.gpu ? null : f.densityG,
          b: f.gpu ? null : f.densityB,
          size: f.size,
          thinGap: f.thinGap,
          angle: rotationAnglesRef.current[i] ?? 0,
        });
      }
      return grids.length ? zonesFromLayers(grids) : null;
    },
    /*
      The same target the regulator holds the plate to (`stepDecay`), without
      the hand bank, read against the plate's mean density: a few reads a
      second from the picked bottle, nothing per frame.
    */
    dyeRoom: () => {
      const f = fluidsRef.current[activeLayerRef.current];
      if (!f) return 1;
      const st = settingsRef.current;
      const budget = dyeLookTarget(f.seedMean, st.dyeBudget ?? 0.85, f.seedBudget);
      return dyeRoomOf(f.meanDensity, budget + (0.28 - budget) * macroAmountOf(st));
    },
    describePlate: () => ({
      contract: presetContractRef.current ? [...presetContractRef.current] : null,
      injectStyles: [...injectStyleRef.current],
      liquids: [...plateLiquidsRef.current],
      fromPreset: lookOrigin(livePresetRef.current ?? '') !== (livePresetRef.current ?? '') ? lookOrigin(livePresetRef.current ?? '') : null,
    }),
    adoptPreset: (presetId: string, extras) => {
      if (handHas(state, presetId)) return;
      // The sequencer changing stage: the plate keeps what is on it, and the
      // new dyes and injection style take over from here. It is still the look
      // that is live, so a rebuild after a lost context puts this one back and
      // not the one that was clear-seeded three songs ago.
      livePresetRef.current = presetId;
      if (extras && 'fromPreset' in extras) registerSavedPresetOrigin(presetId, extras.fromPreset);
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      presetContractRef.current = PRESET_CONTRACTS[presetId] ?? null;
      journeyRef.current = { lead: 0, lastAt: -1 };
      injectStyleRef.current = PRESET_INJECT_STYLES[presetId] || ['drop'];
      // The plate keeps what is already dissolved in it; from here the new
      // preset's liquids are what gets poured, and into its areas if it has any.
      plateLiquidsRef.current = PRESET_LIQUIDS[presetId] ?? [];
      areasRef.current = plateAreas(presetId);
      melodyLineRef.current = melodyLine(presetId);
      areaBottlesRef.current = true;
      // The parts picked by hand, from the settings the plate holds: the new
      // look's own when they came first, and the frame's watch puts them
      // right when they come after (engine/build.ts).
      build.fill(presetId, build.take(presetId));
      if (!harmonyLockRef.current) {
        const contract = presetContractRef.current;
        harmonyRef.current = contract ? harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0) : pickHarmony();
      }
    },
    handBlend: makeHandBlend(state, build, () => (settingsRef.current.hueJourney ?? 0) > 0, (id, extras) => acts.adoptPreset(id, extras)),
    handoff: (seconds: number, phase) => {
      handFadeRef.current = null;
      if (!(seconds > 0)) { handoffRef.current = null; return; }
      const now = showNow();
      handoffRef.current = { start: now, dur: seconds * 1000, last: now, poured: 0, dosed: 0, seeds: null, phase };
      // The look being handed to was adopted a line before the app called this, from
      // its tables; its hand-picked parts come with its phase (engine/build.ts).
      // The adopt took the old look's from the settings the plate still holds; where the
      // dyes differ, the palette turns to the new look's (build.ts retake).
      build.retake(livePresetRef.current, build.partsOf(phase), (settingsRef.current.hueJourney ?? 0) > 0);
    },
    rack: (seconds, back, two) => rackStage(clocks, seconds, !!back, !backDyesRef.current, !!two),
    deck: (seconds, to) => rackDeck(clocks, seconds, to),
    // Said on its own as well, because a page whose engine is a worker answers
    // `pinBack` before the engine has heard it (`plateWorker.ts`), by this.
    backFree,
    pinBack: (id, name) => {
      if (!backFree()) return false;
      backDyesRef.current = { id, contract: presetContractRef.current, harmony: harmonyRef.current.slice(), styles: injectStyleRef.current, liquids: plateLiquidsRef.current };
      backLookRef.current.send({ ...settingsRef.current }, settingsRef.current, showNow(), 0, id, name);
      return true;
    },
    sendBack: (presetId, look, seconds, name = null, extras) => {
      // Not while a render owns both plates (see `resetStamps`).
      if (stageRef.current) { emit({ type: 'event', at: performance.now(), event: { event: 'backLookCleared' } }); return; }
      const now = showNow();
      if (presetId === null || !look) {
        // Following the front again: its settings fade back to the front's and
        // it pours the front's dyes; what is on it stays, taken over, not wiped.
        backLookRef.current.send(null, settingsRef.current, now, seconds);
        backDyesRef.current = null;
        backHandoffRef.current = null;
        return;
      }
      // A user preset's dyes, registered as `adoptPreset` does, without
      // touching the front's refs.
      if (extras && 'fromPreset' in extras) registerSavedPresetOrigin(presetId, extras.fromPreset);
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      // The back look's hand-picked parts, from the settings sent with it (engine/build.ts).
      const made = lookBuildOf(look);
      registerLookBuild(presetId, made);
      const contract = made.dyes ?? PRESET_CONTRACTS[presetId] ?? null;
      backDyesRef.current = {
        id: presetId,
        contract,
        // The front's sequencer windows and hue journey are the front's; the
        // back plate takes its look's dyes whole, as a look laid fresh does.
        // A look with no dyes of its own takes what its seed lays (below);
        // until then the front's working palette, unless that is a palette
        // lock, which colours only the front and a back that follows it
        // (see `harmonyOf`): then a palette of its own.
        harmony: contract ? (contract.length <= WORKING_DYES ? windowOf(contract, null, 0) : harmonyWithin(contract)) : (harmonyLockRef.current ? pickHarmony() : harmonyRef.current),
        styles: made.pours ?? (PRESET_INJECT_STYLES[presetId] || ['drop']),
        liquids: made.liquids ?? PRESET_LIQUIDS[presetId] ?? [],
      };
      backLookRef.current.send(look, settingsRef.current, now, seconds, presetId, name);
      // A Go's handover, at least a second: a cut onto a full plate reads as a glitch.
      backHandoffRef.current = { start: now, dur: Math.max(1, seconds) * 1000, last: now, poured: 0, seed: null };
    },
    setPaletteWindow: (size: number | null, lead: number) => {
      paletteWindowRef.current = { size: size === null ? null : Math.max(1, Math.round(size)), lead: Math.round(lead) };
      if (harmonyLockRef.current) return;
      const contract = presetContractRef.current;
      if (contract) harmonyRef.current = harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0);
    },
    setInjectStyle: (styles: string[]) => {
      injectStyleRef.current = styles;
    },
    setPlateLiquids: (ids: string[]) => {
      plateLiquidsRef.current = ids.filter(id => LIQUIDS_BY_ID.has(id));
      areaBottlesRef.current = false;
    },
    setHarmony: (indices: number[]) => {
      // Music-driven harmony never overrides an explicit user palette lock
      if (harmonyLockRef.current) return;
      if (indices.length > 0 && indices.every(i => i >= 0 && i < PALETTE_COUNT)) {
        // A song's identity colours the show, but inside the preset's dyes.
        const contract = presetContractRef.current;
        if (!contract) { harmonyRef.current = indices; return; }
        const inside = indices.filter(i => contract.includes(i));
        harmonyRef.current = inside.length >= 2 ? inside : harmonyWithin(contract);
      }
    },
    setExternalTilt: (x: number, y: number) => {
      // A phone's tilt is the room's hand, not the song's: a render hears
      // only its song (see `VisualizerRender`), so it is not taken while the
      // show clock is the film's.
      if (clockIsFixed()) return;
      const t = externalTiltRef.current;
      t.x = Math.max(-1, Math.min(1, x));
      t.y = Math.max(-1, Math.min(1, y));
      t.at = showNow() * 0.001;
    },
    setStage: (size) => {
      stageRef.current = size && size.width > 0 && size.height > 0 ? { width: Math.round(size.width), height: Math.round(size.height) } : null;
      setStaged(stageRef.current !== null);
      reladderRef.current();
      resizeRef.current();
    },
    ...film,
    loadMark: (source, width, height) => {
      markRef.current = { source, aspect: width > 0 && height > 0 ? width / height : 1, dirty: true };
    },
    clearMark: () => { markRef.current = null; },
    // A struck note and a note's voice wait on the hands' line (heldGestures.ts, PLAN.md 54i-2d): held to the note's own
    // stamp plus the Input Delay, behind every gesture made before them, so a pad's strike lands in the frame its
    // gesture does. At delay 0 `actAt` runs the act here and now, as these two always did. The voice reads the show
    // clock and its boxes inside the act, when it lands, not when it was asked for: it starts at the time it is heard.
    fireEnvelopes: (velocity = 1, source, at) => actAt(() => modRef.current.strike(velocity, source), at),
    noteVoice: (e, target, at = e.at) => actAt(() => handleNoteVoiceEvent(noteVoicesRef.current, voiceDropsRef.current, e, target, melodyLineRef.current, showNow() * 0.001), at),
    setHarmonyLock: (indices: number[] | null, recolourSeconds = 0) => {
      harmonyLockRef.current = indices;
      if (indices) harmonyRef.current = indices;
      handoffRef.current = recolourHandoff(handoffRef.current, showNow(), recolourSeconds);
    },
    evolvePalette: () => {
      if (harmonyLockRef.current || (settingsRef.current.hueJourney ?? 0) > 0) return;
      harmonyRef.current = presetContractRef.current ? harmonyFromContract(presetContractRef.current, false) : pickHarmony();
      autoEventsRef.current.palettes = (autoEventsRef.current.palettes ?? 0) + 1;
    },
    triggerTheme: (theme: string, energy = 0.6) => {
      const af = fluidsRef.current[activeLayerRef.current];
      if (!af || drainFrameRef.current > 0) return;
      const S = GRID_SIZE;
      const rx = () => Math.floor(S * 0.2 + DICE.hands.float() * S * 0.6);
      const pick = (idxs: number[]) => PALETTE_RGB[DICE.hands.pick(idxs)];
      const amt = 4 + energy * 8;

      switch (theme) {
        case 'fire': { // warm palette, low placement, heat drives it upward
          const c = pick([0, 1, 3]);
          const x = rx(), y = Math.floor(S * 0.75);
          af.autoInject('splatter', x, y, amt, c.r, c.g, c.b, energy);
          af.addTemp(x, y, 3 + energy * 4);
          break;
        }
        case 'water': { // cool palette pours downward from the top
          const c = pick([7, 8, 9]);
          const x = rx(), y = Math.floor(S * 0.2);
          af.autoInject('pour', x, y, amt, c.r, c.g, c.b, energy);
          for (let d = 0; d < 10; d++) af.addVelocity(x, Math.min(S - 2, y + d), 0, 0.08);
          break;
        }
        case 'sky': { // icy blue + white mist high in the frame
          const c = pick([7, 15]);
          af.autoInject('spray', rx(), Math.floor(S * 0.25), amt, c.r, c.g, c.b, energy);
          break;
        }
        case 'earth': { // heavy warm browns settle low
          const c = pick([12, 13, 1]);
          af.autoInject('pour', rx(), Math.floor(S * 0.8), amt, c.r, c.g, c.b, energy * 0.6);
          break;
        }
        case 'love': { // pink bloom from the center
          const c = pick([2, 11]);
          af.autoInject('drop', Math.floor(S / 2), Math.floor(S / 2), amt * 1.2, c.r, c.g, c.b, energy);
          af.addTemp(Math.floor(S / 2), Math.floor(S / 2), 1.5);
          break;
        }
        case 'dark': { // ink splatter
          const c = pick([14, 4]);
          af.autoInject('splatter', rx(), rx(), amt, c.r * 0.4, c.g * 0.4, c.b * 0.4, energy);
          break;
        }
        case 'light': { // white-gold radial burst
          const c = pick([15, 0]);
          const x = Math.floor(S / 2), y = Math.floor(S / 2);
          af.autoInject('drop', x, y, amt, c.r, c.g, c.b, energy);
          af.applySquish(x, y, 22 * GRID_SCALE, 0.002 * (0.5 + energy), af.dropFingering, !af.thinGap, af.thinGap ? 'press' : 'splash');
          af.addTemp(x, y, 2 + energy * 2);
          break;
        }
        case 'motion': { // fast streaks in the current harmony
          const c = harmonyColor(harmonyOf(activeLayerRef.current));
          af.autoInject('streak', rx(), rx(), amt, c.r, c.g, c.b, Math.min(1, energy + 0.3));
          break;
        }
        default: {
          const c = harmonyColor(harmonyOf(activeLayerRef.current));
          af.autoInject('drop', rx(), rx(), amt, c.r, c.g, c.b, energy);
        }
      }
    },
    applyGesture: (g, at) => applyGestureAt(g, at),
    wallToPlate: (u, v, layer, turned = true, reach) => wallPointRef.current?.(u, v, layer ?? activeLayerRef.current, turned, reach) ?? { x: u, y: v },
    takeSnapshot: () => buildPlateSnapshot(fluidsRef.current, bubblesRef.current, beadsRef.current, {
      livePreset: livePresetRef.current, laidPreset: laidPresetRef.current, harmony: harmonyRef.current,
      harmonyLock: harmonyLockRef.current, contract: presetContractRef.current, paletteWindow: paletteWindowRef.current,
      journey: journeyRef.current, injectStyle: injectStyleRef.current, plateLiquids: plateLiquidsRef.current,
      areas: areasRef.current, melodyLine: melodyLineRef.current, rotationAngles: rotationAnglesRef.current,
      spinVel: spinVelRef.current, dishSpin: dishSpinRef.current, liquidSpin: liquidSpinRef.current, backDyes: backDyesRef.current,
      dropMove: dropMoveRef.current,
    }) as PlateSnapshot,
    restoreSnapshot: (raw) => {
      const r = applyPlateSnapshot(fluidsRef.current, bubblesRef.current, beadsRef.current, raw as PlateSnapshotData);
      livePresetRef.current = r.livePreset; laidPresetRef.current = r.laidPreset; harmonyRef.current = r.harmony;
      harmonyLockRef.current = r.harmonyLock; presetContractRef.current = r.contract; paletteWindowRef.current = r.paletteWindow;
      journeyRef.current = r.journey; injectStyleRef.current = r.injectStyle; plateLiquidsRef.current = r.plateLiquids;
      areasRef.current = r.areas as PlateArea[] | null; melodyLineRef.current = r.melodyLine as MelodyLine;
      rotationAnglesRef.current = r.rotationAngles; spinVelRef.current = r.spinVel; dishSpinRef.current = r.dishSpin;
      liquidSpinRef.current = r.liquidSpin; backDyesRef.current = r.backDyes; drainFrameRef.current = 0; handoffRef.current = null; handFadeRef.current = null;
      if (r.dropMove) {
        const dst = dropMoveRef.current;
        dst.length = fluidsRef.current.length;
        for (let i = 0; i < fluidsRef.current.length; i++) {
          const saved = r.dropMove[i];
          if (saved) dst[i] = dropMoveClone(saved);
          else if (dst[i]) dropMoveReset(dst[i]);
        }
      }
      lastClearTrigger.current = clearTriggerRef.current; lastDrainTrigger.current = drainTriggerRef.current; lastSeedCount.current = seedCountRef.current;
    },
  };
  return acts;
}
