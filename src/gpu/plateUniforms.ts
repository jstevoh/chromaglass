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

import { hexToRgb } from '../constants';
import type { VisualizerSettings } from '../types';
import type { UniformPack } from './uniforms';
import type { GpuStepParams } from './solverTypes';
import type { CloseupWindow } from './closeupWindow';
import { MAGNET_RADIUS } from './wgsl/magnetDisc';
import { mixBlendIndex } from '../lib/mixer';
import { LAMP_WARMTH_MAX, lampTint } from '../lib/lampKelvin';
import { nightGain } from '../lib/nightLamp';
import { bankHasTwo, projectorGains } from '../lib/projectorBank';
import { focusDraws, rackedDz, signedRackDz } from '../lib/projectorFocus';
import { wallDz } from './caustic';
import { bubbleNa, bubbleThrow } from '../lib/bubbleGlow';
import { bubbleWet } from '../lib/bubbleTint';
import { PROJECTOR_DEFOCUS_METRES } from './wgsl/caustic';
import {
  lensToPlateUniforms,
  resolveLensSpec,
  type LensSpec,
  type LensTypeId,
  type PlateLensInput,
  type PlateLensUniforms,
  type ProjectorLensDials,
} from '../lib/lens';
import { backBoxPx, backDz, backRingOn } from '../lib/backDepth';
import { closeupLensUniforms, closeupStop } from '../lib/closeupLens';
import { SOAP } from '../lib/filmTable';
import { soapLampGains } from '../lib/soapLamp';
import { FARADAY_GAIN_MAX } from '../lib/faraday';
import {
  clamp01,
  filmZoomOf,
  fillFilmGeom,
  fillPlateAudioAndParticlesPart,
  fillPlateBubblesAndMacroPart,
  fillPlateCloseupAndFinishPart,
  fillPlateFilmPart,
  fillPlateGlintPart,
  fillPlateHarmonyPart,
  fillPlateLampRigPart,
  fillPlateMixerPart,
  fillPlateMoirePart,
  fillPlatePolarPart,
  fillPlateStagePart,
  plateBase,
  clamp,
} from './plateUniformsParts';
import { PLATE_LAYOUT } from './wgsl/plateFields';

/** The grid the look was tuned on: `GRID_SIZE` in sim/constants.ts. */
export const LOGICAL_GRID = 192;
export { filmZoomOf };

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
  /** The show's own seconds, which Speed does not touch: what a motor beside the plate turns by. `time` where a caller has none. */
  seconds?: number;
  /** The lumia's own seconds: the show's, run ahead or held back by Lumia Speed (lib/stageClocks.ts `turnLumia`). `seconds` where a caller has none. */
  lumiaSeconds?: number;
  /** Where the macro camera is parked, in fluid UV, and how far in it is. */
  shot: { cx: number; cy: number; zoom: number };
  /** How far into the macro closeup: 0 at the plate, 1 once it is in. */
  macroAmount: number;
  isDarkBlend: boolean;
  /** Plate-uv per unit of `cellClock` per unit of velocity, for advecting procedural detail. */
  flowRate: number;
  /** The lead plate's dye travel, wrapped (lib/detailFlow.ts): what the drawn cells ride. */
  cellClock: number;
  /** The top glass's lean on the pool (lib/coverLean.ts): the film's extra depth at the right and top rim, as a share of its rest depth. Absent, level. */
  leanX?: number;
  leanY?: number;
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
  /** The fires under the dish (lib/fireLamp.ts), as the show walks them; left out, one burning low by itself. */
  fires?: { at: ArrayLike<number>; light: ArrayLike<number> };
  /** The lamps round the dish and the drum's torches (lib/edgeLamp.ts); left out, the lamps where they are first set out. */
  edges?: { at: ArrayLike<number>; light: ArrayLike<number> };
  gelAngle: number;
  /** The upper moiré sheet's spin, in turns (lib/stageClocks.ts); 0 where nothing turns it. */
  moireTurn?: number;
  /** Cut Gels' clock, in moves (lib/stageClocks.ts); 0 where nothing runs it. */
  cutTurn?: number;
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
    /**
     * The dish at rest as the solver last laid it: the cover's mean gap (gap
     * units) and Plate Shape. The condenser is set for it (PLAN 19ak-74e).
     * Optional: the WebGL solver has no cover, and the plate reads the rest gap
     * and the setting's shape without it.
     */
    readonly restCover?: number;
    readonly restCurve?: number;
    /** Where the closeup looks, for the fine dye's next step (PLAN 47a-1, closeupWindow.ts). */
    setCloseupWindow?(w: CloseupWindow | null, amount: number, edge?: number): void;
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

