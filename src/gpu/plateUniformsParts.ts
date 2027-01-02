/**
 * Per-frame uniform packing helpers split out of `plateUniforms.ts` (PLAN 46j-3).
 *
 * `fillPlateUniforms` used to inline ~95 `UniformPack.set` calls and ~160 field
 * conversions inside one 470-line function, overflowing TurboFan's inlining
 * bytecode budget so callees (`UniformPack.set`, `clamp01`, etc.) ran
 * un-inlined and boxed every non-Smi float argument on the V8 heap (~1.8–4.2 KB
 * a frame). Splitting into focused functions and writing f32 fields via
 * pre-resolved word offsets (`write1..write4`) lets V8 inline every write
 * whole while keeping the buffer byte-for-byte identical.
 */

import { hexToRgb, PALETTE_RGB } from '../constants';
import type { VisualizerSettings } from '../types';
import type { UniformPack } from './uniforms';
import type { PlateContext, PlateView } from './plateUniforms';
import { PLATE_LAYOUT } from './wgsl/plateFields';
import { mixBlendIndex, mixGrade, mixPositions } from '../lib/mixer';
import { moireSheetIndex } from '../lib/moire';
import { SIDE_RADIANCE, sideLampColour, sideLampPlace } from '../lib/glint';
import { UV_LAMP_MAX } from '../lib/blackLight';
import { EDGE_LAMP_MAX, restingEdge } from '../lib/edgeLamp';
import { FIRE_LAMP_MAX, INK_WATER_MAX, restingFire } from '../lib/fireLamp';
import { ringGel, RING_INNER_HUE, RING_OUTER_HUE } from '../lib/darkField';
import { BIREF_NM_PER_STRAIN } from '../lib/polar';
import { PER_CELL, SPLAT_SCALE } from './particles';
import { closeupEdge, closeupFine, closeupWindowOf } from './closeupWindow';
import { lightAmount, physicalLight } from '../lib/lightModel';
import { lensToProjectorUniforms, type ProjectorLensInput } from '../lib/lens';
import { projectorLensState } from './projectorLens';
import { DISH_REST_GAP } from '../lib/turntable';
import { KALEIDO_MAX_FOLDS, KALEIDO_MIN_FOLDS } from '../lib/kaleido';

export const clamp = (v: number, lo: number, hi: number): number =>
  (v > lo ? (v < hi ? v : hi) : v <= lo ? lo : v);
export const clamp01 = (v: number): number =>
  (v > 0 ? (v < 1 ? v : 1) : v <= 0 ? 0 : v);
const levelVal = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : 1);
const finClamp = (v: unknown, d: number, lo: number, hi: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? (v > lo ? (v < hi ? v : hi) : v <= lo ? lo : v) : d);

export function plateBase(name: string): number {
  const f = PLATE_LAYOUT.byName.get(name);
  if (!f) throw new Error(`missing plate uniform: ${name}`);
  return f.offset / 4;
}

const B_TWO_PROJECTORS = plateBase('twoProjectors');
const B_ROTATION0 = plateBase('rotation0');
const B_ROTATION1 = plateBase('rotation1');
const B_RESOLUTION = plateBase('resolution');
const B_GOOEY = plateBase('gooey');
const B_LED_COLOR = plateBase('ledColor');
const B_LED_ANGLE = plateBase('ledAngle');
const B_TIME = plateBase('time');
const B_SATURATION = plateBase('saturation');
const B_COLOUR_BODY = plateBase('colourBody');
const B_BEN_DAY = plateBase('benDay');
const B_PROJECTOR_FOCUS = plateBase('projectorFocus');
const B_DYE_INDEX_BOOST = plateBase('dyeIndexBoost');

