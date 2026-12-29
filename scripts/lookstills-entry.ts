// Bundled into the lab page by `npm run lookstills` (scripts/lookstills.mjs):
// seeds and steps each shipped look with the app's real FluidSimulation and
// WebGPUFluid, then draws it through the real WebGPUPlate shader at 240x150
// so every card still in public/looks/<id>.webp matches the current plate.
import './lab-entry.ts';
import { createNoise2D } from 'simplex-noise';
import { WebGPUFluid } from '../src/gpu/fluid';
import { WebGPUPlate, setLeanDisplay } from '../src/gpu/plate';
import { WebGPUPostChain } from '../src/gpu/post';
import { loopOn } from '../src/gpu/videoLoop';
import { signalOn } from '../src/gpu/videoSignal';
import { gelsOn } from '../src/lib/cutGels';
import { slitOn } from '../src/lib/slitScan';
import { fillPlateUniforms, magnetsOnPlate, type PlateView } from '../src/gpu/plateUniforms';
import { PRESETS } from '../src/presets';
import { stackBackOf } from '../src/presetsStacked';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';
import {
  FILM_BINS,
  FILM_BIN_SCALE,
  GRID_SCALE,
  GRID_SIZE,
  TURING_DRIFT_PER_SECOND,
  TURING_ITERATIONS_PER_SECOND,
  macroAmountOf,
} from '../src/sim/constants';
import { FluidSimulation } from '../src/sim/fluidSimulation';
import { areaSink, doseLiquid, pourLiquid } from '../src/sim/tools';
import { DICE } from '../src/sim/dice';
import { airRoom, layLookAir } from '../src/sim/lookAir';
import { phasePour, phasePourLevel } from '../src/lib/phasePour';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, phasePourShape, plainSeed } from '../src/presetPlate';
import { areaDye, areaFamily, pickArea, plateAreas, pointInArea } from '../src/lib/plateAreas';
import { makeRng, restartStreams, setShowSeed } from '../src/lib/rng';
import { stageClocks, turnClocks } from '../src/lib/stageClocks';
import { makeFireHeat, walkFire } from '../src/engine/frame/firelight';
import { layFire, windOnFire } from '../src/lib/fireLamp';
import { makeEdgeWalk } from '../src/engine/frame/edgelight';
import { layEdge } from '../src/lib/edgeLamp';
import { nightGain } from '../src/lib/nightLamp';
import { MacroCamera } from '../src/lib/macroCamera';
import { CELL_TRAVEL } from '../src/lib/detailFlow';
import { BeadField, beadPopulation } from '../src/lib/beads';
import { TURING_PRODUCT, turingInk } from '../src/lib/chemistry';
import { lookTarget as dyeLookTarget, sparseDark as isSparseDark } from '../src/lib/dyeTarget';
import { PALETTE_RGB, harmonyColor, harmonyCycle } from '../src/constants';
import { AreaHands, musicDyeIn, plateArea, type AreaSink, type LayOptions, type MasterGains, type PressAt } from '../src/lib/areaCords';
import { setMasters } from '../src/lib/musicCords';
import { cordReading, PatchBay, type PatchContext } from '../src/lib/sceneMap';
import { HitSource } from '../src/lib/hitSource';
import { SOURCE_NAMES, type AudioReading, type OnsetState, type SourceName } from '../src/lib/audioFeatures';
import { BAND_STEP_S } from '../src/lib/simulatedMusic';
import { BubbleField, MAX_BUBBLES } from '../src/lib/bubbles';
import { VortexRingsLayer } from '../src/sim/vortexRingsLayer';
import { RING_MAX_SEGMENTS, RING_SEGMENT_FLOATS } from '../src/gpu/ringDraw';
import { stepPlateBubbles } from '../src/sim/speciesPoll';
import { makeHandTilt, stepHandTilt, tipPlate } from '../src/lib/handTilt';
import { HOLD_TILT, kickRock, lampRock, restingHand, rockPast, rockSwing, roomSway, stepRock, swayAt } from '../src/lib/plateRock';
import { viewerShare } from '../src/lib/viewers';
import type { AudioData } from '../src/hooks/useAudioAnalyzer';

const EMPTY_BYTES = new Uint8Array(512);

interface SynthBandState {
  kickAt: number | null;
  snareAt: number | null;
  hatsAt: number | null;
  lastSixteenth: number;
}

function makeBandState(): SynthBandState {
  return { kickAt: null, snareAt: null, hatsAt: null, lastSixteenth: -1 };
}