/** The bank's gains, filled each frame (no per-frame array). */
const bankGains = new Float32Array(8);
const focusBox = new Float32Array(4);
const filmGeom = new Float64Array(4);
const plateLensOut: PlateLensUniforms = {
  projFocus: focusBox,
  pupilScale: [1, 1],
  lensStop: 4,
  cameraOn: 0,
};
const plateLensInput: PlateLensInput = {
  lens: undefined,
  focusSettings: undefined as unknown as VisualizerSettings,
  twoProjectors: false,
  longPx: 1024,
  zoom: 1,
  rack: undefined,
  lensStop: undefined,
  fNumber: undefined,
  cameraOn: false,
};

const B_PHASE_AMOUNT = plateBase('phaseAmount');
const B_PH_INDICATOR = plateBase('phIndicator');
const B_BZ_SHOW = plateBase('bzShow');
const B_LIES_SHOW = plateBase('liesShow');
const B_THICK_OPTICS = plateBase('thickOptics');
const B_SPECTRAL = plateBase('spectral');
const B_LAMP_GROUND = plateBase('lampGround');
const B_LENS_STOP = plateBase('lensStop');
const B_MACRO_DEPTH = plateBase('macroDepth');
const B_PROJ_A = plateBase('projA');
const B_PROJ_B = plateBase('projB');
const B_BACK_DZ = plateBase('backDz');
const B_WALL_DZ = plateBase('wallDz');
const B_WALL_DZ_B = plateBase('wallDzB');
const B_BUBBLE_THROW = plateBase('bubbleThrow');
const B_BUBBLE_NA = plateBase('bubbleNa');
const B_BUBBLE_WET = plateBase('bubbleWet');
const B_PROJ_FOCUS = plateBase('projFocus');
const B_PAPER_A = plateBase('paperA');
const B_PAPER_B = plateBase('paperB');
const B_FILM_DYE = plateBase('filmDye');
const B_THIN_FILM = plateBase('thinFilm');
const B_SOAP_FILM = plateBase('soapFilm');
const B_SOAP_COS_T = plateBase('soapCosT');
const B_SOAP_LAMP = plateBase('soapLamp');
const B_SOAP_IRIS = plateBase('soapIris');
const B_FARADAY = plateBase('faraday');
const B_GLOW = plateBase('glow');