const B_GLITTER = plateBase('glitter');
const B_SATELLITES = plateBase('satellites');
const B_SIDE_LIGHT = plateBase('sideLight');
const B_SIDE_COLOR = plateBase('sideColor');
const B_SIDE_LAMP = plateBase('sideLamp');
const B_DARK_FIELD = plateBase('darkField');
const B_UV_LAMP = plateBase('uvLamp');
const B_FIRE_LAMP = plateBase('fireLamp');
const B_INK_WATER = plateBase('inkWater');
const B_EDGE_LAMP = plateBase('edgeLamp');
const B_CLOCK_GLOW = plateBase('clockGlow');
const B_MENISCUS = plateBase('meniscus');
const B_FOAM_OPTICS = plateBase('foamOptics');
const B_FOAM_BORDER = plateBase('foamBorder');
const B_WAX_GLOW = plateBase('waxGlow');
const B_RING_INNER = plateBase('ringInner');
const B_RING_OUTER = plateBase('ringOuter');

const B_POLARISER = plateBase('polariser');
const B_ANALYSER_ANGLE = plateBase('analyserAngle');
const B_QUARTER_WAVE = plateBase('quarterWave');
const B_BIREFRINGENCE = plateBase('birefringence');
const B_DISH_STRESS = plateBase('dishStress');
const B_CELLOPHANE_LAYERS = plateBase('cellophaneLayers');
const B_CELLOPHANE_ANGLE = plateBase('cellophaneAngle');
const B_EDGE_RELIEF = plateBase('edgeRelief');
const B_CRISP_EDGES = plateBase('crispEdges');
const B_LACING = plateBase('lacing');
const B_EXPOSURE = plateBase('exposure');
const B_TRANSMISSION = plateBase('transmission');
const B_DIMMER = plateBase('dimmer');

const B_MARK_ON = plateBase('markOn');
const B_MARK_RECT = plateBase('markRect');
const B_MIX_POS = plateBase('mixPos');
const B_MIX_POS2 = plateBase('mixPos2');
const B_MIX_LEVEL = plateBase('mixLevel');
const B_MARK_GRADE = plateBase('markGrade');
const B_MIX_BLEND = plateBase('mixBlend');
const B_MARK_BLEND = plateBase('markBlend');
const B_BACK_BLEND = plateBase('backBlend');
const B_KALEIDO_PHASE = plateBase('kaleidoPhase');
const B_KALEIDO_ZOOM = plateBase('kaleidoZoom');
const B_DISH = plateBase('dish');
const B_LAMP = plateBase('lamp');
const B_LAMP2 = plateBase('lamp2');
const B_LIGHT_PLAY = plateBase('lightPlay');
const B_IRIDESCENCE = plateBase('iridescence');

const B_GEL_WHEEL = plateBase('gelWheel');
const B_LUMIA = plateBase('lumia');
const B_LUMIA_A = plateBase('lumiaA');
const B_LUMIA_B = plateBase('lumiaB');
const B_LUMIA_SECONDS = plateBase('lumiaSeconds');
const B_GEL_ANGLE = plateBase('gelAngle');
const B_GEL0 = plateBase('gel0');
const B_GEL1 = plateBase('gel1');
const B_GEL2 = plateBase('gel2');
const B_GEL3 = plateBase('gel3');
const B_MOIRE_AMOUNT = plateBase('moireAmount');
const B_MOIRE_TURN = plateBase('moireTurn');
const B_MOIRE_DENSITY = plateBase('moireDensity');
const B_MOIRE_RATIO = plateBase('moireRatio');
const B_MOIRE_SLIDE = plateBase('moireSlide');
const B_MOIRE_GAP = plateBase('moireGap');
const B_MOIRE_CURL = plateBase('moireCurl');
const B_BEADS = plateBase('beads');
const B_BEAD_DROPS = plateBase('beadDrops');
const B_DISH_SPREAD = plateBase('dishSpread');

const B_FILM_MIX = plateBase('filmMix');
const B_FILM_KEY = plateBase('filmKey');
const B_FILM_SCALE = plateBase('filmScale');
const B_FILM_PAN = plateBase('filmPan');

