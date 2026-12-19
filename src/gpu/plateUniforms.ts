/**
 * What the composite is told, worked out once (docs/webgpu-plan.md, P3).
 *
 * This mapping — the show's frame and its settings to the plate's uniforms —
 * used to live inside the WebGL `drawFrame`, several hundred `uniform1f` calls
 * deep. Both engines are told the same things, so it is here, once, writing
 * into a `UniformPack` rather than into a context. Every clamp, every `?? 0.35`
 * that a look saved before a setting existed relies on, and every conditional
 * was the WebGL path's, copied: a gate called `npm run uniforms` checked the
 * two field for field, so a tidied default read as a failure. The WebGL path
 * and that gate both went at P7 — these clamps and defaults are now load
 * bearing on their own, and changing one changes what every saved look does.
 *
 * The twelve textures are not here — they are bindings, not buffer fields.
 */

import { hexToRgb, PALETTE_RGB } from '../constants';
import type { VisualizerSettings } from '../types';
import type { UniformPack } from './uniforms';
import type { GpuStepParams } from './solverTypes';
import { PER_CELL, SPLAT_SCALE } from './particles';
import { type CloseupWindow, closeupFine, closeupWindowOf } from './closeupWindow';
import { MAGNET_RADIUS } from './wgsl/magnetDisc';
import { mixBlendIndex, mixGrade, mixPositions } from '../lib/mixer';
import { moireSheetIndex } from '../lib/moire';
import { LAMP_WARMTH_MAX, lampTint } from '../lib/lampKelvin';
import { bankHasTwo, projectorGains } from '../lib/projectorBank';
import { rackedDz } from '../lib/projectorFocus';
import {
  lensToPlateUniforms,
  lensToProjectorUniforms,
  type LensSpec,
  type LensTypeId,
  type ProjectorLensDials,
} from '../lib/lens';
import { projectorLensState } from './projectorLens';
import { backBoxPx, backDz, backRingOn } from '../lib/backDepth';
import { SOAP } from '../lib/filmTable';
import { SIDE_RADIANCE, sideLampColour, sideLampPlace } from '../lib/glint';
import { ringGel, RING_INNER_HUE, RING_OUTER_HUE } from '../lib/darkField';
import { BIREF_NM_PER_STRAIN } from '../lib/polar';
import { FARADAY_GAIN_MAX } from '../lib/faraday';
import { lightAmount, physicalLight } from '../lib/lightModel';

/** The grid the look was tuned on: `GRID_SIZE` in sim/constants.ts. */
export const LOGICAL_GRID = 192;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Video Zoom as the plate takes it (PLAN 14ag): its travel, and 1 (as it always landed) for a look saved before it. */
export const filmZoomOf = (z: number | undefined) => (Number.isFinite(z) ? clamp(z as number, 0.25, 4) : 1);

/**
 * The frame, as the uniforms read it.
 *
 * Structurally `FrameView` from sim/frameTypes.ts, narrowed to the parts the
 * mapping touches and to plain numbers — no DOM, no GL — so this file does not
 * import the component (which imports it), and so a harness can hand it an
 * object it made up. A real `FrameView` satisfies it as it stands.
 */
export interface PlateView {
  settings: VisualizerSettings;
  /** The simulation clock, which the speed control governs. */
  time: number;
  /** Where the macro camera is parked, in fluid UV, and how far in it is. */
  shot: { cx: number; cy: number; zoom: number };
  /** How far into the macro closeup: 0 at the plate, 1 once it is in. */
  macroAmount: number;
  isDarkBlend: boolean;
  /** Plate-uv per unit of `cellClock` per unit of velocity, for advecting procedural detail. */
  flowRate: number;
  /** The lead plate's dye travel, wrapped (lib/detailFlow.ts): what the drawn cells ride. */
  cellClock: number;
  /** Where each plate has turned to. */
  rotations: number[];
  /** The working harmony, as indices into `PALETTE_RGB`. */
  harmony: number[];
  /** Where the lamp and its second have wandered to, under the plate. */
  lamp: { x: number; y: number; x2: number; y2: number };
  /**
   * The magnets under the glass, as the lead plate was last stepped with them
   * (fluid uv, and the solver's own height, strength and magnet radius): what
   * raises the ferrofluid's spikes. Up to four; none when absent.
   */
  magnets?: readonly { x: number; y: number; height: number; strength: number; radius?: number }[];
  gelAngle: number;
  /** The upper moiré sheet's spin, in turns (lib/stageClocks.ts); 0 where nothing turns it. */
  moireTurn?: number;
  /** Where the mirror rig has turned to, accumulated on the CPU. */
  kaleidoPhase: number;
  /** The second plate's throw: how magnified, and how far it has drifted. */
  layer1: { zoom: number; dx: number; dy: number };
  /** How many bubbles are on the plate and how strongly they read. */
  bubbles: { count: number; strength: number };
  /** Their geometry, packed: MAX_BUBBLES vec4s in each array. */
  bubblePack: { packed: Float32Array; shape: Float32Array };
  /** The flash guard's gain, from the luminance the last frame read back. */
  dimmerGain: number;
  /** Where each projector's shutter vane is, 0 open to 1 shut, as the frame walks it (lib/projectorBank.ts); left out, where the settings put it. */
  shutters?: ArrayLike<number>;
  /** Where each projector's lamp filament sits as effective variac voltage, as the frame walks it (lib/projectorBank.ts, PLAN 51a-5); left out, where the faders put it. */
  lamps?: ArrayLike<number>;
  /** Each projector's share of a focus dissolve's rack this frame, A's then B's (lib/focusDissolve.ts, PLAN 51c); left out, at rest. */
  rack?: ArrayLike<number>;
  /** The exposure the film histogram settled on. */
  filmLevel: number;
  filmGain: number;
  /**
   * The mark laid over the finished frame, and its own aspect. Null when none
   * is loaded, which is what keeps `markOn` at 0 and the rect at its default.
   */
  mark: { aspect: number } | null;
  /**
   * The film projector. There is only a frame to project once the video has
   * one, which is what `filmOn` and the cover-fit are decided from.
   */
  film: {
    kind: 'none' | 'file' | 'camera' | 'window';
    video: { readyState: number; videoWidth: number; videoHeight: number } | null;
    /** In a worker, the last frame the page sent in place of the video (PLAN 50d-5e-2). */
    frame?: { picture: { width: number; height: number } } | null;
  };
  /** Audio features passed from the frame clock. */
  audio?: { pitchClass: number; brightness: number; beatPhase: number; beatSway?: number };
}