function fillPlateProjectorAndFocus(
  pack: UniformPack,
  ctx: PlateContext,
  s: VisualizerSettings,
  view: PlateView,
  width: number,
  height: number,
  filmOn: number,
  filmRing: number,
  filmInFront: number,
): void {
  const { fluids } = ctx;
  const photo = s.renderStyle === 'photo';
  pack.set('photo', photo ? 1 : 0);
  pack.write1(B_PHASE_AMOUNT, clamp01(s.phaseAmount ?? 0));
  pack.write1(B_PH_INDICATOR, clamp01(s.phIndicator ?? 0));
  pack.write1(B_BZ_SHOW, clamp01(s.bzReaction ?? 0));
  pack.write1(B_LIES_SHOW, clamp01(s.liesegang ?? 0));
  pack.write1(B_THICK_OPTICS, clamp(Number.isFinite(s.thicknessOptics) ? s.thicknessOptics : 1, 1, 3));
  pack.write1(B_SPECTRAL, clamp01(s.spectralOptics ?? 0));
  const ground = Number.isFinite(s.lampGround) ? clamp01(s.lampGround as number) : 0;
  const fm = Number.isFinite(s.filmMix) ? clamp01(s.filmMix as number) : 0.7;
  const videoLamp = filmOn && (filmInFront || filmRing) ? fm : 0;
  const lampGround = !photo ? ground + (1 - ground) * videoLamp : 0;
  pack.write1(B_LAMP_GROUND, lampGround);
  const two = bankHasTwo(s, fluids.length, lampGround);
  const activeLens = ctx.cameraOn ? ctx.cameraLens : ctx.projectorLens;
  plateLensInput.lens = activeLens;
  plateLensInput.focusSettings = s;
  plateLensInput.twoProjectors = two;
  plateLensInput.longPx = width > height ? width : height;
  plateLensInput.zoom = view.shot.zoom;
  plateLensInput.rack = view.rack;
  plateLensInput.lensStop = s.lensStop;
  plateLensInput.fNumber = ctx.projectorLensDials?.fNumber;
  plateLensInput.cameraOn = ctx.cameraOn;
  const lensUniforms = lensToPlateUniforms(focusBox, plateLensInput, plateLensOut);
  pack.write1(B_LENS_STOP, lensUniforms.lensStop);
  pack.set('cameraOn', lensUniforms.cameraOn);
  projectorGains(bankGains, s, two, view.shutters, view.lamps);
  pack.write4(B_PROJ_A, bankGains[0], bankGains[1], bankGains[2], bankGains[3]);
  pack.write4(B_PROJ_B, bankGains[4], bankGains[5], bankGains[6], bankGains[7]);
  pack.write1(B_BACK_DZ, backDz(s.backDepth));
  // The plane each head's lens images, for the shadowgraph and the traced
  // caustics (PLAN 52-8, 51b-2): the look's Focus plus the head's own rack,
  // signed by the side it was racked to. Only where the focus pass runs
  // at all and the projector, not a camera, makes the picture: under the
  // lens pass or the tank's side view the head is drawn sharp, and a camera
  // is focused on the liquid. One head lights both layers unless there are
  // two, as projectorGains says.
  const racks = focusDraws(s) && !ctx.cameraOn;
  const shared = view.rack;
  const rackA = racks ? signedRackDz(s.projFocusA, s.projRack, shared ? shared[0] : 0) : 0;
  const rackB = !two ? rackA : racks ? signedRackDz(s.projFocusB, s.projRack, shared ? shared[1] : 0) : 0;
  const lookFocus = clamp01(s.projectorFocus ?? 0.5);
  const contrast = s.boundaryContrast ?? 0.35;
  const backRing = backRingOn(s, fluids.length, lampGround, two, mixBlendIndex(s.backBlend) === 0);
  pack.set('backRing', backRing ? 1 : 0);
  // The back plate's caustic plane is its head's rack alone. Under the ring
  // the plate also has a depth of its own (lib/backDepth.ts, PLAN 47b-11),
  // and 52-8d asked for the rack plus that depth here. It was built and
  // measured (2026-12-25): on Foam Light, 45 mm deep, the back foam's light
  // left the lens's law `npm run backfoam` holds (one plate plus the back's
  // light boxed by the lamp's bar: 0.029 became 0.316), because the focus
  // pass already spreads that light by the depth and the trace then spread
  // it again. So the depth stays the box's alone: 52-8d is parked there (the
  // plan log of 2026-12-25, 52-8c's entry) until the owner reopens it.
  // One plane for the front head, read once: the bubbles' lens is focused on the same plane the caustic is traced to, so
  // the two cannot part (and `npm run backfoam`, which holds this plane still to read the lens alone, holds it for both).
  const planeA = wallDz(lookFocus, contrast, rackA);
  pack.write1(B_WALL_DZ, planeA);
  pack.write1(B_WALL_DZ_B, wallDz(lookFocus, contrast, rackB));
  pack.write1(B_BUBBLE_THROW, bubbleThrow(s.bubbleGlow, planeA * PROJECTOR_DEFOCUS_METRES));
  pack.write1(B_BUBBLE_NA, bubbleNa(s.bubbleGlow));
  pack.write1(B_BUBBLE_WET, bubbleWet(s.bubbleTint));
  if (backRing) {
    const racking = view.rack && view.rack[0] > 0 ? rackedDz(s.projFocusA, s.projRack, view.rack[0]) : 0;
    backBoxPx(focusBox, s.projFocusA, s.backDepth, width > height ? width : height, view.shot.zoom, racking);
    focusBox[2] *= lensUniforms.pupilScale[0];
    focusBox[3] *= lensUniforms.pupilScale[1];
  }
  if (two && !(bankGains[4] + bankGains[5] + bankGains[6] > 0)) focusBox[2] = focusBox[3] = 0;
  pack.write4(B_PROJ_FOCUS, focusBox[0], focusBox[1], focusBox[2], focusBox[3]);
}