const B_LAYER_ZOOM1 = plateBase('layerZoom1');
const B_LAYER_DRIFT1 = plateBase('layerDrift1');
const B_BUBBLE_STRENGTH = plateBase('bubbleStrength');
const B_POST_BLUR = plateBase('postBlur');
const B_GRID_SIZE = plateBase('gridSize');
const B_LOGICAL_GRID = plateBase('logicalGrid');
const B_CAM_CENTER = plateBase('camCenter');
const B_CAM_ZOOM = plateBase('camZoom');
const B_MACRO_ON = plateBase('macroOn');
const B_MACRO_CELLS = plateBase('macroCells');
const B_MACRO_CELL_SCALE = plateBase('macroCellScale');
const B_MACRO_LACING = plateBase('macroLacing');
const B_MACRO_DEPTH = plateBase('macroDepth');
const B_MACRO_RELIEF = plateBase('macroRelief');
const B_DROP_LIGHT = plateBase('dropLight');
const B_FLOW_RATE = plateBase('flowRate');
const B_FILM_LEVEL = plateBase('filmLevel');
const B_FILM_GAIN = plateBase('filmGain');

const B_PITCH_CLASS = plateBase('pitchClass');
const B_BRIGHTNESS = plateBase('brightness');
const B_BEAT_PHASE = plateBase('beatPhase');
const B_BEAT_SWAY = plateBase('beatSway');
const B_PARTICLES = plateBase('particles');
const B_PARTICLE_MIX = plateBase('particleMix');
const B_PARTICLE_NORM = plateBase('particleNorm');

const B_FINE_WIN = plateBase('fineWin');
const B_FINE_TURN = plateBase('fineTurn');
const B_GRAIN_MIX = plateBase('grainMix');
const B_GRANULATION = plateBase('granulation');
const B_GRAIN_SCALE = plateBase('grainScale');
const B_LIGHT_MODEL = plateBase('lightModel');
const B_DISH_CURVE = plateBase('dishCurve');
const B_DISH_COVER = plateBase('dishCover');
const B_LAYER_DEPTH_M = plateBase('layerDepthM');

