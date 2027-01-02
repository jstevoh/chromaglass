// Bundled into a page by scripts/lab.mjs: the GPU solver on its own, with no
// canvas, driven step by step so a physics change can be measured on any
// adapter that computes (a Linux box's software one included).
import { WebGPUFluid, DISPLACE_PUSH, DISPLACE_INSIDE, CARRY_SUBSTEPS, thinGapViscosity, thinGapDragSeconds, FERRO_NU, FILM_MAX, DYE_LAYER, MAGNET_GAIN, MAGNET_CAP, MAGNET_CELLS, NU_REF, LIQUID_DENSITY, REST_GAP, REST_GAP_METRES, GAP_METRES, PLATE_METRES, STEFAN_FILM } from '../src/gpu/fluid';
import { DropDye } from '../src/gpu/fluid/dropDye';
import { FILM_DYE_DEPTH } from '../src/gpu/wgsl/filmDye';
import { capillaryCells } from '../src/gpu/fluid/constants';
import { FILM_PRECURSOR } from '../src/gpu/wgsl/film';
import { WebGPUPlate, lastDisplayName, setLeanDisplay } from '../src/gpu/plate';
import { DISPLAY_MAIN, plateWgsl } from '../src/gpu/wgsl/plate';
import { displayGateTests, displayMayMask, gateBit, leanDisplayWgslCounted, maskHas, maskMinus } from '../src/gpu/displayLean';
import type { AirGeo } from '../src/gpu/air';
import { SPIKES_WGSL, fieldOnAxis, SPIKE_ONSET, SPIKE_FULL, SPIKE_PITCH, SPIKE_B_REF, MAGNET_E, MAGNET_BS } from '../src/gpu/wgsl/spikes';
import { LIFT_ONSET } from '../src/gpu/wgsl/standing';
import { magnetReach, magnetDepth } from '../src/lib/magnetSize';
import { MAGNET_RADIUS } from '../src/gpu/wgsl/magnetDisc';
import { BeadField, beadPopulation, rasterDrops } from '../src/lib/beads';
import { setShowSeed } from '../src/lib/rng';
import { BeadPacker, packBytes } from '../src/lib/beadPack';
import { fillPlateUniforms, magnetsOnPlate, type PlateView } from '../src/gpu/plateUniforms';
import { sourceSettings } from '../src/lib/plateSources';
import { builtInSequences } from '../src/lib/sequencer';
import { WebGPUOutput, fillOutputUniforms } from '../src/gpu/output';
import { speciesOf } from '../src/lib/liquidProps';
import { DEFAULT_LIQUID_TYPES } from '../src/types';
import { DISH_METRES, DISH_REST_GAP, DISH_GAP_METRES } from '../src/lib/turntable';
import { normalizeOutput, type OutputConfig } from '../src/lib/outputConfig';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { CELL_TRAVEL, advanceCellClock, stepDisplacement } from '../src/lib/detailFlow';
import { carreau, carreauIndex, SHEAR_TIME_S, SHEAR_WALL, SHEAR_SETTLE_S } from '../src/lib/rheology';
import { phasePour, phasePourLevel, type PhasePourShape } from '../src/lib/phasePour';
import { clockGlassBodies, clockGlassPours, clockGlassCell, splodascopeCell, splodascopeDiscs, classicDiscs, classicCell, LAVA_BODIES, lavaLampCell, foamSeeds, foamCell, FOAM_WASH, FOAM_CELL_DYE } from '../src/lib/oilLay';
import { PRESETS } from '../src/presets';
import { HELD_PRESETS } from '../src/lib/lavaHold';
import { phasePourShape, PRESET_CONTRACTS, dyesOnPlate } from '../src/presetPlate';
import { dyeAbsorbances } from '../src/lib/dye';
import { PALETTE_RGB } from '../src/constants';
import { squishDisc, glassSpring, PressLift, KICK_HOLD, KICK_RADII, BassPress, kickPress, type Stroke } from '../src/lib/squish';
import { layLift } from '../src/sim/pressLay';
import { pourToGpu } from '../src/sim/pourLay';
import { RhythmSheet, stampedVolume, kickRoom } from '../src/lib/sheet';
import { AirDents } from '../src/lib/airDent';
import { GlassPress, glassDepth } from '../src/lib/glassPress';
import { PopPiles } from '../src/lib/bubbleClose';
import { layGaps, type GapPlate } from '../src/sim/gapLays';
import { SheetGapSync } from '../src/sim/sheetGapSync';
import { PRESS_RING, pressDye, pressGpuDye, pressOil, pressTake } from '../src/lib/pressRing';
import { layFinger, handEdge } from '../src/lib/handSolid';
import { STIR_BAR, createStirBar, holdStirBar, stepStirBar, stirRadius, stirHalfLength, type StirBar } from '../src/lib/stirBar';
import { layPair, velocityPerPlateSecond, type VortexPair } from '../src/lib/vortexPair';
import { RING_B, RING_CORE, RING_SPEED } from '../src/sim/ringsLay';
import { VortexRingsLayer, type RingsLayerSettings } from '../src/sim/vortexRingsLayer';
import { RING_MAX_SEGMENTS, RING_SEGMENT_FLOATS } from '../src/gpu/ringDraw';
import { layBreath, BREATH_STRESS } from '../src/lib/breath';
import { PlateCaustics } from '../src/gpu/caustic';
import { WebGPUCamera, fillCameraUniforms } from '../src/gpu/camera';
import type { LensTypeId, ProjectorLensDials } from '../src/lib/lens';
import { WebGPUPostChain, stockOf } from '../src/gpu/post';
import { lightAmount, physicalLight, sceneFormat } from '../src/lib/lightModel';
import { Disposer, PipelineCache } from '../src/gpu/kit';
import { makeDropQueue, queueDrop, stepDrops, dropsLive, dropSchedule, dropImpact } from '../src/lib/dropImpact';
import { fingerCarry, blowCarry, blowDye, blowOil, BLOW_RADIUS, BLOW_STRENGTH, remoteBlowRadius } from '../src/lib/handCarry';
import { optionalFeatures, shaderCaps } from '../src/gpu/shaderCaps';
import { filmGainOf, filmLevels } from '../src/sim/filmExposure';
import { FILM_BINS } from '../src/sim/constants';

export const BASE: GpuStepParams = {
  dt: 0.004, visc: 0.5, nu: 0.00005, diff: 0.0001, buoyancy: 0, gravity: 0, tiltX: 0, tiltY: 0,
  advection: 1, sharpness: 0, damping: 0.99, heatDecay: 0.98, turbScale: 0, turbDetail: 3,
  holdApart: 0, phaseSharp: 0.35, phaseTension: 0.18, magnetX: 0.5, magnetY: 0.5, magnetHeight: 0.2,
  magnetStrength: 0, magnetSeconds: 1 / 60, plateCurve: 0, depthDrag: 0, gapSpring: 0.02, gapMemory: 0,
  platePressure: 0.4, vibIntensity: 0, vibFrequency: 0, drip: 0, smearX: 0, smearY: 0,
  air: 0, evapFactor: 1, time: 0, currentDamp: 0.98, currentBuoy: 0, rockX: 0, rockY: 0, currentGrav: 0,
  meanDensity: 0, maxCurrent: 0.01, particles: 0, particleLife: 4,
} as GpuStepParams;

