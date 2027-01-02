/**
 * The plate, drawn on WebGPU (docs/webgpu-plan.md, P3).
 *
 * Three passes, the same three the WebGL renderer runs:
 *
 *   pack     the solver's float fields into the 8-bit plate the composite
 *            reads (`wgsl/pack.ts`), one per layer
 *   derive   each plate's neighbourhood — the normal and the interface line —
 *            worked out once per texel rather than per screen pixel
 *   display  the composite itself (`wgsl/plate.ts`), which is the GLSL's twin
 *            and is checked against it pixel for pixel by `npm run composite`
 *
 * Everything it is told arrives in the uniform buffer, filled from the show's
 * frame by `plateUniforms.ts` — one mapping, so the two engines cannot drift
 * into being told different things.
 */

import { Disposer, PipelineCache, type Prep, layoutEntries, layoutFromWgsl, type RenderRecipe } from './kit';
import type { Opening } from './opening';
import type { AirGeo } from './air';
import { UniformPack } from './uniforms';
import { copyPicture, type PictureSource } from './pixels';
import { PLATE_LAYOUT } from './wgsl/plateFields';
import { DERIVE_WGSL, DISPLAY_MAIN, plateWgsl } from './wgsl/plate';
import { WHOLE_DISPLAY, displayNeeds, leanCovers, leanDisplayWgsl, maskOr, wholeDisplayTooBig } from './displayLean';
import { PACK_KERNELS, PACKED_DYE_FORMAT, PACKED_VEL_FORMAT, OIL_PACK_WORDS } from './wgsl/pack';
import { FerroDrop } from './ferroDrop';
import { groupOf, viewOf } from './groupCache';
import { DROP_KERNELS, GAP_LC } from './wgsl/ferroDrop';
import { DISH_REST_GAP } from '../lib/turntable';
import { BeadMask } from './beadMask';
import type { BeadField } from '../lib/beads';
import { BEAD_FLOATS } from '../lib/beadPack';
import { SOAP_LUT_MAX_NM, SOAP_LUT_STEP_NM, soapFilmLut } from '../lib/soapFilm';
import { GLINT_SCENE_FORMAT, PlateGlint } from './glint';
import { FOCUS_SCENE_FORMAT, FOCUS_SHARE_FORMAT, PlateFocus } from './focus';
import { PROJECTOR_LENS_FORMAT, PlateProjectorLens } from './projectorLens';
import { drawTank, prepareTankDraw } from './tankDraw';
import { drawRings } from './ringDraw';
import type { TankPlateField } from './tankPlate';
import type { FaradayField } from './faraday';
import { type LumiaGrid, makeLumiaGrid, prepareLumia, throwLumia } from './lumia';
import { layFilmRings, prepareFilmRing } from './filmRing';
import { type BubbleCausticHold, emptyBubbleCaustic, holdBubbleCaustic, prepareBubbleCaustic } from './bubbleCaustic';
import { type FaradayCausticHold, holdFaradayCaustic, prepareFaradayCaustic } from './faradayCaustic';
import { PlateCaustics, causticDz } from './caustic';
import { PlateSurface } from './surface';
import { SURFACE_WORDS } from './wgsl/plateSurface';
import { type FoamHold, holdFoamSurface } from './foamSurface';
import { FOAM_BORDER_MAX } from './wgsl/foamSurface';
import { sceneFormat } from '../lib/lightModel';

/** What a layer needs on the way from the solver to the screen. */
interface LayerTargets {
  size: number;
  dye: GPUTexture;
  vel: GPUTexture;
  derived: GPUTexture;
  /** The derived path (.w) again in r32float, for the caustic trace alone (PLAN 31s-2g). */
  path: GPUTexture;
}

/** A picture the plate is given each frame: the mark, the film, the beads. */
interface Source {
  texture: GPUTexture;
  width: number;
  height: number;
}

const PACK_ARGS = 16;

/**
 * How big a picture is, whichever kind the page hands over: a video is its
 * frame and not the element, an image its own pixels and not the box CSS
 * gave it, and a canvas carries its size directly. An SVG image reports a
 * length object rather than a number, which is why each is taken only when
 * it is one.
 */
export function pictureSize(image: PictureSource): [number, number] {
  const it = image as unknown as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.round(v) : 0);
  const w = num(it.videoWidth) || num(it.naturalWidth) || num(it.displayWidth) || num(it.width);
  const h = num(it.videoHeight) || num(it.naturalHeight) || num(it.displayHeight) || num(it.height);
  return [w, h];
}

/*
  The derive and display pipelines as recipes, apart from the class, so the
  frame that draws with them and `WebGPUPlate.prepare`, which builds them
  before the show opens, cannot describe two different pipelines under one
  name (the cache would hand the frame whichever was built first).
*/
/*
  The derive pass's layout: layoutFromWgsl's, except binding 4, the poured
  liquids' species (PLAN 18d-9). layoutFromWgsl takes every f32 texture a
  fragment shader names to be sampled, and the species is rgba32float, which
  is not filterable without a feature the plate does not ask for: the derive
  pass reads it with textureLoad, and the layout has to say so. Binding 6,
  the surface's height (r32float, PLAN 31s-1, read for the traced path's
  oil, 31s-2), the same, and binding 8, the clear carrier's wetness (PLAN RM-F,
  read with textureLoad). Binding 7, the packed velocity and heat (18e-3),
  is half float and sampled, so it stays filterable.
*/
/*
  The plate uniforms' words the derive pass reads (PLAN 47p-7c-2g): every
  `U.<name>` in its WGSL, the included helpers' as well, each from its own
  offset to the next field's, so a field's padding comes along and a vector or
  an array is whole. Worked out once, from the shader's own text, so a uniform
  a later change makes the derive read is in the key without anyone listing
  it. Eighteen fields on 2026-12-07 (the grid, the projectors and the lamp
  ground, the film's level and gain, the camera's, the dye index), and
  Glossiness since 18e-13c (2026-12-08), none of them the frame's clock.
*/
const DERIVE_WORDS: Uint32Array = (() => {
  const names = new Set([...DERIVE_WGSL.matchAll(/\bU\.([A-Za-z_]\w*)/g)].map((m) => m[1]));
  const sorted = [...PLATE_LAYOUT.fields].sort((a, b) => a.offset - b.offset);
  const words: number[] = [];
  for (let k = 0; k < sorted.length; k++) {
    if (!names.has(sorted[k].name)) continue;
    const end = k + 1 < sorted.length ? sorted[k + 1].offset : PLATE_LAYOUT.size;
    for (let b = sorted[k].offset; b < end; b += 4) words.push(b / 4);
  }
  return Uint32Array.from(words);
})();

/**
 * Consecutive canvas frames that redrew the display without reusing `keptFrame`
 * before the kept path turns off (47p-7c-2g-3). When steps keep up with the
 * refresh (60 on 60 Hz, 120 on 120 Hz) or a display-side clock moves on every
 * frame, every frame misses the cache and `blitKept` only adds a blit pass
 * and a screen-sized texture while saving zero display passes. After this many
 * misses in a row we drop `keptFrame` and draw straight to `target`, still
 * comparing inputs so the first unchanged frame turns the kept path back on.
 */
const KEPT_BYPASS_STREAK = 8;

/**
 * Which uniforms the canvas display reads (47p-7c-2g): fields that can change
 * on non-step frames when nothing in the look reads them keep `displayKept`
 * from redrawing an unchanged picture. Tags: 1 never read in WGSL, 2 clock/LED
 * (`lumia`, `ledPlatform`, `thinFilm`), 3 lamp direction (`photo`), 4 `beatPhase`,
 * 5 `layerDrift1` (`layerCount > 1 && layerZoom1 > 1.001`), 6 `gelAngle`
 * (`gelWheel`), 7 `moireTurn` (`moireAmount`), 8 `kaleidoPhase` (`kaleido`).
 */
const DISPLAY_WORD_TAGS: Uint8Array = (() => {
  const tags = new Uint8Array(PLATE_LAYOUT.size / 4);
  const sorted = [...PLATE_LAYOUT.fields].sort((a, b) => a.offset - b.offset);
  const tagOf = new Map<string, number>([
    ['pitchClass', 1], ['brightness', 1],
    ['time', 2], ['ledAngle', 2],
    ['lamp', 3], ['lamp2', 3],
    ['beatPhase', 4],
    ['layerDrift1', 5],
    ['gelAngle', 6],
    ['moireTurn', 7],
    ['kaleidoPhase', 8],
  ]);
  for (let k = 0; k < sorted.length; k++) {
    const tag = tagOf.get(sorted[k].name);
    if (!tag) continue;
    const start = sorted[k].offset / 4;
    const end = (k + 1 < sorted.length ? sorted[k + 1].offset : PLATE_LAYOUT.size) / 4;
    // `.w` on `lamp` and `lamp2` is the lamp falloff (`bubblesDrops.ts`), always compared.
    const cap = tag === 3 ? Math.min(start + 3, end) : end;
    for (let w = start; w < cap; w++) tags[w] = tag;
  }
  return tags;
})();

const BLIT_WGSL = /* wgsl */ `
@group(0) @binding(0) var kept: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  return vec4f(p[i], 0.0, 1.0);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  return textureLoad(kept, vec2i(pos.xy), 0);
}
`;

const blitName = (format: GPUTextureFormat): string => `plate blit ${format}`;