/** Deterministic 122-BPM groove shaped like SimulatedMusic so kicks, snares, hats, bass, mids and treble play the plate. */
function synthAudio(state: SynthBandState, time: number): { audio: AudioData; kick: boolean } {
  const s = Math.floor(time / BAND_STEP_S);
  const beatStep = s % 16;
  const bar = Math.floor(s / 16);
  const newSixteenth = s > state.lastSixteenth;
  state.lastSixteenth = s;

  const isKick = newSixteenth && beatStep % 4 === 0;
  const isSnare = newSixteenth && (beatStep === 4 || beatStep === 12);
  const isHats = newSixteenth && beatStep % 2 === 0;

  if (isKick) state.kickAt = time;
  if (isSnare) state.snareAt = time;
  if (isHats) state.hatsAt = time;

  const age = (at: number | null, halfLife: number) => (at === null ? 0 : Math.exp(-(time - at) / halfLife));
  const kickEnv = age(state.kickAt, 0.12);
  const snareEnv = age(state.snareAt, 0.09);
  const hatsEnv = age(state.hatsAt, 0.045);

  const bass = 25 + 62 * kickEnv + 12 * Math.sin(time * 2.1);
  const mid = 34 + 30 * snareEnv + 24 * (0.5 + 0.5 * Math.sin(time * 1.6 + bar * 0.7));
  const treble = 22 + 48 * hatsEnv + 16 * (0.5 + 0.5 * Math.cos(time * 2.9));
  const energy = Math.min(1, 0.38 + 0.35 * kickEnv + 0.18 * snareEnv + 0.1 * hatsEnv);
  const timbre = 42 + 38 * (0.5 + 0.5 * Math.sin(time * 0.9 + 0.8));
  const complexity = 38 + 44 * (0.5 + 0.5 * Math.sin(time * 1.4 + snareEnv));
  const volume = Math.min(100, 38 + 38 * kickEnv + 18 * snareEnv + 12 * hatsEnv);

  const mkOnset = (hit: boolean, strength: number, at: number | null, last: number): OnsetState => ({ hit, strength: hit ? strength : 0, at, last });
  const kickOnset = mkOnset(isKick, 0.9, state.kickAt, 0.9);
  const snareOnset = mkOnset(isSnare, 0.8, state.snareAt, 0.8);
  const hatsOnset = mkOnset(isHats, 0.75, state.hatsAt, 0.75);

  const onsets = {} as Record<SourceName, OnsetState>;
  for (const name of SOURCE_NAMES) {
    onsets[name] = name === 'kick' || name === 'bass'
      ? kickOnset
      : name === 'snare'
        ? snareOnset
        : name === 'hats'
          ? hatsOnset
          : mkOnset(false, 0, null, 0);
  }

  const band4 = Math.min(1, 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.4)) + 0.35 * snareEnv);
  const pitchClasses = [0, 3, 7, 10, 5, 2, 7, 0];
  const pc = pitchClasses[Math.floor(s / 4) % pitchClasses.length];

  const features: AudioReading = {
    beat: kickOnset,
    time,
    level: volume / 100,
    kick: kickEnv,
    bass: Math.min(1, bass / 100),
    snare: snareEnv,
    hats: hatsEnv,
    note: 0.45 + 0.35 * Math.sin(time * 1.3),
    tonalLow: Math.min(1, 0.3 + 0.5 * kickEnv),
    tonalMid: Math.min(1, 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.5))),
    tonalHigh: Math.min(1, 0.25 + 0.6 * hatsEnv),
    pitch: 36 + pc,
    pitchClass: pc,
    pitchFine: pc,
    chroma: Array.from({ length: 12 }, (_, i) => (i === pc ? 0.6 : i === (pc + 7) % 12 ? 0.3 : 0.01)),
    brightness: timbre / 100,
    timbre: timbre / 100,
    complexity: complexity / 100,
    bands: [
      Math.min(1, 0.3 + 0.65 * kickEnv),
      Math.min(1, bass / 100),
      Math.min(1, 0.3 + 0.4 * Math.sin(time * 1.9) * 0.5 + 0.3 * kickEnv),
      band4,
      Math.min(1, mid / 100),
      Math.min(1, 0.25 + 0.5 * snareEnv),
      Math.min(1, treble / 100),
      Math.min(1, 0.2 + 0.7 * hatsEnv),
    ],
    onsets,
    db: new Array(SOURCE_NAMES.length).fill(-24),
  };

  return {
    audio: {
      frequencyData: EMPTY_BYTES,
      timeDomainData: EMPTY_BYTES,
      volume,
      bass,
      mid,
      treble,
      energy,
      spectralCentroid: timbre,
      timbre,
      complexity,
      passage: 0.95,
      calibration: null,
      features,
    },
    kick: isKick,
  };
}

let cachedDevice: { device: GPUDevice; float32Filterable: boolean } | null = null;

async function getDevice(): Promise<{ device: GPUDevice; float32Filterable: boolean }> {
  if (cachedDevice) return cachedDevice;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no WebGPU adapter');
  const wantLimits: Record<string, number> = {};
  if (adapter.limits.maxStorageBufferBindingSize) {
    wantLimits.maxStorageBufferBindingSize = adapter.limits.maxStorageBufferBindingSize;
  }
  if (adapter.limits.maxBufferSize) {
    wantLimits.maxBufferSize = adapter.limits.maxBufferSize;
  }
  const float32Filterable = adapter.features.has('float32-filterable');
  const device = await adapter.requestDevice({
    requiredFeatures: float32Filterable ? ['float32-filterable'] : [],
    requiredLimits: wantLimits,
  });
  device.lost.then((i) => console.log('lookstills device lost', i.message));
  cachedDevice = { device, float32Filterable };
  return cachedDevice;
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

async function encodeWebp(
  rgba: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  maxBytes: number,
): Promise<{ bytes: string; size: number; quality: number }> {
  const hostEncoder = (globalThis as { __cgEncodeWebp?: typeof encodeWebp }).__cgEncodeWebp;
  if (typeof OffscreenCanvas === 'undefined' && hostEncoder) {
    return hostEncoder(rgba, srcW, srcH, dstW, dstH, maxBytes);
  }

  const full = new OffscreenCanvas(srcW, srcH);
  const fctx = full.getContext('2d')!;
  fctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), srcW, srcH), 0, 0);

  const out = new OffscreenCanvas(dstW, dstH);
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(full, 0, 0, dstW, dstH);

  for (const quality of [0.88, 0.82, 0.75, 0.68, 0.58, 0.45]) {
    const blob = await out.convertToBlob({ type: 'image/webp', quality });
    if (blob.size <= maxBytes || quality === 0.45) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      return { bytes: bytesToBase64(buf), size: buf.length, quality };
    }
  }
  throw new Error('unreachable');
}