/**
 * A layer, as the uniforms read it: `FluidSimulation`, and of it only the
 * solver, because that is where the grid and the pigment coordinates are.
 */
export interface PlateFluid {
  gpu?: {
    /** The physical grid it is solving on. */
    readonly N: number;
    /** The crossfade between the pigment's two phases. */
    readonly grainMix: number;
    /** The coordinates the pigment rides, where the device can carry them. */
    readonly grainTexture?: unknown;
    /** Where the closeup looks, for the fine dye's next step (PLAN 47a-1, closeupWindow.ts). */
    setCloseupWindow?(w: CloseupWindow | null, amount: number): void;
    /** The window the fine detail is in now, and how much of it the plate adds. */
    readonly fineWindow?: CloseupWindow | null;
    readonly fineStrength?: number;
  } | null;
}

/** Everything the mapping needs that is not a setting. */
export interface PlateContext {
  /** What the show decided this frame. */
  view: PlateView;
  /** The layers, in order. How many there are is what the shader composites. */
  fluids: PlateFluid[];
  /** The drawing buffer, in device pixels — `u_resolution`. */
  width: number;
  height: number;
  /**
   * The derive pass ran, so the composite reads each plate's neighbourhood
   * from a texture instead of working it out per screen pixel. The plate
   * always has one, so this is always true; it stays a field because the
   * shader still takes it and an effect may one day want it off.
   */
  derived: boolean;
  /**
   * The grid actually sitting in the layer textures: the packed texture's
   * width. Left out, it falls back to the lead solver's N, or the logical
   * grid.
   */
  grid?: number;
  /** The 192-cell grid the look was tuned on. Only a harness changes it. */
  logicalGrid?: number;
  /**
   * The camera pass will draw this frame, so the plate leaves the grain to it.
   * WebGL: the pass exists, is ok, and Camera is above 0.001. Default false,
   * which is the WebGPU plate today.
   */
  cameraOn?: boolean;
  /**
   * Optional Lens Type or partial LensSpec for the one lens model (`lib/lens.ts`,
   * PLAN 31f-1). Absent defaults to `'classic'`, keeping today's picture bit for bit.
   */
  cameraLens?: LensTypeId | Partial<LensSpec>;
  /**
   * Optional Projector Lens Type or partial LensSpec (`lib/lens.ts`, PLAN 31f-2).
   * Absent is `'classic'`: a camera lens never stands in for it (31f-4b), or a
   * 100 mm macro's numbers would be thrown through the projector pass.
   */
  projectorLens?: LensTypeId | Partial<LensSpec>;
  /** Optional projector lens dial overrides (PLAN 31f-2 / 31f-4). */
  projectorLensDials?: ProjectorLensDials;
  /**
   * The post chain will run, so the plate does not finish the frame itself.
   * WebGL: `view.postForce || postTest.mode > 0`, and the chain built ok.
   * Default false.
   */
  postChain?: boolean;
}

/**
 * Fill `pack` from `ctx`. Every one of the layout's fields is written, in the
 * order the WebGL path sets them, so the two can be read side by side.
 */
/** The bank's gains, filled each frame (no per-frame array). */
const bankGains = new Float32Array(8);
const focusBox = new Float32Array(4);
const magsScratch = new Float32Array(16);
const mixGradeScratch = new Float32Array(24);

// Map blend mode string to int: screen=0, lighter=1, exclusion=2, multiply=3, overlay=4
const BLEND_MODE_MAP: Record<string, number> = {
  screen: 0, lighter: 1, exclusion: 2, multiply: 3, overlay: 4,
};
const LED_MODE_MAP: Record<string, number> = {
  single: 0, ocean: 1, fire: 2, cyberpunk: 3, rainbow: 4,
};

/**
 * Four particles a cell, each depositing the integral of its kernel and
 * averaging 2/π of its weight over a life that fades in and out, spread
 * over a target `SPLAT_SCALE` times finer than the grid in each axis.
 */
const PARTICLE_NORM = PER_CELL * (Math.PI / 3) * 1.5 * 1.5 * (2 / Math.PI) / (SPLAT_SCALE * SPLAT_SCALE);