function fillPlateDyeAndFilmOptics(pack: UniformPack, s: VisualizerSettings): void {
  const pa = hexToRgb(s.paperA ?? '#1e5fb8');
  const pb = hexToRgb(s.paperB ?? '#f4c04a');
  pack.write3(B_PAPER_A, pa.r, pa.g, pa.b);
  pack.write3(B_PAPER_B, pb.r, pb.g, pb.b);
  const fd = hexToRgb(s.clearFilmDyeColor ?? '#ffd21a');
  pack.write4(B_FILM_DYE, fd.r, fd.g, fd.b, Number.isFinite(s.clearFilmDye) ? clamp01(s.clearFilmDye as number) : 0);
  pack.set('droplets', clamp01(s.microDroplets ?? 0));
  pack.write1(B_THIN_FILM, clamp01(s.thinFilm ?? 0));
  pack.set('filmPhysics', Number.isFinite(s.filmPhysics) ? clamp01(s.filmPhysics) : 0);
  pack.write1(B_SOAP_FILM, Number.isFinite(s.soapFilm) ? clamp01(s.soapFilm) : 0);
  const sinT = (SOAP.n0 / SOAP.n1) * Math.sin((clamp(s.soapFilmAngle || 0, 0, 80) * Math.PI) / 180);
  pack.write1(B_SOAP_COS_T, Math.sqrt(1 - sinT * sinT));
  const lamp = soapLampGains(s.soapFilmLamp);
  pack.write1(B_SOAP_LAMP, lamp.film);
  pack.write1(B_SOAP_IRIS, lamp.plate);
  const gain = Number.isFinite(s.faradayGain) ? clamp(s.faradayGain as number, 1, FARADAY_GAIN_MAX) : 1;
  pack.write1(B_FARADAY, (s.faradayHz ?? 0) > 0 ? gain : 0);
  pack.write1(B_GLOW, Number.isFinite(s.glow) ? clamp(s.glow as number, 0, 2) : 0);
}

const closeLens = new Float32Array(4);

/**
 * The closeup's lens (PLAN 38q-2, lib/closeupLens.ts): each layer's defocus
 * disc, from how far its dye sits off the plane the lens is focused on.
 *
 * It runs last, after the macro part has written `macroDepth`, because with a
 * physical lens in charge it writes that uniform again as 0. `macroDepth` is
 * read in one place in the shader, the old mask in `plate/layer0.ts` that goes
 * soft by the pixel's distance from the middle of the screen, and a frame
 * cannot have both that and the lens: the mask would soften the corners of a
 * sheet the lens holds sharp from corner to corner. The setting itself is not
 * dropped, it is read here instead, as how far the lens is opened
 * (`closeupStop`). With Classic, or at the plate, nothing below writes anything
 * but zeros and the mask is as it was.
 *
 * The stop is the explicit Lens f-number when there is one, the same dial the
 * projector lens and the camera pass read, which reaches here as
 * `projectorLensDials.fNumber`.
 */