/**
 * The moment to draw a still for looks whose default frame misrepresents them
 * (PLAN 19ak-105). Every other look keeps its existing 6 s / hardcoded 4.9
 * gel move so no other card picture changes:
 *
 * - `cut-gels`: drawn at its own gel clock (`clocks.cut`, 3.0 moves at 6 s)
 *   instead of the hardcoded 4.9 shared by every gel look, so its cuts stand
 *   in a different arrangement from `gel-pool`, which shares the same gel
 *   settings.
 * - `spark-field`: drawn with its lumia glass clock at a later second of its
 *   own show (at `lumiaSpeed` 3), where a violet-blue fold crosses the dark
 *   frame behind the sparks instead of hugging the top rim. Its plate holds
 *   no dye, bubbles, beads, chemistry or rotation, so only `lumiaSeconds`
 *   moves with the show clock.
 */
const STILL_MOMENTS: Readonly<Record<string, { lumiaAtSecond?: number; useCutClock?: boolean }>> = {
  'cut-gels': { useCutClock: true },
  'spark-field': { lumiaAtSecond: 2181 },
};

const lookStillsApi = {
  lookIds(): string[] {
    return PRESETS.map((p) => p.id);
  },
  async renderLook(
    id: string,
    opts: { width?: number; height?: number; grid?: number; steps?: number; maxBytes?: number; seed?: number } = {},
  ): Promise<{ id: string; width: number; height: number; bytes: string; size: number; quality: number }> {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) throw new Error(`Unknown look "${id}"`);

    const dstW = opts.width ?? 240;
    const dstH = opts.height ?? 150;
    const srcW = dstW * 4;
    const srcH = dstH * 4;
    const grid = opts.grid ?? 256;
    const baseSteps = opts.steps ?? 360;
    const maxBytes = opts.maxBytes ?? 19_500;

    const { device, float32Filterable } = await getDevice();
    setLeanDisplay(device, 'rgba8unorm', null);

    const settings: VisualizerSettings = {
      ...DEFAULT_SETTINGS,
      ...preset.settings,
      layerCount: 1,
    };

    /*
      A stacked look (src/presetsStacked.ts) is two looks on the two plates of
      the dish: a Go of one sends its back look to the back plate with its own
      solver settings and dyes, and the plate composites the two (multiply,
      Two Projectors). Its still was first made from the front solver alone,
      so Lava Lamp over Moiré Star came out as Lava Lamp's still again
      (looksgrid 34b-1: 13.9 apart, under its 20) and showed nothing of the
      back. So a stacked look runs a second solver here as the app runs the
      back plate (layer 1, the back look's own settings, seeds and hands), and
      the plate draws both: the picture is the dish's, not one look painted
      over another after the fact. Every other look runs exactly as before.
    */
    const backId = stackBackOf(id);
    const backPreset = backId ? PRESETS.find((p) => p.id === backId) : undefined;
    if (backId && !backPreset) throw new Error(`Stacked look "${id}" names a back look "${backId}" that is not in the list`);
    const backSettings: VisualizerSettings | null = backPreset
      ? { ...DEFAULT_SETTINGS, ...backPreset.settings, layerCount: 1 }
      : null;

    const solver = new WebGPUFluid(device, grid, GRID_SIZE, { float32Filterable });
    const backSolver = backSettings ? new WebGPUFluid(device, grid, GRID_SIZE, { float32Filterable }) : null;
    const plate = new WebGPUPlate(device, 'rgba8unorm');
    const wantStock = ((settings.stock ?? 0) > 0.001) || loopOn(settings) || signalOn(settings);
    const post = wantStock || gelsOn(settings) || slitOn(settings) ? new WebGPUPostChain(device, 'rgba8unorm') : null;

    // One plate's run: seed, pour, hands and steps, as the app runs a layer.
    // `layer` 1 is the back plate (fluidSimulation.ts slows a back layer's
    // loop and keeps the clear film on the front), and only the front lays
    // beads, which are the plate's.
    const simulate = async (id: string, settings: VisualizerSettings, solver: WebGPUFluid, layer: 0 | 1) => {
      setShowSeed(opts.seed ?? 1);
      restartStreams(`look:${id}`, 'plate.');
      const noise2D = createNoise2D(makeRng(7, 'plate.noise').float);
      const fluid = new FluidSimulation(GRID_SIZE, settings.diffusionRate ?? 0, 0.0001, 0.01);
      fluid.layerIndex = layer;
      fluid.attachGpu(solver);
      const harmony = fluid.seedPreset(id, noise2D);

      if ((settings.phaseAmount ?? 0) > 0.002) {
        const drops = phasePour(phasePourShape(id), settings.phaseScale ?? 0.4);
        for (const d of drops) solver.addPhase(d.x, d.y, d.r, d.amount);
        // Two liquids with an edge between them, as the app lays it (PLAN 9aa).
        solver.settlePhase(phasePourLevel(drops));
      }

      if ((settings.thinGap ?? 1) > 0.5) await solver.prepareThinGap();
      if ((settings.soapFilm ?? 0) > 0.002) await solver.prepareFilm();
      await plate.drop.prepare();

      // Run one initial step before pouring liquids so fluid.lastSettings and
      // fluid.thinGap are populated when liquid.onDeposit fires.
      fluid.step(settings, 0, noise2D);

      const areas = plateAreas(id);
      const liquids = PRESET_LIQUIDS[id] ?? [];
      const styles = PRESET_INJECT_STYLES[id] ?? ['drop'];
      const contractDyes = PRESET_CONTRACTS[id] ?? harmony;
      if (areas) {
        for (const a of areas) {
          for (let i = 0; i < 6; i++) {
            const pt = pointInArea(a, GRID_SIZE, DICE.lay, 0.8);
            pourLiquid(fluid, a.liquid, pt.x, pt.y, 1.2);
          }
        }
      } else {
        for (let i = 0; i < 15; i++) {
          doseLiquid(
            fluid,
            liquids,
            10 + DICE.lay.float() * (GRID_SIZE - 20),
            10 + DICE.lay.float() * (GRID_SIZE - 20),
            1.2,
          );
        }
      }

      const patchBay = new PatchBay(settings, 1);
      const hitSource = new HitSource();
      const areaHands = new AreaHands();
      const wholePlate = plateArea(harmony.length);
      const cordMasters: MasterGains = {};
      const layOpts: LayOptions = { pace: 1, dice: () => DICE.music.float(), plate: wholePlate };
      const baseSink = areaSink(fluid);
      const sink: AreaSink = {
        ...baseSink,
        drop: (x, y, amount, c, slug) => {
          if (fluid.seedMean === 0 && (stepSettings.phaseAmount ?? 0) > 0.002) return;
          let style = slug ? 'drop' : (DICE.music.pick(styles) ?? 'drop');
          if (
            !slug &&
            (style === 'spray' || style === 'splatter') &&
            isSparseDark(stepSettings.lampGround, dyeLookTarget(fluid.seedMean, stepSettings.dyeBudget ?? 0.85, fluid.seedBudget))
          ) {
            style = 'drop';
          }
          fluid.autoInject(style, Math.round(x), Math.round(y), amount, c.r, c.g, c.b, Math.min(1, amount / 5));
        },
        // Air on a fire, as the app's own sink has it (engine/palette.ts, PLAN 62-2).
        blow: baseSink.blow && ((x, y, r, dx, dy, share) => {
          baseSink.blow!(x, y, r, dx, dy, share);
          if ((stepSettings.fireLamp ?? 0) > 0.001) windOnFire(clocks.fire, x / GRID_SIZE, y / GRID_SIZE, dx, dy, share);
        }),
        dose: (x, y, strength, area) => {
          if (area) pourLiquid(fluid, area.liquid, x, y, strength);
          else doseLiquid(fluid, liquids, x, y, strength);
        },
      };
      const bandState = makeBandState();
      const bubbles = new BubbleField(GRID_SIZE);
      const rock = restingHand();
      const hand = makeHandTilt();

      const clocks = stageClocks();
      layFire(clocks.fire);
      layEdge(clocks.edge);
      const walkEdge = makeEdgeWalk(clocks.edge);
      const fireHeat = makeFireHeat(clocks.fire);
      let rot = 0;
      let kaleidoPhase = 0;
      let simTime = 0;
      const dt = 1 / 60;
      const macroCam = new MacroCamera();
      let shot = { cx: 0.5, cy: 0.5, zoom: 1 };
      const macroOn = !!settings.macroMode;
      const macroAmount = macroOn ? 1 : macroAmountOf(settings);
      let filmLevel = 0.3;
      let filmGain = 4.5;
      const bins = new Uint32Array(FILM_BINS);
      let turingClock = 0;
      let turingDrift = 0;
      let lastSoapAt = 0;
      let stepSettings = settings;
      let picSettings = settings;
      let bubbleDebug = { count: 0, strength: 0 };

      const totalSteps =
        opts.steps ??
        ((settings.moireAmount ?? 0) > 0.01
          ? id === 'moire-garden'
            ? 540
            : 180
          : (settings.soapFilm ?? 0) > 0.002 ||
              (settings.chemistry ?? 0) > 0.002 ||
              (settings.clearFilm ?? 0) > 0.002 ||
              id === 'microscopic-chaos'
            ? 720
            : baseSteps);

      /*
        The Vortex Rings look's rings (PLAN 56-1b): fired 200 steps before the
        still (3.3 s at 60 a second), so the picture is the pair just before
        the cores touch, spun up and painting their slice, as the app's
        engine/frame/stepRings.ts runs them.
      */
      const rings = (settings.vortexRings ?? 0) > 0.5 ? new VortexRingsLayer() : null;
      const ringList = new Float32Array(RING_MAX_SEGMENTS * RING_SEGMENT_FLOATS);
      const ringsFrom = Math.max(0, totalSteps - 200);
      for (let k = 0; k < totalSteps; k++) {
        simTime += dt;
        if (rings && k >= ringsFrom) {
          rings.step(dt, settings, k === ringsFrom, false, 0);
          rings.paint(fluid, dt, settings);
          fluid.markDirty();
        }
        const { audio, kick } = synthAudio(bandState, simTime);
        hitSource.update(audio.features ?? null, simTime);
        setMasters(cordMasters, settings, audio);
        const ctx: PatchContext = {
          room: null,
          film: null,
          sound: audio,
          shape: null,
          hits: hitSource,
          notes: null,
          roomImpact: 0,
          filmImpact: 0,
          soundImpact: settings.soundImpact ?? 1,
          shapeImpact: 0,
          masters: cordMasters,
          bassBoost: settings.bassBoost,
        };
        patchBay.fold(settings, ctx, 1, simTime * 1000);
        picSettings = patchBay.global;
        stepSettings = patchBay.layer(0);
        setMasters(cordMasters, picSettings, audio);

        // Ambient seeding, which the app has since dropped (PLAN 59-35). A look laid on
        // clean glass (a plain seed of no discs: Drifting Light, Spark Field) gets none
        // of it: the only dye in its picture was this, a pink streak across black that
        // the look never lays. The other looks keep it until their cards are all redrawn.
        if (plainSeed(id)[0] > 0) {
          const phase = simTime * 0.18;
          const injPts = [
            { x: GRID_SIZE / 2 + Math.cos(phase) * GRID_SIZE * 0.28, y: GRID_SIZE / 2 + Math.sin(phase * 1.3) * GRID_SIZE * 0.28 },
            { x: GRID_SIZE / 2 + Math.cos(phase * 0.7 + Math.PI) * GRID_SIZE * 0.3, y: GRID_SIZE / 2 + Math.sin(phase * 0.9 + 1.0) * GRID_SIZE * 0.3 },
            { x: GRID_SIZE / 2 + Math.cos(phase * 1.1 + 2.1) * GRID_SIZE * 0.22, y: GRID_SIZE / 2 + Math.sin(phase * 0.6 + 4.2) * GRID_SIZE * 0.33 },
          ];
          injPts.forEach((pt, idx) => {
            const px = Math.floor(pt.x);
            const py = Math.floor(pt.y);
            if (px > 0 && px < GRID_SIZE - 1 && py > 0 && py < GRID_SIZE - 1) {
              const c = harmonyCycle(harmony, simTime * 0.25 + idx * 1.4);
              fluid.addDensity(px, py, 0.05, c.r, c.g, c.b);
              fluid.addTemp(px, py, 0.02);
            }
          });
        }

        // Occasional soap burst when surfactantFlow is active (matches show loop).
        const soapDial = stepSettings.surfactantFlow ?? 0;
        if (soapDial > 0.001 && simTime - lastSoapAt > 2.6 - 1.8 * soapDial) {
          lastSoapAt = simTime;
          solver.addMix?.(0.15 + DICE.music.float() * 0.7, 0.15 + DICE.music.float() * 0.7, 0.03 + 0.04 * DICE.music.float(), { soap: 1 });
        }

        // Music and area hands (matches LiquidVisualizer.tsx): every music hand
        // is a cord on the look (lib/musicCords.ts), stepped and laid together
        // with area cords through AreaHands and musicSink.
        let bassPressAt: PressAt | null = null;
        const acts = areaHands.step(
          picSettings.sceneMappings,
          areas,
          (m, band) => cordReading(ctx, m, simTime * 1000, band),
          dt,
          wholePlate,
          cordMasters,
        );
        if (acts.length > 0) {
          const fill = fluid.meanDensity / Math.max(0.06, dyeLookTarget(fluid.seedMean, stepSettings.dyeBudget ?? 0.85, fluid.seedBudget));
          layOpts.pace = Math.min(1, Math.max(0.04, fluid.dt / 0.05));
          areaHands.lay(
            sink,
            GRID_SIZE,
            dt,
            (a, bottle) =>
              a === wholePlate
                ? PALETTE_RGB[harmony[bottle % harmony.length] ?? 0]
                : PALETTE_RGB[areaDye(a, contractDyes, 0, bottle)],
            fill,
            layOpts,
          );
          bassPressAt = areaHands.pressAt;
        }
        // Closest Viewers' share, handed to the same three places the app's
        // frame hands it (stepMusic's Bass Press, stepDish's rock and tip):
        // without it a still asked for at Middle or Close was a picture of
        // Far (PLAN 59-57i). 1 at Far, the default, so no still moves.
        const room = viewerShare(stepSettings.closestViewers);
        fluid.pressBass(
          bassPressAt ? bassPressAt.x : 0,
          bassPressAt ? bassPressAt.y : 0,
          bassPressAt ? bassPressAt.r * room : 1,
          bassPressAt ? bassPressAt.depth : 0,
        );

        // Evolve automation drops/air (matches LiquidVisualizer automation loop).
        const rate = Math.max(0, Math.min(3, stepSettings.automateRate ?? 0.12));
        if (DICE.evolve.float() < rate * 0.025) {
          const area = areas ? pickArea(areas, DICE.evolve) : null;
          const at = area ? pointInArea(area, GRID_SIZE, DICE.evolve) : null;
          const rx = at ? Math.floor(at.x) : DICE.evolve.int(GRID_SIZE - 20) + 10;
          const ry = at ? Math.floor(at.y) : DICE.evolve.int(GRID_SIZE - 20) + 10;
          if (DICE.evolve.float() < 0.25) {
            fluid.blowAir(rx, ry, 2, 0.05, true);
          } else {
            const c = area ? PALETTE_RGB[harmony[areaFamily(area)[0] % harmony.length]] : harmonyColor(harmony);
            const style = DICE.evolve.pick(styles) ?? 'drop';
            fluid.autoInject(style, rx, ry, 2.6, c.r, c.g, c.b, 0.3, false, area ? musicDyeIn(area) : 1);
            if (area) pourLiquid(fluid, area.liquid, rx, ry, 0.7);
            else doseLiquid(fluid, liquids, rx, ry, 0.7);
          }
        }

        fluid.stepLiquid(dt, fluid.dt * (stepSettings.advection ?? 0.45) * (GRID_SIZE - 2));

        // Plate rock & trapped-air bubbles (matches LiquidVisualizer.tsx).
        {
          const R = Math.max(0, Math.min(3, stepSettings.plateRock ?? 0));
          const b01 = Math.min(1, audio.bass / 70);
          if (R > 0 && kick) kickRock(rock, b01, 1, Math.floor(simTime / BAND_STEP_S) % 16 < 8 ? 0 : 2, BAND_STEP_S * 16);
          stepRock(rock, dt);
          const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, simTime), room);
          stepHandTilt(hand, { x: 0, y: 0, at: -10 }, simTime, stepSettings.plateTiltX, stepSettings.plateTiltY, dt);
          tipPlate(fluid, hand, swingX, swingY, room);
          fluid.rockGain = rockPast(R);
          fluid.swingX = swingX;
          fluid.swingY = swingY;

          const bubbleAmt = Math.max(0, Math.min(1, stepSettings.bubbles ?? 0));
          // Either dial puts bubbles on the plate, as on the live one (engine/frame/stepDish.ts); born ones take no room from the music's.
          const fizz = Math.max(0, Math.min(1, stepSettings.bubbleFizz ?? 0));
          if (bubbleAmt > 0 || fizz > 0) {
            const room = airRoom(bubbles, bubbleAmt, fizz);
            const drive = Math.min(1, Math.max(0, stepSettings.audioImpact ?? 0.45) / 0.45);
            const kickAir = room && kick && DICE.music.float() < 0.45 * bubbleAmt * drive;
            const heldAir = !kickAir && room && b01 > 0.5 && DICE.music.float() < 0.003 * bubbleAmt * drive;
            if (kickAir || heldAir) {
              const dens = fluid.readDensity;
              let bx = GRID_SIZE / 2;
              let by = GRID_SIZE / 2;
              let best = -1;
              for (let t = 0; t < 6; t++) {
                const a = DICE.music.angle();
                const rr = (6 + DICE.music.float() * 40) * GRID_SCALE;
                const px = Math.round(GRID_SIZE / 2 + Math.cos(a) * rr);
                const py = Math.round(GRID_SIZE / 2 + Math.sin(a) * rr);
                const d = dens[Math.max(0, Math.min(GRID_SIZE - 1, px)) + Math.max(0, Math.min(GRID_SIZE - 1, py)) * GRID_SIZE];
                if (d > best) {
                  best = d;
                  bx = px;
                  by = py;
                }
              }
              layLookAir(bubbles, DICE.music, bx, by, (0.45 + b01 * 0.5) * GRID_SCALE, 3 * GRID_SCALE, bubbleAmt);
            }
            const tx = Number.isFinite(fluid.tiltX) ? fluid.tiltX : swingX * HOLD_TILT;
            const ty = Number.isFinite(fluid.tiltY) ? fluid.tiltY : swingY * HOLD_TILT;
            stepPlateBubbles(bubbles, fluid, stepSettings, dt, tx, ty);
            const live = Math.min(bubbles.bubbles.length, MAX_BUBBLES);
            solver.setBubbles(bubbles.packed, live, bubbles.packedFinger, bubbles.packedShape);
          } else {
            solver.setBubbles(bubbles.packed, 0, bubbles.packedFinger, bubbles.packedShape);
          }
        }

        fireHeat(fluid, dt, stepSettings);
        fluid.step(stepSettings, simTime, noise2D);
        turnClocks(clocks, dt, picSettings);
        walkFire(clocks.fire, picSettings, audio, dt, shot, rot, { width: srcW, height: srcH });
        walkEdge(picSettings, audio, dt, shot, rot, { width: srcW, height: srcH }, bubbles.bubbles, [], GRID_SIZE);
        rot += (stepSettings.rotationSpeed ?? 0) * dt;
        kaleidoPhase += (stepSettings.kaleidoSpin ?? 0) * dt * Math.PI * 2;

        const chemAmt = Math.max(0, Math.min(1, stepSettings.chemistry ?? 0));
        if ((chemAmt > 0 || solver.reagentLive) && solver.stepChemistry) {
          if (chemAmt > 0 && (!solver.chemLive || DICE.chem.float() < 0.004)) {
            solver.seedChemistry?.(
              0.15 + DICE.chem.float() * 0.7,
              0.15 + DICE.chem.float() * 0.7,
              0.01 + DICE.chem.float() * 0.016,
            );
          }
          const p = stepSettings.chemistryPattern ?? 0;
          const feed = 0.03 + p * 0.01;
          const kill = 0.055 + p * 0.005;
          const w = Math.pow(2, ((stepSettings.chemistryWidth ?? 0.5) - 0.5) * 4);
          const print0 = Math.max(0, Math.min(1, stepSettings.turingPrint ?? 0));
          turingClock += dt;
          const driftWanted = print0 > 0 ? Math.max(0, Math.min(1, stepSettings.turingDrift ?? 0)) : 0;
          const chemIterations = 3;
          const driftStep = (TURING_DRIFT_PER_SECOND / TURING_ITERATIONS_PER_SECOND) * chemIterations;
          turingDrift =
            print0 > 0
              ? turingDrift + Math.max(-driftStep, Math.min(driftStep, driftWanted - turingDrift))
              : 0;
          solver.stepChemistry(chemIterations, feed, kill, 0.16 * w, 0.08 * w, chemAmt > 0 ? 1 : 0, turingDrift, turingClock);
          const c =
            chemAmt > 0 && print0 === 0
              ? harmonyCycle(harmony, simTime * 0.08)
              : print0 > 0
                ? turingInk(stepSettings.turingInk ?? 0)
                : TURING_PRODUCT;
          const seededReef = fluid.seedMean !== null && fluid.seedMean > 0 && print0 === 0;
          const chemTarget = dyeLookTarget(seededReef ? fluid.seedMean : null, stepSettings.dyeBudget ?? 0.85, fluid.seedBudget);
          const chemRoom = seededReef ? Math.max(0, Math.min(1, (1.0 - fluid.meanDensity / Math.max(0.06, chemTarget)) * 2.5)) : 1;
          const chemDt = seededReef ? Math.min(1, Math.max(0.05, fluid.dt / 0.05)) * chemRoom : 1;
          const amount = (chemAmt > 0 ? chemAmt : 0.6) * 0.02 * chemDt;
          solver.depositChemistry(solver.fields.chem!, amount, [c.r, c.g, c.b], 0.22, print0, chemAmt > 0 ? 1 : 0, seededReef ? 1 : 0);
        }

        // Sync readback every step (or every 2 steps) so stepDecay, MacroCamera,
        // and film exposure histogram track the real GPU plate just as the app does.
        if (k % 2 === 1 || k === totalSteps - 1) {
          await device.queue.onSubmittedWorkDone();
          fluid.syncFromGpu();
        }

        if (macroOn) {
          const zoom = stepSettings.macroZoom ?? 2.1;
          shot = macroCam.update(
            { density: fluid.readDensity, vx: fluid.readVx, vy: fluid.readVy, size: GRID_SIZE },
            dt,
            {
              zoom,
              chase: stepSettings.macroChase ?? 0.6,
              hold: Math.max(0.5, stepSettings.macroHold ?? 5),
              floor: filmLevel,
              spanX: 1 / zoom,
              spanY: 1 / zoom,
              mode: stepSettings.macroCamera ?? 'auto',
            },
          );
        }

        if (macroOn || (stepSettings.exposure ?? 0) > 0.001) {
          bins.fill(0);
          let samples = 0;
          for (let j = 1; j < GRID_SIZE - 1; j += 3) {
            for (let i = 1; i < GRID_SIZE - 1; i += 3) {
              const d = fluid.readDensity[i + j * GRID_SIZE];
              const b = d <= 0 ? 0 : Math.min(FILM_BINS - 1, (d * FILM_BIN_SCALE) | 0);
              bins[b]++;
              samples++;
            }
          }
          const paintCount = samples * 0.14;
          const peakCount = samples * 0.03;
          let acc = 0;
          let levelBin = 0;
          let peakBin = FILM_BINS - 1;
          for (let b = FILM_BINS - 1; b >= 0; b--) {
            acc += bins[b];
            if (acc >= peakCount && peakBin === FILM_BINS - 1) peakBin = b;
            if (acc >= paintCount) {
              levelBin = b;
              break;
            }
          }
          let level = levelBin / FILM_BIN_SCALE;
          if (macroOn) {
            const maxDim = Math.max(srcW, srcH) * 1.5;
            const hx = (0.5 * srcW) / maxDim / Math.max(1, shot.zoom);
            const hy = (0.5 * srcH) / maxDim / Math.max(1, shot.zoom);
            let inView = 0;
            let n = 0;
            for (let sj = -3; sj <= 3; sj++) {
              for (let si = -3; si <= 3; si++) {
                const gx = Math.floor((shot.cx + (si / 3) * hx) * GRID_SIZE);
                const gy = Math.floor((shot.cy + (sj / 3) * hy) * GRID_SIZE);
                if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) continue;
                inView += Math.max(0, fluid.readDensity[gx + gy * GRID_SIZE]);
                n++;
              }
            }
            if (n > 0) level = Math.min(level, (0.6 * inView) / n);
          }
          const peak = Math.max(level + 0.35, peakBin / FILM_BIN_SCALE);
          const slew = 1 - Math.exp(-2.5 * dt);
          filmLevel += (level - filmLevel) * slew;
          filmGain += (3.2 / (peak - level) - filmGain) * slew;
        }
      }

      if (layer === 0 && (settings.beads ?? 0) > 0.01) {
        const beads = new BeadField(GRID_SIZE);
        beads.drops = settings.beadDrops ?? 0;
        if (beads.drops > 0) {
          beads.setPalette(harmony.map((i) => PALETTE_RGB[i] ?? PALETTE_RGB[0]));
        }
        const [count, radius] = beadPopulation(settings.beads ?? 0, settings.macroMode);
        beads.populate(count, radius, (bx, by) => {
          const ix = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(bx)));
          const iy = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(by)));
          return fluid.readDensity[ix + iy * GRID_SIZE];
        }, true);
        plate.setBeads(beads);
      }

      await device.queue.onSubmittedWorkDone();
      fluid.syncFromGpu();
      return { fluid, harmony, noise2D, picSettings, simTime, shot, macroAmount, rot, clocks, kaleidoPhase, bubbles, bubbleDebug, filmLevel, filmGain, rings, ringList, totalSteps, rock };
    };

    try {
      const front = await simulate(id, settings, solver, 0);
      const back = backSolver && backSettings && backId ? await simulate(backId, backSettings, backSolver, 1) : null;
      const { fluid, harmony, noise2D, picSettings, simTime, shot, macroAmount, rot, clocks, kaleidoPhase, bubbles, filmLevel, filmGain, rings, ringList, totalSteps, rock } = front;
      let { bubbleDebug } = front;
      const layerFields = backSolver ? [solver.fields, backSolver.fields] : [solver.fields];

      const bubbleAmt = Math.max(0, Math.min(1, picSettings.bubbles ?? 0));
      const fizz = Math.max(0, Math.min(1, picSettings.bubbleFizz ?? 0));
      const shown = Math.max(bubbleAmt, fizz > 0 ? 0.3 : 0); // engine/frame/present.ts
      const bubbleCount = shown > 0 ? bubbles.pack() : 0;
      bubbleDebug = { count: Math.min(MAX_BUBBLES, bubbleCount), strength: shown > 0 ? Math.min(0.9, 0.35 + shown * 0.8) : 0 };
      const [rockLx, rockLy] = lampRock(rock, picSettings.plateRock, roomSway(picSettings));
      const motion = Math.max(0, Math.min(1, picSettings.lampMotion ?? 0));
      const lx = 0.5 + noise2D(simTime * 0.021, 11.3) * 0.34 * motion + rockLx;
      const ly = 0.5 + noise2D(13.7, simTime * 0.017) * 0.34 * motion + rockLy;
      const lx2 = 0.5 - (lx - 0.5) * 0.7 + noise2D(simTime * 0.019, 27.1) * 0.3 * motion;
      const ly2 = 0.5 - (ly - 0.5) * 0.7 + noise2D(29.3, simTime * 0.023) * 0.3 * motion;

      const moment = STILL_MOMENTS[id];
      const lumiaSeconds = moment?.lumiaAtSecond !== undefined
        ? moment.lumiaAtSecond * Math.max(0, picSettings.lumiaSpeed ?? 1)
        : undefined;

      const view: PlateView = {
        settings: picSettings,
        time: simTime,
        ...(lumiaSeconds !== undefined ? { lumiaSeconds } : {}),
        shot,
        macroAmount,
        isDarkBlend: picSettings.blendMode === 'multiply',
        flowRate: CELL_TRAVEL,
        cellClock: fluid.cellClock,
        rotations: [rot, back?.rot ?? 0],
        harmony,
        lamp: { x: lx, y: ly, x2: lx2, y2: ly2 },
        magnets: fluid.lastStep ? magnetsOnPlate(fluid.lastStep) : [],
        fires: clocks.fire, edges: clocks.edge,
        gelAngle: clocks.gel,
        moireTurn: clocks.moire,
        kaleidoPhase,
        layer1: { zoom: 1, dx: 0, dy: 0 },
        bubbles: bubbleDebug,
        bubblePack: { packed: bubbles.packed, shape: bubbles.packedShape },
        dimmerGain: 1,
        filmLevel,
        filmGain,
        mark: null,
        film: { kind: 'none', video: null },
      };

      fillPlateUniforms(plate.pack, {
        view,
        fluids: backSolver ? [{ gpu: solver }, { gpu: backSolver }] : [{ gpu: solver }],
        width: srcW,
        height: srcH,
        derived: true,
        grid,
        postChain: !!post,
      });

      const target = device.createTexture({
        size: [srcW, srcH],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      });
      let enc = device.createCommandEncoder();
      if (post) {
        plate.draw(enc, post.sceneView(srcW, srcH), { width: srcW, height: srcH }, layerFields, undefined, true, post.pictureFormat);
        if (rings) plate.drawRings(enc, post.sceneView(srcW, srcH), { width: srcW, height: srcH }, true, post.pictureFormat, ringList, rings.segments(ringList, settings));
        post.gels(enc, picSettings, moment?.useCutClock ? clocks.cut : 4.9);
        // The slit-scan camera's film is printed end to end off the plate on its first frame (gpu/slitScan.ts), which is a still's whole tunnel.
        post.slitScan(enc, picSettings, 1);
        /*
          A video look's still (PLAN 59-19) needs the loop run in, and this
          draws one frame: so the camera films the finished plate, held still,
          for three seconds of its own clock. Each trip is a submit of its own,
          because the loop's uniforms are written once a submit.
        */
        for (let trip = 0; loopOn(picSettings) && trip < 90; trip++) {
          if (trip) {
            device.queue.submit([enc.finish()]);
            enc = device.createCommandEncoder();
            // The plate's picture is still in the chain's first texture: filmed again from there, not drawn ninety times.
            (post as unknown as { cur: number }).cur = 0;
          }
          post.videoLoop(enc, picSettings, trip / 30);
        }
        // And what the old video machines make of it (PLAN 59-19b), a second in.
        post.videoSignal(enc, picSettings, 1);
        post.stock(enc, 7, {
          stock: picSettings.stock ?? 0,
          stockType: picSettings.stockType ?? 0,
          grain: picSettings.stockGrain ?? 0,
          grainSize: picSettings.stockGrainSize ?? 2,
          weave: picSettings.stockWeave ?? 0,
          gate: picSettings.stockGate ?? 0,
          filmFrame: Math.floor(totalSteps * (24 / 60)),
        });
        post.finish(enc, target.createView(), {
          dimmer: picSettings.dimmer ?? 1,
          nightLamp: nightGain(picSettings),
          markOn: 0,
          markRect: [0.5, 0.5, 0.5, 0.5],
          markGrade: [1, 1, 1, 0],
          markBlend: 0,
        });
      } else {
        plate.draw(enc, target.createView(), { width: srcW, height: srcH }, layerFields, undefined, false);
        if (rings) plate.drawRings(enc, target.createView(), { width: srcW, height: srcH }, false, 'rgba8unorm', ringList, rings.segments(ringList, settings));
      }

      const row = Math.ceil((srcW * 4) / 256) * 256;
      const readBuf = device.createBuffer({
        size: row * srcH,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
      enc.copyTextureToBuffer({ texture: target }, { buffer: readBuf, bytesPerRow: row }, [srcW, srcH]);
      device.queue.submit([enc.finish()]);

      await readBuf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(readBuf.getMappedRange());
      const rgba = new Uint8ClampedArray(srcW * srcH * 4);
      for (let y = 0; y < srcH; y++) {
        rgba.set(src.subarray(y * row, y * row + srcW * 4), y * srcW * 4);
      }
      readBuf.unmap();
      readBuf.destroy();
      target.destroy();

      const encoded = await encodeWebp(rgba, srcW, srcH, dstW, dstH, maxBytes);
      return { id, width: dstW, height: dstH, ...encoded };
    } finally {
      post?.dispose();
      solver.dispose();
      backSolver?.dispose();
      plate.dispose();
    }
  },
};

(globalThis as unknown as { lookStills: typeof lookStillsApi }).lookStills = lookStillsApi;