const BLEND_MODE_MAP: Record<string, number> = {
  screen: 0, lighter: 1, exclusion: 2, multiply: 3, overlay: 4, filter: 5,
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

const magsScratch = new Float32Array(16);
const mixGradeScratch = new Float32Array(24);
const projLensInput: ProjectorLensInput = {
  lens: undefined,
  dials: undefined,
  projectedShow: true,
  finishMode: 1,
  zoom: 1,
};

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
const cachedSideColour = memo2(sideLampColour);
const cachedSidePlace = memo1(sideLampPlace);
const cachedRingIn = memo2(ringGel);
const cachedRingOut = memo2(ringGel);

/** Video Zoom as the plate takes it (PLAN 14ag): its travel, and 1 (as it always landed) for a look saved before it. */
export const filmZoomOf = (z: number | undefined): number => (Number.isFinite(z) ? clamp(z as number, 0.25, 4) : 1);

/** Compute film projector on/ring/scale into a 4-element scratch without allocating. */
export function fillFilmGeom(
  out: Float64Array,
  s: VisualizerSettings,
  view: PlateView,
  width: number,
  height: number,
): void {
  let filmOn = 0;
  const filmRing = (s.filmRing ?? 0) > 0.5 ? 1 : 0;
  let filmScaleX = 1;
  let filmScaleY = 1;
  const f = view.film;
  const v = f.video;
  const fw = v && v.readyState >= 2 ? v.videoWidth : v ? 0 : f.frame?.picture.width ?? 0;
  const fh = v ? v.videoHeight : f.frame?.picture.height ?? 0;
  if (f.kind !== 'none' && fw > 0 && fh > 0) {
    filmOn = 1;
    const va = fw / fh;
    const ca = width / height;
    if (va > ca) filmScaleX = ca / va; else filmScaleY = va / ca;
    const zoom = filmZoomOf(s.filmZoom);
    filmScaleX /= zoom;
    filmScaleY /= zoom;
  }
  out[0] = filmOn;
  out[1] = filmRing;
  out[2] = filmScaleX;
  out[3] = filmScaleY;
}

export function fillPlateStagePart(pack: UniformPack, ctx: PlateContext): void {
  const { view, fluids, width, height } = ctx;
  const s = view.settings;
  pack.set('derivedOn', ctx.derived ? 1 : 0);
  pack.set('layerCount', fluids.length);
  pack.write1(B_TWO_PROJECTORS, s.twoProjectors ?? 0);
  pack.write1(B_ROTATION0, view.rotations[0] ?? 0);
  pack.write1(B_ROTATION1, view.rotations[1] ?? 0);
  pack.write2(B_RESOLUTION, width, height);
  pack.write1(B_GOOEY, s.gooeyEffect ?? 0);
  pack.set('darkBlend', view.isDarkBlend ? 1 : 0);
  pack.set('blendMode', BLEND_MODE_MAP[s.blendMode] ?? 0);
  pack.set('ledPlatform', s.ledPlatform ? 1 : 0);
  pack.set('ledMode', LED_MODE_MAP[s.ledMode] ?? 0);
  const lcRgb = hexToRgb(s.ledColor ?? '#ffffff');
  pack.write3(B_LED_COLOR, lcRgb.r, lcRgb.g, lcRgb.b);
  pack.write1(B_LED_ANGLE, view.time * (s.ledSpeed ?? 1) * 0.5 / (2 * Math.PI));
  pack.write1(B_TIME, view.time);
  pack.write1(B_SATURATION, s.saturationBoost ?? 1.35);
  pack.write1(B_COLOUR_BODY, clamp01(s.colourBody ?? 0));
  pack.write1(B_BEN_DAY, clamp01(s.benDay ?? 0));
  pack.write1(B_PROJECTOR_FOCUS, clamp01(s.projectorFocus ?? 0.5));
  pack.write1(B_DYE_INDEX_BOOST, clamp(s.dyeIndexBoost ?? 1, 1, 4000));
}

export function fillPlateGlintPart(pack: UniformPack, s: VisualizerSettings): void {
  pack.write1(B_GLITTER, Number.isFinite(s.glitter) ? clamp01(s.glitter) : 0);
  pack.write1(B_SATELLITES, Number.isFinite(s.satellites) ? clamp01(s.satellites) : 0);
  const side = Number.isFinite(s.sideLight) ? clamp01(s.sideLight) : 0;
  pack.write1(B_SIDE_LIGHT, side * SIDE_RADIANCE);
  const sideCol = cachedSideColour(Number.isFinite(s.sideLightHue) ? s.sideLightHue : 30, Number.isFinite(s.sideLightGel) ? s.sideLightGel : 1);
  pack.write3(B_SIDE_COLOR, sideCol[0], sideCol[1], sideCol[2]);
  const sidePlace = cachedSidePlace(Number.isFinite(s.sideLightAngle) ? s.sideLightAngle : 160);
  pack.write4(B_SIDE_LAMP, sidePlace[0], sidePlace[1], sidePlace[2], sidePlace[3]);
  pack.write1(B_DARK_FIELD, Number.isFinite(s.darkField) ? clamp01(s.darkField) : 0);
  pack.write1(B_UV_LAMP, Number.isFinite(s.uvLamp) ? clamp(s.uvLamp, 0, UV_LAMP_MAX) : 0);
  pack.write1(B_FIRE_LAMP, Number.isFinite(s.fireLamp) ? clamp(s.fireLamp, 0, FIRE_LAMP_MAX) : 0);
  pack.write1(B_INK_WATER, Number.isFinite(s.inkWater) ? clamp(s.inkWater, 0, INK_WATER_MAX) : 0);
  pack.write1(B_EDGE_LAMP, Number.isFinite(s.edgeLamp) ? clamp(s.edgeLamp, 0, EDGE_LAMP_MAX) : 0);
  pack.write1(B_CLOCK_GLOW, Number.isFinite(s.clockGlow) ? clamp01(s.clockGlow) : 0);
  pack.write1(B_MENISCUS, Number.isFinite(s.meniscus) ? clamp01(s.meniscus) : 0);
  pack.write1(B_FOAM_OPTICS, Number.isFinite(s.foamOptics) ? clamp01(s.foamOptics) : 0);
  pack.write1(B_WAX_GLOW, clamp01(s.waxGlow ?? 0));
  pack.write1(B_FOAM_BORDER, Number.isFinite(s.foamBorder) ? clamp01(s.foamBorder) : 0.5);
  const gel = Number.isFinite(s.rheinberg) ? clamp01(s.rheinberg) : 0;
  const rIn = cachedRingIn(Number.isFinite(s.rheinbergInner) ? s.rheinbergInner : RING_INNER_HUE, gel);
  const rOut = cachedRingOut(Number.isFinite(s.rheinbergOuter) ? s.rheinbergOuter : RING_OUTER_HUE, gel);
  pack.write3(B_RING_INNER, rIn[0], rIn[1], rIn[2]);
  pack.write3(B_RING_OUTER, rOut[0], rOut[1], rOut[2]);
}

export function fillPlatePolarPart(pack: UniformPack, s: VisualizerSettings, dimmerGain: number): void {
  pack.write1(B_POLARISER, Number.isFinite(s.polariser) ? clamp01(s.polariser) : 0);
  const an = Number.isFinite(s.analyserAngle) ? s.analyserAngle : 90;
  pack.write1(B_ANALYSER_ANGLE, ((((an % 180) + 180) % 180) * Math.PI) / 180);
  pack.write1(B_QUARTER_WAVE, Number.isFinite(s.quarterWave) ? clamp01(s.quarterWave) : 1);
  const bp = Number.isFinite(s.birefringence) ? s.birefringence : 0.3;
  pack.write1(B_BIREFRINGENCE, (bp > 0 ? bp : 0) * BIREF_NM_PER_STRAIN);
  const ds = Number.isFinite(s.dishStress) ? s.dishStress : 0;
  pack.write1(B_DISH_STRESS, ds > 0 ? ds : 0);
  const cl = Number.isFinite(s.cellophaneLayers) ? Math.round(s.cellophaneLayers) : 0;
  pack.write1(B_CELLOPHANE_LAYERS, cl > 0 ? cl : 0);
  const ca = Number.isFinite(s.cellophaneAngle) ? s.cellophaneAngle : 45;
  pack.write1(B_CELLOPHANE_ANGLE, ((((ca % 180) + 180) % 180) * Math.PI) / 180);
  pack.write1(B_EDGE_RELIEF, s.edgeRelief ?? 0);
  pack.write1(B_CRISP_EDGES, Number.isFinite(s.crispEdges) ? clamp01(s.crispEdges as number) : 0);
  pack.write1(B_LACING, clamp01(s.lacing ?? 0));
  pack.write1(B_EXPOSURE, clamp01(s.exposure ?? 0));
  pack.write1(B_TRANSMISSION, clamp01(s.transmission ?? 1));
  pack.write1(B_DIMMER, clamp01(s.dimmer ?? 1) * dimmerGain);
}

/** Returns 1 if the film row sits behind the front plate in the mixer stack, 0 otherwise. */
export function fillPlateMixerPart(
  pack: UniformPack,
  s: VisualizerSettings,
  view: PlateView,
  width: number,
  height: number,
): number {
  let markOn = 0;
  let markX = 0.5, markY = 0.5, markHW = 0.5, markHH = 0.5;
  const mk = view.mark;
  if (mk) {
    const mix = clamp01(s.markMix ?? 1);
    if (mix > 0.002) {
      markOn = mix;
      const halfW = Math.max(0.002, (s.markScale ?? 0.22)) * 0.5;
      const frameAspect = width / Math.max(1, height);
      markX = clamp01(s.markX ?? 0.5);
      markY = clamp01(s.markY ?? 0.12);
      markHW = halfW;
      markHH = halfW * (frameAspect / Math.max(0.01, mk.aspect));
    }
  }
  const pos = cachedMixPositions(s.mixOrder);
  const markTop = pos.mark === pos.top;
  pack.write1(B_MARK_ON, markTop ? markOn : 0);
  pack.write4(B_MARK_RECT, markX, markY, markHW, markHH);
  pack.write4(B_MIX_POS, pos.led, pos.back, pos.film, pos.mark);
  pack.write4(B_MIX_POS2, pos.gel, pos.lumia, pos.front, pos.top);
  pack.write4(B_MIX_LEVEL,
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
  pack.write4(B_MARK_GRADE, mg[0], mg[1], mg[2], mg[3]);
  pack.write4(B_MIX_BLEND, mixBlendIndex(s.ledBlend), mixBlendIndex(s.gelBlend), mixBlendIndex(s.lumiaBlend), mixBlendIndex(s.filmBlend));
  pack.write1(B_MARK_BLEND, mixBlendIndex(s.markBlend));
  pack.write1(B_BACK_BLEND, mixBlendIndex(s.backBlend));
  const k = Math.round(s.kaleidoscope ?? 0);
  pack.set('kaleido', k >= KALEIDO_MIN_FOLDS ? (k < KALEIDO_MAX_FOLDS ? k : KALEIDO_MAX_FOLDS) : 0);
  pack.write1(B_KALEIDO_PHASE, view.kaleidoPhase);
  pack.write1(B_KALEIDO_ZOOM, clamp(s.kaleidoZoom ?? 0.72, 0.2, 2));
  pack.write1(B_DISH, clamp01(s.dishVignette ?? 0));
  return pos.film < pos.front ? 1 : 0;
}

export function fillPlateLampRigPart(pack: UniformPack, s: VisualizerSettings, view: PlateView): void {
  const lamp = view.lamp;
  pack.write4(B_LAMP, lamp.x, lamp.y, 0.55, clamp01(s.lampHotspot ?? 0));
  pack.write4(B_LAMP2, lamp.x2, lamp.y2, 0.45, clamp01(s.secondLamp ?? 0));
  magsScratch.fill(0);
  const magList = view.magnets;
  if (magList) {
    const magN = magList.length < 4 ? magList.length : 4;
    for (let i = 0; i < magN; i++) {
      const m = magList[i];
      const base = i * 4;
      magsScratch[base] = m.x;
      magsScratch[base + 1] = m.y;
      magsScratch[base + 2] = m.height > 0.02 ? m.height : 0.02;
      magsScratch[base + 3] = m.strength > 0 ? m.strength : 0;
    }
  }
  pack.setAll('magnets', magsScratch);
  // A low fire of its own where nothing walks them (a still, the lab). Written with Firelight at 0 too, since
  // the buffer is packed whole and a field left out of a frame keeps whatever the last one put there.
  const fires = view.fires ?? restingFire();
  pack.setAll('fireAt', fires.at);
  pack.setAll('fireLight', fires.light);
  const edges = view.edges ?? restingEdge();
  pack.setAll('edgeAt', edges.at);
  pack.setAll('edgeLight', edges.light);
  pack.write1(B_LIGHT_PLAY, clamp01(s.lightPlay ?? 0));
  pack.write1(B_IRIDESCENCE, clamp01(s.iridescence ?? 0));
}

export function fillPlateHarmonyPart(pack: UniformPack, s: VisualizerSettings, view: PlateView): void {
  const h = view.harmony;
  const n = h.length;
  const a = PALETTE_RGB[h[0]];
  const b = PALETTE_RGB[h[1 % n]];
  const c2 = PALETTE_RGB[h[2 % n]];
  const d = PALETTE_RGB[h[3 % n]];
  pack.write1(B_LUMIA, clamp01(s.lumia ?? 0));
  pack.write3(B_LUMIA_A, a.r, a.g, a.b);
  pack.write3(B_LUMIA_B, b.r, b.g, b.b);
  pack.write1(B_LUMIA_SECONDS, view.lumiaSeconds ?? view.seconds ?? view.time);
  pack.write1(B_GEL_WHEEL, clamp01(s.gelWheel ?? 0));
  pack.write1(B_GEL_ANGLE, view.gelAngle);
  pack.write3(B_GEL0, a.r, a.g, a.b);
  pack.write3(B_GEL1, b.r, b.g, b.b);
  pack.write3(B_GEL2, c2.r, c2.g, c2.b);
  pack.write3(B_GEL3, d.r, d.g, d.b);
}

export function fillPlateMoirePart(pack: UniformPack, s: VisualizerSettings, view: PlateView): void {
  pack.write1(B_MOIRE_AMOUNT, finClamp(s.moireAmount, 0, 0, 1));
  pack.set('moireSheetA', moireSheetIndex(s.moireSheetA));
  pack.set('moireSheetB', moireSheetIndex(s.moireSheetB));
  pack.write1(B_MOIRE_TURN, 2 * Math.PI * (finClamp(view.moireTurn, 0, -1, 1) + finClamp(s.moireAngle, 0, -180, 180) / 360));
  pack.write1(B_MOIRE_DENSITY, finClamp(s.moireDensity, 48, 4, 400));
  pack.write1(B_MOIRE_RATIO, finClamp(s.moireRatio, 1, 0.5, 2));
  pack.write1(B_MOIRE_SLIDE, finClamp(s.moireSlide, 0, -0.5, 0.5));
  pack.write1(B_MOIRE_GAP, finClamp(s.moireGap, 3, 0, 20));
  pack.write1(B_MOIRE_CURL, finClamp(s.moireCurl, 0.3, 0, 1));
  pack.set('moireFlip', s.moireFlip ? 1 : 0);
  pack.write1(B_BEADS, clamp01(s.beads ?? 0));
  pack.write1(B_BEAD_DROPS, Number.isFinite(s.beadDrops) ? clamp01(s.beadDrops) : 0);
  pack.write1(B_DISH_SPREAD, clamp01(s.dishSpread ?? 0) * (1 - clamp01(view.macroAmount)));
}

export function fillPlateFilmPart(pack: UniformPack, s: VisualizerSettings, filmGeom: Float64Array): void {
  const filmOn = filmGeom[0];
  pack.set('filmOn', filmOn);
  pack.set('filmRing', filmOn ? filmGeom[1] : 0);
  pack.write1(B_FILM_MIX, clamp01(s.filmMix ?? 0.7));
  pack.write1(B_FILM_KEY, clamp(s.filmKey ?? 0.18, 0, 0.9));
  pack.write2(B_FILM_SCALE, filmGeom[2], filmGeom[3]);
  pack.write2(B_FILM_PAN, clamp(s.filmX ?? 0, -1, 1), clamp(s.filmY ?? 0, -1, 1));
}

export function fillPlateBubblesAndMacroPart(pack: UniformPack, ctx: PlateContext, logicalGrid: number): void {
  const { view, fluids } = ctx;
  const s = view.settings;
  const throw1 = view.layer1;
  const plateAmt = 1 - clamp01(view.macroAmount);
  pack.write1(B_LAYER_ZOOM1, 1 + (throw1.zoom - 1) * plateAmt);
  pack.write2(B_LAYER_DRIFT1, throw1.dx * plateAmt, throw1.dy * plateAmt);
  const bubbles = view.bubbles;
  pack.setAll('bubbles', view.bubblePack.packed.length > 160 ? view.bubblePack.packed.subarray(0, 160) : view.bubblePack.packed);
  pack.setAll('bubbleShape', view.bubblePack.shape.length > 160 ? view.bubblePack.shape.subarray(0, 160) : view.bubblePack.shape);
  pack.set('bubbleCount', Math.min(40, bubbles.count));
  pack.write1(B_BUBBLE_STRENGTH, (s.heat ?? 0) > 0 ? Math.max(bubbles.strength, 1) : bubbles.strength);
  pack.write1(B_POST_BLUR, s.postBlurRadius ?? 0.35);
  pack.write1(B_GRID_SIZE, ctx.grid ?? fluids[0]?.gpu?.N ?? logicalGrid);
  pack.write1(B_LOGICAL_GRID, logicalGrid);
  pack.write2(B_CAM_CENTER, view.shot.cx, view.shot.cy);
  pack.write1(B_CAM_ZOOM, view.shot.zoom);
  pack.write1(B_MACRO_ON, view.macroAmount);
  pack.write1(B_MACRO_CELLS, s.macroCells ?? 0);
  pack.write1(B_MACRO_CELL_SCALE, s.macroCellScale ?? 0.5);
  pack.write1(B_MACRO_LACING, s.macroLacing ?? 0);
  pack.write1(B_MACRO_DEPTH, s.macroDepth ?? 0.5);
  pack.write1(B_MACRO_RELIEF, s.macroRelief ?? 0.7);
  pack.write1(B_DROP_LIGHT, s.dropLight ?? 0);
  pack.write1(B_FLOW_RATE, view.flowRate);
  pack.write1(B_FILM_LEVEL, view.filmLevel);
  pack.write1(B_FILM_GAIN, clamp(view.filmGain, 0.5, 12));
}

export function fillPlateAudioAndParticlesPart(pack: UniformPack, s: VisualizerSettings, view: PlateView): void {
  if (view.audio) {
    pack.write1(B_PITCH_CLASS, view.audio.pitchClass);
    pack.write1(B_BRIGHTNESS, view.audio.brightness);
    pack.write1(B_BEAT_PHASE, view.audio.beatPhase);
    pack.write1(B_BEAT_SWAY, view.audio.beatSway ?? 0);
  } else {
    pack.write1(B_PITCH_CLASS, 0);
    pack.write1(B_BRIGHTNESS, 0);
    pack.write1(B_BEAT_PHASE, 0);
    pack.write1(B_BEAT_SWAY, 0);
  }
  const parts = clamp01(s.particles ?? 0);
  pack.write1(B_PARTICLES, parts);
  pack.write1(B_PARTICLE_MIX, clamp01(s.particleMix ?? 0.6));
  const pn = PARTICLE_NORM * parts;
  pack.write1(B_PARTICLE_NORM, pn > 1e-4 ? pn : 1e-4);
}

export function fillPlateCloseupAndFinishPart(pack: UniformPack, ctx: PlateContext): void {
  const { view, fluids, width, height } = ctx;
  const s = view.settings;
  const front = fluids[0]?.gpu;
  const fine = closeupFine(s, view.macroAmount);
  front?.setCloseupWindow?.(closeupWindowOf(view.shot, fine, view.rotations[0] ?? 0, width, height, front.N, s), fine, closeupEdge(s));
  const back = fluids[1]?.gpu;
  if (back && back !== front) back.setCloseupWindow?.(null, 0);
  const fw = front?.fineWindow ?? null;
  pack.write4(B_FINE_WIN, fw?.cx ?? 0, fw?.cy ?? 0, fw?.hx ?? 0, fw?.hy ?? 0);
  pack.write4(B_FINE_TURN, fw?.c ?? 1, fw?.s ?? 0, fw ? front?.fineStrength ?? 0 : 0, 0);

  const gran = clamp01(s.granulation ?? 0) * (1 - clamp01(s.stock ?? 0));
  const leadGrain = fluids[0]?.gpu?.grainTexture ?? null;
  const grainOn = gran > 0.002 && Boolean(leadGrain) ? 1 : 0;
  pack.set('grainOn', grainOn);
  pack.write1(B_GRAIN_MIX, fluids[0]?.gpu?.grainMix ?? 0);
  // The dish the condenser is set for (derive.ts dishRestDepth, PLAN 19ak-74e).
  const lead = fluids[0]?.gpu;
  pack.write1(B_DISH_CURVE, lead?.restCurve ?? (Number.isFinite(s.plateCurve) ? s.plateCurve : 0));
  pack.write1(B_DISH_COVER, lead?.restCover ?? DISH_REST_GAP);
  // Default to 0 here; WebGPUPlate.draw overwrites with fields[0].layerMetres when Pool Depth > 0 (PLAN 47g-4).
  pack.write1(B_LAYER_DEPTH_M, 0);
  pack.write1(B_GRANULATION, gran);
  pack.write1(B_GRAIN_SCALE, clamp(s.grainScale ?? 320, 20, 1200));

  pack.write1(B_LIGHT_MODEL, physicalLight(s) ? lightAmount(s) : 0);
  const finishInMain = !ctx.postChain ? 1 : ctx.cameraOn ? 2 : 0;
  pack.set('finishInMain', finishInMain);
  pack.set('lensFinish', finishInMain);

  projLensInput.lens = ctx.projectorLens;
  projLensInput.dials = ctx.projectorLensDials;
  projLensInput.projectedShow = !(s.renderStyle === 'photo') && !ctx.cameraOn;
  projLensInput.finishMode = finishInMain;
  projLensInput.zoom = view.shot.zoom;
  lensToProjectorUniforms(projectorLensState(pack), projLensInput, width, height);
}