function fillPlateCloseupLens(pack: UniformPack, ctx: PlateContext): void {
  const { view } = ctx;
  const s = view.settings;
  const on = closeupLensUniforms(closeLens, {
    lens: ctx.cameraLens,
    cameraOn: ctx.cameraOn,
    macroAmount: view.macroAmount,
    zoom: view.shot.zoom,
    depth: s.macroDepth,
    fNumber: ctx.projectorLensDials?.fNumber,
    focus: s.projectorFocus,
    backDzM: backDz(s.backDepth),
    grid: ctx.grid ?? ctx.fluids[0]?.gpu?.N ?? ctx.logicalGrid ?? LOGICAL_GRID,
  });
  pack.set('closeLens', closeLens[0], closeLens[1], closeLens[2], closeLens[3]);
  if (on) {
    pack.write1(B_MACRO_DEPTH, 0);
    // One lens for the dye and the glitter (PLAN 38q-2g): `closeupLensUniforms`
    // only returns true with the closeup in, the camera pass off and a non-legacy
    // camera lens picked, so `closeupStop` gives the exact stop the dye used.
    // At Depth 0 with no explicit f-number it answers 0 ("no blur asked for",
    // not an f-number), so leave `lensStop` as `fillPlateProjectorAndFocus`
    // wrote it rather than opening the glitter's lens wide to 0.
    const stop = closeupStop(resolveLensSpec(ctx.cameraLens), s.macroDepth, ctx.projectorLensDials?.fNumber);
    if (stop > 0) pack.write1(B_LENS_STOP, stop);
  }
}

/**
 * Fill `pack` from `ctx`. Every one of the layout's fields is written, in
 * focused sections (`plateUniformsParts.ts`) so V8 can optimize and inline each
 * whole without overflowing its bytecode budget.
 */
export function fillPlateUniforms(pack: UniformPack, ctx: PlateContext): void {
  if (pack.layout !== PLATE_LAYOUT) throw new Error('fillPlateUniforms requires PLATE_LAYOUT');
  const { view, width, height } = ctx;
  const s = view.settings;
  const logicalGrid = ctx.logicalGrid ?? LOGICAL_GRID;

  fillFilmGeom(filmGeom, s, view, width, height);
  fillPlateStagePart(pack, ctx);
  pack.set('glossiness', s.glossiness ?? 0);
  pack.set('boundaryContrast', s.boundaryContrast ?? 0.35);
  fillPlateGlintPart(pack, s);
  fillPlatePolarPart(pack, s, view.dimmerGain);
  // Up to LAMP_WARMTH_MAX (the halogen), not 1: the tint is the lamp's own colour, worked out here once, not in each pixel.
  const warmth = clamp(s.lampWarmth ?? 0, 0, LAMP_WARMTH_MAX);
  const tint = lampTint(warmth);
  pack.set('lampWarmth', warmth);
  pack.set('lampTintR', tint[0]);
  pack.set('lampTintG', tint[1]);
  pack.set('lampTintB', tint[2]);
  // And the glass over the lens, laid by the finish (lib/nightLamp.ts).
  const night = nightGain(s);
  pack.set('nightLamp', night[0], night[1], night[2]);

  const filmInFront = fillPlateMixerPart(pack, s, view, width, height);
  fillPlateLampRigPart(pack, s, view);
  fillPlateProjectorAndFocus(pack, ctx, s, view, width, height, filmGeom[0], filmGeom[1], filmInFront);
  fillPlateDyeAndFilmOptics(pack, s);
  fillPlateHarmonyPart(pack, s, view);
  fillPlateMoirePart(pack, s, view);
  pack.set('cells', clamp01(s.cells ?? 0));
  fillPlateFilmPart(pack, s, filmGeom);
  fillPlateBubblesAndMacroPart(pack, ctx, logicalGrid);
  pack.set('cellClock', view.cellClock);
  // The lean is the lead dish's; the back one lies turned from it by the difference of their angles (uvToFluid's turn).
  const leanX = view.leanX ?? 0, leanY = view.leanY ?? 0, turn = (view.rotations[0] ?? 0) - (view.rotations[1] ?? 0);
  pack.set('leanX', leanX);
  pack.set('leanY', leanY);
  pack.set('leanX1', leanX * Math.cos(turn) - leanY * Math.sin(turn));
  pack.set('leanY1', leanX * Math.sin(turn) + leanY * Math.cos(turn));
  fillPlateAudioAndParticlesPart(pack, s, view);
  fillPlateCloseupAndFinishPart(pack, ctx);
  fillPlateCloseupLens(pack, ctx);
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