const levelVal = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : 1);
const finClamp = (v: unknown, d: number, lo: number, hi: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

interface GradeMemo { b: unknown; c: unknown; s: unknown; h: unknown; out: [number, number, number, number] }
const gradeMemos: (GradeMemo | null)[] = [null, null, null, null, null, null, null];
function cachedGrade(slot: number, b: unknown, c: unknown, s: unknown, h: unknown): [number, number, number, number] {
  const m = gradeMemos[slot];
  if (m && Object.is(m.b, b) && Object.is(m.c, c) && Object.is(m.s, s) && Object.is(m.h, h)) return m.out;
  const out = mixGrade(b, c, s, h);
  gradeMemos[slot] = { b, c, s, h, out };
  return out;
}
function writeGradeRow(slot: number, b: unknown, c: unknown, s: unknown, h: unknown): void {
  const g = cachedGrade(slot, b, c, s, h);
  const off = slot * 4;
  mixGradeScratch[off] = g[0];
  mixGradeScratch[off + 1] = g[1];
  mixGradeScratch[off + 2] = g[2];
  mixGradeScratch[off + 3] = g[3];
}

function memo1<K, V>(fn: (k: K) => V): (k: K) => V {
  let has = false;
  let lastK: K;
  let lastV: V;
  return (k: K) => {
    if (has && Object.is(lastK, k)) return lastV;
    lastK = k;
    lastV = fn(k);
    has = true;
    return lastV;
  };
}

function memo2<A, B, V>(fn: (a: A, b: B) => V): (a: A, b: B) => V {
  let has = false;
  let lastA: A;
  let lastB: B;
  let lastV: V;
  return (a: A, b: B) => {
    if (has && Object.is(lastA, a) && Object.is(lastB, b)) return lastV;
    lastA = a;
    lastB = b;
    lastV = fn(a, b);
    has = true;
    return lastV;
  };
}

const cachedMixPositions = memo1(mixPositions);
const cachedSideColour = memo1(sideLampColour);
const cachedSidePlace = memo1(sideLampPlace);
const cachedRingIn = memo2(ringGel);
const cachedRingOut = memo2(ringGel);

export function fillPlateUniforms(pack: UniformPack, ctx: PlateContext): void {
  const { view, fluids, width, height } = ctx;
  const s = view.settings;
  const logicalGrid = ctx.logicalGrid ?? LOGICAL_GRID;

  // ── Worked out before the uniforms, as the WebGL path does ────────

  // Pigment coordinates, one plate per unit. A layer without them (the CPU
  // solver, or a context without float render targets) leaves the shader on a
  // screen-fixed grain, which is why this is per-frame, not per-layer: the
  // second plate borrows the lead's coordinates when it has none, so only the
  // lead's decide it.
  /*
    The plate's own grain gives way to the stock's (F1, filters-plan E6).

    Two grains at once is the one thing this effect must not do: the plate's
    is pigment settling in the dye, the stock's is dye clouds in the film, and
    a frame carrying both reads as noise rather than as either. The stock is
    photographing the plate, so it wins — and at half strength the plate's is
    already halfway out of the way.
  */
  const gran = clamp01(s.granulation ?? 0) * (1 - clamp01(s.stock ?? 0));
  const leadGrain = fluids[0]?.gpu?.grainTexture ?? null;
  const grainOn = gran > 0.002 && Boolean(leadGrain) ? 1 : 0;

  // The mark, if one is loaded. `markOn` is the mix itself, not a flag, and
  // the rect keeps its centred default whenever there is nothing to draw.
  let markOn = 0;
  let markX = 0.5, markY = 0.5, markHW = 0.5, markHH = 0.5;
  {
    const mk = view.mark;
    if (mk) {
      const mix = clamp01(s.markMix ?? 1);
      if (mix > 0.002) {
        markOn = mix;
        // Width is the setting; height follows the image's own aspect
        // against the frame's, so a wide logo is not stretched tall on
        // a 16:9 wall and squat on a 4:3 one.
        const halfW = Math.max(0.002, (s.markScale ?? 0.22)) * 0.5;
        const frameAspect = width / Math.max(1, height);
        markX = clamp01(s.markX ?? 0.5);
        markY = clamp01(s.markY ?? 0.12);
        markHW = halfW;
        markHH = halfW * (frameAspect / Math.max(0.01, mk.aspect));
      }
    }
  }

  // The film projector's frame, if one is playing.
  let filmOn = 0;
  const filmRing = (s.filmRing ?? 0) > 0.5 ? 1 : 0;
  let filmScaleX = 1, filmScaleY = 1;
  {
    const f = view.film;
    const v = f.video;
    // The frame's size: the video's, or in a worker the sent frame's, which is the video's own (PLAN 50d-5e-2).
    const fw = v && v.readyState >= 2 ? v.videoWidth : v ? 0 : f.frame?.picture.width ?? 0;
    const fh = v ? v.videoHeight : f.frame?.picture.height ?? 0;
    if (f.kind !== 'none' && fw > 0 && fh > 0) {
      filmOn = 1;
      // Cover-fit: crop whichever axis the frame has too much of.
      const va = fw / fh, ca = width / height;
      if (va > ca) filmScaleX = ca / va; else filmScaleY = va / ca;
      // Video Zoom over the cover-fit (PLAN 14ag): 2 shows half the frame's span, 0.5 twice it.
      const zoom = filmZoomOf(s.filmZoom);
      filmScaleX /= zoom;
      filmScaleY /= zoom;
    }
  }

  // ── The uniforms ──────────────────────────────────────────────────

  pack.set('derivedOn', ctx.derived ? 1 : 0);
  pack.set('layerCount', fluids.length);
  pack.set('twoProjectors', s.twoProjectors ?? 0);
  pack.set('rotation0', view.rotations[0] ?? 0);
  pack.set('rotation1', view.rotations[1] ?? 0);
  pack.set('resolution', width, height);
  pack.set('gooey', s.gooeyEffect ?? 0);
  pack.set('darkBlend', view.isDarkBlend ? 1 : 0);

  pack.set('blendMode', BLEND_MODE_MAP[s.blendMode] ?? 0);

  pack.set('ledPlatform', s.ledPlatform ? 1 : 0);
  pack.set('ledMode', LED_MODE_MAP[s.ledMode] ?? 0);

  // Parse ledColor hex to vec3
  const lcRgb = hexToRgb(s.ledColor ?? '#ffffff');
  pack.set('ledColor', lcRgb.r, lcRgb.g, lcRgb.b);

  const ledAngle = view.time * (s.ledSpeed ?? 1) * 0.5 / (2 * Math.PI);
  pack.set('ledAngle', ledAngle);
  pack.set('time', view.time);
  pack.set('glossiness', s.glossiness ?? 0);
  pack.set('saturation', s.saturationBoost ?? 1.35);
  pack.set('colourBody', Math.max(0, Math.min(1, s.colourBody ?? 0)));
  // Ben-Day dots (the Roy look): 0, and so none, for every look saved before them.
  pack.set('benDay', clamp01(s.benDay ?? 0));
  pack.set('boundaryContrast', s.boundaryContrast ?? 0.35);
  pack.set('projectorFocus', clamp01(s.projectorFocus ?? 0.5));
  /*
    The dye's refractive index at its measured strength times this (PLAN
    38u-10): 1, real, for every look saved before the dial, which is the
    owner's call (2026-11-14) rather than today's look. Below 1 would be less
    than the dye does, so the floor is real; the top is the dial's.
  */
  pack.set('dyeIndexBoost', Math.max(1, Math.min(4000, s.dyeIndexBoost ?? 1)));
  /*
    Glitter, the lens photographing it and the side lamp (PLAN 47e, 47d,
    47b-side; lib/glint.ts). At 0 and 0 the lens pass does not run, and the
    display is drawn as it was. Focus (projectorFocus) is the lens's focal
    plane, a depth in the gap, for the specks as for the Becke lines.
  */
  pack.set('glitter', Number.isFinite(s.glitter) ? clamp01(s.glitter) : 0);
  // The satellite bubbles (lib/satellites.ts, PLAN 47b-8), stepped and drawn in the same pass; at 0 it is not asked for.
  pack.set('satellites', Number.isFinite(s.satellites) ? clamp01(s.satellites) : 0);
  const side = Number.isFinite(s.sideLight) ? clamp01(s.sideLight) : 0;
  pack.set('sideLight', side * SIDE_RADIANCE);
  const sideCol = cachedSideColour(Number.isFinite(s.sideLightHue) ? s.sideLightHue : 30);
  pack.set('sideColor', sideCol[0], sideCol[1], sideCol[2]);
  const sidePlace = cachedSidePlace(Number.isFinite(s.sideLightAngle) ? s.sideLightAngle : 160);
  pack.set('sideLamp', sidePlace[0], sidePlace[1], sidePlace[2], sidePlace[3]);
  /*
    Dark field and Rheinberg's ring (PLAN 47b; wgsl/plateDarkField.ts). At
    Dark Field 0 the display takes no branch and is bright field, as before.
  */
  pack.set('darkField', Number.isFinite(s.darkField) ? clamp01(s.darkField) : 0);
  pack.set('meniscus', Number.isFinite(s.meniscus) ? clamp01(s.meniscus) : 0);
  pack.set('foamOptics', Number.isFinite(s.foamOptics) ? clamp01(s.foamOptics) : 0);
  pack.set('foamBorder', Number.isFinite(s.foamBorder) ? clamp01(s.foamBorder) : 0.5);
  const gel = Number.isFinite(s.rheinberg) ? clamp01(s.rheinberg) : 0;
  const rIn = cachedRingIn(Number.isFinite(s.rheinbergInner) ? s.rheinbergInner : RING_INNER_HUE, gel);
  const rOut = cachedRingOut(Number.isFinite(s.rheinbergOuter) ? s.rheinbergOuter : RING_OUTER_HUE, gel);
  pack.set('ringInner', rIn[0], rIn[1], rIn[2]);
  pack.set('ringOuter', rOut[0], rOut[1], rOut[2]);
  /*
    Polarised light (PLAN 31p-1; lib/polar.ts). 0, and so out of the beam,
    for every look saved before it. The analyser's angle is taken mod 180:
    a polarising sheet turned half round is the same sheet.
  */
  pack.set('polariser', Number.isFinite(s.polariser) ? clamp01(s.polariser) : 0);
  const an = Number.isFinite(s.analyserAngle) ? s.analyserAngle : 90;
  pack.set('analyserAngle', ((((an % 180) + 180) % 180) * Math.PI) / 180);
  pack.set('quarterWave', Number.isFinite(s.quarterWave) ? clamp01(s.quarterWave) : 1);
  pack.set('birefringence', Math.max(0, Number.isFinite(s.birefringence) ? s.birefringence : 0.3) * BIREF_NM_PER_STRAIN);
  // The dish's frozen stress (PLAN 31p-3; lib/polarDish.ts): 0, the dish retarding nothing, for every look saved before it.
  pack.set('dishStress', Math.max(0, Number.isFinite(s.dishStress) ? s.dishStress : 0));
  // Cellophane layers (PLAN 31p-3b; lib/polarDish.ts): 0, no cellophane on the plate, for every look saved before it.
  pack.set('cellophaneLayers', Math.max(0, Number.isFinite(s.cellophaneLayers) ? Math.round(s.cellophaneLayers) : 0));
  const ca = Number.isFinite(s.cellophaneAngle) ? s.cellophaneAngle : 45;
  pack.set('cellophaneAngle', ((((ca % 180) + 180) % 180) * Math.PI) / 180);
  pack.set('edgeRelief', s.edgeRelief ?? 0);
  pack.set('crispEdges', Number.isFinite(s.crispEdges) ? clamp01(s.crispEdges as number) : 0);
  pack.set('lacing', clamp01(s.lacing ?? 0));
  pack.set('exposure', clamp01(s.exposure ?? 0));
  pack.set('transmission', clamp01(s.transmission ?? 1));
  // The dimmer, with the flash guard's correction folded in. Riding the
  // dimmer rather than adding a pass is what lets one implementation
  // cover the laptop, the projector, a network display and the
  // recorder: every material is already lit through this number.
  const dimmerNow = clamp01(s.dimmer ?? 1) * view.dimmerGain;
  pack.set('dimmer', dimmerNow);
  // Up to LAMP_WARMTH_MAX (the halogen), not 1: the tint is the lamp's own colour, worked out here once, not in each pixel.
  const warmth = Math.max(0, Math.min(LAMP_WARMTH_MAX, s.lampWarmth ?? 0));
  const tint = lampTint(warmth);
  pack.set('lampWarmth', warmth);
  pack.set('lampTintR', tint[0]);
  pack.set('lampTintG', tint[1]);
  pack.set('lampTintB', tint[2]);
  /*
    The mixer (lib/mixer.ts): where each source sits in the stack, how much of
    it there is, and its grade.

    The logo at the top of the stack is the finish's, over the finished frame
    as it always was, and `markOn` carries it there (the post chain's finish
    reads it back from this pack). Anywhere lower it is laid in by the display
    pass, and `markOn` is 0 so the finish does not lay it in a second time.
  */
  const pos = cachedMixPositions(s.mixOrder);
  const markTop = pos.mark === pos.top;
  pack.set('markOn', markTop ? markOn : 0);
  pack.set('markRect', markX, markY, markHW, markHH);
  pack.set('mixPos', pos.led, pos.back, pos.film, pos.mark);
  pack.set('mixPos2', pos.gel, pos.lumia, pos.front, pos.top);
  // Not clamp01 alone: it passes NaN (a `?set=backLevel=x`), and mix() by
  // NaN is the whole plate gone.
  pack.set('mixLevel',
    levelVal(s.ledLevel), levelVal(s.frontLevel), levelVal(s.backLevel),
    markTop ? 0 : markOn);
  writeGradeRow(0, s.ledBright, s.ledContrast, s.ledSat, s.ledHue);
  writeGradeRow(1, s.frontBright, s.frontContrast, s.frontSat, s.frontHue);
  writeGradeRow(2, s.backBright, s.backContrast, s.backSat, s.backHue);
  writeGradeRow(3, s.filmBright, s.filmContrast, s.filmSat, s.filmHue);
  writeGradeRow(4, s.gelBright, s.gelContrast, s.gelSat, s.gelHue);
  writeGradeRow(5, s.lumiaBright, s.lumiaContrast, s.lumiaSat, s.lumiaHue);
  pack.setAll('mixGrade', mixGradeScratch);
  const mg = cachedGrade(6, s.markBright, s.markContrast, s.markSat, s.markHue);
  pack.set('markGrade', mg[0], mg[1], mg[2], mg[3]);
  // Each row's blend, as the shader counts them (0 its own way in).
  pack.set('mixBlend', mixBlendIndex(s.ledBlend), mixBlendIndex(s.gelBlend), mixBlendIndex(s.lumiaBlend), mixBlendIndex(s.filmBlend));
  pack.set('markBlend', mixBlendIndex(s.markBlend));
  pack.set('backBlend', mixBlendIndex(s.backBlend));
  {
    const k = Math.round(s.kaleidoscope ?? 0);
    pack.set('kaleido', k >= 2 ? Math.min(12, k) : 0);
    pack.set('kaleidoPhase', view.kaleidoPhase);
    pack.set('kaleidoZoom', clamp(s.kaleidoZoom ?? 0.72, 0.2, 2));
  }
  pack.set('dish', clamp01(s.dishVignette ?? 0));
  {
    const lamp = view.lamp;
    pack.set('lamp', lamp.x, lamp.y, 0.55, clamp01(s.lampHotspot ?? 0));
    pack.set('lamp2', lamp.x2, lamp.y2, 0.45, clamp01(s.secondLamp ?? 0));
    magsScratch.fill(0);
    const magList = view.magnets;
    if (magList) {
      const magN = Math.min(4, magList.length);
      for (let k = 0; k < magN; k++) {
        const m = magList[k];
        const base = k * 4;
        magsScratch[base] = m.x;
        magsScratch[base + 1] = m.y;
        magsScratch[base + 2] = Math.max(0.02, m.height);
        magsScratch[base + 3] = Math.max(0, m.strength);
      }
    }
    pack.setAll('magnets', magsScratch);
    pack.set('lightPlay', clamp01(s.lightPlay ?? 0));
    pack.set('iridescence', clamp01(s.iridescence ?? 0));
  }
  {
    const photo = s.renderStyle === 'photo';
    pack.set('photo', photo ? 1 : 0);
    const pa = hexToRgb(s.paperA ?? '#1e5fb8');
    const pb = hexToRgb(s.paperB ?? '#f4c04a');
    pack.set('phaseAmount', clamp01(s.phaseAmount ?? 0));
    pack.set('phIndicator', clamp01(s.phIndicator ?? 0));
    pack.set('bzShow', clamp01(s.bzReaction ?? 0));
    pack.set('liesShow', clamp01(s.liesegang ?? 0));
    pack.set('thickOptics', Math.max(1, Math.min(3, Number.isFinite(s.thicknessOptics) ? s.thicknessOptics : 1)));
    pack.set('spectral', clamp01(s.spectralOptics ?? 0));
    // The photograph has its own ground, the paper, and lays the dye over
    // it as transmission already; the lamp's is the projector's.
    // A video in the lamp (PLAN 14ag-3) is a picture under the dish, and a
    // picture under the dish is only seen through the dye: on the black
    // ground the dye is painted as light and nothing under it shows. So the
    // video brings the lamp ground up with it, by Film Mix: at 1 the look is
    // on the lamp (the video, filtered by the dye), at 0 on its own ground,
    // and a look already on the lamp stays there. Only while a film plays.
    const ground = Number.isFinite(s.lampGround) ? clamp01(s.lampGround as number) : 0;
    const fm = Number.isFinite(s.filmMix) ? clamp01(s.filmMix as number) : 0.7;
    // On the LED ring (PLAN 14ag-9) the video is in the lamp wherever the
    // mixer's arrows left its row: the ring is under the glass by definition.
    const videoLamp = filmOn && (pos.film < pos.front || filmRing) ? fm : 0;
    const lampGround = !photo ? ground + (1 - ground) * videoLamp : 0;
    pack.set('lampGround', lampGround);
    // The projector bank (PLAN 51a, lib/projectorBank.ts): two projectors only
    // where the shader adds them (bankHasTwo says where that is).
    const two = bankHasTwo(s, fluids.length, lampGround);
    // Each pass its own glass (PLAN 31f-4b): the camera's lens under the camera, the projector's on the show, never one standing in for the other.
    const activeLens = ctx.cameraOn ? ctx.cameraLens : ctx.projectorLens;
    const lensUniforms = lensToPlateUniforms(focusBox, {
      lens: activeLens,
      focusSettings: s,
      twoProjectors: two,
      longPx: Math.max(width, height),
      zoom: view.shot.zoom,
      rack: view.rack,
      lensStop: s.lensStop,
      fNumber: ctx.projectorLensDials?.fNumber,
      cameraOn: ctx.cameraOn,
    });
    pack.set('lensStop', lensUniforms.lensStop);
    pack.set('cameraOn', lensUniforms.cameraOn);
    projectorGains(bankGains, s, two, view.shutters, view.lamps);
    pack.set('projA', bankGains[0], bankGains[1], bankGains[2], bankGains[3]);
    pack.set('projB', bankGains[4], bankGains[5], bankGains[6], bankGains[7]);
    // Each projector's focus (PLAN 51b), racked by a dissolve (51c): the box its defocus spreads a point into, in this frame's pixels (gpu/focus.ts).
    /*
      The back plate a deeper layer of A's beam under the ring (PLAN 47b-11,
      lib/backDepth.ts): its bent light adds to the front's, so the display
      keeps it as B's share and the pass blurs it by its own distance from
      the plane A's head is focused on, the same lens law as a knob's.
    */
    // Under Light = Physical the rays refracted by the front surface land on the back plate backDz below (PLAN 52-6, wgsl/plateSurface.ts).
    pack.set('backDz', backDz(s.backDepth));
    const backRing = backRingOn(s, fluids.length, lampGround, two, mixBlendIndex(s.backBlend) === 0);
    pack.set('backRing', backRing ? 1 : 0);
    if (backRing) {
      const racking = view.rack && view.rack[0] > 0 ? rackedDz(s.projFocusA, s.projRack, view.rack[0]) : 0;
      backBoxPx(focusBox, s.projFocusA, s.backDepth, Math.max(width, height), view.shot.zoom, racking);
      focusBox[2] *= lensUniforms.pupilScale[0];
      focusBox[3] *= lensUniforms.pupilScale[1];
    }
    // B with no light on the wall has no picture to blur (its share of every
    // pixel is 0): a deck dissolve (51c-2) holds it melted while dark, and the
    // pass sits out for it. Not A: where neither has light the Mixer's rows
    // laid over both plates fall to A's share, so A's box still reaches them.
    if (two && !(bankGains[4] + bankGains[5] + bankGains[6] > 0)) focusBox[2] = focusBox[3] = 0;
    pack.set('projFocus', focusBox[0], focusBox[1], focusBox[2], focusBox[3]);
    pack.set('paperA', pa.r, pa.g, pa.b);
    pack.set('paperB', pb.r, pb.g, pb.b);
    // The clear film's dye (PLAN 20b-13): the colour one unit lets through, and the dial.
    const fd = hexToRgb(s.clearFilmDyeColor ?? '#ffd21a');
    pack.set('filmDye', fd.r, fd.g, fd.b, Number.isFinite(s.clearFilmDye) ? clamp01(s.clearFilmDye as number) : 0);
    pack.set('droplets', clamp01(s.microDroplets ?? 0));
    pack.set('thinFilm', clamp01(s.thinFilm ?? 0));
    // Not clamp01 alone: it passes NaN, and ?set=filmPhysics=x is how the owner is asked to try it.
    pack.set('filmPhysics', Number.isFinite(s.filmPhysics) ? clamp01(s.filmPhysics) : 0);
    // The frame's soap film (PLAN 32d): its reflection, and Snell's law for the angle it is seen at.
    pack.set('soapFilm', Number.isFinite(s.soapFilm) ? clamp01(s.soapFilm) : 0);
    const sinT = (SOAP.n0 / SOAP.n1) * Math.sin((Math.max(0, Math.min(80, s.soapFilmAngle || 0)) * Math.PI) / 180);
    pack.set('soapCosT', Math.sqrt(1 - sinT * sinT));
    // The shaken dish (PLAN 48f): its light is drawn while it is on the shaker, whatever the shake, so a pattern dies away as the water does, not when the music stops.
    // Its value is the Strength, the lens's throw over real water's (1 to 8, wgsl/plateFaraday.ts); 0 with no shaker.
    const gain = Number.isFinite(s.faradayGain) ? Math.max(1, Math.min(FARADAY_GAIN_MAX, s.faradayGain as number)) : 1;
    pack.set('faraday', (s.faradayHz ?? 0) > 0 ? gain : 0);
    // The water's glow (PLAN 48c): its light's brightness, past the real one up to twice the stage's.
    pack.set('glow', Number.isFinite(s.glow) ? Math.max(0, Math.min(2, s.glow as number)) : 0);
  }
  {
    // Lumia and gel colours come from the working harmony, so they
    // stay inside the preset's dyes.
    const h = view.harmony;
    const n = h.length;
    const a = PALETTE_RGB[h[0]];
    const b = PALETTE_RGB[h[1 % n]];
    const c2 = PALETTE_RGB[h[2 % n]];
    const d = PALETTE_RGB[h[3 % n]];
    pack.set('lumia', clamp01(s.lumia ?? 0));
    pack.set('lumiaA', a.r, a.g, a.b);
    pack.set('lumiaB', b.r, b.g, b.b);
    const gel = clamp01(s.gelWheel ?? 0);
    pack.set('gelWheel', gel);
    pack.set('gelAngle', view.gelAngle);
    pack.set('gel0', a.r, a.g, a.b);
    pack.set('gel1', b.r, b.g, b.b);
    pack.set('gel2', c2.r, c2.g, c2.b);
    pack.set('gel3', d.r, d.g, d.b);
    /*
      The moiré sheets (plateMoire.ts). Every number is clamped to its
      control's range here too: a look file or ?set= can carry anything, and
      a density of 0 or a NaN turn would be a sheet of one grey or none.
    */
    pack.set('moireAmount', finClamp(s.moireAmount, 0, 0, 1));
    pack.set('moireSheetA', moireSheetIndex(s.moireSheetA));
    pack.set('moireSheetB', moireSheetIndex(s.moireSheetB));
    pack.set('moireTurn', 2 * Math.PI * (finClamp(view.moireTurn, 0, -1, 1) + finClamp(s.moireAngle, 0, -180, 180) / 360));
    pack.set('moireDensity', finClamp(s.moireDensity, 48, 4, 400));
    pack.set('moireRatio', finClamp(s.moireRatio, 1, 0.5, 2));
    pack.set('moireSlide', finClamp(s.moireSlide, 0, -0.5, 0.5));
    pack.set('moireGap', finClamp(s.moireGap, 3, 0, 20));
    pack.set('moireCurl', finClamp(s.moireCurl, 0.3, 0, 1));
    pack.set('moireFlip', s.moireFlip ? 1 : 0);
    pack.set('beads', clamp01(s.beads ?? 0));
    // Not clamp01 alone: it passes NaN, and ?set=beadDrops=x is how the owner is asked to try it.
    pack.set('beadDrops', Number.isFinite(s.beadDrops) ? clamp01(s.beadDrops) : 0);
    // Gathered back to the one plate as the closeup comes in (see `plateAmt` in wgsl/plate.ts).
    pack.set('dishSpread', clamp01(s.dishSpread ?? 0) * (1 - clamp01(view.macroAmount)));
    pack.set('cells', clamp01(s.cells ?? 0));
    pack.set('filmOn', filmOn);
    pack.set('filmRing', filmOn ? filmRing : 0);
    pack.set('filmMix', clamp01(s.filmMix ?? 0.7));
    pack.set('filmKey', clamp(s.filmKey ?? 0.18, 0, 0.9));
    pack.set('filmScale', filmScaleX, filmScaleY);
    pack.set('filmPan', clamp(s.filmX ?? 0, -1, 1), clamp(s.filmY ?? 0, -1, 1));
  }
  {
    const throw1 = view.layer1;
    const plateAmt = 1 - clamp01(view.macroAmount);
    pack.set('layerZoom1', 1 + (throw1.zoom - 1) * plateAmt);
    pack.set('layerDrift1', throw1.dx * plateAmt, throw1.dy * plateAmt);
    const bubbles = view.bubbles;
    pack.setAll('bubbles', view.bubblePack.packed.length > 160 ? view.bubblePack.packed.subarray(0, 160) : view.bubblePack.packed);
    pack.setAll('bubbleShape', view.bubblePack.shape.length > 160 ? view.bubblePack.shape.subarray(0, 160) : view.bubblePack.shape);
    pack.set('bubbleCount', Math.min(40, bubbles.count));
    pack.set('bubbleStrength', (s.heat ?? 0) > 0 ? Math.max(bubbles.strength, 1) : bubbles.strength);
  }
  pack.set('postBlur', s.postBlurRadius ?? 0.35);
  // Sampling math follows the texture actually bound; the tuned look
  // (normals, edge lines, macro cells) stays on the logical 192 grid.
  pack.set('gridSize', ctx.grid ?? fluids[0]?.gpu?.N ?? logicalGrid);
  pack.set('logicalGrid', logicalGrid);

  // Macro closeup
  pack.set('camCenter', view.shot.cx, view.shot.cy);
  pack.set('camZoom', view.shot.zoom);
  pack.set('macroOn', view.macroAmount);          // `u_macro` in the GLSL
  pack.set('macroCells', s.macroCells ?? 0);
  pack.set('macroCellScale', s.macroCellScale ?? 0.5);
  pack.set('macroLacing', s.macroLacing ?? 0);
  pack.set('macroDepth', s.macroDepth ?? 0.5);
  pack.set('macroRelief', s.macroRelief ?? 0.7);
  pack.set('flowRate', view.flowRate);
  pack.set('cellClock', view.cellClock);
  pack.set('filmLevel', view.filmLevel);
  pack.set('filmGain', clamp(view.filmGain, 0.5, 12));
  
  if (view.audio) {
    pack.set('pitchClass', view.audio.pitchClass);
    pack.set('brightness', view.audio.brightness);
    pack.set('beatPhase', view.audio.beatPhase);
    pack.set('beatSway', view.audio.beatSway ?? 0);
  } else {
    pack.set('pitchClass', 0);
    pack.set('brightness', 0);
    pack.set('beatPhase', 0);
    pack.set('beatSway', 0);
  }

  /*
    Dye carried by particles (H1).

    `particleNorm` is the splat weight a texel carries when the population is
    all there, so that dividing by it makes the shader's coverage read about
    1 and it can treat the splat as a fraction rather than as a count whose
    meaning moves with the setting. Three factors: four particles a cell;
    each depositing the integral of its kernel, which for (1−r²)² over a disc
    of 1.5 texels is π/3 · 1.5² ≈ 2.36; and each averaging 2/π of its full
    weight over a life that fades in and out. That is 6.0 a texel at an
    amount of 1, and it scales with the amount because the population does.

    It assumes the particles are spread over the whole plate, and they are
    not — they are born only where there is dye, so a plate a third covered
    packs them three times as densely. The shader clamps rather than trusting
    this absolutely, which is what keeps a sparse plate from reading as one
    enormous pile.
  */
  const parts = clamp01(s.particles ?? 0);
  pack.set('particles', parts);
  pack.set('particleMix', clamp01(s.particleMix ?? 0.6));
  pack.set('particleNorm', Math.max(1e-4, PARTICLE_NORM * parts));
  /*
    The closeup's fine dye (PLAN 47a-1, fineDye.ts), on the front plate only:
    the back plate is drawn through its own zoom and offset (`layer1`), and a
    window cut for the front frame would be the wrong piece of it. The solver
    is told where the camera looks for its next step, and the shader the
    window the detail is in now, which is the last step's: the two differ by
    a frame while the camera moves, and reading the detail through the window
    it was made in keeps every thread where it was drawn. A back plate that
    is the same solver (the lab's) is not told again.
  */
  const front = fluids[0]?.gpu;
  const fine = closeupFine(s, view.macroAmount);
  front?.setCloseupWindow?.(closeupWindowOf(view.shot, fine, view.rotations[0] ?? 0, width, height, front.N, s), fine);
  const back = fluids[1]?.gpu;
  if (back && back !== front) back.setCloseupWindow?.(null, 0);
  const fw = front?.fineWindow ?? null;
  pack.set('fineWin', fw?.cx ?? 0, fw?.cy ?? 0, fw?.hx ?? 0, fw?.hy ?? 0);
  pack.set('fineTurn', fw?.c ?? 1, fw?.s ?? 0, fw ? front?.fineStrength ?? 0 : 0, 0);

  pack.set('grainOn', grainOn);
  pack.set('grainMix', fluids[0]?.gpu?.grainMix ?? 0);
  pack.set('granulation', gran);
  pack.set('grainScale', clamp(s.grainScale ?? 320, 20, 1200));

  // Light (PLAN 52-2): on Physical the display hands on light, and whichever pass finishes the frame takes the curve.
  pack.set('lightModel', physicalLight(s) ? lightAmount(s) : 0);
  // Into the chain's half floats nothing; into the camera's 8-bit texture
  // still a dither, or a dark ramp bands before the camera sees it (Classic:
  // on Physical the camera's scene is half floats too, and pictureOut lays
  // no dither into it).
  const finishInMain = !ctx.postChain ? 1 : ctx.cameraOn ? 2 : 0;
  pack.set('finishInMain', finishInMain);
  // The lens pass lays this finish instead when it runs (gpu/glint.ts; WebGPUPlate.draw sets finishInMain to 0 for the display then).
  pack.set('lensFinish', finishInMain);
  // Projector Lens Types (PLAN 31f-2): active on projected shows when a non-classic projector lens is selected.
  lensToProjectorUniforms(projectorLensState(pack), {
    lens: ctx.projectorLens,
    dials: ctx.projectorLensDials,
    projectedShow: !(s.renderStyle === 'photo') && !ctx.cameraOn,
    finishMode: finishInMain,
    zoom: view.shot.zoom,
  }, width, height);
}

/**
 * The magnets under the lead plate as its last step had them: the one in
 * the step and the other fingers', at its height, strength and size. None with the
 * magnet off. The plate drew the spikes they raised from these, on a lattice
 * round each (plate.ts, spikeAt); it draws the domes from the layer's own
 * height now (PLAN 9t). The app and the harnesses still compute and upload
 * them every frame (LiquidVisualizer, lab-entry.ts) and the shader no longer
 * reads them; taking them out of the uniforms is a plan item (PLAN 9t-9).
 */
export function magnetsOnPlate(p: GpuStepParams | null): { x: number; y: number; height: number; strength: number; radius: number }[] {
  if (!p || p.magnetStrength <= 0.0001) return [];
  const one = { x: p.magnetX, y: p.magnetY, height: p.magnetHeight, strength: p.magnetStrength, radius: p.magnetRadius ?? MAGNET_RADIUS };
  return [one, ...(p.extraMagnets ?? []).slice(0, 3).map((m) => ({ ...one, x: m.x, y: m.y }))];
}