function blitRecipe(device: GPUDevice, format: GPUTextureFormat): RenderRecipe {
  return (module) => ({
    label: blitName(format),
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, BLIT_WGSL, 'plate blit', GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(BLIT_WGSL), entryPoint: 'vs' },
    fragment: { module: module(BLIT_WGSL), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function deriveLayout(device: GPUDevice): GPUBindGroupLayout {
  const entries = layoutEntries(DERIVE_WGSL, GPUShaderStage.FRAGMENT)
    .map((e) => (e.binding === 4 || e.binding === 6 || e.binding === 8 || e.binding === 9 ? { ...e, texture: { sampleType: 'unfilterable-float' as GPUTextureSampleType } } : e));
  return device.createBindGroupLayout({ label: 'derive', entries });
}

function deriveRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [deriveLayout(device)],
    }),
    /*
      Flipped, as every pass into a texture another pass samples is (the
      FLIP_Y note in wgsl/plate.ts). It was not, so the display, reading
      this the way it reads the dye, lit each layer's relief from the
      mirror of the plate across its middle: a drop or a press on the lead
      plate was lit again on the other side, top to bottom, or left to
      right on a plate turned a quarter. npm run derive measured the slopes
      at 0.72,0.76 for dye at 0.72,0.24.
    */
    vertex: { module: module(DERIVE_WGSL), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
    // The derived layer, and the trace's path at full precision beside it (PLAN 31s-2g, DeriveOut in wgsl/caustic.ts).
    fragment: { module: module(DERIVE_WGSL), entryPoint: 'fs', targets: [{ format: 'rgba16float' as GPUTextureFormat }, { format: 'r32float' as GPUTextureFormat }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function displayName(format: GPUTextureFormat, toTexture: boolean, aux = false, mask = WHOLE_DISPLAY, share = false, spec = false): string {
  return `display ${format}${toTexture ? ' flipped' : ''}${aux ? ' aux' : ''}${share ? ' share' : ''}${spec ? ' spec' : ''}${mask === WHOLE_DISPLAY ? '' : ` lean ${mask.toString(36)}`}`;
}

/*
  The display, whole or lean (`displayLean.ts`): a lean one is the display's
  text with the tests its look cannot reach written `false`, its own module.
  Into the canvas, under the focus pass and under the lens pass; the other
  flipped displays (the camera's, the film stock's) are built behind the
  show, whole, as before.
*/
/** The display under the focus pass: half floats, flipped, the aux, and B's share; lean or whole. */
const focusName = (mask = WHOLE_DISPLAY) => displayName(FOCUS_SCENE_FORMAT, true, true, mask, true);
/** The display under the lens pass (glitter, the side lamp, specular highlights): its half-float picture, flipped, the aux, and the specular target (PLAN 19ak-26b, 47d-2). */
const lensSceneName = (mask = WHOLE_DISPLAY) => displayName(GLINT_SCENE_FORMAT, true, true, mask, false, true);

function displayRecipe(device: GPUDevice, format: GPUTextureFormat, toTexture: boolean, aux = false, mask = WHOLE_DISPLAY, share = false, spec = false): RenderRecipe {
  return (module) => {
    const code = leanDisplayWgsl(plateWgsl(DISPLAY_MAIN), mask);
    const constants = toTexture || spec ? { ...(toTexture ? { FLIP_Y: -1 } : {}), ...(spec ? { SPEC_OUT: 1 } : {}) } : undefined;
    return {
      layout: device.createPipelineLayout({
        bindGroupLayouts: [layoutFromWgsl(device, code, 'display', GPUShaderStage.FRAGMENT)],
      }),
      vertex: { module: module(code), entryPoint: 'vs', constants: toTexture ? { FLIP_Y: -1 } : undefined },
      fragment: {
        // The fragment stage needs to know too: an override is set per stage,
        // and without it the fragment read FLIP_Y as 1 on both paths.
        module: module(code), entryPoint: 'fs', constants,
        targets: [
          { format },
          ...(aux ? [{ format: 'rgba8unorm' as GPUTextureFormat }] : []),
          ...(share ? [{ format: FOCUS_SHARE_FORMAT }] : spec ? [{ format: GLINT_SCENE_FORMAT }] : []),
        ],
      },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    };
  };
}

/**
 * The lean display a device opened with: the gates it keeps and how the whole
 * one is come by: `behind`, the app's opening, which builds it behind the show;
 * `asked`, the lab, which builds it on the draw that wants it; `forced`, a
 * harness's control only, which draws lean whatever the draw wants (`npm run leandisplay`).
 */
type LeanMode = 'behind' | 'asked' | 'forced';
interface Lean {
  mask: number;
  mode: LeanMode;
  /** `mask` and every gate a draw has needed since, on a device that cannot build the whole display (`widerLean`). */
  wide: number;
}
const leans = new WeakMap<GPUDevice, Lean>();

/**
 * The display to draw a frame needing `needs` with on a device whose compiler
 * cannot build the whole one (SwiftShader, `wholeDisplayTooBig` in
 * displayLean.ts: the draw would end the GPU process), or null everywhere
 * else and for a harness's forced lean display.
 *
 * It is the opening's lean mask with every gate a draw has needed since
 * added to it, and it only grows until the next opening sets a new one: a
 * control moved back and forth builds one wider display, not one for each
 * place it stops. Where nothing past the opening has been needed it is the
 * opening's own mask, so the display the opening built is the one that
 * draws. A display this names that is not built yet is built on the frame,
 * in a third of the whole one's time; on this renderer the frame is already
 * seconds long, and the other choice is no GPU at all. Every gate needed at
 * once is the whole display by another name, and is left to be named so.
 */
function widerLean(device: GPUDevice, lean: Lean, needs: number): number | null {
  if (lean.mode === 'forced' || !wholeDisplayTooBig(device)) return null;
  if (!leanCovers(lean.wide, needs)) lean.wide = maskOr(lean.wide, needs);
  return lean.wide === WHOLE_DISPLAY ? null : lean.wide;
}

/** Which lean display this device draws with (`WebGPUPlate.prepare` sets it; the lab sets its own). Null: always whole. */
export function setLeanDisplay(device: GPUDevice, _format: GPUTextureFormat, mask: number | null, mode: LeanMode = 'asked'): void {
  if (mask === null || (mask === WHOLE_DISPLAY && mode !== 'forced')) { leans.delete(device); return; }
  leans.set(device, { mask, mode, wide: mask });
}

/** The display the plate last drew with, by name, for a harness (`npm run leandisplay`). */
let lastDisplay = '';
export const lastDisplayName = (): string => lastDisplay;

export class WebGPUPlate {
  private readonly disposer = new Disposer();
  // Hands a buffer a draw makes to the disposer (the tank's arguments, tankDraw.ts): one function, not one a frame.
  private readonly trackBuf = (b: GPUBuffer): GPUBuffer => this.disposer.track(b);
  private readonly pipelines: PipelineCache;
  private readonly sampler: GPUSampler;
  private readonly uniformBuffer: GPUBuffer;
  private readonly packArgs: GPUBuffer;
  /** The grid `packArgs` holds, so it is written when that changes (0: never written). */
  private packGrid = 0;
  readonly pack: UniformPack;
  /** The ferrofluid drop's surface in the closeup (PLAN §29a), packed into the lead plate's flow. */
  readonly drop: FerroDrop;
  /** The oil beads' mask, drawn here from their list rather than uploaded as a picture (PLAN 14ab-6). */
  readonly beads: BeadMask;
  /** Glitter in the liquid, the lens photographing it, the side lamp (PLAN 47e, 47d, 47b-side): a pass after the display, when asked for. */
  readonly glint: PlateGlint;
  /** Each projector's focus (PLAN 51b): a pass after the display while a projector is soft. */
  readonly focus: PlateFocus;
  /** Projector head lens & prism pass (PLAN 31f-2): active on non-classic projected shows. */
  readonly projLens: PlateProjectorLens;

  private layers: LayerTargets[] = [];
  private stagedLayers: { size: number; layers: LayerTargets[] } | null = null;
  private readonly leadAux: {
    size: number;
    dye: GPUTexture | null;
    vel: GPUTexture | null;
    derived: GPUTexture | null;
    faradayEta: GPUBuffer | null;
    faradayN: number;
    surfaceHeight: GPUTexture | null;
    mix: GPUTexture | null;
    nematicQ: GPUTexture | null;
    polymerC: GPUTexture | null;
    walkers: GPUBuffer | null;
    sonoLight: GPUTexture | null;
    sonoGlow: GPUTexture | null;
    surface: GPUBuffer | null;
    view: Float32Array;
  } = { size: 0, dye: null, vel: null, derived: null, faradayEta: null, faradayN: 0, surfaceHeight: null, mix: null, nematicQ: null, polymerC: null, walkers: null, sonoLight: null, sonoGlow: null, surface: null, view: new Float32Array([1, 0, 1, 0.5, 0.5]) };
  /** Layer-0 packed fluid textures + auxiliary solver fields for solver-driven Cartridge passes (PLAN 34a-10, 34a-16, 34a-18). */
  get leadFields(): {
    readonly size: number;
    readonly dye: GPUTexture;
    readonly vel: GPUTexture;
    readonly derived: GPUTexture;
    readonly faradayEta: GPUBuffer | null;
    readonly faradayN: number;
    readonly surfaceHeight: GPUTexture | null;
    readonly mix: GPUTexture | null;
    readonly nematicQ: GPUTexture | null;
    readonly polymerC: GPUTexture | null;
    readonly walkers: GPUBuffer | null;
    readonly sonoLight: GPUTexture | null;
    readonly sonoGlow: GPUTexture | null;
    readonly surface: GPUBuffer | null;
    readonly view: Float32Array;
  } | null {
    const l0 = this.layers[0];
    if (!l0) return null;
    this.leadAux.size = l0.size;
    this.leadAux.dye = l0.dye;
    this.leadAux.vel = l0.vel;
    this.leadAux.derived = l0.derived;
    return this.leadAux as {
      readonly size: number;
      readonly dye: GPUTexture;
      readonly vel: GPUTexture;
      readonly derived: GPUTexture;
      readonly faradayEta: GPUBuffer | null;
      readonly faradayN: number;
      readonly surfaceHeight: GPUTexture | null;
      readonly mix: GPUTexture | null;
      readonly nematicQ: GPUTexture | null;
      readonly polymerC: GPUTexture | null;
      readonly walkers: GPUBuffer | null;
      readonly sonoLight: GPUTexture | null;
      readonly sonoGlow: GPUTexture | null;
      readonly surface: GPUBuffer | null;
      readonly view: Float32Array;
    };
  }
  /**
   * Per-layer state last packed, so unchanged layers skip `pack` when `writes` is passed (PLAN H2c-9).
   * With the textures it was packed from: a solver hands over another texture with no write to count
   * (a print ending between steps, `endPrint`; the species' or the oil's view going to null when they
   * drain), and a pack kept by its count alone drew the old one until the next step (H2c-9b).
   */
  private packedState: ({
    writes: number; bodies: boolean; drop: boolean;
    dye: GPUTexture; velForced: GPUTexture; species: GPUTexture | null; oilDye: GPUTexture | null; mix: GPUTexture | null; air: GPUTexture | null | undefined;
  } | null)[] = [];
  private sources = new Map<string, Source>();
  private aux: GPUTexture | null = null;
  private auxSize = [0, 0];
  /**
   * A projector's plate source (PLAN.md §16b): its own uniforms, filled by the
   * frame from the settings with the other rows taken out, and its own
   * buffer, because every `writeBuffer` lands before the command buffer runs:
   * two displays in one encoder reading one buffer would both see the last
   * write. And one second target for all of them, which nothing reads (the
   * camera takes the wall's).
   */
  private readonly sourceSets = new Map<string, { pack: UniformPack; buffer: GPUBuffer }>();
  private sourceAux: GPUTexture | null = null;
  private sourceAuxSize = [0, 0];
  private readonly magnetsScratch: number[] = [];
  private readonly projFocusScratch: number[] = [];
  private readonly camCenterScratch: number[] = [];
  /** A stand-in for a texture the frame does not have: one transparent texel. */
  private readonly blank: GPUTexture;
  /** The same, for the packed view (unsigned integers). */
  private readonly blankU: GPUTexture;
  /**
   * The frame's soap film (PLAN 32d): a 16-byte stand-in bound where no layer
   * holds a film (the shader reads its length, 4, and draws nothing), and the
   * film's reflected colour by thickness (soapFilmLut), made the first time a
   * film is drawn. Storage buffers, not textures: the display pass already
   * samples WebGPU's sixteen.
   */
  private readonly blankStore: GPUBuffer;
  private readonly blankSoapLut: GPUBuffer;
  /** The lumia's light on its coarse grid (gpu/lumia.ts). */
  private readonly lumiaGrid: LumiaGrid;
  private soapLut: GPUBuffer | null = null;
  private readonly blankList: GPUBuffer;
  /** No bead list: args with S 0 (the plate reads the beads' picture), and one empty bead to bind. */
  private readonly blankBeadArgs: GPUBuffer;
  private readonly blankBeads: GPUBuffer;
  /** The same, for the species field (rgba32float). */
  private readonly blankSpecies: GPUTexture;
  private oilBuf: GPUBuffer | null = null;
  private oilBufBytes = 0;
  private stagedOilBuf: { bytes: number; buf: GPUBuffer } | null = null;
  private oilKey = '';
  private readonly oilPackArgs: [GPUBuffer, GPUBuffer];
  /** The lamp's light traced through the liquid to the wall (PLAN 31s-2), or null when this frame traced none. */
  private readonly caustics: PlateCaustics;
  private causticLight: GPUBuffer | null = null;
  /**
   * What each layer's derive last ran on (PLAN 47p-7c-2g), so a frame that
   * draws a field the solver has not written since skips it, as the pack does
   * (H2c-9). The derive is the field's neighbourhood at the grid's own size:
   * a step's worth of work, and at thirty steps on a sixty hertz display it
   * ran twice on every field, the second time to the same bytes. Kept when
   * its layer was not packed this frame (no write counted and the same
   * textures, `packLayer`), its other sources are the same textures, its
   * target is the same, and the uniform words it reads (DERIVE_WORDS) hold
   * what they held; otherwise it runs. One object a layer, filled in place:
   * the frame makes none (gpu.md).
   */
  private derivedState: ({
    derived: GPUTexture; view: GPUTexture; species: GPUTexture; air: GPUTexture; height: GPUTexture; wet: GPUTexture; layer: GPUTexture; words: Uint32Array; valid: boolean;
  })[] = [];
  private readonly packWords: Uint32Array;
  /**
   * What the caustic light was last traced from: its depth, how many layers
   * and their paths. A frame that derived no layer and asks for the same
   * trace keeps the light it has (the trace reads only the paths and its own
   * params, gpu/caustic.ts); the display reads the same buffer.
   */
  private causticDzAt = NaN;
  private causticDzBAt = NaN;
  private causticDiscAt = NaN;
  private causticCount = 0;
  private causticPath0: GPUTexture | null = null;
  private causticPath1: GPUTexture | null = null;
  private causticSurfaceBuf: GPUBuffer | null = null;
  /** Checks only: how many layers this plate derived, caustic traces it ran, and frames it drew from the kept picture, since it was made (npm run framereads, 47p-7c-2g). */
  readonly fieldRate = { derives: 0, traces: 0, kept: 0 };
  /** The last finished canvas picture kept across non-step frames (47p-7c-2g). */
  private sourceVer = 0;
  private keptFrame: GPUTexture | null = null;
  private keptSize: [number, number] = [0, 0];
  private keptFormat: GPUTextureFormat | null = null;
  private keptMissStreak = 0;
  private keptState: {
    pipeName: string; sourceVer: number;
    causticLight: GPUBuffer | null; surfaceBuf: GPUBuffer | null; oilBuf: GPUBuffer | null; hasOil: boolean; foamBuf: GPUBuffer | null;
    soap: GPUBuffer | null; airGeoData: GPUBuffer | null; bubbleLit: GPUBuffer | null; faradayEta: GPUBuffer | null; glowLight: GPUBuffer | null;
    ringArgs: GPUBuffer | null; ringBeads: GPUBuffer | null; ringTiles: GPUBuffer | null;
    count: number; dyes: GPUTexture[]; vels: GPUTexture[]; deriveds: GPUTexture[];
    grains: (GPUTexture | null)[]; parts: (GPUTexture | null)[]; airs: (GPUTexture | null)[]; views: (GPUTexture | null)[];
    words: Uint32Array; valid: boolean;
  } | null = null;
  // Each layer's surface under Light = Physical (PLAN 52-4, surface.ts), null under Classic.
  private readonly surface: PlateSurface;
  private surfaceBuf: GPUBuffer | null = null;
  /** Checks only (lab.holdSurface): Physical with no surface written, so a check of the tone path sees Classic's geometry on both sides. */
  surfaceHeld = false;
  /**
   * A Physics Lens built on the real surface is drawn this frame (PLAN 34a-22, wgsl/lensSurface.ts): the painter sets
   * it before `draw`, and the surface is then written under Classic light too, for the lens alone (`leadFields.surface`).
   */
  lensSurface = false;
  /**
   * Skip only the display pass on this frame (PLAN 34a-rev-6): pack, derive,
   * surface, caustics and the other pre-display passes still run so the plate
   * that returns when the covering lens leaves is current. Set by the painter
   * only when Fractal Tunnel covers the whole picture and nothing reads or
   * remembers the plate.
   */
  skipDisplay = false;
  private readonly foam: FoamHold = { fs: null, buf: null };
  private readonly bubbleCaustic: BubbleCausticHold = emptyBubbleCaustic();
  private readonly faradayCaustic: FaradayCausticHold = { buf: null, args: null, n: 0, gain: -1 };

  /**
   * Everything a frame of the plate draws with, built before the show opens
   * (`gpu/prepare.ts`): the two packs, the derive, and the display into the
   * canvas and flipped into the picture the next pass takes, which is the
   * canvas's format for the camera and the projector and the post chain's
   * half floats for film stock (`picture`).
   */
  /**
   * The kept picture's blit for `format`, built now (47p-7c-2g). The opening
   * builds it behind the show (`prepare`), and the canvas only takes the kept
   * path once it is there, so a harness that never opens a show never reaches
   * it: `npm run framereads` builds it with this, then draws.
   */
  static prepareKept(device: GPUDevice, format: GPUTextureFormat): Promise<boolean> {
    return PipelineCache.for(device, 'plate').prepareRender(blitName(format), blitRecipe(device, format));
  }

  static prepare(device: GPUDevice, format: GPUTextureFormat, picture: GPUTextureFormat, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'plate');
    setLeanDisplay(device, format, open.display, 'behind');
    const seen = new Set<string>();
    const out: Prep[] = [];
    const push = (...items: Prep[]) => {
      for (const item of items) {
        if (seen.has(item.key)) continue;
        seen.add(item.key);
        out.push(item);
      }
    };
    const pushDisplay = (f: GPUTextureFormat, toTexture: boolean, aux: boolean, mask: number, share: boolean, later: boolean, spec = false) => {
      push(cache.renderPrep(displayName(f, toTexture, aux, mask, share, spec), displayRecipe(device, f, toTexture, aux, mask, share, spec), later));
    };
    const camFormat = sceneFormat(open.physical, open.camera, format, picture);
    // The post chain's picture is what the plate draws into for film stock, video feedback, an analogue video fault, gels on the glass, a slit-scan camera, Living Matter, the optics and a Physics Lens (post.ts), the eight that hold a chain from the first frame.
    const chain = open.stock || open.videoLoop || open.videoSignal || open.gels || open.slit || open.living || open.optics || open.physicsLens >= 0;
    const targetFormat = open.camera ? camFormat : chain ? picture : format;
    const targetTex = open.camera || chain;
    const targetAux = open.camera;
    // The display first: lean for whatever target the opening look draws
    // (direct canvas, the post chain, or camera), and the whole variant plus
    // fallback variants for other looks/controls behind the show (PLAN 50e-2).
    pushDisplay(targetFormat, targetTex, targetAux, open.display, false, false);
    push(
      cache.computePrep('packVel', PACK_KERNELS.packVel),
      cache.computePrep('packOil', PACK_KERNELS.packOil, !open.oilBodies),
      cache.computePrep('packDyeBodies', PACK_KERNELS.packDyeBodies, true),
      ...PlateCaustics.prepare(cache, device),
      ...PlateSurface.prepare(cache),
      ...prepareFaradayCaustic(cache, open),
      ...prepareBubbleCaustic(device, cache),
      ...prepareFilmRing(cache, open),
      ...prepareLumia(cache, open),
      cache.renderPrep('derive', deriveRecipe(device)),
      ...BeadMask.prepare(cache, open),
    );
    // Passes active on the opening look (lens / focus) queue their lean scene
    // display and pass pipelines first behind the show before unused whole variants.
    if (open.lens) {
      if (open.display !== WHOLE_DISPLAY) pushDisplay(GLINT_SCENE_FORMAT, true, true, open.display, false, true, true);
      push(...PlateGlint.prepare(cache, device, format, picture));
    }
    if (open.focus) {
      if (open.display !== WHOLE_DISPLAY) pushDisplay(FOCUS_SCENE_FORMAT, true, true, open.display, true, true);
      push(...PlateFocus.prepare(cache, device, format, picture));
    }
    // The display for the looks and controls past the opening: the whole one, or on a device that cannot build it (`widerLean`) the opening's own lean one,
    // into the targets those draw to. Queued whole there, it took a processor's time ahead of the lens for a display that is never drawn.
    const rest = wholeDisplayTooBig(device) ? open.display : WHOLE_DISPLAY;
    if (open.display !== rest) pushDisplay(targetFormat, targetTex, targetAux, rest, false, true);
    pushDisplay(format, false, false, rest, false, true);
    if (format !== GLINT_SCENE_FORMAT) pushDisplay(GLINT_SCENE_FORMAT, true, true, rest, false, true, true);
    pushDisplay(FOCUS_SCENE_FORMAT, true, true, rest, true, true);
    for (const f of [...new Set([format, picture])]) pushDisplay(f, true, false, rest, false, true);
    pushDisplay(format, true, true, rest, false, true);
    if (!open.lens) push(...PlateGlint.prepare(cache, device, format, picture));
    if (!open.focus) push(...PlateFocus.prepare(cache, device, format, picture));
    // The projector's head lens and prism (PLAN 31f-2): never on Classic, so always behind the show.
    push(...PlateProjectorLens.prepare(cache, device, format, picture));
    push(...prepareTankDraw(cache, device, format, picture));
    for (const f of [...new Set([format, picture])]) push(cache.renderPrep(blitName(f), blitRecipe(device, f), true));
    return out;
  }

  constructor(private readonly device: GPUDevice, readonly format: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'plate');
    this.pack = new UniformPack(PLATE_LAYOUT);
    this.packWords = new Uint32Array(this.pack.bytes);
    this.drop = new FerroDrop(device, this.pipelines, this.disposer);
    this.beads = new BeadMask(device, this.pipelines, this.disposer);
    this.glint = new PlateGlint(device, this.pipelines, this.disposer);
    this.focus = new PlateFocus(device, this.pipelines, this.disposer);
    this.projLens = new PlateProjectorLens(device, this.pipelines, this.disposer);
    this.caustics = new PlateCaustics(device, this.pipelines, this.disposer);
    this.sampler = device.createSampler({
      magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });
    this.uniformBuffer = this.disposer.track(device.createBuffer({
      label: 'plate uniforms', size: PLATE_LAYOUT.size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.packArgs = this.disposer.track(device.createBuffer({
      label: 'pack args', size: PACK_ARGS,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    const mkOilArgs = (i: number) => this.disposer.track(device.createBuffer({
      label: `pack oil args ${i}`, size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.oilPackArgs = [mkOilArgs(0), mkOilArgs(1)];
    this.blank = this.disposer.track(device.createTexture({
      label: 'blank', size: [1, 1], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture({ texture: this.blank }, new Uint8Array(4), { bytesPerRow: 4 }, [1, 1]);
    // No bubbles: an empty list the plate's bubble lookup never indexes (no texel of a blank field names one).
    this.blankList = this.disposer.track(device.createBuffer({ label: 'blank list', size: 16, usage: GPUBufferUsage.STORAGE }));
    this.blankBeadArgs = this.disposer.track(device.createBuffer({ label: 'blank bead args', size: 16, usage: GPUBufferUsage.UNIFORM }));
    this.blankBeads = this.disposer.track(device.createBuffer({ label: 'blank beads', size: BEAD_FLOATS * 4, usage: GPUBufferUsage.STORAGE }));
    this.blankU = this.disposer.track(device.createTexture({
      label: 'blank u', size: [1, 1], format: 'rgba32uint',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture({ texture: this.blankU }, new Uint32Array(4), { bytesPerRow: 16 }, [1, 1]);
    this.blankStore = this.disposer.track(device.createBuffer({ label: 'plate blank store', size: 16, usage: GPUBufferUsage.STORAGE }));
    this.lumiaGrid = makeLumiaGrid(device, this.disposer);
    this.blankSoapLut = this.disposer.track(device.createBuffer({
      label: 'blank soap lut',
      size: (Math.round(SOAP_LUT_MAX_NM / SOAP_LUT_STEP_NM) + 1) * 16,
      usage: GPUBufferUsage.UNIFORM,
    }));
    this.blankSpecies = this.disposer.track(device.createTexture({
      label: 'blank species', size: [1, 1], format: 'rgba32float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture({ texture: this.blankSpecies }, new Float32Array(4), { bytesPerRow: 16 }, [1, 1]);
    this.surface = new PlateSurface(device, this.pipelines, this.disposer, {
      derived: this.blank, view: this.blankU, height: this.blankSpecies, air: this.blank,
      eta: this.blankStore, soap: this.blankStore,
      airGeo: this.blankList, beadArgs: this.blankBeadArgs, beadList: this.blankBeads,
      beadTiles: this.blankList, beadTex: this.blank, layer: this.blankSpecies,
    });
  }

  // ── What the frame is drawn from ──────────────────────────────────

  private makeLayerTargets(i: number, size: number): LayerTargets {
    const tex = (label: string, format: GPUTextureFormat, usage: number) => this.disposer.track(this.device.createTexture({
      label: `${label} ${i}`, size: [size, size], format, usage,
    }));
    return {
      size,
      dye: tex('packed dye', PACKED_DYE_FORMAT, GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING),
      vel: tex('packed velocity', PACKED_VEL_FORMAT, GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC),
      // COPY_SRC so npm run derive can read where the slopes were found.
      derived: tex('derived', 'rgba16float', GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC),
      // COPY_SRC so npm run caustics can read the path the trace was handed.
      path: tex('traced path', 'r32float', GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC),
    };
  }

  /** Drop any staged grid targets that were not swapped in (cancelled or failed regrid). */
  releaseStagedLayers(): void {
    if (this.stagedLayers) {
      for (const l of this.stagedLayers.layers) {
        for (const t of [l.dye, l.vel, l.derived, l.path]) this.disposer.release(t);
      }
      this.stagedLayers = null;
    }
    if (this.stagedOilBuf) {
      this.disposer.release(this.stagedOilBuf.buf);
      this.stagedOilBuf = null;
    }
  }

  /**
   * Allocate the next grid's packed layer targets (and oil pack buffer when Oil
   * Bodies is live) beside the active ones so a staged regrid swaps them in
   * without allocating on the swap frame (PLAN 47p-7c-2t-c).
   */
  prepareLayers(count: number, size: number, oilBodies = false): void {
    if (count <= 0 || size <= 0) return;
    const sameActive = this.layers.length === count && this.layers.every((l) => l.size === size);
    if (!sameActive && (!this.stagedLayers || this.stagedLayers.size !== size || this.stagedLayers.layers.length !== count)) {
      if (this.stagedLayers) {
        for (const l of this.stagedLayers.layers) {
          for (const t of [l.dye, l.vel, l.derived, l.path]) this.disposer.release(t);
        }
        this.stagedLayers = null;
      }
      const layers: LayerTargets[] = [];
      for (let i = 0; i < count; i++) layers.push(this.makeLayerTargets(i, size));
      this.stagedLayers = { size, layers };
    }
    if (oilBodies) {
      const oilBytes = Math.max(16, (4 + count * OIL_PACK_WORDS * size * size) * 4);
      if ((!this.oilBuf || this.oilBufBytes < oilBytes) && (!this.stagedOilBuf || this.stagedOilBuf.bytes < oilBytes)) {
        if (this.stagedOilBuf) this.disposer.release(this.stagedOilBuf.buf);
        this.stagedOilBuf = {
          bytes: oilBytes,
          buf: this.disposer.track(this.device.createBuffer({
            label: 'oil dye pack', size: oilBytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
          })),
        };
      }
    }
  }

  /** Targets for `count` layers at grid `size`, reallocated when either changes. */
  private ensureLayers(count: number, size: number): void {
    while (this.layers.length > count) {
      const l = this.layers.pop()!;
      for (const t of [l.dye, l.vel, l.derived, l.path]) this.disposer.release(t);
      this.packedState.pop();
    }
    if (this.stagedLayers && this.stagedLayers.size === size && this.stagedLayers.layers.length === count) {
      for (const l of this.layers) for (const t of [l.dye, l.vel, l.derived, l.path]) this.disposer.release(t);
      this.layers = this.stagedLayers.layers;
      this.stagedLayers = null;
      this.packedState.fill(null);
      return;
    }
    for (let i = 0; i < count; i++) {
      const have = this.layers[i];
      if (have && have.size === size) continue;
      if (have) for (const t of [have.dye, have.vel, have.derived, have.path]) this.disposer.release(t);
      this.packedState[i] = null;
      this.layers[i] = this.makeLayerTargets(i, size);
    }
  }

  /**
   * A picture from the page — the mark, a film frame, the bead mask — copied
   * into a texture of its own. Give it null to drop one. Its size is its own
   * unless one is given: a caller holding a logo or a playing video knows the
   * picture, not its pixels, and asking each kind for its own measurement in
   * every caller is how the two engines would come to disagree about one.
   */
  setSource(name: string, image: PictureSource | null, width = 0, height = 0): void {
    if (image && (width <= 0 || height <= 0)) [width, height] = pictureSize(image);
    // A picture for the beads stands in place of a list not yet drawn.
    if (name === 'beads') this.beads.cancel();
    if (!image || width <= 0 || height <= 0) {
      const have = this.sources.get(name);
      if (have) { this.disposer.release(have.texture); this.sources.delete(name); this.sourceVer++; }
      return;
    }
    copyPicture(this.device.queue, image, this.sourceAt(name, width, height), width, height);
    this.sourceVer++;
  }

  /**
   * A picture that is already a texture on this device (13-native-6b-3): a
   * film frame the Mac app decoded into an IOSurface and the helper imported,
   * so no pixel of it crosses the CPU. `copyExternalImageToTexture` takes no
   * texture, and a copy texture to texture cannot serve either: the import
   * has neither copy usage (DawnIOSurface.cpp) and is BGRA where the source
   * is RGBA. So it is drawn across with the kept picture's blit, whose
   * `textureLoad` hands back the channels in order whatever the storage, into
   * the same texture `setSource` would have filled. `begin` and `end` bracket
   * the GPU's use of a shared surface (Dawn's BeginAccess and EndAccess);
   * false when the blit is not built or the surface would not open.
   */
  setSourceTexture(name: string, pic: { texture: GPUTexture; width: number; height: number; begin(): boolean; end(): void }): boolean {
    const pipe = this.pipelines.renderPipeline(blitName('rgba8unorm'), blitRecipe(this.device, 'rgba8unorm'));
    if (!pipe || !pic.begin()) return false;
    try {
      const encoder = this.device.createCommandEncoder({ label: `source ${name} blit` });
      const pass = encoder.beginRenderPass({ colorAttachments: [{
        view: viewOf(this.sourceAt(name, pic.width, pic.height)), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0],
      }] });
      pass.setPipeline(pipe);
      pass.setBindGroup(0, groupOf(this.device, pipe, [pic.texture]));
      pass.draw(6);
      pass.end();
      this.device.queue.submit([encoder.finish()]);
    } finally {
      pic.end();
    }
    this.sourceVer++;
    return true;
  }

  /**
   * The beads' mask from the field itself, on a frame they moved (PLAN
   * 14ab-6): their list is written across now and the mask drawn on the GPU
   * at the head of the next `draw`, into the texture a picture of it would
   * have been copied into. `setSource('beads', …)` still takes a picture
   * (the checks hand the CPU's drawing in that way).
   */
  setBeads(field: BeadField): void {
    const [width, height] = this.beads.set(field);
    this.sourceAt('beads', width, height);
    this.sourceVer++;
  }

  /** The texture a source is kept in, made again when its size changes. */
  private sourceAt(name: string, width: number, height: number): GPUTexture {
    const have = this.sources.get(name);
    if (!have || have.width !== width || have.height !== height) {
      if (have) this.disposer.release(have.texture);
      // Storage as well, for the beads' mask drawn by a compute pass, and
      // read back by its check.
      const texture = this.disposer.track(this.device.createTexture({
        label: `source ${name}`, size: [width, height], format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
          | (name === 'beads' ? GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC : 0),
      }));
      this.sources.set(name, { texture, width, height });
    }
    return this.sources.get(name)!.texture;
  }

  /** Draw the beads' mask if a list is waiting: once a frame, before anything samples it. */
  private drawBeads(encoder: GPUCommandEncoder): void {
    const mask = this.sources.get('beads');
    if (this.beads.pending && mask) { this.beads.draw(encoder, mask.texture); this.sourceVer++; }
  }

  private source(name: string): GPUTexture {
    return this.sources.get(name)?.texture ?? this.blank;
  }

  /**
   * The display's second target — the normal, the dye's height and the bubble
   * mask, per pixel — which is what the camera pass reads. Null until a frame
   * has been drawn, because it is allocated at the frame's own size.
   */
  get auxTarget(): GPUTexture | null { return this.aux; }

  // ── The frame ─────────────────────────────────────────────────────

  /**
   * Draw the plate into `target`. `fields` is one entry per layer, straight
   * from the solver.
   */
  draw(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    size: { width: number; height: number },
    fields: { dye: GPUTexture; velForced: GPUTexture; grain: GPUTexture | null; particles: GPUTexture | null; air: GPUTexture | null; airGeo?: AirGeo | null; view: GPUTexture | null; species?: GPUTexture | null; surfaceHeight?: GPUTexture | null; wet?: GPUTexture | null; layer?: GPUTexture | null; layerMetres?: number; soapFilm?: { h: GPUBuffer } | null; tank?: TankPlateField | null; faraday?: FaradayField | null; glow?: { light: GPUBuffer } | null; oilDye?: GPUTexture | null; mix?: GPUTexture | null; nematicQ?: GPUTexture | null; polymerC?: GPUTexture | null; walkers?: GPUBuffer | null; sonoLight?: GPUTexture | null; sonoGlow?: GPUTexture | null; coverMetres?: number; dishMetres?: number; writes?: number }[],
    timestamps?: GPURenderPassTimestampWrites,
    /** True when this frame goes into a texture another pass will sample. */
    toTexture = false,
    /**
     * What it is drawing into. The chain's picture is half float and the
     * canvas is not, and a pipeline is built for one attachment state: given
     * the wrong one, the pass is rejected and the frame is a black screen
     * with an error behind it.
     */
    format = this.format,
    /** Stage profiler allocator for passes encoded here ('bubble caustic', 'bubble shade', and 'plate' when `timestamps` is omitted). */
    timing?: (label: string) => GPURenderPassTimestampWrites | undefined,
  ): void {
    if (!fields.length) return;
    const grid = fields[0].dye.width;
    this.ensureLayers(fields.length, grid);
    this.drawBeads(encoder);
    /*
      The lens pass (gpu/glint.ts), when Glitter, Side Light or Satellites is up and its
      pipelines and the flipped display's are there: the display draws into
      its picture unfinished, and it lays the finish (lensFinish, set by
      fillPlateUniforms to the display's). Otherwise no byte differs.
    */
    const projLensWanted = !fields[0]?.tank && PlateProjectorLens.wanted(this.pack);
    const projScene = projLensWanted && this.projLens.ready(format, toTexture) ? this.projSceneFor() : null;
    const projLensOn = !!projScene;
    if (!projLensWanted && this.projLens.holding) this.projLens.release();
    const downstreamFmt = projLensOn ? PROJECTOR_LENS_FORMAT : format;
    const downstreamToTex = projLensOn ? true : toTexture;
    const soft = PlateFocus.wanted(this.pack);
    const wanted = PlateGlint.wanted(this.pack);
    const foamMix = this.pack.scalar('foamOptics') > 0.001 ? fields[0].mix : null;
    const specWanted = !soft && PlateGlint.highlightsWanted(this.pack, !!foamMix);
    const passWanted = wanted || specWanted;
    const runSpec = this.pack.scalar('sideLight') > 0 || specWanted;
    /*
      The satellites alone under a soft projector (PLAN 47b-8 with 47b-11):
      the focus pass draws the frame and lays them (glint satellitesInto), so
      a look with a back foam keeps its blur; with Glitter or Side Light up
      too, the lens pass takes the frame as it always has.
    */
    const satsOnly = wanted && soft && !PlateGlint.wanted(this.pack, false);
    const lensPipe = passWanted && !satsOnly
      && this.glint.ready(downstreamFmt, downstreamToTex, this.pack.scalar('glitter') > 0.001, this.pack.scalar('satellites') > 0.001, runSpec)
      ? this.sceneDisplayFor(this.pack.bytes, lensSceneName, GLINT_SCENE_FORMAT, false, true) : null;
    const lensOn = !!lensPipe;
    // Dials back at 0 (and no highlights): the pass's pictures and flakes go (a 4K frame's are tens of MB).
    if (!passWanted && this.glint.holding) this.glint.release();
    // Each projector's focus (gpu/focus.ts, PLAN 51b), which lays the finish.
    // B's own light: a second projector's, or a deeper layer's under the ring (lib/backDepth.ts).
    const two = this.pack.scalar('projA', 3) > 0.5 || this.pack.scalar('backRing') > 0.5;
    const focusPipe = soft && !lensOn && !fields[0]?.tank && this.focus.ready(downstreamFmt, downstreamToTex, two)
      ? this.sceneDisplayFor(this.pack.bytes, focusName, FOCUS_SCENE_FORMAT, true) : null;
    const focusOn = !!focusPipe;
    // Off: its pictures go (130 MB at 2560 by 1600 with two).
    if (!focusOn && this.focus.holding) this.focus.release();
    const finish = this.pack.scalar('finishInMain');
    const lensFinish = this.pack.scalar('lensFinish');
    const layerDepthM = fields[0].layer && (fields[0].layerMetres ?? 0) > 0 ? fields[0].layerMetres! : 0;
    this.pack.set('layerDepthM', layerDepthM);
    if (lensOn || focusOn || projLensOn) this.pack.set('finishInMain', 0);
    if (projLensOn) this.pack.set('lensFinish', 0);
    this.device.queue.writeBuffer(this.uniformBuffer, 0, this.pack.bytes);
    if (lensOn || focusOn || projLensOn) this.pack.set('finishInMain', finish);
    if (projLensOn) this.pack.set('lensFinish', lensFinish);
    // The pack's grid and l_c per gap unit, which change with a rung and not
    // with a frame: written when it does, not sixty times a second (14ab-5).
    if (grid !== this.packGrid) {
      this.device.queue.writeBuffer(this.packArgs, 0, new Float32Array([grid, GAP_LC / DISH_REST_GAP, 0, 0]));
      this.packGrid = grid;
    }

    // ── Pack ────────────────────────────────────────────────────────
    /*
      The ferrofluid drop's surface (PLAN §29a), on the lead plate only (the
      display draws the ferrofluid from its view alone), and only while the
      closeup can see it. Packed into the flow's third channel by
      packVelDrop in place of packVel.
    */
    const leadView = fields[0].view;
    const dropWanted = !!leadView && leadView.width === grid
      && FerroDrop.wanted(this.pack.scalar('macroOn'), this.pack.scalar('macroRelief'), this.pack.scalar('phaseAmount'));
    if (!dropWanted) this.drop.cool();
    const bodiesOf = fields.map((f) => {
      const { oilDye, mix } = f;
      return !!oilDye && !!mix && oilDye.width === f.dye.width && mix.width === f.dye.width;
    });
    const oilOffs = [0, 0], oilNs = [0, 0];
    let oilWords = 4;
    for (let i = 0; i < fields.length; i++) {
      if (!bodiesOf[i]) continue;
      oilOffs[i] = oilWords;
      oilNs[i] = fields[i].dye.width;
      oilWords += OIL_PACK_WORDS * oilNs[i] * oilNs[i];
    }
    const oilKey = bodiesOf.some(Boolean) ? `${oilOffs[0]}:${oilNs[0]}:${oilOffs[1]}:${oilNs[1]}` : '';
    const oilBytes = oilWords * 4;
    if (oilKey && (!this.oilBuf || this.oilBufBytes < oilBytes)) {
      if (this.oilBuf) this.disposer.release(this.oilBuf);
      if (this.stagedOilBuf && this.stagedOilBuf.bytes >= oilBytes) {
        this.oilBuf = this.stagedOilBuf.buf;
        this.oilBufBytes = this.stagedOilBuf.bytes;
        this.stagedOilBuf = null;
      } else {
        this.oilBuf = this.disposer.track(this.device.createBuffer({
          label: 'oil dye pack', size: Math.max(16, oilBytes),
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        }));
        this.oilBufBytes = Math.max(16, oilBytes);
      }
      this.oilKey = '';
    }
    const oilLayoutDirty = !!oilKey && oilKey !== this.oilKey;
    if (oilLayoutDirty) {
      this.device.queue.writeBuffer(this.oilBuf!, 0, new Uint32Array([oilOffs[0], oilNs[0], oilOffs[1], oilNs[1]]));
      this.oilKey = oilKey;
    }
    const packLayer = fields.map((f, i) => {
      const prev = this.packedState[i];
      if (f.writes === undefined || !prev) return true;
      if (prev.writes !== f.writes || prev.bodies !== bodiesOf[i] || (bodiesOf[i] && oilLayoutDirty)) return true;
      // Named, not an array of them: this runs every frame for every layer, and the frame makes no objects (gpu.md).
      if (prev.dye !== f.dye || prev.velForced !== f.velForced || prev.species !== (f.species ?? null)
        || prev.oilDye !== (f.oilDye ?? null) || prev.mix !== (f.mix ?? null) || prev.air !== f.air) return true;
      return i === 0 && (dropWanted || prev.drop);
    });
    if (dropWanted || packLayer.some(Boolean)) {
      for (let i = 0; i < fields.length; i++) {
        if (packLayer[i] && bodiesOf[i]) {
          this.device.queue.writeBuffer(this.oilPackArgs[i], 0, new Uint32Array([oilNs[i], oilOffs[i], 0, 0]));
        }
      }
      const packPass = encoder.beginComputePass({ label: 'pack' });
      const groups = Math.ceil(grid / 8);
      const height = dropWanted ? this.drop.solve(packPass, leadView!, this.pack.scalar('macroRelief'), this.pack.get('magnets', this.magnetsScratch), fields[0].coverMetres, fields[0].dishMetres) : null;
      for (let i = 0; i < fields.length; i++) {
        if (!packLayer[i]) continue;
        const pipeVel = this.pipelines.computePipeline('packVel', PACK_KERNELS.packVel);
        if (pipeVel) {
          packPass.setPipeline(pipeVel);
          packPass.setBindGroup(0, groupOf(this.device, pipeVel, [this.packArgs, fields[i].dye, this.layers[i].dye, fields[i].velForced, this.layers[i].vel, fields[i].species ?? this.blankSpecies, fields[i].air ?? this.blank]));
          packPass.dispatchWorkgroups(groups, groups);
        }
        /*
          Where Oil Bodies keeps oil and water separate, packOil stores each
          cell's oil dye, water dye and oil share for display to decode
          side-by-side at the pixel's own gap (PLAN 47z-1b; the water's own
          word, 53-3f). Whole dye remains in layers[i].dye.
        */
        const bodies = bodiesOf[i];
        let pipeOil: GPUComputePipeline | null = null;
        if (bodies && this.oilBuf) {
          pipeOil = this.pipelines.computePipeline('packOil', PACK_KERNELS.packOil);
          if (pipeOil) {
            packPass.setPipeline(pipeOil);
            packPass.setBindGroup(0, groupOf(this.device, pipeOil, [this.oilPackArgs[i], fields[i].dye, fields[i].oilDye!, fields[i].mix!, this.oilBuf, fields[i].air ?? this.blank]));
            packPass.dispatchWorkgroups(groups, groups);
          }
        }
        const writes = fields[i].writes;
        this.packedState[i] = writes !== undefined && pipeVel && (!bodies || pipeOil)
          ? { writes, bodies, drop: i === 0 && !!height, dye: fields[i].dye, velForced: fields[i].velForced,
              species: fields[i].species ?? null, oilDye: fields[i].oilDye ?? null, mix: fields[i].mix ?? null, air: fields[i].air }
          : null;
      }
      if (height) {
        const pipe = this.pipelines.computePipeline('packVelDrop', DROP_KERNELS.packVelDrop);
        if (pipe) {
          packPass.setPipeline(pipe);
          packPass.setBindGroup(0, groupOf(this.device, pipe, [this.packArgs, fields[0].velForced, height, leadView!, this.layers[0].vel]));
          packPass.dispatchWorkgroups(groups, groups);
          this.drop.notePackedVel(this.layers[0].vel);
        }
      }
      packPass.end();
    }
    // ── Derive ──────────────────────────────────────────────────────
    const derive = this.pipelines.renderPipeline('derive', deriveRecipe(this.device));
    let derivedAny = false;
    if (derive) {
      for (let i = 0; i < fields.length; i++) {
        if (this.deriveKept(i, fields[i], packLayer[i])) continue;
        derivedAny = true;
        this.fieldRate.derives++;
        const pass = encoder.beginRenderPass({
          label: `derive ${i}`,
          colorAttachments: [
            { view: viewOf(this.layers[i].derived), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } },
            { view: viewOf(this.layers[i].path), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } },
          ],
        });
        pass.setPipeline(derive);
        const viewTex = fields[i]?.view ?? this.blankU;
        // The surface's height (31s-1) gives the traced path its oil (caustic.ts SURFACE_PATH_WGSL); 1x1 with none.
        // Packed velocity+heat (layers[i].vel, .z = ΔT) drives thermo-optic plume shimmer (PLAN 18e-3 / 18f-3);
        // binding 8 the clear carrier's wetness (RM-F), 1x1 when the whole plate is wet.
        // binding 9 the Marangoni pool layer thickness H = h / h₀ (47g-4), 1x1 when inactive.
        pass.setBindGroup(0, groupOf(this.device, derive, [this.uniformBuffer, this.sampler, this.layers[i].dye, viewTex, fields[i]?.species ?? this.blankSpecies, fields[i]?.air ?? this.blank, fields[i]?.surfaceHeight ?? this.blankSpecies, this.layers[i].vel, fields[i]?.wet ?? this.blankSpecies, fields[i]?.layer ?? this.blankSpecies]));
        pass.draw(6);
        pass.end();
      }
    }
    // Expose Layer-0 live Faraday, SurfaceHeight, oil-mix, and active nematic Q-tensor fields read-only to WebGPUCartridgePass (PLAN 34a-16, 34a-18).
    const f0 = fields[0];
    this.leadAux.faradayEta = f0?.faraday?.eta ?? null;
    this.leadAux.faradayN = f0?.faraday?.n ?? 0;
    this.leadAux.surfaceHeight = f0?.surfaceHeight ?? null;
    this.leadAux.mix = f0?.mix ?? null;
    this.leadAux.nematicQ = f0?.nematicQ ?? null;
    this.leadAux.polymerC = f0?.polymerC ?? null;
    this.leadAux.walkers = f0?.walkers ?? null;
    this.leadAux.sonoLight = f0?.sonoLight ?? null;
    this.leadAux.sonoGlow = f0?.sonoGlow ?? null;
    // ── Surface ─────────────────────────────────────────────────────
    // Each layer's one real surface, from its own physics (PLAN 52-4, surface.ts): Physical light only.
    // Gated as the display's surfOn() reads it (the projector's view only), so the photograph and the closeup encode no pass nobody reads.
    /*
      A lens built on the real surface (lensSurface, PLAN 34a-22) asks for it
      under Classic light too. The display and the caustics go on reading
      `surfaceBuf`, which stays null unless Physical light asked, so Classic
      with such a lens draws the plate it always drew (`npm run lensreal`
      holds that to the byte) and pays one compute pass and the buffer, which
      it did not before; with no such lens nothing here changes.
    */
    this.surfaceBuf = null;
    this.leadAux.surface = null;
    const forDisplay = derive && !this.surfaceHeld && this.pack.scalar('lightModel') > 0.001 && this.pack.scalar('photo') <= 0.5 && this.pack.scalar('macroOn') <= 0.001;
    const surfaced = forDisplay || (derive && !this.surfaceHeld && this.lensSurface);
    // The plate's view for the lens, as the display's uvToFluid maps a pixel (wgsl/plate/lighting.ts): the turn, then the shot.
    const lensView = this.leadAux.view, turn = -this.pack.scalar('rotation0');
    lensView[0] = Math.cos(turn); lensView[1] = Math.sin(turn); lensView[2] = this.pack.scalar('camZoom');
    lensView[3] = this.pack.scalar('camCenter', 0); lensView[4] = this.pack.scalar('camCenter', 1);
    if (!surfaced) this.surface.drop();
    else {
      const n = Math.min(2, fields.length);
      const beadList = this.beads.list;
      const beadTex = this.source('beads');
      for (let i = 0; i < n; i++) {
        const s = this.surface.sources[i], f = fields[i];
        s.derived = this.layers[i].derived;
        s.view = f.view ?? this.blankU;
        s.height = f.surfaceHeight ?? this.blankSpecies;
        s.air = f.air ?? this.blank;
        s.eta = (i === 0 && f.faraday?.eta) || this.blankStore;
        s.soap = (i === 0 && f.soapFilm?.h) || this.blankStore;
        s.airGeo = (i === 0 && f.airGeo?.data) || this.blankList;
        s.beadArgs = (i === 0 && beadList?.args) || this.blankBeadArgs;
        s.beadList = (i === 0 && beadList?.beads) || this.blankBeads;
        s.beadTiles = (i === 0 && beadList?.tiles) || this.blankList;
        s.beadTex = i === 0 ? beadTex : this.blank;
        s.layer = (i === 0 && f.layer) || this.blankSpecies;
      }
      const written = this.surface.write(encoder, n, this.pack.scalar('beads'), this.pack.scalar('bubbleStrength'), layerDepthM);
      this.surfaceBuf = forDisplay ? written : null;
      this.leadAux.surface = written;
    }

    /*
      The light traced to the wall (PLAN 31s-2, 52-4d, caustic.ts), when Focus
      is off the liquid and no camera draws: under Classic from each layer's
      derived path into PlateCaustics' own buffer; under Physical from each
      layer's real surface into the tail of surfaceBuf so binding 27 holds both.
    */
    if (!derive) this.causticLight = null;
    else {
      // The look's Focus alone sets the lamp disc (`disc`); the plane each
      // layer's light lands on adds its head's rack (wallDz, PLAN 52-8), packed
      // by plateUniforms.ts. A camera or no derive pass traces nothing.
      const disc = causticDz({
        projectorFocus: this.pack.scalar('projectorFocus'),
        boundaryContrast: this.pack.scalar('boundaryContrast'),
        camera: this.pack.scalar('photo') > 0.5 || this.pack.scalar('macroOn') > 0.001,
        derived: this.pack.scalar('derivedOn') > 0.5,
      });
      const traces = this.pack.scalar('photo') <= 0.5 && this.pack.scalar('macroOn') <= 0.001 && this.pack.scalar('derivedOn') > 0.5;
      const dz = traces ? this.pack.scalar('wallDz') : 0;
      const dzB = traces ? this.pack.scalar('wallDzB') : 0;
      const count = fields.length;
      const p0 = this.layers[0]?.path ?? null, p1 = count > 1 ? this.layers[1]?.path ?? null : null;
      const surfN = this.surfaceBuf ? this.layers[0].derived.width : 0;
      const hasEta = !!this.surfaceBuf && !!fields[0]?.faraday?.eta;
      const targetBuf = this.surfaceBuf;
      // The light already traced from these paths (or this surface) at this depth, when no input changed (47p-7c-2g, 52-4d).
      const kept = !derivedAny && !hasEta && !!this.causticLight && dz === this.causticDzAt && dzB === this.causticDzBAt && disc === this.causticDiscAt && count === this.causticCount
        && p0 === this.causticPath0 && p1 === this.causticPath1 && targetBuf === this.causticSurfaceBuf;
      if (!kept) {
        const surfArg = this.surfaceBuf ? { buf: this.surfaceBuf, n: surfN, count } : undefined;
        this.causticLight = this.caustics.trace(encoder, this.layers.slice(0, count).map((l) => l.path), dz, dzB, disc, surfArg);
        if (this.surfaceBuf && !this.causticLight) {
          // Clear the caustic header at the tail of surfaceBuf so a later draw never reads a stale trace.
          encoder.clearBuffer(this.surfaceBuf, (1 + 2 * surfN * surfN) * SURFACE_WORDS * 4, 16);
        }
        if (this.causticLight) this.fieldRate.traces++;
        this.causticDzAt = dz; this.causticDzBAt = dzB; this.causticDiscAt = disc; this.causticCount = count; this.causticPath0 = p0; this.causticPath1 = p1;
        this.causticSurfaceBuf = targetBuf;
      }
    }

    // Foam Optics' surface, from the lead plate's oil (PLAN 47b-12, gpu/foamSurface.ts).
    holdFoamSurface(this.device, this.disposer, this.pipelines, encoder, this.foam,
      foamMix, this.pack.scalar('foamBorder') * FOAM_BORDER_MAX);
    // Faraday waves' forward ray-map caustic (PLAN 48f-11, gpu/faradayCaustic.ts), then the lumia's light off its bent metal (PLAN 59-36, gpu/lumia.ts).
    holdFaradayCaustic(this.device, this.disposer, this.pipelines, encoder, this.faradayCaustic,
      fields[0].faraday?.eta, fields[0].faraday?.n ?? 0, this.pack.scalar('faraday'), fields[0].dishMetres);
    throwLumia(this.device, this.pipelines, encoder, this.lumiaGrid, this.pack.scalar('lumia'), this.pack.scalar('resolution', 0) / Math.max(1, this.pack.scalar('resolution', 1)), this.pack.scalar('lumiaSeconds'));
    // The dye round each bubble, for the film it leaves (PLAN 38h-16cf, gpu/filmRing.ts): before the pass below, which copies the list it is laid in.
    if (this.pack.scalar('bubbleStrength') > 0.001) layFilmRings(this.device, this.pipelines, encoder, fields[0].airGeo, this.layers[0].dye, this.pack.scalar('bubbleWet'));
    // The lamp's light as each bubble bends it, where the lens is focused past the liquid (PLAN 38h-16ap, gpu/bubbleCaustic.ts).
    // Timed on the stage's profiler (PLAN 38h-16bs) before asking for 'plate' so query indices stay in encode order.
    holdBubbleCaustic(this.device, this.disposer, this.pipelines, encoder, this.bubbleCaustic, fields[0].airGeo, fields[0].view,
      this.pack.scalar('bubbleStrength') > 0.001 ? this.pack.scalar('bubbleThrow') : 0, this.pack.scalar('bubbleNa'), timing);

    // ── Display ─────────────────────────────────────────────────────

    // Fractal Tunnel alone covers the whole plate without reading it (the other
    // ten built-in lenses all read the plate; draw.ts sets skipDisplay). All
    // pre-display passes above still ran so the plate that returns is current.
    // Release the kept picture and ask for no profiler slot here: a kept frame
    // stays dead weight under the tunnel, and a query index reserved for a pass
    // that never begins keeps its old time and is summed by Auto quality.
    if (this.skipDisplay) {
      this.keptMissStreak = 0;
      this.releaseKept();
      this.keepAux(size, false);
      return;
    }
    const plateTs = timestamps ?? timing?.('plate');

    /*
      The second target holds what the camera pass reads: the normal, the
      dye's height and the bubble mask. The lens pass reads it too, the tank's
      draw and the focus pass's display write it, so the aux lives while one
      is up and not otherwise: with the camera off a 2560x1600 frame writes no
      16 MB nothing reads, and an aux is let go the frame after (H2c-6). The
      camera's state is the plate's own uniform (LiquidVisualizer's `!!cam`).
    */
    const tank = fields[0]?.tank;
    this.keepAux(size, this.pack.scalar('cameraOn') > 0.5 || lensOn || focusOn || !!tank);
    const aux = this.aux ? viewOf(this.aux) : null;

    // The tank's side view (PLAN 47n) draws in the plate's place when its look is up.
    if (aux && drawTank(this.device, this.pipelines, encoder, target, aux, tank, size, plateTs, toTexture, format, this.trackBuf)) return;
    const downstreamTarget = projLensOn ? this.projLens.sceneView(size.width, size.height) : target;
    if (lensOn && aux && this.aux) {
      this.display(encoder, this.glint.sceneView(size.width, size.height), aux, this.uniformBuffer, this.pack.bytes, fields, plateTs, true, GLINT_SCENE_FORMAT, { view: this.glint.specView(size.width, size.height), pipe: lensPipe! });
      this.glint.run(encoder, downstreamTarget, downstreamToTex, downstreamFmt, this.pack, this.uniformBuffer, this.sampler, this.aux, this.layers[0].vel, this.source('mark'), fields[0].view ?? this.blankU, fields[0].air ?? this.blank, runSpec);
      if (projLensOn) this.projLens.run(encoder, target, toTexture, format, this.pack, this.uniformBuffer, this.sampler, this.source('mark'), lensFinish);
      return;
    }
    if (focusOn && aux) {
      const into = this.focus.targets(size.width, size.height, two);
      this.display(encoder, into.scene, aux, this.uniformBuffer, this.pack.bytes, fields, plateTs, true, FOCUS_SCENE_FORMAT, { view: into.share, pipe: focusPipe });
      const glints = satsOnly && this.focus.scene
        ? this.glint.satellitesInto(encoder, this.pack, this.uniformBuffer, this.sampler, this.layers[0].vel, fields[0].view ?? this.blankU, fields[0].air ?? this.blank, this.focus.scene, size.width, size.height)
        : null;
      this.focus.run(encoder, downstreamTarget, downstreamToTex, downstreamFmt, this.uniformBuffer, this.sampler, this.source('mark'), two, this.pack.get('projFocus', this.projFocusScratch), glints);
      if (projLensOn) this.projLens.run(encoder, target, toTexture, format, this.pack, this.uniformBuffer, this.sampler, this.source('mark'), lensFinish);
      return;
    }
    if (projLensOn) {
      this.keptMissStreak = 0;
      this.releaseKept();
      // The display chosen at the head (projSceneFor), which was named for this branch's aux: the camera's alone.
      this.display(encoder, downstreamTarget, aux, this.uniformBuffer, this.pack.bytes, fields, plateTs, true, PROJECTOR_LENS_FORMAT,
        projScene && !!aux === this.pack.scalar('cameraOn') > 0.5 ? { pipe: projScene } : undefined);
      this.projLens.run(encoder, target, toTexture, format, this.pack, this.uniformBuffer, this.sampler, this.source('mark'), lensFinish);
      return;
    }
    const blitPipe = !toTexture && !aux && fields.every((f) => f.writes !== undefined)
      && this.pack.scalar('particles') <= 0.001 && this.pack.scalar('foamOptics') <= 0.001
      && this.pipelines.hasRender(blitName(format), true)
      ? this.pipelines.renderPipeline(blitName(format), blitRecipe(this.device, format))
      : null;
    if (blitPipe) {
      const pipeName = this.displayNameFor(this.pack.bytes, false, format, false).name;
      const inputsSame = this.displayKept(pipeName, fields, packLayer.some(Boolean) || dropWanted, derivedAny);
      const texMatches = !!this.keptFrame && this.keptSize[0] === size.width && this.keptSize[1] === size.height && this.keptFormat === format;
      if (inputsSame) {
        this.keptMissStreak = 0;
        if (texMatches && this.keptState?.valid) {
          lastDisplay = pipeName;
          this.fieldRate.kept++;
          this.blitKept(encoder, target, blitPipe, plateTs);
          return;
        }
      } else {
        this.keptMissStreak = Math.min(KEPT_BYPASS_STREAK, this.keptMissStreak + 1);
      }
      if (inputsSame || this.keptMissStreak < KEPT_BYPASS_STREAK) {
        if (!texMatches) {
          if (this.keptFrame) this.disposer.release(this.keptFrame);
          this.keptFrame = this.disposer.track(this.device.createTexture({
            label: 'plate kept', size: [size.width, size.height], format,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
          }));
          this.keptSize = [size.width, size.height];
          this.keptFormat = format;
          if (this.keptState) this.keptState.valid = false;
        }
        if (this.display(encoder, viewOf(this.keptFrame!), null, this.uniformBuffer, this.pack.bytes, fields, plateTs, false, format)) {
          if (this.keptState) this.keptState.valid = true;
          this.blitKept(encoder, target, blitPipe);
          return;
        }
      } else {
        this.releaseKept();
      }
    } else {
      this.keptMissStreak = 0;
      this.releaseKept();
    }
    this.display(encoder, target, aux, this.uniformBuffer, this.pack.bytes, fields, plateTs, toTexture, format);
  }

  /**
   * Whether layer `i`'s derive from an earlier frame still holds (47p-7c-2g,
   * `derivedState` says when), and if not, note what this frame's derive
   * reads so the next frame can ask. `packed` is the layer's `packLayer`: true
   * when a write was counted, a texture was handed over, or the caller gave
   * no count (`writes` absent), and then the derive runs as it always did.
   */
  private deriveKept(i: number, f: { view: GPUTexture | null; species?: GPUTexture | null; air: GPUTexture | null; surfaceHeight?: GPUTexture | null; wet?: GPUTexture | null; layer?: GPUTexture | null }, packed: boolean): boolean {
    const derived = this.layers[i].derived;
    const view = f.view ?? this.blankU, species = f.species ?? this.blankSpecies, air = f.air ?? this.blank;
    const height = f.surfaceHeight ?? this.blankSpecies, wet = f.wet ?? this.blankSpecies;
    const layer = f.layer ?? this.blankSpecies;
    let st = this.derivedState[i];
    if (!st) {
      st = { derived, view, species, air, height, wet, layer, words: new Uint32Array(DERIVE_WORDS.length), valid: false };
      this.derivedState[i] = st;
    }
    const w = this.packWords;
    let same = !packed && st.valid && st.derived === derived && st.view === view && st.species === species
      && st.air === air && st.height === height && st.wet === wet && st.layer === layer;
    for (let k = 0; same && k < DERIVE_WORDS.length; k++) same = st.words[k] === w[DERIVE_WORDS[k]];
    if (same) return true;
    st.derived = derived; st.view = view; st.species = species; st.air = air; st.height = height; st.wet = wet; st.layer = layer;
    for (let k = 0; k < DERIVE_WORDS.length; k++) st.words[k] = w[DERIVE_WORDS[k]];
    st.valid = true;
    return false;
  }

  /** Make the aux at the frame's size when `wanted`, let it go when not (H2c-6). */
  private keepAux(size: { width: number; height: number }, wanted: boolean): void {
    if (!wanted) {
      if (this.aux) { this.disposer.release(this.aux); this.aux = null; this.auxSize = [0, 0]; }
      return;
    }
    if (this.aux && this.auxSize[0] === size.width && this.auxSize[1] === size.height) return;
    if (this.aux) this.disposer.release(this.aux);
    this.aux = this.disposer.track(this.device.createTexture({
      label: 'aux', size: [size.width, size.height], format: 'rgba8unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.auxSize = [size.width, size.height];
  }

  /** The uniforms for a projector's plate source, to fill with `fillPlateUniforms` before `drawSource`. */
  sourcePack(kind: string): UniformPack {
    let set = this.sourceSets.get(kind);
    if (!set) {
      set = {
        pack: new UniformPack(PLATE_LAYOUT),
        buffer: this.disposer.track(this.device.createBuffer({
          label: `plate uniforms ${kind}`, size: PLATE_LAYOUT.size,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        })),
      };
      this.sourceSets.set(kind, set);
    }
    return set.pack;
  }

  /**
   * The display pass again, into `target`, with `kind`'s own uniforms (see
   * `sourceSets`): the same plates, packed and derived by this frame's `draw`,
   * which must already be in `encoder`. Only the full-screen display is
   * repeated; the pack and the derive are the grid's and are not.
   */
  drawSource(
    encoder: GPUCommandEncoder,
    kind: string,
    target: GPUTextureView,
    size: { width: number; height: number },
    fields: { dye: GPUTexture; velForced: GPUTexture; grain: GPUTexture | null; particles: GPUTexture | null; air: GPUTexture | null; airGeo?: AirGeo | null; view: GPUTexture | null; species?: GPUTexture | null; surfaceHeight?: GPUTexture | null; wet?: GPUTexture | null; layer?: GPUTexture | null; layerMetres?: number; soapFilm?: { h: GPUBuffer } | null; tank?: TankPlateField | null; faraday?: FaradayField | null; glow?: { light: GPUBuffer } | null; oilDye?: GPUTexture | null; mix?: GPUTexture | null; nematicQ?: GPUTexture | null; polymerC?: GPUTexture | null; walkers?: GPUBuffer | null; sonoLight?: GPUTexture | null; sonoGlow?: GPUTexture | null; coverMetres?: number; dishMetres?: number; writes?: number }[],
    timestamps?: GPURenderPassTimestampWrites,
    format = this.format,
  ): void {
    const set = this.sourceSets.get(kind);
    if (!set || !fields.length || this.layers.length < fields.length) return;
    this.device.queue.writeBuffer(set.buffer, 0, set.pack.bytes);
    if (!this.sourceAux || this.sourceAuxSize[0] !== size.width || this.sourceAuxSize[1] !== size.height) {
      if (this.sourceAux) this.disposer.release(this.sourceAux);
      this.sourceAux = this.disposer.track(this.device.createTexture({
        label: 'aux (sources)', size: [size.width, size.height], format: 'rgba8unorm',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      }));
      this.sourceAuxSize = [size.width, size.height];
    }
    if (!drawTank(this.device, this.pipelines, encoder, target, viewOf(this.sourceAux), fields[0]?.tank, size, timestamps, true, format, this.trackBuf)) {
      this.display(encoder, target, viewOf(this.sourceAux), set.buffer, set.pack.bytes, fields, timestamps, true, format);
    }
  }

  /** Let go of the sources no projector shows any more (their buffers are small; the aux is not). */
  keepSources(asked: readonly string[]): void {
    for (const [kind, set] of this.sourceSets) {
      if (!asked.includes(kind)) { this.disposer.release(set.buffer); this.sourceSets.delete(kind); }
    }
    if (!asked.length && this.sourceAux) { this.disposer.release(this.sourceAux); this.sourceAux = null; this.sourceAuxSize = [0, 0]; }
  }

  /**
   * The Vortex Rings look's rings added onto what `draw` just drew into the
   * same target (PLAN 56-1b, ringDraw.ts says why a pass of their own),
   * placed by this frame's own view of the front plate.
   */
  drawRings(encoder: GPUCommandEncoder, target: GPUTextureView, size: { width: number; height: number }, toTexture: boolean, format: GPUTextureFormat, list: Float32Array, count: number): void {
    if (count <= 0) return;
    const cen = this.pack.get('camCenter', this.camCenterScratch);
    const view = { cx: cen[0], cy: cen[1], zoom: this.pack.scalar('camZoom'), turn: this.pack.scalar('rotation0') };
    drawRings(this.device, this.pipelines, encoder, target, size, toTexture, format, list, count, view, this.trackBuf);
  }

  /**
   * Whether the canvas picture kept from an earlier frame still matches every
   * input `display` reads (47p-7c-2g); on a miss, snapshots those inputs so the
   * next non-step frame can reuse `keptFrame` through `blitKept`.
   */
  private displayKept(
    pipeName: string,
    fields: { dye: GPUTexture; grain: GPUTexture | null; particles: GPUTexture | null; air: GPUTexture | null; airGeo?: AirGeo | null; view: GPUTexture | null; soapFilm?: { h: GPUBuffer } | null; faraday?: FaradayField | null; glow?: { light: GPUBuffer } | null; oilDye?: GPUTexture | null; mix?: GPUTexture | null }[],
    packedAny: boolean,
    derivedAny: boolean,
  ): boolean {
    let st = this.keptState;
    if (!st) {
      st = {
        pipeName: '', sourceVer: -1, causticLight: null, surfaceBuf: null, oilBuf: null, hasOil: false, foamBuf: null,
        soap: null, airGeoData: null, bubbleLit: null, faradayEta: null, glowLight: null, ringArgs: null, ringBeads: null, ringTiles: null,
        count: 0, dyes: [], vels: [], deriveds: [], grains: [], parts: [], airs: [], views: [],
        words: new Uint32Array(this.packWords.length), valid: false,
      };
      this.keptState = st;
    }
    const rings = this.beads.list;
    const hasOil = !!this.oilBuf && fields.some((f) => !!f.oilDye && !!f.mix && f.oilDye.width === f.dye.width && f.mix.width === f.dye.width);
    const oilBuf = hasOil ? this.oilBuf : null;
    const soap = fields[0]?.soapFilm?.h ?? this.foam.buf ?? null;
    const airGeoData = fields[0].airGeo?.data ?? null;
    const faradayEta = fields[0].faraday?.eta ?? null;
    const glowLight = fields[0].glow?.light ?? null;
    const ringArgs = rings?.args ?? null, ringBeads = rings?.beads ?? null, ringTiles = rings?.tiles ?? null;
    const n = fields.length;
    const skip2 = this.pack.scalar('lumia') <= 0.001 && this.pack.scalar('ledPlatform') === 0 && this.pack.scalar('thinFilm') <= 0.001;
    const skip3 = this.pack.scalar('photo') <= 0.5;
    const skip4 = this.pack.scalar('kaleido') < 2 || this.pack.scalar('beatSway') === 0;
    const skip5 = n <= 1 || this.pack.scalar('layerZoom1') <= 1.001;
    const skip6 = this.pack.scalar('gelWheel') <= 0.001;
    const skip7 = this.pack.scalar('moireAmount') <= 0.001;
    const skip8 = this.pack.scalar('kaleido') < 2;
    const w = this.packWords;
    let same = !packedAny && !derivedAny && !this.beads.pending
      && st.pipeName === pipeName && st.sourceVer === this.sourceVer
      && st.causticLight === this.causticLight && st.surfaceBuf === this.surfaceBuf
      && st.hasOil === hasOil && st.oilBuf === oilBuf && st.foamBuf === this.foam.buf && st.soap === soap
      && st.airGeoData === airGeoData && st.bubbleLit === this.bubbleCaustic.lit && st.faradayEta === faradayEta && st.glowLight === glowLight
      && st.ringArgs === ringArgs && st.ringBeads === ringBeads && st.ringTiles === ringTiles
      && st.count === n;
    for (let i = 0; same && i < n; i++) {
      const f = fields[i], l = this.layers[i];
      same = st.dyes[i] === l.dye && st.vels[i] === l.vel && st.deriveds[i] === l.derived
        && st.grains[i] === f.grain && st.parts[i] === f.particles && st.airs[i] === f.air && st.views[i] === f.view;
    }
    for (let k = 0; same && k < w.length; k++) {
      const tag = DISPLAY_WORD_TAGS[k];
      if (tag === 1 || (tag === 2 && skip2) || (tag === 3 && skip3) || (tag === 4 && skip4)
        || (tag === 5 && skip5) || (tag === 6 && skip6) || (tag === 7 && skip7) || (tag === 8 && skip8)) continue;
      same = st.words[k] === w[k];
    }
    if (same) return true;
    st.pipeName = pipeName; st.sourceVer = this.sourceVer;
    st.causticLight = this.causticLight; st.surfaceBuf = this.surfaceBuf;
    st.hasOil = hasOil; st.oilBuf = oilBuf; st.foamBuf = this.foam.buf; st.soap = soap;
    st.airGeoData = airGeoData; st.bubbleLit = this.bubbleCaustic.lit; st.faradayEta = faradayEta; st.glowLight = glowLight;
    st.ringArgs = ringArgs; st.ringBeads = ringBeads; st.ringTiles = ringTiles;
    st.count = n;
    for (let i = 0; i < n; i++) {
      const f = fields[i], l = this.layers[i];
      st.dyes[i] = l.dye; st.vels[i] = l.vel; st.deriveds[i] = l.derived;
      st.grains[i] = f.grain; st.parts[i] = f.particles; st.airs[i] = f.air; st.views[i] = f.view;
    }
    st.words.set(w);
    st.valid = false;
    return false;
  }

  private releaseKept(): void {
    if (this.keptFrame) {
      this.disposer.release(this.keptFrame);
      this.keptFrame = null;
    }
    this.keptSize = [0, 0];
    this.keptFormat = null;
    if (this.keptState) this.keptState.valid = false;
  }

  private blitKept(encoder: GPUCommandEncoder, target: GPUTextureView, pipe: GPURenderPipeline, timestamps?: GPURenderPassTimestampWrites): void {
    if (!this.keptFrame) return;
    const pass = encoder.beginRenderPass({
      label: 'plate blit',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      timestampWrites: timestamps,
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.keptFrame]));
    pass.draw(6);
    pass.end();
  }

  private display(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    auxView: GPUTextureView | null,
    uniforms: GPUBuffer,
    /** What `uniforms` was written from: which of the display's effects this draw turns on. */
    bytes: ArrayBuffer,
    fields: { dye: GPUTexture; velForced: GPUTexture; grain: GPUTexture | null; particles: GPUTexture | null; air: GPUTexture | null; airGeo?: AirGeo | null; view: GPUTexture | null; species?: GPUTexture | null; surfaceHeight?: GPUTexture | null; wet?: GPUTexture | null; layer?: GPUTexture | null; layerMetres?: number; soapFilm?: { h: GPUBuffer } | null; tank?: TankPlateField | null; faraday?: FaradayField | null; glow?: { light: GPUBuffer } | null; oilDye?: GPUTexture | null; mix?: GPUTexture | null; nematicQ?: GPUTexture | null; polymerC?: GPUTexture | null; walkers?: GPUBuffer | null; sonoLight?: GPUTexture | null; sonoGlow?: GPUTexture | null; coverMetres?: number; dishMetres?: number; writes?: number }[],
    timestamps: GPURenderPassTimestampWrites | undefined,
    toTexture: boolean,
    format: GPUTextureFormat,
    /** The display a pass chose (`sceneDisplayFor`), and the focus pass's share of the wall for B. */
    share?: { view?: GPUTextureView; pipe: GPURenderPipeline },
  ): boolean {
    const aux = auxView !== null;
    const shareView = share?.view;
    const display = share ? share.pipe : this.displayFor(bytes, toTexture, format, aux);
    if (!display) return false;
    const one = this.layers[0];
    const two = this.layers[1] ?? one;
    const grain = (i: number) => fields[i]?.grain ?? this.blank;
    // The particle splat, or a black 1×1 where a layer has none. The shader
    // reads it unconditionally and multiplies by the amount, which is 0 when
    // there are no particles — so the blank costs a sample and nothing else.
    const parts = (i: number) => fields[i]?.particles ?? this.blank;
    // The air field, or a black 1×1 where a layer carries no bubbles. Read
    // unconditionally and multiplied by the strength, which is 0 with none.
    const air = (i: number) => fields[i]?.air ?? this.blank;
    // The front plate's physics, packed (packView), or zeros before a step has run.
    const view = (i: number) => fields[i]?.view ?? this.blankU;
    // The soap film's thickness, or in its slot the foam's surface (plateFoam.ts): never both.
    const soap = fields[0]?.soapFilm?.h ?? this.foam.buf ?? null;
    if (soap && !this.soapLut) {
      const lut = soapFilmLut();
      this.soapLut = this.disposer.track(this.device.createBuffer({ label: 'soap film colour', size: lut.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      this.device.queue.writeBuffer(this.soapLut, 0, lut);
    }
    const colorAttachments: GPURenderPassColorAttachment[] = [
      { view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } },
    ];
    if (auxView) {
      colorAttachments.push({ view: auxView, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.5, g: 0.5, b: 0, a: 0 } });
    }
    if (shareView) colorAttachments.push({ view: shareView, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } });
    const pass = encoder.beginRenderPass({
      label: 'plate',
      colorAttachments,
      // The frame's own timing goes on the pass that draws it, not on the
      // clear that used to stand in for it.
      timestampWrites: timestamps,
    });
    pass.setPipeline(display);
    const rings = this.beads.list;
    const hasOil = !!this.oilBuf && fields.some((f) => !!f.oilDye && !!f.mix && f.oilDye.width === f.dye.width && f.mix.width === f.dye.width);
    pass.setBindGroup(0, groupOf(this.device, display, [
      uniforms, this.sampler,
      one.dye, two.dye, one.derived, two.derived, one.vel, two.vel,
      grain(0), grain(1),
      this.source('film'), this.source('mark'), this.source('beads'),
      parts(0), parts(1), air(0), air(1), view(0),
      soap ?? this.blankStore, (soap && this.soapLut) || this.blankSoapLut,
      // The lead plate's bubbles as its air was stamped (38h-15); per-pixel oil dye (47z-1b) in slot 21.
      // With the bubbles' landed light laid inside it when the lens is off the liquid (38h-16ap).
      this.bubbleCaustic.lit ?? fields[0].airGeo?.data ?? this.blankList, hasOil ? this.oilBuf! : this.blankStore,
      // The beads' list the mask was drawn from (rings and drops, with walls behind the tile entries), read at the screen's resolution (38h-17, 38r-2c).
      rings?.args ?? this.blankBeadArgs, rings?.beads ?? this.blankBeads, rings?.tiles ?? this.blankList,
      // The shaken dish's standing waves' caustic light (48f, 48f-11), the front plate's alone.
      this.faradayCaustic.buf ?? this.blankStore,
      // The water's glow (48c), the lead plate's alone; a 4-float stand-in while it is off.
      fields[0].glow?.light ?? this.blankStore,
      // The lamp's light traced to the wall (PLAN 31s-2), a 4-float stand-in while none is.
      // Or, under Physical light, each layer's surface in its place (PLAN 52-4, wgsl/plateSurface.ts says why).
      this.surfaceBuf ?? this.causticLight ?? this.blankStore,
      // The lumia's light, dark while its row is down.
      this.lumiaGrid.grid,
    ]));
    pass.draw(6);
    pass.end();
    return true;
  }

  /**
   * The display under a pass that finishes the picture (the focus pass,
   * whole 9.5 ms a frame on the Air and lean 4.2; the lens pass): lean where
   * the canvas's lean mask covers the draw, else whole; while the app builds
   * them behind the show, whichever is built, or null (the plate then draws
   * without the pass). Named in `lastDisplay` like the canvas's, so `npm run
   * leandisplay` reads the display that drew: before 19ak-26b the lens pass's
   * draw left the name of the draw before it there.
   */
  private sceneDisplayFor(bytes: ArrayBuffer, nameOf: (mask?: number) => string, format: GPUTextureFormat, share: boolean, spec = false): GPURenderPipeline | null {
    const lean = leans.get(this.device);
    const wide = lean ? widerLean(this.device, lean, displayNeeds(bytes)) : null;
    if (wide !== null) {
      // Built here if it is not: nothing prepares a widened display, and the whole one this would fall to cannot be drawn.
      const name = nameOf(wide);
      const pipe = this.pipelines.renderPipeline(name, displayRecipe(this.device, format, true, true, wide, share, spec));
      if (pipe) lastDisplay = name;
      return pipe;
    }
    const behind = this.pipelines.isBehind || lean?.mode === 'behind';
    const get = (mask: number) => {
      const name = nameOf(mask);
      const pipe = behind && !this.pipelines.hasRender(name, mask === WHOLE_DISPLAY) ? null
        : this.pipelines.renderPipeline(name, displayRecipe(this.device, format, true, true, mask, share, spec));
      if (pipe) lastDisplay = name;
      return pipe;
    };
    const fits = !!lean && lean.mask !== WHOLE_DISPLAY && (lean.mode === 'forced' || leanCovers(lean.mask, displayNeeds(bytes)));
    return (fits ? get(lean!.mask) : null) ?? get(WHOLE_DISPLAY);
  }

  /**
   * Which display draws this one (`displayLean.ts`): the lean one while it
   * draws this draw's uniforms exactly, else the whole one. In `behind` mode
   * only a prepared lean variant is chosen; while the whole one builds behind
   * the show the lean one goes on (an effect past the opening shows a few
   * seconds late, not a compile on the frame), and the whole one is asked for
   * so `npm run startup` sees a look reach past it.
   */
  private displayNameFor(bytes: ArrayBuffer, toTexture: boolean, format: GPUTextureFormat, aux: boolean): { name: string; recipe: RenderRecipe } {
    const lean = leans.get(this.device);
    const wholeName = displayName(format, toTexture, aux);
    if (!lean) return { name: wholeName, recipe: displayRecipe(this.device, format, toTexture, aux) };
    const wide = widerLean(this.device, lean, displayNeeds(bytes));
    if (wide !== null) return { name: displayName(format, toTexture, aux, wide), recipe: displayRecipe(this.device, format, toTexture, aux, wide) };
    const leanName = displayName(format, toTexture, aux, lean.mask);
    if (lean.mode === 'behind') {
      const hasLean = lean.mask !== WHOLE_DISPLAY && this.pipelines.hasRender(leanName);
      if (hasLean && (leanCovers(lean.mask, displayNeeds(bytes)) || !this.pipelines.hasRender(wholeName, true))) {
        return { name: leanName, recipe: displayRecipe(this.device, format, toTexture, aux, lean.mask) };
      }
      return { name: wholeName, recipe: displayRecipe(this.device, format, toTexture, aux) };
    }
    if (lean.mode === 'forced' || (lean.mask !== WHOLE_DISPLAY && leanCovers(lean.mask, displayNeeds(bytes)))) {
      return { name: leanName, recipe: displayRecipe(this.device, format, toTexture, aux, lean.mask) };
    }
    return { name: wholeName, recipe: displayRecipe(this.device, format, toTexture, aux) };
  }

  /**
   * The display the projector lens's pass reads from (gpu/projectorLens.ts,
   * PLAN 14r-13), or null when the lens must wait: the plate then draws
   * through Classic, as it does while the lens's own pass is not there.
   *
   * The owner reported that changing the lens "blanks the projector maybe,
   * and then takes a while for it to come back". The head of the frame asked
   * only whether the lens's own pass was built (`ready`), and took for
   * granted the display that draws into the lens's half-float picture. Two
   * things followed, both measured in the lab on software WebGPU (`npm run
   * lenspick`). With that display's build refused, `display()` drew nothing,
   * its false went unread and the lens ran over an empty picture: a black
   * frame, mean 0.00, where Classic drew a lit one (the Prism is the lens
   * the lab draws; the branch is one for every projector lens).
   * And with the lens picked while the app still builds shaders behind the
   * show, its pass built and this display not, the display was compiled on
   * the frame: 6.8 to 7.6 s with no new picture. Now the lens is on only
   * when both are there: after the guard the same two frames are Classic's,
   * lit, with nothing built on them.
   *
   * It is asked here, at the head, and not where the lens draws, because by
   * then the uniforms are written unfinished for the lens to finish
   * (`finishInMain`, `lensFinish`): a fall back to Classic that late would
   * draw a frame nothing finishes. Named for the plain branch (the camera's
   * aux and no other), which is also where a frame lands when the glint or
   * the focus pass finds its own display missing. Once the show is prepared
   * a missing display is built on the frame as it always was: after a
   * prepare that timed out nothing else would build it.
   */
  private projSceneFor(): GPURenderPipeline | null {
    const { name, recipe } = this.displayNameFor(this.pack.bytes, true, PROJECTOR_LENS_FORMAT, this.pack.scalar('cameraOn') > 0.5);
    if (this.pipelines.isBehind && !this.pipelines.hasRender(name)) return null;
    const pipe = this.pipelines.renderPipeline(name, recipe);
    if (pipe) lastDisplay = name;
    return pipe;
  }

  private displayFor(bytes: ArrayBuffer, toTexture: boolean, format: GPUTextureFormat, aux: boolean): GPURenderPipeline | null {
    const { name, recipe } = this.displayNameFor(bytes, toTexture, format, aux);
    lastDisplay = name;
    return this.pipelines.renderPipeline(name, recipe);
  }

  dispose(): void {
    this.releaseStagedLayers();
    this.disposer.dispose();
    this.sources.clear();
    this.layers = [];
    this.packedState = [];
    this.keptFrame = null;
    this.keptState = null;
    this.keptSize = [0, 0];
    this.keptFormat = null;
    this.keptMissStreak = 0;
  }
}