/** Numbers as IEEE half floats, for writing an rgba16float texture. */
function halves(data: number[]): ArrayBuffer {
  const out = new Uint16Array(data.length);
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  for (let k = 0; k < data.length; k++) {
    f[0] = data[k];
    const x = u[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff;
    out[k] = e <= 0 ? sign : e >= 31 ? sign | 0x7c00 : sign | (e << 10) | (m >>> 13);
  }
  return out.buffer;
}

/** An IEEE half float back to a number, for reading an rgba16float texture. */
function halfOf(h: number): number {
  const sign = h & 0x8000 ? -1 : 1, e = (h >>> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return sign * m * 2 ** -24;
  if (e === 31) return m ? NaN : sign * Infinity;
  return sign * (1 + m / 1024) * 2 ** (e - 15);
}

/** lab.holdSurface (PLAN 52-4): every plate the lab draws writes no surface under Physical. */
let surfaceHeld = false;

type Lab = {
  solver: WebGPUFluid; L: number; N: number; time: number; cellClock: number;
  /** The plate a render asked to keep (`keepPlate`), drawn again by the next that asks: the glitter's flakes live on it (PLAN 47e). */
  kept?: WebGPUPlate;
  keptReady?: boolean;
  dyeAdd: Float32Array; velAdd: Float32Array; mul: Float32Array;
  /** The oil's own colour in the dye laid since the last flush (addOilDye), or null. */
  oilAdd?: Float32Array | null;
  /** The hands laid this step (layFinger), or null with none down. */
  hands: Float32Array | null;
  /** A Blow's breath laid this step (layBreath), or null with none. */
  breath: Float32Array | null;
  /** Beat Squeeze's rhythm sheet (lib/sheet.ts), made at its first press, and its change laid this step, or null with none. */
  sheet: RhythmSheet | null;
  sheetGap: Float32Array | null;
  /** The clock glass pressed whole on a kick (lib/glassPress.ts), made at its first press. */
  glass?: GlassPress;
  airDents?: AirDents;
  /** The magnets the plate was last stepped with, as the app hands them to the picture. */
  magnets: { x: number; y: number; height: number; strength: number }[];
};
let lab: Lab | null = null;
/** Who drew: the adapter's vendor and architecture (`google swiftshader` on the
 *  CPU rasteriser, Apple's on a Mac's Metal), copied out at `create` because a
 *  GPUAdapterInfo does not cross page.evaluate. A check whose claim is the
 *  rasteriser's (`npm run lampzero`) reads this rather than trusting the flags. */
let lastTraced = false;
let lastPath: { n: number; w: number[] } | null = null;
/** The camera's own picture from the last render that asked for it (`readScene`): light, as half floats read back to numbers, rgba rows upright. */
let lastScene: { n: number; rgba: number[] } | null = null;
/** Foam Optics' surface as the last draw with `readFoam` left it: the header, then each cell's signed distance, bubble radius and cap height (gpu/foamSurface.ts). */
let lastFoam: number[] | null = null;
let adapterInfo: { vendor: string; architecture: string; device: string; description: string } | null = null;

let lastDrop: { n: number; h: Float32Array; z: Float32Array } | null = null;
/** gridLay's bass hand, one a plate (gridLayReset). */
let bassHand: BassPress | null = null;
let lastFocusScale = 1;
/** The colour drops on their way in (PLAN 18c-2), drained a step at a time by `step` as the app's sim drains its own. */
const drops = makeDropQueue();
const api = {
  /**
   * `features` false withholds half precision and subgroups (PLAN 52-11), as
   * `?gpufeat=off` does in the app: `npm run gpufeat` draws the same plate
   * both ways and holds them within a level.
   *
   * `dish` is the width in metres of the plate the solver is made for (PLAN
   * 58-2): left out, the solver keeps today's 200 mm dish, so every check that
   * calls `create` as it always has reads the same numbers. `npm run dishsize`
   * makes one at 25 mm, the Macro field 58-3 will run.
   */
  async create(N = 256, L = 192, features = true, dish?: number) {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('no adapter');
    adapterInfo = { vendor: adapter.info.vendor, architecture: adapter.info.architecture, device: adapter.info.device, description: adapter.info.description };
    const wantLimits: Record<string, number> = {};
    if (adapter.limits.maxStorageBufferBindingSize) {
      wantLimits.maxStorageBufferBindingSize = adapter.limits.maxStorageBufferBindingSize;
    }
    if (adapter.limits.maxBufferSize) {
      wantLimits.maxBufferSize = adapter.limits.maxBufferSize;
    }
    const device = await adapter.requestDevice({
      requiredFeatures: [
        ...(adapter.features.has('float32-filterable') ? ['float32-filterable' as GPUFeatureName] : []),
        ...optionalFeatures(adapter, features ? '' : '?gpufeat=off'),
      ],
      requiredLimits: wantLimits,
    });
    device.lost.then((i) => console.log('device lost', i.message));
    device.addEventListener('uncapturederror', (e) => console.log('gpu error', (e as GPUUncapturedErrorEvent).error.message.slice(0, 400)));
    const solver = new WebGPUFluid(device, N, L, { float32Filterable: adapter.features.has('float32-filterable'), dishMetres: dish });
    solver.clear();
    lab = { solver, L, N, time: 0, cellClock: 0, magnets: [], dyeAdd: new Float32Array(L * L * 4), velAdd: new Float32Array(L * L * 4), mul: new Float32Array(L * L).fill(1), hands: null, breath: null, sheet: null, sheetGap: null };
    return { N, L };
  },
  /** The adapter `create` drew on, or null before it. */
  adapter() { return adapterInfo; },
  /**
   * The dish this solver was made for (PLAN 58-2): its width in metres as the
   * solver holds it, as the step's shared uniform carries it to the shaders
   * (`S.dish`, slot 58, an f32), and water's capillary length in this solver's
   * cells (`npm run dishsize`).
   */
  dish() {
    const s = lab!.solver as unknown as { dishMetres: number; simF: Float32Array; N: number };
    return { metres: s.dishMetres, uniform: s.simF[58], cells: capillaryCells(s.N, s.dishMetres) };
  },
  /** A disc of colour flat to its edge, for a force the same everywhere in a pool (`npm run thick`). */
  dyeDisc(x: number, y: number, r: number, rgb: [number, number, number], d = 1) {
    const { L, dyeAdd } = lab!;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const dx = (i + 0.5) / L - x, dy = (j + 0.5) / L - y;
      if (dx * dx + dy * dy > r * r) continue;
      const k = (i + j * L) * 4;
      dyeAdd[k] += rgb[0] * d; dyeAdd[k + 1] += rgb[1] * d; dyeAdd[k + 2] += rgb[2] * d; dyeAdd[k + 3] += d;
    }
  },
  /** A soft disc of dye (absorbances r, g, b; density d) at (x, y) in plate units, radius r. */
  dye(x: number, y: number, r: number, rgb: [number, number, number], d = 1) {
    const { L, dyeAdd } = lab!;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const dx = (i + 0.5) / L - x, dy = (j + 0.5) / L - y;
      const f = 1 - (dx * dx + dy * dy) / (r * r);
      if (f <= 0) continue;
      const k = (i + j * L) * 4;
      dyeAdd[k] += rgb[0] * f * d; dyeAdd[k + 1] += rgb[1] * f * d; dyeAdd[k + 2] += rgb[2] * f * d; dyeAdd[k + 3] += f * d;
    }
  },
  /** Any dye at all, cell for cell: L × L × 4, added on the next flush. */
  addDye(data: number[]) {
    const { dyeAdd } = lab!;
    if (data.length !== dyeAdd.length) throw new Error(`addDye: ${data.length} values for a ${dyeAdd.length}-value plate`);
    for (let k = 0; k < dyeAdd.length; k++) dyeAdd[k] += data[k];
  },
  /**
   * Dye laid in the oil as its own colour, as a look's lay lays it
   * (FluidSimulation.addOilDensity, PLAN 47z-1): L × L × 4 like addDye, added
   * to the dye and told to the solver as the oil's on the next flush.
   */
  addOilDye(data: number[]) {
    const l = lab!;
    if (data.length !== l.dyeAdd.length) throw new Error(`addOilDye: ${data.length} values for a ${l.dyeAdd.length}-value plate`);
    if (!l.oilAdd) l.oilAdd = new Float32Array(l.dyeAdd.length);
    for (let k = 0; k < data.length; k++) { l.dyeAdd[k] += data[k]; l.oilAdd[k] += data[k]; }
  },
  /**
   * The oil's share of the dye (Oil Bodies), cell for cell: N × N × 4,
   * replacing what is there, each value clamped to the dye under it by the
   * solver's next pass. The plate must already have stepped once with the
   * bodies on, so the share exists and is live. For a check that starts
   * from colours already in their liquids: laying them as dye would land
   * them split by the oil under each cell (bodyLand), which on a rim a few
   * cells wide hands a tenth of the oil's colour to the water before the
   * check has begun (measured, `npm run bodies`).
   */
  share(data: number[]) {
    const { solver, N } = lab!;
    const od = solver['oilDye'];
    if (!od) throw new Error('share: no oil share on this plate (step once with oilBodies on first)');
    if (data.length !== N * N * 4) throw new Error(`share: ${data.length} values for a ${N * N * 4}-value grid`);
    const f32 = od.format === 'rgba32float';
    const row = N * (f32 ? 16 : 8);
    const bytes = f32 ? new Float32Array(data).buffer : halves(data);
    solver['device'].queue.writeTexture({ texture: od.read }, bytes, { bytesPerRow: row }, [N, N]);
  },
  /** A vortex pair laid as the Rings tool lays one (lib/vortexPair.ts, PLAN 56-1a), into the velocity deltas for the next flush. */
  pair(p: VortexPair) {
    const { L, velAdd } = lab!;
    if (!layPair(p, L, (i, j, u, v) => { velAdd[(i + j * L) * 4] += u; velAdd[(i + j * L) * 4 + 1] += v; })) throw new Error('pair: the ring missed the plate');
  },
  /** Plates a second per unit of velocity, as the Rings tool sizes its ring (lib/vortexPair.ts). */
  perPlateSecond(dt: number, advection: number, N: number) { return velocityPerPlateSecond(dt, advection, N, BASE.magnetSeconds ?? 1 / 60); },
  /**
   * The Vortex Rings look's ring layer (PLAN 56-1b, sim/vortexRingsLayer.ts):
   * fire a pair, then a frame of `seconds` at a time, its slice painted into
   * the next flush as the app paints it into the lead plate; `render` draws
   * the rings over the plate with `cam.rings`.
   */
  vortex: {
    layer: new VortexRingsLayer(),
    list: new Float32Array(RING_MAX_SEGMENTS * RING_SEGMENT_FLOATS),
    fire(s: RingsLayerSettings, G = 1) { this.layer = new VortexRingsLayer(); this.layer.fire(G, s); },
    frame(seconds: number, s: RingsLayerSettings) {
      const { L, dyeAdd } = lab!;
      this.layer.step(seconds, s, false, false, 0);
      this.layer.paint({ size: L, addDensity: (i, j, amount, r, g, b) => {
        const [ar, ag, ab] = dyeAbsorbances(r, g, b), k = (i + j * L) * 4;
        dyeAdd[k] += amount * ar; dyeAdd[k + 1] += amount * ag; dyeAdd[k + 2] += amount * ab; dyeAdd[k + 3] += amount;
      } }, seconds, s);
      return { phase: this.layer.phase, spin: this.layer.st ? this.layer.st.G / this.layer.st.G0 * this.layer.st.a0 ** 2 / this.layer.st.rings[0].a2 : 0, t: this.layer.st?.t ?? 0 };
    },
  },
  /** The Rings tool's ring at the default Amount (sim/ringsLay.ts): half-spacing b, core a over b, speed in plates a second. */
  ring: { b: RING_B, core: RING_CORE, speed: RING_SPEED },
  /** The thin gap's drag time ρh²/12μ at the rest gap for a Thickness, in seconds (wgsl/thinGap.ts). */
  dragSeconds(thickness: number) { return thinGapDragSeconds(thickness); },
  /** Any velocity, heat and gap at all, cell for cell: L × L × 4 (vx, vy, temp, gap), added on the next flush. */
  addVel(data: number[]) {
    const { velAdd } = lab!;
    if (data.length !== velAdd.length) throw new Error(`addVel: ${data.length} values for a ${velAdd.length}-value plate`);
    for (let k = 0; k < velAdd.length; k++) velAdd[k] += data[k];
  },
  /**
   * Where the plate's clock stands, in seconds: the solver's noises (the
   * turbulence, the old fingering push `npm run grating` puts back) are
   * drawn at it, so a check can ask one moment of a show and not only the
   * first second of a new plate.
   */
  setTime(t: number) { lab!.time = t; },
  /** A velocity kick / heat / gap delta at (x, y): channels vx, vy, temp, gap. */
  vel(x: number, y: number, r: number, v: [number, number, number, number]) {
    const { L, velAdd } = lab!;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const dx = (i + 0.5) / L - x, dy = (j + 0.5) / L - y;
      const f = 1 - (dx * dx + dy * dy) / (r * r);
      if (f <= 0) continue;
      const k = (i + j * L) * 4;
      for (let c = 0; c < 4; c++) velAdd[k + c] += v[c] * f;
    }
  },
  /**
   * A press, a lift or a splash, laid exactly as the app lays one
   * (lib/squish.ts): at grid cell (x, y) of the logical L × L plate, over
   * `radius` cells. The app's plate is 192 cells, the lab's L by default, so
   * a press the app makes at radius 30 × GRID_SCALE is radius 45 here too.
   */
  squish(x: number, y: number, radius: number, amount: number, fingering: number, stroke: Stroke, pile = 0, thin = false) {
    const { L, velAdd, mul } = lab!;
    squishDisc(L, x, y, radius, amount, fingering, stroke, pile, (idx, gap, vx, vy, m) => {
      velAdd[idx * 4] += vx; velAdd[idx * 4 + 1] += vy; velAdd[idx * 4 + 3] += gap; mul[idx] *= m;
    }, thin);
  },
  /**
   * The app's own writers of the glass on a thin gap (PLAN 18a-15, `npm run
   * gridlay`), through the classes the plate runs: laid on the lab's L × L
   * deltas as the 192² grid lays them (`fine` false: what reaches the solver
   * through the bilinear) or at the solver's own cells (`fine`, as the plate
   * lays them once its solver has pressBowl and liftSpokes). At grid cell
   * (x, y), `r` cells: 'press' a bowl of `amount` (always the solver's, the
   * pressed glass a lift or a release opens); 'bass' the bass's hand followed
   * to depth `amount` (one BassPress for the plate, so a deeper bass, a move
   * and a let-go at 0 are each a step of the same hand); 'lift' one step of
   * the lift's spokes, `amount` its strength (layLift). Returns the gap the
   * 192² grid's cells were told, summed: the volume either lay must come to.
   */
  gridLay(what: 'press' | 'bass' | 'lift', x: number, y: number, r: number, amount: number, fine: boolean, fingering = 0.8) {
    const { L, velAdd, solver } = lab!;
    let told = 0;
    const count = (_: number, g: number) => { told += g; };
    const cell = (idx: number, gap: number) => { velAdd[idx * 4 + 3] += gap; };
    const bowl = fine ? (bx: number, by: number, br: number, a: number) => solver.pressBowl(bx, by, br, a) : undefined;
    if (what === 'press') { solver.pressBowl(x + 0.5, y + 0.5, r, amount); return 0; }
    if (what === 'bass') {
      const hand = (bassHand ??= new BassPress()), was = hand.depth;
      hand.follow(L, x, y, r, amount, true, cell, bowl);
      squishDisc(L, x, y, r, hand.depth - was, 0, 'press', 0, count, true);
    }
    if (what === 'lift') {
      const spokes = (...a: Parameters<NonNullable<WebGPUFluid['liftSpokes']>>) => solver.liftSpokes(...a);
      layLift(L, { x, y, radius: r, amount, fingering }, true, cell, fine ? spokes : undefined);
      squishDisc(L, x, y, r, amount, fingering, 'lift', 0, count, true);
    }
    return told;
  },
  /** A fresh plate's writers for gridLay: no bass hand down yet, and the sheet by the cubic (`bilinear`: main's, the control). */
  gridLayReset(bilinear = false) { bassHand = null; lab!.solver.sheetBilinear = bilinear; },
  /** The carries' substeps on the last thin step, and the Courant number that asked for them (carryPlan). */
  async carry() { return lab!.solver.readCarry(); },
  /**
   * What a stroke would lay, without laying it: the gap delta cell by cell
   * (L × L). `npm run lift` holds the plate's picture against this, so it
   * asks whether the fingers are where the spokes are, not only whether
   * there are fingers somewhere.
   */
  strokeGap(x: number, y: number, radius: number, amount: number, fingering: number, stroke: Stroke, pile = 0) {
    const { L } = lab!;
    const out = new Float32Array(L * L);
    squishDisc(L, x, y, radius, amount, fingering, stroke, pile, (idx, gap) => { out[idx] += gap; });
    return Array.from(out);
  },
  /** The press's memory, as the plate keeps it: `npm run lift` presses and lets go through this. */
  PressLift,
  /** The glass's spring a step, as the app derives it from Press Lift (`npm run presslift`). */
  glassSpring,
  /** The most substeps a thin gap's carry takes in a step (carryPlan). */
  carrySubsteps: CARRY_SUBSTEPS,
  /**
   * Lay what was added since the last flush. On the thin gap a velocity
   * delta tops the liquid up to its speed, as a stroke does; `add` adds it
   * instead, a body force's push for the step (FluidInputs.deltasAdd).
   */
  flush(dt = BASE.dt, { add = false }: { add?: boolean } = {}) {
    const l = lab!;
    l.solver.deltasAdd = add;
    try {
      l.solver.applyDeltas(l.dyeAdd, l.velAdd, l.mul, dt, l.hands, l.breath, l.sheetGap, null, l.oilAdd ?? null);
    } finally {
      l.solver.deltasAdd = false;
    }
    l.dyeAdd.fill(0); l.velAdd.fill(0); l.mul.fill(1); l.oilAdd = null;
    l.hands = null; l.breath = null; l.sheetGap = null;
  },
  /**
   * Beat Squeeze's kick on the rhythm sheet, as the app presses it
   * (LiquidVisualizer pressKick, lib/sheet.ts): a fingertip at plate
   * fraction (x, y) on a liquid of viscosity `nu`, held `hold` seconds,
   * pushing out as much liquid as the stamped bowl of a kick of `amount`
   * closed over the dent's reach (kickPress's radius), no deeper than Plate
   * Shape `curve`'s rest there allows (kickRoom; `room: false` presses as
   * if the plate were flat, a control). Laid by `sheetStep`. Returns the
   * depth its middle reaches.
   */
  sheetPress(x: number, y: number, amount: number, nu: number, hold = KICK_HOLD, curve = 0, room = true) {
    const l = lab!;
    if (!l.sheet) l.sheet = new RhythmSheet();
    l.sheet.setLiquid(nu);
    const R = kickPress(nu, 0).radii[0] / 128;
    return l.sheet.pressVolume(x, y, stampedVolume(amount, R), R, hold, room ? kickRoom(x, y, curve) : undefined);
  },
  /** One step of the sheet (`dt` seconds, the gap's spring `spring` a step, on Plate Shape `curve`), its change laid for the next flush, as the app's liftStep lays it. Returns the cells laid. */
  sheetStep(dt = 1 / 60, spring = BASE.gapSpring, curve = 0) {
    const l = lab!;
    if (!l.sheet?.live) return 0;
    // Beside the glass's, if it laid this step (glassStep): both add.
    const out = l.sheetGap ?? new Float32Array(l.L * l.L);
    const cells = l.sheet.step(l.L, dt, spring, out, curve);
    if (cells > 0) l.sheetGap = out;
    return cells;
  },
  /**
   * Beat Squeeze's kick on the clock glass, pressed whole, as the app presses
   * it on a thin gap where the kick is the glass (FluidSimulation.pressKick,
   * lib/glassPress.ts, PLAN 38w-28): at plate fraction (x, y), each disc of
   * `radii` (cells of a 128 plate) pressed `amount` as the old stamp took it,
   * so the middle goes as deep as that stamp closed it. `roll` is Glass Roll,
   * the hand kept on the glass and rolled (lib/glassRoll.ts). Laid by `glassStep`.
   * Returns the depth its middle reaches.
   */
  glassPress(x: number, y: number, amount: number, radii: number[] = [...KICK_RADII], down?: number, roll = 0) {
    const l = lab!;
    if (!l.glass) l.glass = new GlassPress();
    const depth = glassDepth(amount, radii.length);
    l.glass.press(l.L, Math.round(x * l.L), Math.round(y * l.L), radii.map((r) => r * l.L / 128), depth, down, roll);
    return depth;
  },
  /**
   * One step of the glass, laid as the app lays it: on a thin gap through the
   * app's own function (src/sim/gapLays.ts, what FluidSimulation.liftStep
   * calls), so a fault in how that hands the glass to the solver is seen here
   * and not only in the running app (PLAN 59-57m). It is called with the glass
   * up as well, since that is when it tells the solver no dent is held. The
   * sheet stays `sheetStep`'s, so the one handed over here is idle. A plate
   * that has not stepped as a thin gap keeps no dent, and takes the change for
   * the next flush beside the sheet's. `thickness` is the look's Thickness,
   * which sets how fast a breath's dent forms (57-31g: water's is 22 times the
   * default oil's); left out, the app's own default for a look that names none.
   */
  glassStep(dt = 1 / 60, spring = BASE.gapSpring, curve = 0, thickness?: number) {
    const l = lab!, gap = () => l.sheetGap ??= new Float32Array(l.L * l.L);
    if (!l.solver.thinGapLive) { if (l.glass?.live) l.glass.step(l.L, dt, spring, gap(), curve); return; }
    layGaps({
      size: l.L, gpu: l.solver, thinGap: true, dtSeconds: dt, lastStep: { ...BASE, gapSpring: spring, plateCurve: curve, ...(thickness === undefined ? null : { gapThickness: thickness }) } as GpuStepParams,
      glassPress: l.glass ?? new GlassPress(), popPiles: new PopPiles(), popsFrom: null, airDents: l.airDents, sheet: new RhythmSheet(),
      pressedCells: {} as GapPlate['pressedCells'], pressedDepth: {} as GapPlate['pressedDepth'],
    }, new SheetGapSync(), gap);
  },
  /** What the glass has pressed and laid: for the checks. */
  glassState() { const g = lab!.glass; return g ? { live: g.live, kicks: g.kicksPressed, steps: g.steps, laid: g.laid, closed: g.closed, opened: g.opened, deepest: g.deepest } : null; },
  /** The sheet's change laid this step moved to the press's channel (the gap column of the velocity deltas), for the check that the press's ceiling cuts its ring. */
  sheetAsPress() {
    const l = lab!;
    if (!l.sheetGap) return;
    for (let q = 0; q < l.sheetGap.length; q++) l.velAdd[q * 4 + 3] += l.sheetGap[q];
    l.sheetGap = null;
  },
  /** What the sheet has laid and pressed, and whether it still moves: for the checks. */
  sheetState() { const s = lab!.sheet; return s ? { live: s.live, steps: s.steps, presses: s.pressCount, laid: s.laid, closed: s.closed } : null; },
  /** The dent as the plate should hold it now (plate widths, L × L), from the sheet's own solve: a check sets the plate's gap against it. */
  sheetHeld() { const h = lab!.sheet?.heldNow(); return h ? Array.from(h) : null; },
  /** The kick's press (lib/squish.ts kickPress), for a check to ask which liquid's dent it is. */
  kickPress,
  /**
   * A Finger in the liquid on a thin gap, laid as the app lays one
   * (lib/handSolid.ts): at grid cell (x, y) of the L × L plate, `r` cells
   * in radius, having moved (mx, my) cells this step. Held for the step
   * after the next flush.
   */
  /** How the finger's χ falls off at its rim, in cells of the L-cell plate (handEdge). */
  handEdge,
  finger(x: number, y: number, r: number, mx: number, my: number, edge?: number) {
    const l = lab!;
    if (!l.hands) l.hands = new Float32Array(l.L * l.L * 4);
    return layFinger(l.hands, l.L, x, y, r, mx, my, edge);
  },
  /**
   * The Stir bar (lib/stirBar.ts) as the app steps it: `stirBar.step(bar,
   * stepS, cpm)` ramps, follows and turns the bar one solver step and lays
   * its discs as Fingers into the next flush, exactly the discs the app's
   * remoteHands lays through fingerDrag. The bar is a plain object the page
   * keeps; `create`, `hold` and the sizes are the module's own.
   */
  stirBar: {
    STIR_BAR,
    create: createStirBar,
    hold: holdStirBar,
    radius: stirRadius,
    halfLength: stirHalfLength,
    /** One step of the bar's motor and travel alone, laying nothing (for the ramp's check). */
    stepBare(bar: StirBar, stepS: number, cellsPerMetre: number) { return stepStirBar(bar, stepS, cellsPerMetre, () => {}); },
    step(bar: StirBar, stepS: number, cellsPerMetre: number) {
      const l = lab!;
      const hands = l.hands ??= new Float32Array(l.L * l.L * 4);
      return stepStirBar(bar, stepS, cellsPerMetre, (x, y, r, mx, my) => { layFinger(hands, l.L, x, y, r, mx, my); });
    },
  },
  /**
   * A Blow's wind on a thin gap, laid as the app lays it (lib/breath.ts,
   * blowWind): at grid cell (x, y) of the L × L plate, `r` cells in radius,
   * blowing along (dx, dy) at `share` of a default breath's stress. Held
   * for the step after the next flush.
   */
  breath(x: number, y: number, r: number, dx: number, dy: number, share = 1) {
    const l = lab!;
    if (!l.breath) l.breath = new Float32Array(l.L * l.L * 4);
    return layBreath(l.breath, l.L, x, y, r, dx, dy, share);
  },
  /** The same air's dent in the film (lib/airDent.ts), which `glassStep` then lays as the app does. */
  airDent(x: number, y: number, r: number, dx: number, dy: number, share = 1, slant?: number) {
    const l = lab!;
    (l.airDents ??= new AirDents()).blow(l.L, x, y, r, dx, dy, share, slant);
  },
  /** A default breath's stress at its middle, in pascals (lib/breath.ts). */
  breathStress: BREATH_STRESS,
  /*
    `flushed` says the first of these steps follows a flush, as the app's
    loop says it (`gpu.step(p, applied)`): the gap then takes its press and
    its spring in the one update the flush ran, not a second spring-only
    update in the step as well. Every check before `npm run heldpress`
    stepped without it, and a press held step after step then had its gap
    sprung twice a step, a local opening the app never has.
  */
  /*
    `wait` false returns once the steps are submitted, not finished: the Mac
    app's Dawn helper (PLAN 13-native-6a-2) encodes the next frame while the
    GPU still runs this one, and the queue keeps them in order.
  */
  async step(n: number, over: Partial<GpuStepParams> = {}, flushed = false, wait = true) {
    const l = lab!;
    // The app builds Thin Gap's pipelines before its first step (every look
    // opens on a thin gap); the lab builds them here, so it measures the
    // thin gap from its first step too. BASE has no thinGap: a lab check
    // runs the old plate unless it asks for the thin one (PLAN 18a).
    if ((over.thinGap ?? 0) > 0.5) await l.solver.prepareThinGap();
    /*
      And the other way (PLAN 29c-11): a plate that ran thin and is asked
      for the old plate stays thin while the old plate's pipelines build off
      the frame (thinGapOn, prepareOldPlate), as the app does the first time
      Thin Gap is switched off in a show. On SwiftShader a step outlasts
      those compiles and the next step was deep; on Metal they lasted many
      steps, so `ferrodrag`'s 120 "deep" steps after the drag were thin ones
      for most of their first half-second, carried on a fresh phaseVelT, and
      the line that asks what the deep plate does with the stale one read
      0.70R with the fix and without it. Built here, the deep plate is what
      a check asking for it measures from its first step, on any adapter.
      Only after a thin step: a lab that never ran thin builds the old
      plate's pipelines on the frame, as it always has.
    */
    else if (l.solver.thinGapLive) await l.solver.prepareOldPlate();
    for (let k = 0; k < n; k++) {
      l.time += 1 / 60;
      const p = { ...BASE, ...over, time: l.time } as GpuStepParams;
      /*
        A colour drop on its way in (PLAN 18c-2): its volume and its dye
        this step, through lib/dropImpact.ts's stepDrops as the app's sim
        does it, then flushed into this step.
      */
      let dropped = false;
      if (dropsLive(drops)) {
        const { L, dyeAdd } = l;
        stepDrops(drops, L, (x, y, r, share) => l.solver.pour(x, y, r, share, null, true), (i, j, a, cr, cg, cb) => {
          const ab = dyeAbsorbances(cr, cg, cb), o = (i + j * L) * 4;
          dyeAdd[o] += a * ab[0]; dyeAdd[o + 1] += a * ab[1]; dyeAdd[o + 2] += a * ab[2]; dyeAdd[o + 3] += a;
        });
        api.flush(p.dt);
        dropped = true;
      }
      l.solver.step(p, (flushed && k === 0) || dropped);
      l.magnets = magnetsOnPlate(p);
      l.cellClock = advanceCellClock(l.cellClock, stepDisplacement(p.dt, p.advection, l.N));
    }
    if (wait) await l.solver['device'].queue.onSubmittedWorkDone();
  },
  /** A whirl laid into the flow with the next flush, middle at (x, y) and falling off over `width`, in plate units; its edge runs `speed` cells a second, anticlockwise when positive. */
  whirl(x: number, y: number, width: number, speed: number) {
    const { velAdd, L } = lab!;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const dx = (i + 0.5) / L - x, dy = (j + 0.5) / L - y;
      // r·exp(−r²/2w²) is most at r = w, where it is w/√e.
      const g = speed * Math.sqrt(Math.E) / width * Math.exp(-(dx * dx + dy * dy) / (2 * width * width)), o = (i + j * L) * 4;
      velAdd[o] -= g * dy; velAdd[o + 1] += g * dx;
    }
  },
  addPhase(x: number, y: number, r: number, a: number) { lab!.solver.addPhase(x, y, r, a); },
  /**
   * A colour drop as the app's sim queues it on a thin gap (PLAN 18c-2,
   * lib/dropImpact.ts): `amount` of volume at (x, y) in plate units, laying
   * `dye` (density) of colour `rgb` (0..1, as a bottle's) with it, over the
   * next steps `step` runs. Returns its schedule.
   */
  drop(x: number, y: number, amount: number, rgb: [number, number, number], dye: number) {
    const L = lab!.L;
    queueDrop(drops, L, Math.floor(x * L), Math.floor(y * L), amount, dye, rgb[0], rgb[1], rgb[2]);
    return dropSchedule(amount, L);
  },
  dropImpact,
  /**
   * A pour of a shelf bottle (PLAN 18c, 18d), as the app's onDeposit makes it:
   * its liquid into the species field (null if the bottle lays none, the
   * clear liquid's own), and with `volume` its volume into the thin solve.
   * Without it the pool is laid as though poured long ago (`npm run thick`).
   */
  addSpecies(x: number, y: number, r: number, take: number, bottle: string, volume = false) {
    const sp = speciesOf(DEFAULT_LIQUID_TYPES.find((l) => l.id === bottle)?.behaviour);
    lab!.solver.pour(x, y, r, take, sp, volume);
    return sp;
  },
  /**
   * A shelf bottle poured through the app's own path, `pourToGpu` as the
   * sim's onDeposit calls it (PLAN 47g-9): volume on a thin gap, the pour's
   * surfactant film on an open dish's pool when Pool Depth is up.
   * `npm run marangonidrop` line 5 pours milk and glycerine with it.
   */
  pourBottle(x: number, y: number, r: number, amount: number, bottle: string, layerDepth: number, seconds?: number, thinGap = false) {
    const what = DEFAULT_LIQUID_TYPES.find((l) => l.id === bottle)?.behaviour;
    if (!what) throw new Error(`pourBottle: no shelf bottle ${bottle}`);
    pourToGpu(lab!.solver, thinGap, layerDepth, x, y, r, amount, seconds, what, true);
  },
  async speciesShare() { return lab!.solver.speciesShare(); },
  /** The floating glass's gap, metres, as the last step left it (lib/cover.ts; `npm run flush` waits on it). */
  coverMetres() { return lab!.solver.coverMetres; },
  /** The cover's ledger as the last step left it (lib/cover.ts CoverState), a copy; `npm run airedge` reads its `wet` (PLAN 38r-16). */
  coverState() { const c = (lab!.solver as unknown as { cover: object | null }).cover; return c ? { ...c } : null; },
  /**
   * The air edge's wet field, 1 where the liquid is and 0 where the air has
   * come in, on the solver's grid row by row, or null while the solver has no
   * `readWet` (PLAN 38r-16 builds it; `npm run airedge` is owed until then).
   */
  async wet() {
    const s = lab!.solver as unknown as { readWet?: () => Promise<Float32Array> };
    return typeof s.readWet === 'function' ? Array.from(await s.readWet()) : null;
  },
  /** The standing layer's kernels built now, and how many steps it has run in (`npm run standing`). */
  prepareFilm() { return lab!.solver.prepareFilm(); },
  filmSteps() { return lab!.solver.filmSteps; },
  /** Whether the last step ran the plate as a thin gap (thinGapOn), whatever it asked for. */
  thinLive() { return lab!.solver.thinGapLive; },
  /** Thin Gap's viscosity for a Thickness, and the ferrofluid's (src/gpu/fluid.ts), so a check never copies either. */
  thinGapViscosity,
  /** The real seconds a lab step takes, for `npm run thick`'s kept share and `npm run flush`'s pours. */
  stepSeconds: BASE.magnetSeconds ?? 1 / 60,
  /** How far a unit of the flow carries the liquid in a lab step, in plate widths (the app's stepDisplacement), so a check can say a velocity in m/s. */
  stepDisplacement(n: number) { return stepDisplacement(BASE.dt, BASE.advection, n); },
  ferroViscosity: FERRO_NU,
  /** The dye's depth per unit (PLAN 18m), so `npm run slump` lays the drop it means to. */
  dyeLayer: DYE_LAYER,
  /** A shipped look's settings and the shape it pours its ferrofluid in, as the app reads them. */
  look(id: string) {
    // A look on hold (src/lib/lavaHold.ts) is out of the app's list but its checks still
    // draw it, so the lab looks for it among the held ones too.
    const p = PRESETS.find(q => q.id === id) ?? HELD_PRESETS.find(q => q.id === id);
    if (!p) throw new Error(`no look ${id}`);
    // Over the defaults, as the app lays a look: a key the look leaves out
    // is the default there, not off.
    return { settings: { ...DEFAULT_SETTINGS, ...p.settings }, pour: phasePourShape(id), dyes: (PRESET_CONTRACTS[id] ?? []).map((i) => ({ ...PALETTE_RGB[i] })) };
  },
  /** Clock Glass's oil bodies as the app lays them (src/lib/oilLay.ts), from a seeded stream of the lab's own. */
  clockGlassBodies(seed: number, dyes: number) {
    let s = seed;
    return clockGlassBodies(() => (s = s * 16807 % 2147483647) / 2147483647, dyes);
  },
  /** Clock Glass's bodies and then its poured ink, drawn from one seeded stream in that order as
   *  layCrowd draws them (src/lib/oilLay.ts), so a check lays the dish the app lays. */
  clockGlassLay(seed: number, dyes: number) {
    let s = seed;
    const float = () => (s = s * 16807 % 2147483647) / 2147483647;
    const bodies = clockGlassBodies(float, dyes);
    return { bodies, ink: clockGlassPours(float) };
  },
  /** One cell of Clock Glass's lay, as seedPreset lays it (src/lib/oilLay.ts). */
  clockGlassCell,
  /** Lava Lamp's wax as the app lays it (src/lib/oilLay.ts, PLAN 27f-9c): its bodies, and one cell's oil and dye. */
  lavaBodies: LAVA_BODIES,
  lavaLampCell,
  /** The splodascope's crowd as the app lays it (src/lib/oilLay.ts), from a seeded stream of the lab's own. */
  splodascopeDiscs(seed: number, dyes: number) {
    let s = seed;
    return splodascopeDiscs(() => (s = s * 16807 % 2147483647) / 2147483647, dyes);
  },
  /** One cell of the splodascope's lay, as seedPreset lays it. */
  splodascopeCell,
  /** Classic's dish as the app lays it on an `n`-cell grid (src/lib/oilLay.ts, PLAN 38w-8: the solver's grid in the app, 192 the CPU's), from a seeded stream of the lab's own. */
  classicDiscs(seed: number, dyes: number, n = 192) {
    let s = seed;
    return classicDiscs(() => (s = s * 16807 % 2147483647) / 2147483647, dyes, n);
  },
  /** One cell of Classic's lay, as seedPreset lays it. */
  classicCell,
  /** Foam Cells' pressed drops as the app lays them on an `n`-cell grid (src/lib/oilLay.ts, PLAN 47z-5), from a seeded stream of the lab's own; one cell of the lay; and its dye's depths. */
  foamSeeds(seed: number, dyes: number, n: number) {
    let s = seed;
    return foamSeeds(() => (s = s * 16807 % 2147483647) / 2147483647, dyes, n);
  },
  foamCell,
  foamWash: FOAM_WASH,
  foamCellDye: FOAM_CELL_DYE,
  /** Every shipped look's id, for a check that asks something of all of them. */
  lookIds() { return PRESETS.map(p => p.id); },
  /** Every stage of the shows the app ships, with what it lays over its look. */
  showStages() { return builtInSequences().flatMap(q => q.stages.map(s => ({ show: q.name, stage: s.name, settings: s.settings ?? {} }))); },
  /** A palette colour as the app lays it: the dye's absorbance per unit (lib/dye.ts). */
  dyeOf(rgb: [number, number, number]) { return dyeAbsorbances(...rgb); },
  /** The film level and gain the app's frame settles on for a dye grid (`density`, size × size, one amount a cell), as sim/filmExposure.ts reads it (`npm run gelpool`). */
  filmExposure(density: ArrayLike<number>, size: number) {
    const r = filmLevels(density, size, new Uint32Array(FILM_BINS));
    return { level: r.level, gain: filmGainOf(r.level, r.peakBin) };
  },
  /** The palette, and each look's dyes with how many of them are on its plate at once (presetPlate.ts). */
  palette() {
    return {
      colours: PALETTE_RGB.map(c => [c.r, c.g, c.b]),
      looks: PRESETS.map(p => {
        const c = PRESET_CONTRACTS[p.id];
        const journey = ((p.settings.hueJourney ?? DEFAULT_SETTINGS.hueJourney) ?? 0) > 0;
        return { id: p.id, dyes: c ? c.length : 0, onPlate: c ? dyesOnPlate(c.length, journey) : 0 };
      }),
    };
  },
  /** Pour the ferrofluid as the app lays a look's (phasePour): the same drops, not a copy of them. Returns how many. */
  pour(shape: PhasePourShape, scale: number) {
    const drops = phasePour(shape, scale);
    for (const d of drops) lab!.solver.addPhase(d.x, d.y, d.r, d.amount);
    lab!.solver.settlePhase(phasePourLevel(drops));
    return drops.length;
  },
  /** Ferro Pushes Dye's exchanges at full, as the engine runs them. */
  displace: { push: DISPLACE_PUSH, inside: DISPLACE_INSIDE },
  /**
   * The phaseDisplace pass alone, n times, with these two strengths and
   * nothing else stepped: so a check can hold one exchange to account without
   * the rest of the solver moving the dye as well.
   */
  async displacePasses(n: number, push: number, inside: number) {
    const s = lab!.solver as unknown as {
      device: GPUDevice; disposer: Disposer; N: number;
      dye: { read: GPUTexture; write: GPUTexture; swap(): void };
      phase: { read: GPUTexture }; squeeze: { read: GPUTexture };
      arg(name: string, v: number[]): GPUBuffer;
      fill(pass: GPUComputePassEncoder, dst: GPUTexture, value: [number, number, number, number], size: number): void;
      run(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, reads: GPUTexture[], args: GPUBuffer): void;
    };
    const enc = s.device.createCommandEncoder({ label: 'displace passes' });
    const pass = enc.beginComputePass();
    const dd = new DropDye(s.device, s.disposer, s.N, s);
    const hTex = dd.solve(pass, s.phase.read, s.squeeze.read);
    const args = s.arg('lab displace', [push, inside, 0, 0]);
    for (let k = 0; k < n; k++) { s.run(pass, 'phaseDisplace', s.dye.write, [s.dye.read, s.phase.read, hTex, s.squeeze.read], args); s.dye.swap(); }
    pass.end();
    s.device.queue.submit([enc.finish()]);
    await s.device.queue.onSubmittedWorkDone();
  },
  /**
   * The closeup's fine dye detail (PLAN 47a-1, gpu/fineDye.ts), read back:
   * its window, how much the plate adds, and its texels as rgba floats
   * (texX × texY), or null when there is none. `npm run macroview` asks it
   * whether stirring, and only stirring, makes detail.
   */
  async fine() {
    const s = lab!.solver;
    const t = s.fineDetail, w = s.fineWindow;
    if (!t || !w) return null;
    const device = s['device'] as GPUDevice;
    const row = Math.ceil(t.width * 8 / 256) * 256;
    const buf = device.createBuffer({ size: row * t.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: t }, { buffer: buf, bytesPerRow: row }, [t.width, t.height]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const half = new Uint16Array(buf.getMappedRange());
    const out = new Float32Array(t.width * t.height * 4);
    const f16 = (h: number) => { const e = (h >> 10) & 31, m = h & 1023, sg = h & 32768 ? -1 : 1; return sg * (e === 0 ? m / 1024 * 2 ** -14 : e === 31 ? (m ? NaN : Infinity) : (1 + m / 1024) * 2 ** (e - 15)); };
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width * 4; x++) out[y * t.width * 4 + x] = f16(half[y * row / 2 + x]);
    buf.unmap(); buf.destroy();
    return { window: { ...w }, strength: s.fineStrength, data: Array.from(out) };
  },
  async field(which: 'dye' | 'vel' | 'oilDye' | 'species') { return Array.from(await lab!.solver.readField(which)); },
  /**
   * The clear film (PLAN §20b), read back: its grid, and its thickness and
   * solvent cell by cell (n × n each), or null with no film on the plate.
   */
  async film() {
    const f = await lab!.solver.readFilm();
    if (!f) return null;
    const h = new Array(f.n * f.n), g = new Array(f.n * f.n);
    for (let k = 0; k < f.n * f.n; k++) {
      h[k] = f.data[k * 4]; g[k] = f.data[k * 4 + 1];
      // A film gone non-finite reads as no hole and no piece: loud instead.
      if (!Number.isFinite(h[k]) || !Number.isFinite(g[k])) throw new Error(`film: non-finite at cell ${k}`);
    }
    return { n: f.n, h, g };
  },
  /** A pour onto the clear film, as the app's onDeposit makes one: plate units, clear oil and solvent. */
  addFilm(x: number, y: number, r: number, film: number, solvent: number) {
    // Loud, not a quiet nothing: a check pouring on a plate with no film is a check measuring nothing.
    if (!lab!.solver.filmOn) throw new Error('addFilm: no film on the plate (step once with clearFilm up first)');
    lab!.solver.addFilm(x, y, r, { film, solvent });
  },
  /** The thickest film Clear Film lays, as a share of the gap (FILM_MAX in src/gpu/fluid.ts). */
  filmMax: FILM_MAX,
  // The clear film's dye and the precursor its path is read above (PLAN 20b-13, `npm run lace` 8).
  filmDyeDepth: FILM_DYE_DEPTH,
  filmPrecursor: FILM_PRECURSOR,
  async phase() {
    const f = await lab!.solver.readPhase();
    if (!f) return null;
    // A share gone non-finite reads as an empty plate (nothing over a half): loud instead.
    for (let k = 0; k < f.data.length; k++) if (!Number.isFinite(f.data[k])) throw new Error(`phase: non-finite at cell ${k}`);
    return { n: f.n, data: Array.from(f.data) };
  },
  /** The spun dish's swirl on its own grid (readSwirl): `npm run dish`. */
  async swirl() { const f = await lab!.solver.readSwirl(); return { m: f.m, data: Array.from(f.data) }; },
  async mixBead() { const f = await lab!.solver.readMixBead(); return f ? { n: f.n, bead: Array.from(f.bead), oil: Array.from(f.oil) } : null; },
  async squeeze() { const f = await lab!.solver.readSqueeze(); return f ? { n: f.n, gap: Array.from(f.gap), rate: Array.from(f.rate) } : null; },
  solver() { return lab!.solver; },
  /** Whether a pipeline failed to build, which the cache records and does not print (`npm run substeps`). */
  failed(name: string) { return PipelineCache.isFailed(name); },
  /** What the lab's device's shaders may use (PLAN 52-11). */
  caps() { return shaderCaps(lab!.solver['device']); },
  /**
   * The glitter's flakes on the kept plate, read back: per flake 12 numbers,
   * (x, y, z, ξ), (radius, aspect, lean, heading), (age, life, generation,
   * alive) (gpu/wgsl/glint.ts's Speck), x and y in the solver's uv and z in
   * gap widths. Empty before a kept render with Glitter up (PLAN 47e).
   * `'sats'`: the satellite bubbles instead, 8 numbers each, (x, y, radius m,
   * age), (generation, alive, contact, fading) (wgsl/satellites.ts, 47b-8).
   */
  async glintSpecks(count: number, which: 'flakes' | 'sats' = 'flakes') {
    const l = lab!;
    const buf = (which === 'sats' ? l.kept?.glint.sats.specks : l.kept?.glint['specks']) as GPUBuffer | null | undefined;
    // The satellites' check reads an empty answer as specks alive and in the oil, so a missing buffer is an error there.
    if (!buf) { if (which === 'sats') throw new Error('glintSpecks: no satellite buffer (the lens pass never stepped them)'); return []; }
    const device = l.solver['device'] as GPUDevice;
    const size = count * (which === 'sats' ? 32 : 48);
    const read = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(buf, 0, read, 0, size);
    device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const out = Array.from(new Float32Array(read.getMappedRange().slice(0)));
    read.unmap(); read.destroy();
    return out;
  },
  /**
   * The governor moving the grid, as the app's FluidSimulation moves it (PLAN
   * 9w): the old solver hands over, is let go, and a new one on the same
   * device opens cleared and takes the carry. `carry: false` is the move as
   * it was before 9w, nothing handed over, for a check's control. The copies
   * are let go once the new solver has run, as the app lets them go once it
   * has spoken. What the app carries through the CPU (the dye, the flow) is
   * not this, and not moved here.
   */
  async regrid(N: number, carry = true) {
    const l = lab!;
    const old = l.solver;
    const device = old['device'] as GPUDevice;
    const handed = carry ? old.handOver() : null;
    old.dispose();
    const solver = new WebGPUFluid(device, N, l.L, { float32Filterable: device.features.has('float32-filterable') });
    solver.clear();
    const taken = handed ? solver.takeOver(handed) : false;
    l.solver = solver; l.N = N;
    await device.queue.onSubmittedWorkDone();
    handed?.destroy();
    return { taken, handed: !!handed };
  },
  /**
   * A carry offered to a solver on another device, as after a lost device:
   * handed over from this solver, then a fresh lab (its own device) asked to
   * take it. The fresh lab is what is left open.
   */
  async strangerTakes(N: number) {
    const handed = lab!.solver.handOver();
    await api.create(N);
    const taken = handed ? lab!.solver.takeOver(handed) : false;
    handed?.destroy();
    return taken;
  },
  /** The mix or the reactions (readChemistry), as plain arrays; null when the solver has none. */
  async chemistry(which: 'mix' | 'rxn' | 'lies') { const f = await lab!.solver.readChemistry(which); return f ? { n: f.n, data: Array.from(f.data) } : null; },
  /**
   * The lamp's light traced through a path you hand it (PLAN 31s-2, `npm run caustics`):
   * `paths` is the derive pass's path (.w, OPL less 1.333, in rest gaps) on a size x size
   * r32float texture as the derive pass writes it for the trace (PLAN 31s-2g; it was a
   * half, truncated, which is how line 7 passed at 4.7% where a GPU's rounding reads 7.2%), `dz` the dial's throw times Boundary Contrast's gain (causticDz).
   * Returns the trace's m and layer 0's light, m x m, through the plate's own
   * PlateCaustics, so the check measures the code the display reads.
   */
  async caustics(paths: number[], size: number, dz: number, back?: number[]) {
    const device = lab!.solver['device'] as GPUDevice;
    const cache = new PipelineCache(device);
    const disposer = new Disposer();
    for (const p of PlateCaustics.prepare(cache, device)) await p.build();
    const texOf = (p: number[]) => {
      const t = device.createTexture({ size: [size, size], format: 'r32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      device.queue.writeTexture({ texture: t }, new Float32Array(p), { bytesPerRow: size * 4 }, [size, size]);
      return t;
    };
    // `back`, when given, is the back plate's path (layer 1, wallLight1).
    const texs = back ? [texOf(paths), texOf(back)] : [texOf(paths)];
    const enc = device.createCommandEncoder();
    const light = new PlateCaustics(device, cache, disposer).trace(enc, texs, dz, dz, dz);
    if (!light) { for (const t of texs) t.destroy(); disposer.dispose(); return null; }
    const read = device.createBuffer({ size: light.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyBufferToBuffer(light, 0, read, 0, light.size);
    device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(read.getMappedRange().slice(0));
    read.destroy(); for (const t of texs) t.destroy(); disposer.dispose();
    const m = all[1];
    return {
      dz: all[0], m, words: all.length, light: Array.from(all.subarray(4, 4 + m * m)),
      light1: back ? Array.from(all.subarray(4 + m * m, 4 + 2 * m * m)) : null,
    };
  },
  /** Whether the last render traced the lamp's light to the wall (PLAN 31s-2). */
  traced() { return lastTraced; },
  /** Layer 0's traced path (the derive pass's r32float copy of .w) from the last render that asked for it (`readPath`), rows as the texture holds them (FLIP_Y: uv as the plate's). */
  path() { return lastPath; },
  /** The camera's own target from the last render with `readScene` (PLAN 52-10): rgba in light, before the stock and the finish. */
  scene() {
    if (!lastScene) throw new Error('lab.scene: the last render did not read the camera\'s target (render with readScene: true)');
    return lastScene;
  },
  foam() { return lastFoam; },
  /** Free-surface / oil-layer height h in metres (PLAN 31s-1). */
  async surfaceHeight() { const f = await lab!.solver.readSurfaceHeight(); return f ? { n: f.n, data: Array.from(f.data) } : null; },
  setSurfaceHeight(data: number[], props?: { oilMu?: number; oilSigma?: number; oilRho?: number; waterMu?: number; waterSigma?: number; waterRho?: number }) {
    lab!.solver.setSurfaceHeight(new Float32Array(data), props);
  },
  surfaceLevelling(on: boolean) { lab!.solver.setSurfaceLevelling(on); },
  /** The show's state while its later pipelines build behind it (`PipelineCache.setBehind`), which a lab never enters by itself: with it on, a part that starts when built (`startsBuilt`, PLAN 53-12d-4) waits here as it does there. */
  behind(on: boolean) { PipelineCache.setBehind(lab!.solver['device'] as GPUDevice, on); },
  /** Marangoni pool layer thickness H = h / h₀ and resting depth in mm (PLAN 47g-4). */
  setLayer(data: number[] | number, depthMm: number) {
    lab!.solver.setLayer(Array.isArray(data) ? new Float32Array(data) : data, depthMm);
  },
  /** Hold the plate's surface pass off under Physical (PLAN 52-4), on the kept plate and every fresh one: a check of Light's tone path then sees Classic's geometry on both sides. */
  holdSurface(on: boolean) { surfaceHeld = on; if (lab!.kept) (lab!.kept as unknown as { surfaceHeld: boolean }).surfaceHeld = on; },
  /** The oil's share of the dye, pour by pour (Oil Bodies' budget). */
  oilCover() { return lab!.solver.oilCover; },
  /** The oil's half of a press, through the app's own function (squeezeOut): mirror cells, N across. */
  pressOil(cx: number, cy: number, R: number, N: number, take: number) { pressOil(lab!.solver, cx, cy, R, N, take); },
  pressRing: PRESS_RING,
  /** The dye's half of a press, as squeezeOut runs it on a mirror (rgba, N x N): what it takes and where it lands. */
  pressDye(dye: number[], N: number, cx: number, cy: number, R: number, take: number) {
    const out = { mul: new Float32Array(N * N).fill(1), density: new Float32Array(N * N), densityR: new Float32Array(N * N), densityG: new Float32Array(N * N), densityB: new Float32Array(N * N) };
    const moved = pressDye(dye, N, cx, cy, R, take, out);
    return { moved, mul: Array.from(out.mul), density: Array.from(out.density) };
  },
  /**
   * The Press tool's carry on the old plate, as squeezeOut runs it on the
   * live GPU dye (lib/pressRing.ts squeezeStep: the palm's colour taken and
   * laid on the ring, the same amount): at (x, y) of the logical L × L plate,
   * the palm `radius` cells, `amount` the press's step. Since the press stroke
   * no longer clears the palm or piles the rim by a multiply (PLAN 19ak-38e),
   * a check that asks for the old plate's rim lays it this way, as the app's
   * hand does (handPress), or there is no rim. Whether the solver moved it.
   */
  pressCarry(x: number, y: number, radius: number, amount: number) { return pressGpuDye(lab!.solver, x, y, Math.max(2, radius), lab!.L, pressTake(amount)); },
  /** What a hand's Finger and Blow carry of the ferrofluid, as the app works it out (lib/handCarry.ts). */
  fingerCarry, blowCarry,
  /**
   * A hand's Blow on the colour, as blowWind runs it on the app's mirror
   * (lib/handCarry.ts: blowDye): `dye` is the mirror (rgba, L x L), the
   * hand in its cells. With `apply` the take and the put go into the lab's
   * own deltas, landing on the next flush as the app's do; either way it
   * returns what moved, and the take and the put cell by cell.
   */
  blowDye(dye: number[], x: number, y: number, radius: number, strength: number, dx: number, dy: number, apply = true) {
    const { L, dyeAdd, mul } = lab!;
    const out = { mul: new Float32Array(L * L).fill(1), density: new Float32Array(L * L), densityR: new Float32Array(L * L), densityG: new Float32Array(L * L), densityB: new Float32Array(L * L) };
    const moved = blowDye(dye, L, x, y, radius, strength, dx, dy, out);
    if (apply) {
      for (let i = 0; i < L * L; i++) {
        mul[i] *= out.mul[i];
        dyeAdd[i * 4] += out.densityR[i]; dyeAdd[i * 4 + 1] += out.densityG[i]; dyeAdd[i * 4 + 2] += out.densityB[i]; dyeAdd[i * 4 + 3] += out.density[i];
      }
    }
    return { moved, mul: Array.from(out.mul), density: Array.from(out.density) };
  },
  /** The Blow's size and strength as the app's hands give them (lib/handCarry.ts). */
  BLOW_RADIUS, BLOW_STRENGTH, remoteBlowRadius,
  /** The oil's half of the same Blow (blowOil), through the solver, as blowWind runs it. */
  blowOil(x: number, y: number, radius: number, strength: number, dx: number, dy: number, N: number) { blowOil(lab!.solver, x, y, radius, strength, dx, dy, N); },
  /**
   * The old Blow on the colour, for the control (before PLAN.md §15c): a
   * puff (blowAir) thinned every cell under it by 0.8, a directed blow (a
   * remote hand's, blowDirected) by 0.15 at its middle falling to none at
   * its rim. One step's worth.
   */
  eraseDye(x: number, y: number, radius: number, directed = false) {
    const { L, mul } = lab!;
    const r = Math.round(radius * L / 128), r2 = r * r;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d2 = i * i + j * j, nx = x + i, ny = y + j;
      if (nx <= 0 || ny <= 0 || nx >= L - 1 || ny >= L - 1) continue;
      if (directed) { if (d2 < r2) mul[nx + ny * L] *= 1 - 0.15 * (1 - Math.sqrt(d2) / r); continue; }
      if (d2 >= r2 || d2 === 0) continue;
      mul[nx + ny * L] *= 0.8;
    }
  },
  /** The plate renderer, for checks on what it derives from the fields. */
  WebGPUPlate,
  /** The display the plate last drew with, and the lean display's gates (`npm run leandisplay`). */
  lastDisplay: lastDisplayName,
  displayGates: displayGateTests,
  displayMayMask,
  gateBit,
  maskHas,
  displayGateCounts: () => leanDisplayWgslCounted(plateWgsl(DISPLAY_MAIN), 0).found,
  /**
   * The shelf's bottles as src/types.ts writes them, each liquid's real
   * numbers (viscosity, density, refractive index), and the dish's size and
   * rest gap (lib/turntable.ts): what `npm run derive` works the optical
   * path out from, so its expectation comes from the liquids and the dish
   * and never from the shader it is checking.
   */
  liquids: DEFAULT_LIQUID_TYPES,
  DISH_METRES,
  DISH_REST_GAP,
  DISH_GAP_METRES,
  /**
   * The shear-thinning liquid's law as the TypeScript states it (lib/rheology.ts,
   * PLAN 53-17), and the gap one solver unit of gap stands for, in metres:
   * `npm run shearthin` works each cell's shear rate in /s from the velocity
   * and the gap it reads back, asks this for the viscosity Carreau's law gives
   * there, and holds the kernel's own cell to it. The kernel never calls this.
   */
  shear: { carreau, carreauIndex, SHEAR_TIME_S, SHEAR_WALL, SHEAR_SETTLE_S, GAP_FIELD_METRES: GAP_METRES },
  /**
   * The magnet's field as the solver and the plate both include it
   * (wgsl/spikes.ts with wgsl/magnetDisc.ts), and the TypeScript the solver
   * ramps on, for `npm run disc` to run the shader's own text against the
   * physics.
   */
  SPIKES_WGSL, fieldOnAxis, SPIKE_ONSET, SPIKE_FULL, SPIKE_PITCH, SPIKE_B_REF, MAGNET_RADIUS, magnetReach, magnetDepth,
  /** The film's lift scale (wgsl/standing.ts), for `npm run standing` to work out the wavelength that grows fastest. */
  LIFT_ONSET,
  /**
   * The magnet's pull in the solver's own units, and the gap's, for `npm run
   * magnetgain` to derive what MAGNET_GAIN is in tesla, metres and seconds
   * (PLAN 29c-2): the energy law's scale and saturation (wgsl/spikes.ts),
   * the gain and its guards, the reference liquid and the ferrofluid's
   * viscosities, the rest gap and the dish's width (gpu/fluid.ts).
   */
  MAGNET_E, MAGNET_BS, MAGNET_GAIN, MAGNET_CAP, MAGNET_CELLS, NU_REF, FERRO_NU, LIQUID_DENSITY, REST_GAP, REST_GAP_METRES, GAP_METRES, PLATE_METRES, STEFAN_FILM,
  /** The oil beads and drops, to lay a field on the lab's plate (`cam.beadMask` below). */
  BeadField, beadPopulation, rasterDrops, setShowSeed,
  /** The beads' list and the plate's GPU drawing of it, for `npm run beadmask` (PLAN 14ab-6). */
  BeadPacker, packBytes,
  /**
   * The projector's pass alone (gpu/output.ts), on pictures made to order:
   * each source a ramp from one colour to another, left to right, or top to
   * bottom with a third entry 'y' (a flat colour when the two are the same),
   * `cfg` the output config as Settings stores it. For `npm run beams`
   * (PLAN.md §16c): with a picture whose every pixel is known, what two
   * beams give where they cross can be read against what each gives alone.
   *
   * The pictures are written the way the app's passes leave the frame for
   * the projector, rows the other way up from a canvas (the display's
   * FLIP_Y), so the projection of a whole picture is the picture upright:
   * the ramp's first colour at the top. Gives back the pixels and how many
   * quads the pass drew, so a check can tell its surfaces from the full
   * frame the pass falls back to when there are none.
   */
  async projector(size: number, cfg: unknown, pictures: Partial<Record<'wall' | 'front' | 'back' | 'film', [number[], number[], 'y'?]>>) {
    const device = lab!.solver['device'] as GPUDevice;
    const out = new WebGPUOutput(device, 'rgba8unorm');
    // The wall test (8e) is never normalized in (outputConfig.ts), so it is laid on as App lays it on.
    const conf = normalizeOutput(cfg);
    const test = (cfg as { test?: OutputConfig['test'] } | null)?.test;
    if (test) conf.test = test;
    // And a pinned clock, when the check gives one, so Identify's pulse is read at a known moment.
    const now = (cfg as { now?: number } | null)?.now;
    const quads = fillOutputUniforms(out.pack, conf, size, size, now ?? Date.now());
    const enc = device.createCommandEncoder();
    const ramp = (view: GPUTextureView, [a, b, axis]: [number[], number[], 'y'?]) => {
      const v = (c: number[]) => `vec3f(${c.map(x => x.toFixed(6)).join(', ')})`;
      const module = device.createShaderModule({ code: `
        @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
          let p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
          return vec4f(p[i], 0.0, 1.0);
        }
        @fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
          return vec4f(mix(${v(a)}, ${v(b)}, ${axis === 'y' ? `1.0 - at.y / ${size.toFixed(1)}` : `at.x / ${size.toFixed(1)}`}), 1.0);
        }` });
      const pipe = device.createRenderPipeline({
        layout: 'auto', vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
        primitive: { topology: 'triangle-list' },
      });
      const pass = enc.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      pass.setPipeline(pipe); pass.draw(3); pass.end();
    };
    ramp(out.sceneView(size, size), pictures.wall ?? [[0, 0, 0], [0, 0, 0]]);
    for (const kind of ['front', 'back', 'film'] as const) {
      const p = pictures[kind];
      if (p) ramp(out.sourceView(kind, size, size), p);
    }
    const target = device.createTexture({ size: [size, size], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    out.draw(enc, target.createView(), quads);
    const row = Math.ceil(size * 4 / 256) * 256;
    const buf = device.createBuffer({ size: row * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: target }, { buffer: buf, bytesPerRow: row }, [size, size]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange());
    const px = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) px.set(src.subarray(y * row, y * row + size * 4), y * size * 4);
    buf.unmap(); buf.destroy(); target.destroy(); out.dispose();
    return { pixels: Array.from(px), quads };
  },
  /**
   * The finished picture of the lab's plate, as the app would draw it with
   * these settings and this camera: RGBA bytes, size x size. `shot.zoom` is
   * the closeup's magnification; `macroAmount` how far into the closeup
   * (the app ramps it from 1x to 2x). `rotation` turns the plate, in
   * radians, as the motor does. The plate reads the solver's packed view
   * field (the gap, the mix, the reactions) as the app does; `view: false`
   * hands it none, and it reads a blank one, a flat gap at rest.
   * `airField: true` hands the plate the bubbles' air field with `bubbles` at 0:
   * the dye is drawn beside its holes without the bubbles drawn in them, which
   * is how `npm run holeline` reads what the dye does at a hole's edge.
   */
  async render(size: number, over: Partial<VisualizerSettings> = {},
    cam: {
      magnets?: { x: number; y: number; height: number; strength: number }[];
      cx?: number; cy?: number; zoom?: number; macroAmount?: number; filmLevel?: number; filmGain?: number; bubbles?: number; airField?: boolean; rotation?: number; beadMask?: CanvasImageSource | BeadField; view?: boolean; time?: number;
      /** Where the app's Lamp Motion has put the light the gloss is lit from (`npm run lampfield`: the hot-spot must not follow it). */
      lamp?: { x: number; y: number; x2: number; y2: number };
      /*
        The other pictures the plate composites, for the mixer's check
        (`npm run mixer`): a film frame, a logo, and a second plate. The
        second plate is the lab's one plate drawn again as the back layer,
        which is enough to ask what lies over what, as long as it can be
        turned (`backRotation`, radians): drawn in the same place as the
        front, "where the back plate has dye" and "where the front plate has
        dye" are the same pixels, and a fault tied to the wrong plate cannot
        be told from the right one.
      */
      film?: CanvasImageSource; mark?: CanvasImageSource; backPlate?: boolean; backRotation?: number; leanX?: number; leanY?: number;
      /**
       * How the view holds the film (`npm run videolamp`, PLAN 50d-5e-2): as the page's playing
       * video (the default), as a worker's last sent frame (`frame`, no video), or as neither
       * (`neither`, a film on with nothing to show, the control).
       */
      filmAs?: 'video' | 'frame' | 'neither';
      /*
        The gel wheel's turn, in turns (0 by default: held still, as it always
        was). The lab's wheel is the harmony's first four dyes, a warm set, and
        so is the lumia (its first two), so at rest the bare glass lies under
        segments that pass most of what the lumia carries. The mixer's check of
        the gel's order turns it to lay a segment that blocks the lumia there
        (PLAN 38h).
      */
      /** The fires under the dish (lib/fireLamp.ts); one burning low when left out. */
      fires?: { at: ArrayLike<number>; light: ArrayLike<number> };
      /** The lamps round the dish and the drum's torches (lib/edgeLamp.ts); the three at rest when left out. */
      edges?: { at: ArrayLike<number>; light: ArrayLike<number> };
      gelAngle?: number;
      /** The plate drawn this many times into the frame before the one read back, for a timing that the readback does not swamp (the focus pass's cost, PLAN 51b). */
      repeat?: number;
      /** Each projector's share of a focus dissolve's rack, A's then B's (PLAN 51c), as the stage clocks hand it to the frame. */
      rack?: number[];
      /** The most the focus pass may take a melt down by (1: at full size, the check's control; PLAN 51b-3). */
      focusMax?: number;
      /** Draw the Vortex Rings look's rings (`lab.vortex`) over the plate (PLAN 56-1b). */
      rings?: boolean;
      /*
        The Lens Type (PLAN 31f-2, 31f-3; `npm run lenstypes`): which glass the
        projected show is thrown through and which the camera looks through,
        with the projector's dials, as the painter hands them from the picker
        (src/engine/frame/draw.ts). Absent is Classic on both.
      */
      projectorLens?: LensTypeId; projectorDials?: ProjectorLensDials; cameraLens?: LensTypeId;
      /** The shot's zoom handed to the camera's uniforms only, as the painter hands `view.shot.zoom` (draw.ts), the plate's framing untouched: what sets a lens's magnification (PLAN 52-9a, `npm run thinlens`). Absent is 1. */
      cameraZoom?: number;
      /** The upper moiré sheet's spin, turns (PLAN 45a). */
      moireTurn?: number;
      /** Cut Gels' clock, in moves (PLAN 59-20); laid under `chain`, as in the app. */
      cutTurn?: number;
      /*
        Projectors' own sources (PLAN.md §16b). Each is the plate's display
        drawn again with that source's uniforms, after the wall's draw and in
        the same encoder, as the app's frame does: the source reuses what the
        wall's draw packed and derived, and one encoder is where two displays
        could be handed each other's uniforms (every writeBuffer lands before
        the command buffer runs). With sources asked for, the render gives
        back `{ wall, front?, back?, film? }` in place of the wall's pixels.
      */
      sources?: ('front' | 'back' | 'film')[];
      /** Draw the wall as it is drawn into a texture (see `flipped` below); with sources, always. */
      flip?: boolean;
      /*
        The pigment's coordinates as the app hands them (the solver's grain
        field, carried by the flow), rather than none. Without it the grain
        is one value over the whole plate, which hides what the flow does to
        it (npm run pixels, the speckle at dye edges).
      */
      grain?: boolean;
      /*
        Draw on the plate the last render that asked kept, not a new one: the
        glitter's flakes (PLAN 47e) are stepped once a frame on the plate's
        lens pass and born on its first frame, so a check of how they move
        draws frames on one plate with the solver stepped between them, as
        the app's frames are (`npm run glint`).
      */
      keepPlate?: boolean;
      /*
        The whole display rather than the lean one the app opens a look with
        (`gpu/displayLean.ts`). Left out, the plate draws as the app's first
        frames do: lean, built for this look's settings, and whole wherever
        a draw reaches past it. `npm run leandisplay` draws both and compares.
      */
      wholeDisplay?: boolean;
      /** The settings the lean display is built for, when not the ones drawn (`leandisplay`'s fallback control). */
      leanFrom?: Partial<VisualizerSettings>;
      /** Gates taken out of the lean display and drawn lean regardless (`leandisplay`'s control that a gate is really compiled out). */
      leanDrop?: number;
      /** Registered as the app's opening registers it, the whole one building behind the show (`leandisplay`'s control of that path). */
      leanBehind?: boolean;
      /** Draw with the lamp's light not traced (PLAN 31s-2): the wall falls back to the first-order shadowgraph, `npm run caustics`'s line that the display reads the trace. */
      noTrace?: boolean;
      /** Read layer 0's traced path (the derive pass's r32float target, OPL less 1.333 in rest gaps) back after the draw, for `path()`. */
      readPath?: boolean;
      /*
        The passes after the plate, in the app's order and with its choice of
        formats (the painter in src/engine/frame/draw.ts): the camera when
        `settings.camera` is up, then the post chain's film stock and finish.
        Without it the plate finishes the frame itself, as the app does with
        no camera and no stock. For `npm run hdr` (PLAN 52-2), which asks what
        a highlight is by the time it has been through all of them.
        `sensor: false` takes the camera's own roll-off (ACES, Classic's
        alone) out, a control the app never draws: with it the light a bloom
        adds can be read off Classic's picture in the units Physical's is in.
        `falloff: false` takes the lens's fall-off out as well (Classic's
        Vignette, Physical's cos⁴θ), another control the app never draws. The
        two paths no longer share one: under Physical the Classic camera falls
        off by cos⁴θ (PLAN 52-9e) and under Light Classic by its old curve, so
        with both in, the pictures under a bloom differ by the lenses' light
        and not the bloom's. Both multiply the light after the bloom is added,
        so with both out the bloom is read as the bloom alone.
        `grain: false` takes the camera's grain out (its \`U.grain\` to 0),
        a third control the app never draws: since PLAN 52-10 Physical's is a
        sensor's noise in light and Classic's a hash on the display value,
        two different draws, so with it in, two pictures under a bloom differ
        by their noise and not the bloom (npm run hdr's line 10).
      */
      chain?: boolean | { sensor: boolean; falloff?: boolean; grain?: boolean };
      /*
        Read the camera's own target back as numbers (PLAN 52-10, for `npm
        run sensornoise`): what the camera hands the chain, in light, before
        the stock and the finish's tone curve, which bends a noise laid in
        light with the signal (found in review of the first draft, which read
        the finished 8 bits). The chain's own pictures have no COPY_SRC (the
        app never reads them), so the camera draws once more, with the same
        pipeline and uniforms, into a texture of the chain's format that can
        be copied; the chain goes on from its own picture as before. Needs
        `chain` and the camera on.
      */
      readScene?: boolean;
      /** Read Foam Optics' surface back after the draw (PLAN 47b-12, gpu/foamSurface.ts), for `foam()`. */
      readFoam?: boolean;
      /*
        Draw into this texture, in this format, and read nothing back (PLAN
        13-native-6a): the Mac app's Node helper hands the plate an IOSurface
        imported into Dawn, and a host presenting to a canvas hands it the
        canvas's texture, so the frame is drawn where it is shown and never
        copied. The plate is built for the format (a pipeline is built for one
        attachment), and the render answers null.
      */
      into?: { texture: GPUTexture; format: GPUTextureFormat };
      /** A Physics Lens rebuilt on the real surface is drawn after this plate (PLAN 34a-22): the plate writes its surface whatever the light. */
      lensSurface?: boolean;
    } = {}) {
    const l = lab!;
    // A scene is this render's or none: never the frame before's, read by a caller that forgot to ask.
    lastScene = null;
    const device = l.solver['device'] as GPUDevice;
    const fmt: GPUTextureFormat = cam.into?.format ?? 'rgba8unorm';
    const plate = (cam.keepPlate && l.kept) || new WebGPUPlate(device, fmt);
    plate.surfaceHeld = surfaceHeld;
    plate.lensSurface = !!cam.lensSurface;
    if (cam.keepPlate && !l.kept) l.kept = plate;
    // The closeup's drop kernels, built behind the show in the app; here before the one frame drawn (PLAN §29a).
    if (plate !== l.kept || !l.keptReady) { await plate.drop.prepare(); if (plate === l.kept) l.keptReady = true; }
    const zoom = cam.zoom ?? 1;
    // The beads' mask: a BeadField itself, drawn on the GPU as the app draws
    // it (PLAN 14ab-6), or a picture of it (its render(), square for rings
    // and twice as wide for drops), which is the CPU's drawing.
    if (cam.beadMask instanceof BeadField) plate.setBeads(cam.beadMask);
    else if (cam.beadMask) plate.setSource('beads', cam.beadMask);
    const size2 = (img: CanvasImageSource) => {
      const it = img as unknown as { width: number; height: number };
      return [it.width, it.height];
    };
    if (cam.film) plate.setSource('film', cam.film);
    if (cam.mark) plate.setSource('mark', cam.mark);
    const [fw, fh] = cam.film ? size2(cam.film) : [0, 0];
    const [mw, mh] = cam.mark ? size2(cam.mark) : [1, 1];
    const view: PlateView = {
        // The plate's clock can be set apart from the solver's, to ask what
        // the picture does with time alone (in `npm run filmlook`, the film's
        // thickness must not drift with it).
        settings: { ...DEFAULT_SETTINGS, ...over } as VisualizerSettings, time: cam.time ?? l.time,
        shot: { cx: cam.cx ?? 0.5, cy: cam.cy ?? 0.5, zoom },
        macroAmount: cam.macroAmount ?? Math.max(0, Math.min(1, zoom - 1)), isDarkBlend: false,
        // As the app has them: the cells slide on the lab plate's own travel.
        flowRate: CELL_TRAVEL, cellClock: l.cellClock,
        // The top glass's lean on the pool (Rock Depth, `npm run rockdepth`); level unless asked.
        leanX: cam.leanX, leanY: cam.leanY,
        rotations: [cam.rotation ?? 0, cam.backRotation ?? 0], harmony: [0, 1, 2, 3], lamp: cam.lamp ?? { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 }, magnets: cam.magnets ?? l.magnets, fires: cam.fires, edges: cam.edges, gelAngle: cam.gelAngle ?? 0, moireTurn: cam.moireTurn ?? 0,
        rack: cam.rack,
        kaleidoPhase: 0, layer1: { zoom: 1, dx: 0, dy: 0 }, bubbles: { count: 0, strength: cam.bubbles ?? 0 },
        bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) }, dimmerGain: 1,
        filmLevel: cam.filmLevel ?? 0.05, filmGain: cam.filmGain ?? 3,
        mark: cam.mark ? { aspect: mw / Math.max(1, mh) } : null,
        film: !cam.film ? { kind: 'none', video: null }
          : cam.filmAs === 'frame' ? { kind: 'file', video: null, frame: { picture: { width: fw, height: fh } } }
          : cam.filmAs === 'neither' ? { kind: 'file', video: null, frame: null }
          : { kind: 'file', video: { readyState: 4, videoWidth: fw, videoHeight: fh } },
    };
    const fluids = cam.backPlate ? [{ gpu: l.solver as never }, { gpu: l.solver as never }] : [{ gpu: l.solver as never }];
    const camOn = !!cam.chain && (view.settings.camera ?? 0) > 0.001;
    fillPlateUniforms(plate.pack, { view, fluids, width: size, height: size, derived: true, grid: l.N, cameraOn: camOn, postChain: !!cam.chain, projectorLens: cam.projectorLens, projectorLensDials: cam.projectorDials, cameraLens: cam.cameraLens });
    {
      const mask = displayMayMask({ ...view.settings, ...cam.leanFrom });
      if (cam.wholeDisplay) setLeanDisplay(device, fmt, null);
      else if (cam.leanDrop) setLeanDisplay(device, fmt, maskMinus(mask, cam.leanDrop), 'forced');
      else setLeanDisplay(device, fmt, mask, cam.leanBehind ? 'behind' : 'asked');
    }
    const target = cam.into?.texture ?? device.createTexture({ size: [size, size], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const enc = device.createCommandEncoder();
    // Asked for the grain and there is none (an adapter without
    // float32-filterable): the plate would read a blank 1×1 texture and draw
    // one grain value everywhere, which a check of the grain would take for
    // a grain. Say so instead.
    if (cam.grain && !l.solver.grainTexture) throw new Error('lab.render: grain asked for, but this adapter has no grain field');
    // Asked for the air field and there is none: the slope would read a blank
    // and hold nothing, which a check of the flat dye beside a hole would take for the
    // mask not being there. Say so instead.
    if (cam.airField && !(l.solver as unknown as { air?: { field: GPUTexture } }).air?.field) throw new Error('lab.render: the air field asked for, but the solver has no air');
    const layer = { dye: l.solver.fields.dye, velForced: l.solver['velForced'], grain: cam.grain ? l.solver.grainTexture : null, particles: l.solver.fineDetail, air: (cam.bubbles ?? 0) > 0 || cam.airField ? (l.solver as unknown as { air?: { field: GPUTexture } }).air?.field ?? null : null, airGeo: (l.solver as unknown as { air?: { geo: AirGeo } }).air?.geo ?? null, view: cam.view === false ? null : l.solver.fields.view, species: l.solver.fields.species, soapFilm: l.solver.fields.soapFilm, faraday: l.solver.fields.faraday, glow: l.solver.fields.glow, surfaceHeight: l.solver.fields.surfaceHeight, wet: l.solver.fields.wet, layer: l.solver.fields.layer, layerMetres: l.solver.fields.layerMetres, oilDye: l.solver.fields.oilDye, mix: l.solver.fields.mix, nematicQ: l.solver.fields.nematicQ, polymerC: l.solver.fields.polymerC, walkers: l.solver.fields.walkers, sonoLight: l.solver.fields.sonoLight, sonoGlow: l.solver.fields.sonoGlow };
    const layers = cam.backPlate ? [layer, { ...layer, air: null, layer: null, layerMetres: 0 }] : [layer];
    /*
      With sources, the wall goes to a texture as the app's does when a
      projector is on (the output pass reads it), and a texture's rows run the
      other way from a canvas's, so the display flips (FLIP_Y). The sources are
      always drawn so. The pictures are turned upright again as they are read,
      as the output pass does. The dither is laid by the pixel's place on the
      target, so a flipped picture turned upright is a step or two off an
      unflipped one here and there: a wall to compare with a source is drawn
      flipped too (`flip`).
    */
    const flipped = cam.flip || !!cam.sources?.length;
    if (cam.focusMax) plate.focus.maxScale = cam.focusMax;
    for (let i = 1; i < (cam.repeat ?? 1); i++) plate.draw(enc, target.createView(), { width: size, height: size }, layers, undefined, flipped);
    // An own property shadows the class's trace for this draw only, and is deleted after it.
    const caustics = (plate as unknown as { caustics: { trace?: () => null } }).caustics;
    if (cam.noTrace) caustics.trace = () => null;
    let chained: { dispose(): void }[] = [];
    let sceneTex: GPUTexture | null = null;
    if (cam.chain) {
      // As the painter has it: on Physical the camera's scene is the chain's half floats, on Classic the canvas's 8 bits.
      const physical = physicalLight(view.settings);
      const post = new WebGPUPostChain(device, 'rgba8unorm');
      const light = physical ? lightAmount(view.settings) : 0;
      post.light = light;
      const camera = camOn ? new WebGPUCamera(device, 'rgba8unorm') : null;
      chained = camera ? [post, camera] : [post];
      const plateFormat = sceneFormat<GPUTextureFormat>(physical, !!camera, 'rgba8unorm', post.pictureFormat);
      const picture = post.sceneView(size, size);
      plate.draw(enc, camera ? camera.sceneView(size, size, plateFormat) : picture, { width: size, height: size }, layers, undefined, true, plateFormat);
      if (camera && plate.auxTarget) {
        const st = view.settings;
        fillCameraUniforms(camera.pack, { time: view.time, amount: st.camera ?? 0, refraction: st.refraction ?? 0, chromatic: st.chromaticAberration ?? 0, focus: st.focus ?? 0.5, aperture: st.aperture ?? 0, bloom: st.bloom ?? 0, dither: 0, light, lensType: cam.cameraLens, zoom: cam.cameraZoom }, size, size);
        if (typeof cam.chain === 'object' && !cam.chain.sensor) camera.pack.set('filmic', 0);
        if (typeof cam.chain === 'object' && cam.chain.falloff === false) { camera.pack.set('vignette', 0); camera.pack.set('cos4Power', 0); }
        if (typeof cam.chain === 'object' && cam.chain.grain === false) camera.pack.set('grain', 0);
        camera.draw(enc, picture, plate.auxTarget, undefined, true, post.pictureFormat);
        if (cam.readScene) {
          if (post.pictureFormat !== 'rgba16float') throw new Error(`lab.render: readScene reads rgba16float, the chain's picture is ${post.pictureFormat}`);
          sceneTex = device.createTexture({ size: [size, size], format: post.pictureFormat, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
          camera.draw(enc, sceneTex.createView(), plate.auxTarget, undefined, true, post.pictureFormat);
        }
      }
      if (cam.readScene && !sceneTex) throw new Error('lab.render: readScene asked for, but the camera is off (settings.camera, chain)');
      post.gels(enc, view.settings, cam.cutTurn ?? 0);
      post.stock(enc, 1, stockOf(view.settings, 0));
      const night = plate.pack.get('nightLamp', []) as unknown as [number, number, number];
      post.finish(enc, target.createView(), { dimmer: 1, nightLamp: night, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0 });
    } else {
      plate.draw(enc, target.createView(), { width: size, height: size }, layers, undefined, flipped);
      // The Vortex Rings look's rings over it, as engine/frame/draw.ts adds them (PLAN 56-1b).
      if (cam.rings) {
        const v = api.vortex;
        plate.drawRings(enc, target.createView(), { width: size, height: size }, flipped, 'rgba8unorm', v.list, v.layer.segments(v.list, view.settings));
      }
    }
    if (cam.noTrace) Reflect.deleteProperty(caustics, 'trace');
    // The path the trace is handed: the derive pass's r32float target (PLAN 31s-2g), the same value as the derived layer's .w before its rounding to a half.
    const pathTex = cam.readPath ? (plate as unknown as { layers: { path: GPUTexture }[] }).layers[0]?.path : undefined;
    const pathRow = pathTex ? Math.ceil(pathTex.width * 4 / 256) * 256 : 0;
    const pathBuf = pathTex ? device.createBuffer({ size: pathRow * pathTex.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) : null;
    if (pathTex && pathBuf) enc.copyTextureToBuffer({ texture: pathTex }, { buffer: pathBuf, bytesPerRow: pathRow }, [pathTex.width, pathTex.height]);
    const sceneRow = sceneTex ? Math.ceil(size * 8 / 256) * 256 : 0;
    const sceneBuf = sceneTex ? device.createBuffer({ size: sceneRow * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) : null;
    if (sceneTex && sceneBuf) enc.copyTextureToBuffer({ texture: sceneTex }, { buffer: sceneBuf, bytesPerRow: sceneRow }, [size, size]);
    const foamSrc = cam.readFoam ? (plate as unknown as { foam: { buf: GPUBuffer | null } }).foam.buf : null;
    const foamBuf = foamSrc ? device.createBuffer({ size: foamSrc.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) : null;
    if (foamSrc && foamBuf) enc.copyBufferToBuffer(foamSrc, 0, foamBuf, 0, foamSrc.size);
    // Whether this frame's light was traced to the wall (PLAN 31s-2), for `npm run caustics`.
    lastTraced = (plate as unknown as { causticLight: GPUBuffer | null }).causticLight !== null;
    // As the app fills them: the frame's settings with the other rows at
    // nothing, no camera and no chain, so each display does its own finish.
    const owns = (cam.sources ?? []).map((kind) => {
      fillPlateUniforms(plate.sourcePack(kind), {
        view: { ...view, settings: sourceSettings(kind, view.settings) }, fluids,
        width: size, height: size, derived: true, grid: l.N, cameraOn: false, postChain: false,
      });
      const tex = device.createTexture({ size: [size, size], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
      plate.drawSource(enc, kind, tex.createView(), { width: size, height: size }, layers, undefined, 'rgba8unorm');
      return { kind: kind as string, tex };
    });
    const row = Math.ceil(size * 4 / 256) * 256;
    const reads = (cam.into ? owns : [{ kind: 'wall', tex: target }, ...owns]).map(({ kind, tex }) => {
      const buf = device.createBuffer({ size: row * size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [size, size]);
      return { kind, tex, buf };
    });
    device.queue.submit([enc.finish()]);
    if (cam.into) {
      // Drawn where it is shown: nothing to read, and the kept plate stays (a host keeps one).
      if (plate !== l.kept) plate.dispose();
      for (const c of chained) c.dispose();
      return null;
    }
    const pictures: Record<string, number[]> = {};
    for (const { kind, tex, buf } of reads) {
      await buf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(buf.getMappedRange());
      const out = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) {
        const from = flipped ? size - 1 - y : y;
        out.set(src.subarray(from * row, from * row + size * 4), y * size * 4);
      }
      buf.unmap(); buf.destroy(); tex.destroy();
      pictures[kind] = Array.from(out);
    }
    if (foamBuf) {
      await foamBuf.mapAsync(GPUMapMode.READ);
      lastFoam = Array.from(new Float32Array(foamBuf.getMappedRange()));
      foamBuf.unmap(); foamBuf.destroy();
    }
    if (sceneTex && sceneBuf) {
      await sceneBuf.mapAsync(GPUMapMode.READ);
      const src = new Uint16Array(sceneBuf.getMappedRange());
      // The chain's pictures are drawn flipped (FLIP_Y, as the finish reads them): turned upright here as the 8-bit wall is.
      const rgba = new Array<number>(size * size * 4);
      for (let y = 0; y < size; y++) {
        const from = size - 1 - y;
        for (let x = 0; x < size * 4; x++) rgba[y * size * 4 + x] = halfOf(src[from * sceneRow / 2 + x]);
      }
      sceneBuf.unmap(); sceneBuf.destroy(); sceneTex.destroy();
      lastScene = { n: size, rgba };
    }
    if (pathTex && pathBuf) {
      await pathBuf.mapAsync(GPUMapMode.READ);
      const src = new Float32Array(pathBuf.getMappedRange());
      const n = pathTex.width, w = new Array<number>(n * pathTex.height);
      for (let y = 0; y < pathTex.height; y++) for (let x = 0; x < n; x++) w[y * n + x] = src[y * pathRow / 4 + x];
      pathBuf.unmap(); pathBuf.destroy();
      lastPath = { n, w };
    }
    // The closeup's drop surface this frame solved (PLAN §29a), for npm run ferrodrop.
    lastDrop = await plate.drop.read();
    lastFocusScale = plate.focus.scale;
    // A kept plate lives on for the next render that asks for it (its flakes are on it); a fresh lab drops it.
    if (plate !== l.kept) plate.dispose();
    for (const c of chained) c.dispose();
    return cam.sources ? pictures : pictures.wall;
  },
  /** The scale the focus pass drew the last render at (1 full size, 2 or 4 a melt taken down; PLAN 51b-3). */
  focusScale() { return lastFocusScale; },
  /** The ferrofluid drop's surface the last render solved, in l_c, or null if it solved none (PLAN §29a). */
  dropHeight() { return lastDrop ? { n: lastDrop.n, h: Array.from(lastDrop.h) } : null; },
  /** Both the solved drop height h and the packed height z = min(h + domes, gap) in l_c (PLAN 29a-11). */
  /** The kept plate itself, for an entry beside this one that draws a pass after it (scripts/lab-lens.ts). */
  keptPlate() { return lab!.kept; },
  /** The kept plate's surface buffer under Physical light (PLAN 52-4): both layers, 4 u32 a cell (wgsl/plateSurface.ts), or null under Classic. */
  async plateSurface() {
    const plate = lab!.kept as unknown as { surfaceBuf: GPUBuffer | null } | undefined;
    // No kept plate is a check that cannot measure, never "no surface".
    if (!plate) throw new Error('plateSurface: no kept plate (render with keepPlate: true first)');
    const src = plate.surfaceBuf;
    if (!src) return null;
    const device = lab!.solver['device'] as GPUDevice;
    const buf = device.createBuffer({ size: src.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(src, 0, buf, 0, src.size);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const words = Array.from(new Uint32Array(buf.getMappedRange().slice(0)));
    buf.destroy();
    return words;
  },
  dropSurface() { return lastDrop ? { n: lastDrop.n, h: Array.from(lastDrop.h), z: Array.from(lastDrop.z) } : null; },
};
(window as unknown as { lab: typeof api }).lab = api;
(window as unknown as { labReady: boolean }).labReady = true;
