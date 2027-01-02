/**
 * The draw: one frame of the plate, from the fields the solver left to the
 * pixels on the wall (PLAN 50c-7, the frame's first stage out of the device's
 * start, and 50c-6c).
 *
 * Moved verbatim from `start.ts`, where it was the renderer's `drawFrame`, an
 * arrow written inside the object `startDevice` hands to `startWith`. It is
 * the part of the start that is not the start: everything above it in that
 * file runs once, when a device comes up, and this runs every frame the loop
 * draws, sixty or a hundred and twenty times a second. Left there it made
 * `start.ts` 45 KB, over the line where new code for a file goes in a module
 * beside it, and it kept the frame's most expensive stage inside the one
 * piece of the engine that is never on the frame's path. The frame is
 * moving into `frame/` a stage at a time (src/engine/README.md, "The order of
 * moves"); the draw is the stage already out of React, so it goes first, and
 * nothing in the component changes.
 *
 * What it does, in the order the old comment above the renderer gave it: the
 * three pictures the page hands across (the beads, the mark, the film)
 * uploaded on the frames they change, each fenced; the camera, the post
 * chain and the projector built the first frame they would do anything and
 * let go when they would not, each such frame scoped for running out of
 * memory; the plate's uniforms and each projector source's packed; the
 * painter set on the stage (and kept, so `grabFrame` photographs the
 * picture); the bubbles handed to the solver and their rims put back; the
 * frame submitted; then the pad's picture and the flash guard's luminance
 * read back a frame or two behind.
 *
 * The text changes, and only these: `drawFrame: (view, fluids) =>` became
 * `return (view, fluids) =>`, its closing `}),` became `});`, and the body
 * is four spaces further left. Everything it used from `startDevice` comes in
 * under its own name: the canvas, the stage `s` it was made on, the
 * compositor `plate` built just before it, `gpu` (whose passes it builds and
 * drops in place, so no getter or setter: `gpu.camera = …` is the same store
 * it was), and in `refs` the five component boxes it reads, the three
 * guards it calls and `c01`. None is copied or renamed.
 *
 * Frame-path cost: none new. `makeDraw` runs once per device, where the
 * arrow was written, so the closure is made once as it was; the frame calls
 * the arrow it returns through `gpu.renderer.drawFrame` exactly as before,
 * and its reads of `refs`' members are the destructured locals they were.
 */
import type { Box } from '../types';
import type { GpuState } from '../gpuState';
import type { Guards } from '../guards';
import type { WebGPUStage } from '../../gpu/stage';
import { WebGPUFluid } from '../../gpu/fluid';
import { type WebGPUPlate, pictureSize } from '../../gpu/plate';
import { logoPicture } from '../../lib/logoMelt';
import { fillPlateUniforms, type PlateContext, type PlateView } from '../../gpu/plateUniforms';
import { WebGPUCamera, fillCameraUniforms } from '../../gpu/camera';
import { WebGPUOutput, fillOutputUniforms } from '../../gpu/output';
import { WebGPUFrameProbe } from '../../gpu/probe';
import { WebGPUPadGrab } from '../../gpu/padGrab';
import { WebGPUPostChain, stockOf } from '../../gpu/post';
import { loopOn } from '../../gpu/videoLoop';
import { corded, SIGNAL_AMOUNTS, signalOn } from '../../gpu/videoSignal';
import { grabPadPicture, padPictureWanted } from '../../lib/padPicture';
import { grabNdiFrame, ndiWanted, NDI_GPU_IN_FLIGHT } from '../../lib/ndiOut';
import { liveFrameSize, liveFrameWanted } from '../../lib/liveFrame';
import { frameCopiesWanted } from '../../lib/frameTaps';
import { copyHeld } from '../../lib/copies/frameCopies';
import { tvFeedWanted } from '../../lib/tvFeed';
import { screenDirect, sdrHeld } from '../../lib/screenRange';
import { cameraNeedsChain, lightAmount, physicalLight, sceneFormat } from '../../lib/lightModel';
import { outputIsIdentity, sourcesAskedFor, type SurfaceSource } from '../../lib/outputConfig';
import { sourceSettings } from '../../lib/plateSources';
import { type BubbleField } from '../../lib/bubbles';
import { syncBubblesGpu } from '../../sim/speciesPoll';
import { cameraLensIdAt, lensChromaticArg, lensFNumberArg, projectorDialsInto, projectorLensIdAt } from '../../lib/lensUi';
import type { ProjectorLensDials } from '../../lib/lens';
import { decodeOwnLens, ownLensSpecFor } from '../../lib/lensFile';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import type { FilmFrame, HostPicture, PlateRenderer } from '../../sim/frameTypes';
import type { VisualizerSettings } from '../../types';

/*
  The projector lens's dials (PLAN 31f-4b), filled in place each frame
  (lib/lensUi.ts projectorDialsInto): the draw runs sixty times a second and
  a fresh object a frame is garbage the collector has to find mid-show.
*/
const PROJECTOR_DIALS: ProjectorLensDials = {};
import { raysFrame } from './rays';
import { nightDim } from '../../lib/nightLamp';
import { filmFrameIsNew } from '../workerPictures';
import { rayView } from '../../lib/rays';
import { ringList, ringSegments } from './stepRings';
import { shutterFrame } from './shutter';
import { gelsOn } from '../../lib/cutGels';
import { slitOn } from '../../lib/slitScan';
import { liveCartridgeActive, readLiveCartridgeState, registerBuiltInCartridges, CARTRIDGE_MAX_PARAMS } from '../../lib/cartridgeBridge';
import { physicsLensOn } from '../../lib/physicsLens';
import { livingMatterOn } from '../../lib/livingMatter';
import { opticsFxOn, falloffModeOf } from '../../lib/opticFX';
import { pourMapActive, readPourMapState } from '../../lib/pourMapBridge';
import { BUILT_IN_LENSES, builtInLensKind, type CartridgeFrameInput } from '../../gpu/cartridgePass';
import type { LivingMatterFrameInput } from '../../gpu/livingMatterPass';
import type { OpticsFrameInput } from '../../gpu/opticsPass';
import type { PourMapFrameInput } from '../../gpu/pourMapPass';
import { BUILTIN_PHYSICS_CARTRIDGES } from '../../gpu/wgsl/physicsCartridges';
import { REBUILT_LENSES } from '../../gpu/wgsl/lenses';
import { PALETTE_RGB } from '../../constants';

registerBuiltInCartridges(BUILTIN_PHYSICS_CARTRIDGES);

const LENS_PARAMS_SCRATCH = new Float32Array(CARTRIDGE_MAX_PARAMS);
const LENS_PALETTE_SCRATCH = new Float32Array(9);
const POUR_MAP_FRAME: PourMapFrameInput = {
  resX: 1, resY: 1, camCenterX: 0.5, camCenterY: 0.5, camZoom: 1, rotation0: 0,
  kaleido: 0, kaleidoPhase: 0, kaleidoZoom: 1, cellClock: 0, flowRate: 0, seconds: 0, physical: false,
};

// Temporal envelope smoother for physics cartridges: prevents 1-frame raw beatSway / brightness
// jumps and beatPhase wrap discontinuities from strobing phase-sensitive optical shaders.
const CARTRIDGE_SMOOTH = {
  lastTime: -1,
  lastBeat: 0,
  unwrappedBeat: 0,
  bass: 0,
  mid: 0,
  treble: 0,
  level: 0,
  hit: 0,
  detail: 0.5,
  initialized: false,
};

function smoothEnv(prev: number, target: number, dt: number, attackS: number, releaseS: number): number {
  const tau = target > prev ? attackS : releaseS;
  const k = 1 - Math.exp(-dt / Math.max(0.005, tau));
  return prev + (target - prev) * k;
}

function writeHexPalette(hexes: readonly [string, string, string], out: Float32Array): void {
  for (let i = 0; i < 3; i++) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hexes[i]);
    const n = m ? parseInt(m[1], 16) : 0xf59e0b;
    out[i * 3] = ((n >> 16) & 255) / 255;
    out[i * 3 + 1] = ((n >> 8) & 255) / 255;
    out[i * 3 + 2] = (n & 255) / 255;
  }
}

function writeHarmonyPalette(harmony: readonly number[] | undefined, fallback: readonly [string, string, string], out: Float32Array): void {
  if (!harmony || harmony.length < 3) {
    writeHexPalette(fallback, out);
    return;
  }
  for (let i = 0; i < 3; i++) {
    const idx = harmony[i];
    const c = PALETTE_RGB[idx];
    if (!c) {
      writeHexPalette(fallback, out);
      return;
    }
    out[i * 3] = c.r;
    out[i * 3 + 1] = c.g;
    out[i * 3 + 2] = c.b;
  }
}

/** Whether the lens shader built last is one rebuilt on the plate's surface (PLAN 34a-22): the plate writes that surface until another is built. */
const LENS_DRAWN = { rebuilt: false };
/** Built-in lens index for Fractal Tunnel, the one lens that covers the plate without reading it (PLAN 34a-rev-6). */
const TUNNEL_LENS_KIND = 10;

const CARTRIDGE_FRAME: CartridgeFrameInput = {
  revision: 0,
  id: '',
  wgsl: '',
  usesFeedback: false,
  time: 0,
  frame: 0,
  bpm: 120,
  beatPhase: 0,
  barPhase: 0,
  onset: 0,
  energy: 0,
  bass: 0,
  mid: 0,
  treble: 0,
  level: 0,
  hit: 0,
  gain: 1,
  speed: 1,
  lamp: 1,
  night: 0,
  mix: 1,
  physical: false,
  paletteRgb: readLiveCartridgeState().paletteRgb,
  params: readLiveCartridgeState().params,
  audioPixels: readLiveCartridgeState().audioPixels,
  audioRevision: 0,
};

const LIVING_FRAME: LivingMatterFrameInput = {
  time: 0,
  dt: 1 / 60,
  particleTracers: 0,
  tracerShimmer: 0.5,
  physarum: 0,
  physarumSense: 0.5,
  dlaGrowth: 0,
  dlaBranching: 0.5,
  audioBass: 0,
  audioLevel: 0,
  falloffMode: 0,
  falloffRadius: 0.55,
  falloffSoftness: 0.35,
  physical: false,
};

const OPTICS_FRAME: OpticsFrameInput = {
  time: 0,
  wavePhase: 0,
  ssfrDroplets: 0,
  ssfrGloss: 0.65,
  photonCaustics: 0,
  causticDispersion: 0.45,
  subsurfaceGlow: 0,
  falloffMode: 0,
  falloffRadius: 0.55,
  falloffSoftness: 0.35,
  audioBass: 0,
  audioLevel: 0,
  physical: false,
};

type SourceKind = Exclude<SurfaceSource, 'wall'>;
const EMPTY_SOURCES: SourceKind[] = [];

/** What the draw reads and calls from the component and the effect, each under its own name there. */
export interface DrawRefs {
  fluidsRef: Box<FluidSimulation[]>;
  bubblesRef: Box<BubbleField>;
  isActiveRef: Box<boolean>;
  drainFrameRef: Box<number>;
  isDraftRef: Box<boolean>;
  upload: Guards['upload'];
  scopedFrame: Guards['scopedFrame'];
  scopeNext: Guards['scopeNext'];
  /** The component's clamp to [0, 1]. */
  c01: (v: number) => number;
}

/**
 * The renderer's `drawFrame` for one device: made once when the device comes
 * up, called every frame. Returns the flash probe's tiles, or null.
 */
export function makeDraw(
  canvas: HTMLCanvasElement,
  s: WebGPUStage,
  plate: WebGPUPlate,
  gpu: GpuState,
  refs: DrawRefs,
): PlateRenderer['drawFrame'] {
  const { fluidsRef, bubblesRef, isActiveRef, drainFrameRef, isDraftRef, upload, scopedFrame, scopeNext, c01 } = refs;
  const fieldsScratch: NonNullable<WebGPUFluid['fields']>[] = [];
  const liveScratch: NonNullable<WebGPUFluid['fields']>[] = [];
  const sourcesScratch: SourceKind[] = [];
  const markRectScratch: number[] = [0, 0, 0, 0];
  const nightLampScratch: number[] = [1, 1, 1];
  /**
   * The worker's film frame this plate last copied up (PLAN 50d-5e-2). The
   * frame, not its picture: the Mac app's surfaces come round again (its
   * decoder fills a few in turn, 13-native-6b-3), so the same surface is a
   * new frame each time it is named, and each naming is a new frame here.
   */
  // The film box and its count last copied up: the box is refilled for each frame (`FilmFrame.n`).
  let filmUp: FilmFrame | null = null, filmUpN = 0;
  const readSpecks = () => plate.glint.readSatellites();
  const splatTiming = (label: string) => gpu.stage?.profiler.renderPass(label);
  // The same for the chain's new effects (the pour map, the lens, Living Matter, the optics), which begin compute passes as well as render ones: made once here, so handing it on each frame makes nothing (gpu/kit.ts `PassTiming` says why they are timed).
  const postTiming = (label: string) => gpu.stage?.profiler.pass(label);
  const markGradeScratch: number[] = [1, 1, 1, 1];
  const sourceScratch: Record<SourceKind, { settings: VisualizerSettings | null; view: PlateView | null; ctx: PlateContext | null }> = {
    front: { settings: null, view: null, ctx: null },
    back: { settings: null, view: null, ctx: null },
    film: { settings: null, view: null, ctx: null },
  };
  return (view, fluids) => scopedFrame(s.device, () => {
    const t0 = performance.now();
    // Every layer whose solver is the WebGPU one. A field still on
    // the CPU has nothing for the compositor to sample, so it sits
    // this frame out rather than drawing a stale plate.
    fieldsScratch.length = 0;
    for (const f of fluids) {
      if (f.gpu instanceof WebGPUFluid) fieldsScratch.push(f.gpu.fields);
    }
    const fields = fieldsScratch;
    if (fields.length && gpu.stage) {
      // The three pictures the page hands over, on the frames they
      // change: the beads when they moved, the mark on the
      // frame it arrives, and the film's frame every frame it plays.
      // The uniforms are told about each of them in `plateUniforms`,
      // under the same conditions, or the shader would be drawing a
      // picture it had not been given.
      //
      // Each upload is fenced. `copyExternalImageToTexture` throws on
      // a picture it cannot take — a video whose camera track ended, a
      // frame the size of which changed between measuring and copying,
      // a cross-origin image — and a throw here used to end the loop.
      // A picture that will not upload is left out of this frame.
      if (view.beadMask) upload('beads', () => plate.setBeads(view.beadMask!));
      const mk = view.mark;
      if (!mk) { plate.setSource('mark', null); gpu.chain?.setMark(null, 0, 0); }
      else if (mk.dirty) {
        // Clean whatever happens: a mark that will not upload once will
        // not upload the next sixty times either.
        mk.dirty = false;
        upload('mark', () => {
          const pic = logoPicture(mk);
        plate.setSource('mark', pic);
          // The chain's finish lays the mark over the frame when it is
          // the one finishing, so it needs the picture as well.
          const [mw, mh] = pic ? pictureSize(pic) : [0, 0];
          gpu.chain?.setMark(pic, mw, mh);
        });
      }
      const film = view.film;
      if (film.kind !== 'none' && film.video && film.video.readyState >= 2 && film.video.videoWidth > 0) {
        upload('film', () => plate.setSource('film', film.video!));
      } else if (film.kind !== 'none' && film.frame && filmFrameIsNew(film.frame, filmUp, filmUpN)) {
        /*
          A worker's film (PLAN 50d-5e-2): each frame the page sent, copied up
          once into this plate; the texture holds it until the next. Once per
          plate, not once: a device rebuilt makes a new plate (and this draw)
          with no film texture, and a paused film sends no new frame.
        */
        const f = film.frame;
        f.fresh = false;
        filmUp = f;
        filmUpN = f.n;
        const pic = f.picture;
        // Not `instanceof ImageBitmap`: the helper's Node has no such class.
        if ((pic as HostPicture).kind !== 'host') upload('film', () => plate.setSource('film', pic as ImageBitmap));
        else {
          // A surface the Mac app filled, opened on this plate's device and
          // drawn across on the GPU (13-native-6b-3, `workerPictures.ts`).
          const host = pic as HostPicture, tex = host.open(s.device);
          if (tex) upload('film', () => host.drew(plate.setSourceTexture('film', tex)));
        }
      }
      // Two passes when the camera is on: the plate is
      // drawn into a texture and the camera looks at it, because
      // refraction, depth of field, bloom and the sensor's roll-off
      // all need the finished picture to sample from. Built the first
      // frame it would do anything and dropped when it would not, so
      // a show without a camera never pays for the second target.
      const camAmt = c01(view.settings.camera ?? 0);
      const physical = physicalLight(view.settings), light = physical ? lightAmount(view.settings) : 0;
      if (camAmt > 0.001 && !gpu.camera) { gpu.camera = new WebGPUCamera(s.device, s.format); scopeNext(2); }
      else if (camAmt <= 0.001 && gpu.camera) { gpu.camera.dispose(); gpu.camera = null; }
      const cam = gpu.camera;

      // The post chain, when an effect is on. None exist yet; the
      // harness's test effect is what runs (docs/filters-plan.md,
      // F0). Off, none of it is built and the plate finishes the
      // frame itself, exactly as before there was a chain.
      const postTest = view.postTest;
      // A look asking for film stock is what builds the chain, the same
      // as the harness's test effect is (F1).
      const wantStock = (view.settings.stock ?? 0) > 0.001;
      const wantLoop = loopOn(view.settings) || signalOn(view.settings) || corded(view.settings, ['feedback', ...SIGNAL_AMOUNTS]);
      // On Physical the camera hands on light, which the chain's finish turns into a picture (52-2).
      // So do gels on the glass, laid over the plate inside the chain (gpu/gelPass.ts says why, PLAN 59-20), and the slit-scan camera.
      const wantLiveCartridge = liveCartridgeActive();
      const wantPhysicsLens = !wantLiveCartridge && physicsLensOn(view.settings);
      const wantCartridge = wantLiveCartridge || wantPhysicsLens;
      const wantLiving = livingMatterOn(view.settings);
      const wantOptics = opticsFxOn(view.settings);
      const wantPourMap = pourMapActive();
      const wantPost = view.postForce || wantPourMap || wantCartridge || wantLiving || wantOptics || gelsOn(view.settings) || slitOn(view.settings) || (postTest?.mode ?? 0) > 0 || wantStock || wantLoop || cameraNeedsChain(physical, camAmt);
      if (wantPost && !gpu.chain) {
        gpu.chain = new WebGPUPostChain(s.device, s.format);
        scopeNext(2);
        // A mark that arrived before the chain did: it is uploaded on
        // the frame it arrives and never again, so a chain built
        // later would finish every frame without it.
        const pic = view.mark && logoPicture(view.mark);
        if (pic) {
          const [mw, mh] = pictureSize(pic);
          gpu.chain.setMark(pic, mw, mh);
        }
      } else if (!wantPost && gpu.chain) { gpu.chain.dispose(); gpu.chain = null; }
      const post = gpu.chain;
      if (post) post.light = light;

      // The projector, last: flip, corner pin, blanking and grade (or
      // the Mixer stack stream's square pass while one is on air).
      const stackSize = isDraftRef.current ? null : liveFrameSize('stack');
      const wantOut = !outputIsIdentity(view.outputCfg) || !!stackSize;
      if (wantOut && !gpu.projector) { gpu.projector = new WebGPUOutput(s.device, s.format); scopeNext(2); }
      else if (!wantOut && gpu.projector) { gpu.projector.dispose(); gpu.projector = null; }
      const out = gpu.projector;
      /*
        An own Lens Type (Pro, PLAN 31f-5, lib/lensFile.ts) takes the whole
        Lens Type's place: its own glass on the pass it acts on and the
        untouched Classic on the other, as a built-in of that family would.
        The decode keeps the last string's lens and spec, so a steady show
        parses nothing here and the plate and camera get the same object.
      */
      const ownLens = decodeOwnLens(view.settings.lensOwn);
      const ownSpec = ownLensSpecFor(view.settings.lensOwn);
      const ownOn: 'projector' | 'camera' | '' = ownLens && ownSpec ? ownLens.actsOn : '';
      const quads = out ? fillOutputUniforms(out.pack, view.outputCfg, canvas.width, canvas.height) : 0;
      // The screen this frame is finished for (PLAN 52-3): an HDR screen's
      // range only when the finish goes straight into its canvas and nothing
      // is copying the picture; the stage reconfigures on the frame that changes.
      s.screenFor(screenDirect(!!out, !!cam, !!post, isDraftRef.current, frameCopiesWanted()));
      gpu.screenMask = !s.screen.hdr || s.hdrNow ? 0 : (
        (out ? (stackSize ? 1 : 2) : 0) |
        (cam && !post ? 4 : 0) |
        (isDraftRef.current ? 8 : 0) |
        (liveFrameWanted('plate') ? 16 : 0) |
        (tvFeedWanted() || copyHeld('tv') ? 32 : 0) |
        (ndiWanted() || copyHeld('ndi') ? 64 : 0) |
        (sdrHeld() ? 128 : 0)
      );
      fillPlateUniforms(plate.pack, {
        view, fluids,
        width: canvas.width, height: canvas.height,
        derived: true,
        grid: fields[0].dye.width,
        // The plate leaves the grain to the camera when it is on, and
        // still dithers into its 8-bit texture, or a dark ramp bands
        // before the camera ever sees it. (On an HDR screen that texture
        // is the stage's half float, PLAN 52-3e.)
        cameraOn: !!cam,
        // With a chain, the finish happens at the end of it instead.
        postChain: !!post,
        cameraLens: ownOn === 'camera' ? ownSpec! : ownOn ? 'classic' : cameraLensIdAt(view.settings.lensType),
        projectorLens: ownOn === 'projector' ? ownSpec! : ownOn ? 'classic' : projectorLensIdAt(view.settings.lensType),
        projectorLensDials: projectorDialsInto(PROJECTOR_DIALS, view.settings),
      });
      plate.pack.set('screenTop', s.screenTop).set('screenGamut', s.screenGamut);
      /*
        A projector's own source (PLAN.md §16b): the front plate alone,
        the back plate alone or the film alone, for each one an enabled
        surface asks for, and nothing at all when every surface shows
        the wall. Each is filled from the frame's settings with the
        other rows at nothing (lib/plateSources.ts), with no camera and
        no chain, so its display pass does its own finish: the dimmer,
        the flash guard's gain and the logo, as the wall has them.
      */
      const sourcesNow = out ? sourcesAskedFor(view.outputCfg, sourcesScratch) : EMPTY_SOURCES;
      // A source picked mid-show allocates two canvas-sized textures on
      // its first frame (the output's and the plate's second target):
      // scope that frame, as a new projector's is, so running out of
      // memory there steps the governor down rather than blacking every
      // projector with a bind group that fails each frame.
      const sourcesKey = sourcesNow.length === 0 ? '' : sourcesNow.length === 1 ? sourcesNow[0] : sourcesNow.join(' ');
      if (sourcesKey !== gpu.sourcesBefore) { if (sourcesNow.some(k => !gpu.sourcesBefore.split(' ').includes(k))) scopeNext(2); gpu.sourcesBefore = sourcesKey; }
      plate.keepSources(sourcesNow);
      out?.keepSources(sourcesNow);
      for (const kind of sourcesNow) {
        const sc = sourceScratch[kind];
        sc.settings = sourceSettings(kind, view.settings, sc.settings ?? ({} as VisualizerSettings));
        if (!sc.view) sc.view = { ...view, settings: sc.settings };
        else { Object.assign(sc.view, view); sc.view.settings = sc.settings; }
        if (!sc.ctx) {
          sc.ctx = {
            view: sc.view, fluids,
            width: canvas.width, height: canvas.height,
            derived: true, grid: fields[0].dye.width,
            cameraOn: false, postChain: false,
          };
        } else {
          sc.ctx.view = sc.view;
          sc.ctx.fluids = fluids;
          sc.ctx.width = canvas.width;
          sc.ctx.height = canvas.height;
          sc.ctx.grid = fields[0].dye.width;
        }
        fillPlateUniforms(plate.sourcePack(kind), sc.ctx);
      }
      // What the finish needs, taken from the uniforms the plate was
      // just given rather than worked out a second time here: the
      // dimmer with the flash guard folded in, and the mark's fader
      // and rectangle. One mapping, so the two cannot drift.
      const dimmerNow = plate.pack.scalar('dimmer');
      const markOnNow = plate.pack.scalar('markOn');
      if (post) {
        plate.pack.get('markRect', markRectScratch);
        plate.pack.get('nightLamp', nightLampScratch);
        plate.pack.get('markGrade', markGradeScratch);
      }
      const markBlendNow = plate.pack.scalar('markBlend');
      if (cam) {
        const lensType = ownOn ? 'classic' : cameraLensIdAt(view.settings.lensType);
        fillCameraUniforms(cam.pack, {
          time: view.time,
          amount: camAmt,
          refraction: view.settings.refraction ?? 0,
          // An own camera lens is never the legacy Classic, so Dispersion scales its colour as any modern type's.
          chromatic: lensChromaticArg(view.settings.chromaticAberration, view.settings.lensDispersion, ownOn === 'camera' ? 'standard' : lensType),
          focus: view.settings.focus ?? 0.5,
          aperture: view.settings.aperture ?? 0,
          bloom: view.settings.bloom ?? 0,
          light,
          lensType,
          lensSpec: ownOn === 'camera' ? ownSpec! : undefined,
          fNumber: lensFNumberArg(view.settings.lensFNumber),
          distortion: view.settings.lensDistortion ?? 1,
          zoom: view.shot.zoom,
          // Into the chain's half floats, nothing: its finish
          // dithers once, at the end.
          dither: post ? 0 : 1,
        }, canvas.width, canvas.height);
      }
      // The painter stays set, so `grabFrame` photographs the picture
      // rather than an empty pass.
      gpu.stage.paint = (encoder, target) => {
        const size = { width: canvas.width, height: canvas.height };
        /*
          The fields are read here rather than taken from the frame
          that set this painter, because the painter outlives that
          frame: `grabFrame` runs it again later, and by then a rung
          change may have disposed the solver those textures belonged
          to. A submit answers that with "Destroyed texture used in a
          submit" — which is what CI's show night found on the first
          run that had a machine slow enough to change rung while a
          harness was photographing the plate.
        */
        liveScratch.length = 0;
        for (const f of fluidsRef.current) {
          if (f.gpu instanceof WebGPUFluid) liveScratch.push(f.gpu.fields);
        }
        const live = liveScratch;
        /*
          Nothing to draw from: a rung change disposed the solver and
          the next one is not up yet. Say so rather than returning
          quietly — a painter that declines leaves the target exactly
          as it was acquired, and a harness photographing it then
          reads every channel zero and calls it a black plate. This is
          what made `npm run wall` fail about once in a few runs on a
          slow machine, on the one check whose whole job is to catch a
          black frame in front of a room.
        */
        if (!live.length) return false;
        // A rebuild may also have changed the grid the uniforms were
        // filled for; the shader samples by that number.
        if (live[0].dye.width !== fields[0].dye.width) {
          plate.pack.set('gridSize', live[0].dye.width);
          for (const kind of sourcesNow) plate.sourcePack(kind).set('gridSize', live[0].dye.width);
        }
        // Where each pass hands the frame on: the projector's texture
        // if there is one, else the canvas; the chain's picture if
        // there is one, else that; and the camera's scene if there is
        // one, else that. Read inside out, it is the chain in order.
        const screen = out ? out.sceneView(size.width, size.height) : target;
        const afterEffects = post ? post.sceneView(size.width, size.height) : screen;
        // Each pass is told whether it is writing a texture or the
        // canvas, because a picture handed on has to be stored the
        // way the next pass reads it (FLIP_Y, in `wgsl/plate.ts`).
        // And what each one is drawing into, since the chain's
        // picture is half float where the canvas and the projector's
        // texture are not.
        const stageFormat = s.format;
        const plateFormat = sceneFormat(physical, !!cam, stageFormat, post?.pictureFormat);
        /*
          The particles are drawn here, once, rather than in the solver
          step that moves them (H1).

          Several steps happen per frame and only the last is seen, so
          splatting per step would draw the whole population over again
          for each one and pay for it every time. This is also the last
          moment before the compositor samples the target, which is
          what makes one splat enough.
        */
        for (const f of fluidsRef.current) {
          if (f.gpu instanceof WebGPUFluid) {
            f.gpu.splatParticles(encoder, splatTiming);
          }
        }
        const plateTarget = cam ? cam.sceneView(size.width, size.height, plateFormat) : afterEffects;
        // A rebuilt Physics Lens lights the liquid's real surface, so the plate writes it this frame whatever the light model (PLAN 34a-22).
        // It stays while a rebuilt lens's shader is still the one drawn: the lens picked after it takes a few frames to build, and without its surface the old one drew the bare plate for those frames.
        const lensBuilt = readLiveCartridgeState().compileStatus;
        if (lensBuilt.ok) LENS_DRAWN.rebuilt = lensBuilt.revision >= 100000 && !!REBUILT_LENSES[lensBuilt.revision - 100000];
        plate.lensSurface = (wantPhysicsLens || wantLiveCartridge) && (LENS_DRAWN.rebuilt || (!wantLiveCartridge && !!REBUILT_LENSES[Math.round(Number(view.settings.physicsLensType) || 0)]));
        /*
          Only Fractal Tunnel (lens type 10) covers the plate without reading it;
          the other ten built-in lenses all read the plate (PLAN 34a-rev-6,
          scripts/lenspass.mjs). Skip only the plate's display pass when the
          tunnel is ready to draw at full strength, no camera or own cartridge is
          active, and no downstream effect (or a cord into one at dial 0)
          remembers the plate for later frames.
        */
        const tunnelKind = builtInLensKind(view.settings.physicsLensType);
        const tunnelReady = wantPhysicsLens
          && !wantLiveCartridge
          && tunnelKind === TUNNEL_LENS_KIND
          && Math.max(0, Math.min(1, view.settings.physicsLens ?? 0)) >= 1
          && !!post?.lensReady(100000 + tunnelKind, BUILT_IN_LENSES[tunnelKind].wgsl);
        const remembersPlate = wantLoop
          || slitOn(view.settings)
          || corded(view.settings, ['slitScan'])
          || (postTest?.mode ?? 0) > 0;
        plate.skipDisplay = tunnelReady && !cam && !remembersPlate;
        plate.draw(
          encoder,
          plateTarget,
          size, live,
          undefined,
          !!cam || !!post || !!out,
          plateFormat,
          splatTiming,
        );
        // The Vortex Rings look's rings, over the plate and under the lens, the effects and the stock (PLAN 56-1b).
        if (!plate.skipDisplay) plate.drawRings(encoder, plateTarget, size, !!cam || !!post || !!out, plateFormat, ringList, ringSegments(view.settings));
        if (cam && plate.auxTarget) {
          // The shutter's blur is of what moves, so it comes before the gels, which lie still (PLAN 52-9b).
          cam.shutter(encoder, shutterFrame(plate, view, live[0]?.velForced, light));
          // Cut Gels lie on the glass with the liquid, before the lens (PLAN 59-20e).
          cam.gels(encoder, view.settings, view.cutTurn ?? 0, light > 0, post?.mark);
          cam.draw(
            encoder, afterEffects, plate.auxTarget,
            gpu.stage?.profiler.renderPass('camera'), !!post || !!out,
            post ? post.pictureFormat : stageFormat,
          );
        }
        if (post) {
          if (wantPourMap) {
            const folds = plate.pack.scalar('kaleido');
            const sway = Math.sin(plate.pack.scalar('beatPhase') * Math.PI) * plate.pack.scalar('beatSway');
            POUR_MAP_FRAME.resX = size.width;
            POUR_MAP_FRAME.resY = size.height;
            POUR_MAP_FRAME.camCenterX = plate.pack.scalar('camCenter', 0);
            POUR_MAP_FRAME.camCenterY = plate.pack.scalar('camCenter', 1);
            POUR_MAP_FRAME.camZoom = plate.pack.scalar('camZoom');
            POUR_MAP_FRAME.rotation0 = plate.pack.scalar('rotation0');
            POUR_MAP_FRAME.kaleido = folds;
            POUR_MAP_FRAME.kaleidoPhase = folds >= 2 ? plate.pack.scalar('kaleidoPhase') + sway * (2 * Math.PI / folds) * 0.15 : 0;
            POUR_MAP_FRAME.kaleidoZoom = folds >= 2 ? plate.pack.scalar('kaleidoZoom') * (1 - sway * 0.1) : 1;
            POUR_MAP_FRAME.cellClock = view.cellClock;
            POUR_MAP_FRAME.flowRate = view.flowRate;
            POUR_MAP_FRAME.seconds = view.seconds;
            POUR_MAP_FRAME.physical = light > 0;
            post.pourMap(encoder, plate.leadFields, readPourMapState(), POUR_MAP_FRAME, postTiming);
          } else {
            post.pourMap(encoder, null, null, null);
          }
          // When the camera is on, the gels already went onto its scene above; otherwise onto the chain's picture.
          if (!(cam && plate.auxTarget)) post.gels(encoder, view.settings, view.cutTurn ?? 0);
          post.effects(encoder, view.fxFrame, view.fxSeed, postTest);
          post.slitScan(encoder, view.settings, view.seconds);
          post.videoLoop(encoder, view.settings, view.seconds);
          post.videoSignal(encoder, view.settings, view.seconds);
          if (wantCartridge) {
            const cs = readLiveCartridgeState();
            const rawDetail = Math.max(0, Math.min(1, view.settings.physicsLensDetail ?? 0.5));
            const rawBass = Math.min(1, Math.abs(view.audio.beatSway));
            const rawMid = Math.min(1, Math.max(0, view.audio.brightness));
            const rawTreble = Math.min(1, Math.max(0, view.audio.pitchClass / 12));
            const rawLevel = Math.max(rawMid, rawBass);
            const dtC = CARTRIDGE_SMOOTH.lastTime >= 0 && view.seconds >= CARTRIDGE_SMOOTH.lastTime
              ? Math.max(0.004, Math.min(0.1, view.seconds - CARTRIDGE_SMOOTH.lastTime))
              : 1 / 60;
            if (!CARTRIDGE_SMOOTH.initialized || view.seconds < CARTRIDGE_SMOOTH.lastTime) {
              CARTRIDGE_SMOOTH.bass = rawBass;
              CARTRIDGE_SMOOTH.mid = rawMid;
              CARTRIDGE_SMOOTH.treble = rawTreble;
              CARTRIDGE_SMOOTH.level = rawLevel;
              CARTRIDGE_SMOOTH.hit = rawBass;
              CARTRIDGE_SMOOTH.detail = rawDetail;
              CARTRIDGE_SMOOTH.lastBeat = view.audio.beatPhase;
              CARTRIDGE_SMOOTH.unwrappedBeat = view.audio.beatPhase;
              CARTRIDGE_SMOOTH.initialized = true;
            } else {
              CARTRIDGE_SMOOTH.bass = smoothEnv(CARTRIDGE_SMOOTH.bass, rawBass, dtC, 0.08, 0.28);
              CARTRIDGE_SMOOTH.mid = smoothEnv(CARTRIDGE_SMOOTH.mid, rawMid, dtC, 0.14, 0.38);
              CARTRIDGE_SMOOTH.treble = smoothEnv(CARTRIDGE_SMOOTH.treble, rawTreble, dtC, 0.18, 0.42);
              CARTRIDGE_SMOOTH.level = smoothEnv(CARTRIDGE_SMOOTH.level, rawLevel, dtC, 0.10, 0.32);
              CARTRIDGE_SMOOTH.hit = smoothEnv(CARTRIDGE_SMOOTH.hit, rawBass, dtC, 0.06, 0.24);
              CARTRIDGE_SMOOTH.detail = smoothEnv(CARTRIDGE_SMOOTH.detail, rawDetail, dtC, 0.09, 0.30);
              let dBeat = view.audio.beatPhase - CARTRIDGE_SMOOTH.lastBeat;
              if (dBeat < -0.5) dBeat += 1;
              if (dBeat > 0.5) dBeat -= 1;
              CARTRIDGE_SMOOTH.unwrappedBeat += Math.max(0, Math.min(0.25, dBeat));
              CARTRIDGE_SMOOTH.lastBeat = view.audio.beatPhase;
            }
            CARTRIDGE_SMOOTH.lastTime = view.seconds;

            if (wantLiveCartridge) {
              CARTRIDGE_FRAME.revision = cs.revision;
              CARTRIDGE_FRAME.id = cs.id;
              CARTRIDGE_FRAME.wgsl = cs.wgsl;
              CARTRIDGE_FRAME.usesFeedback = cs.usesFeedback;
              CARTRIDGE_FRAME.mix = cs.mix;
              // A built-in played from the shelf wears the look's colours, as it does when a look uses it as a lens (34a-10b).
              if (cs.lookColours) writeHarmonyPalette(view.harmony, cs.palette, LENS_PALETTE_SCRATCH);
              CARTRIDGE_FRAME.paletteRgb = cs.lookColours ? LENS_PALETTE_SCRATCH : cs.paletteRgb;
              CARTRIDGE_FRAME.params = cs.params;
            } else {
              const kind = builtInLensKind(view.settings.physicsLensType);
              // A lens rebuilt on the plate's real surface where there is one (gpu/wgsl/lenses), its formula otherwise: the list the pass builds ahead from (cartridgePass.ts), so the source handed here is one it knows by name.
              const builtIn = BUILT_IN_LENSES[kind];
              const detail = CARTRIDGE_SMOOTH.detail;
              const scale0 = 0.45 + detail * 1.1;
              const scale1 = 0.65 + detail * 0.7;
              LENS_PARAMS_SCRATCH.fill(0);
              for (let i = 0; i < builtIn.defaultParams.length; i++) {
                const base = builtIn.defaultParams[i];
                LENS_PARAMS_SCRATCH[i] = i === 0 ? base * scale0 : (i === 1 && !builtIn.detailOnly ? base * scale1 : base);
              }
              writeHarmonyPalette(view.harmony, builtIn.palette, LENS_PALETTE_SCRATCH);
              CARTRIDGE_FRAME.revision = 100000 + kind;
              CARTRIDGE_FRAME.id = builtIn.id;
              CARTRIDGE_FRAME.wgsl = builtIn.wgsl;
              CARTRIDGE_FRAME.usesFeedback = builtIn.usesFeedback;
              CARTRIDGE_FRAME.mix = Math.max(0, Math.min(1, view.settings.physicsLens ?? 0));
              CARTRIDGE_FRAME.paletteRgb = LENS_PALETTE_SCRATCH;
              CARTRIDGE_FRAME.params = LENS_PARAMS_SCRATCH;
            }
            CARTRIDGE_FRAME.time = view.seconds;
            CARTRIDGE_FRAME.frame = view.fxFrame;
            CARTRIDGE_FRAME.bpm = 120;
            CARTRIDGE_FRAME.beatPhase = CARTRIDGE_SMOOTH.unwrappedBeat;
            CARTRIDGE_FRAME.barPhase = CARTRIDGE_SMOOTH.unwrappedBeat * 0.25;
            CARTRIDGE_FRAME.onset = CARTRIDGE_SMOOTH.hit;
            CARTRIDGE_FRAME.energy = CARTRIDGE_SMOOTH.mid;
            CARTRIDGE_FRAME.bass = CARTRIDGE_SMOOTH.bass;
            CARTRIDGE_FRAME.mid = CARTRIDGE_SMOOTH.mid;
            CARTRIDGE_FRAME.treble = CARTRIDGE_SMOOTH.treble;
            CARTRIDGE_FRAME.level = CARTRIDGE_SMOOTH.level;
            CARTRIDGE_FRAME.hit = CARTRIDGE_SMOOTH.hit;
            CARTRIDGE_FRAME.gain = view.settings.sensitivity ?? 1;
            CARTRIDGE_FRAME.speed = view.settings.rotationSpeed ?? 1;
            CARTRIDGE_FRAME.lamp = dimmerNow;
            CARTRIDGE_FRAME.night = view.settings.night ?? 0;
            CARTRIDGE_FRAME.physical = light > 0;
            CARTRIDGE_FRAME.audioRevision = cs.audioRevision;
            post.cartridge(encoder, plate.leadFields, CARTRIDGE_FRAME, postTiming);
          } else {
            CARTRIDGE_SMOOTH.initialized = false;
            post.cartridge(encoder, null, null);
          }
          if (wantLiving) {
            const prevTime = LIVING_FRAME.time;
            const dt = prevTime > 0 ? Math.max(0.004, Math.min(0.05, view.seconds - prevTime)) : 1 / 60;
            LIVING_FRAME.time = view.seconds;
            LIVING_FRAME.dt = dt;
            LIVING_FRAME.particleTracers = c01(view.settings.particleTracers ?? 0);
            LIVING_FRAME.tracerShimmer = c01(view.settings.tracerShimmer ?? 0.5);
            LIVING_FRAME.physarum = c01(view.settings.physarum ?? 0);
            LIVING_FRAME.physarumSense = c01(view.settings.physarumSense ?? 0.5);
            LIVING_FRAME.dlaGrowth = c01(view.settings.dlaGrowth ?? 0);
            LIVING_FRAME.dlaBranching = c01(view.settings.dlaBranching ?? 0.5);
            LIVING_FRAME.audioBass = Math.min(1, Math.abs(view.audio.beatSway));
            LIVING_FRAME.audioLevel = Math.min(1, Math.max(view.audio.brightness, Math.abs(view.audio.beatSway)));
            LIVING_FRAME.falloffMode = falloffModeOf(view.settings.falloffMode);
            LIVING_FRAME.falloffRadius = c01(view.settings.falloffRadius ?? 0.55);
            LIVING_FRAME.falloffSoftness = c01(view.settings.falloffSoftness ?? 0.35);
            LIVING_FRAME.physical = light > 0;
            post.livingMatter(encoder, plate.leadFields, LIVING_FRAME, postTiming);
          } else {
            post.livingMatter(encoder, null, null);
          }
          if (wantOptics) {
            OPTICS_FRAME.time = view.seconds;
            OPTICS_FRAME.wavePhase = (view.seconds * 0.65) % 1;
            OPTICS_FRAME.ssfrDroplets = c01(view.settings.ssfrDroplets ?? 0);
            OPTICS_FRAME.ssfrGloss = c01(view.settings.ssfrGloss ?? 0.65);
            OPTICS_FRAME.photonCaustics = c01(view.settings.photonCaustics ?? 0);
            OPTICS_FRAME.causticDispersion = c01(view.settings.causticDispersion ?? 0.45);
            OPTICS_FRAME.subsurfaceGlow = c01(view.settings.subsurfaceGlow ?? 0);
            OPTICS_FRAME.falloffMode = falloffModeOf(view.settings.falloffMode);
            OPTICS_FRAME.falloffRadius = c01(view.settings.falloffRadius ?? 0.55);
            OPTICS_FRAME.falloffSoftness = c01(view.settings.falloffSoftness ?? 0.35);
            OPTICS_FRAME.audioBass = Math.min(1, Math.abs(view.audio.beatSway));
            OPTICS_FRAME.audioLevel = Math.min(1, Math.max(view.audio.brightness, Math.abs(view.audio.beatSway)));
            OPTICS_FRAME.physical = light > 0;
            post.optics(encoder, plate.leadFields, OPTICS_FRAME, postTiming);
          } else {
            post.optics(encoder, null, null);
          }
          /*
            The stock last, over whatever the effects left.

            That is the order light met it: everything in front of the
            lens happened, and then it was photographed. An effect that
            ran after the stock would be a digital thing on top of
            film, which is the look this is here to avoid.
          */
          post.stock(encoder, view.fxSeed, stockOf(view.settings, view.fxFrame));
          post.finish(encoder, screen, {
            dimmer: dimmerNow,
            nightLamp: nightLampScratch as [number, number, number],
            markOn: markOnNow,
            markRect: markRectScratch as [number, number, number, number],
            markGrade: markGradeScratch as [number, number, number, number],
            markBlend: markBlendNow,
            screenTop: s.screenTop,
            screenGamut: s.screenGamut,
          }, gpu.stage?.profiler.renderPass('finish'), !!out);
        }
        // Each projector source, from the plates this frame just packed
        // and derived: only the full-screen display again, timed on its
        // own so the Mac can say what a second picture costs.
        if (out) {
          for (const kind of sourcesNow) {
            plate.drawSource(encoder, kind, out.sourceView(kind, size.width, size.height), size, live,
              gpu.stage?.profiler.renderPass(`plate ${kind}`), stageFormat);
          }
          const drew = out.draw(encoder, target, quads, gpu.stage?.profiler.renderPass('output'), stackSize);
          if (!drew) return false;
        }
        return true;
      };
    }
    /*
      The same list the compositor is given, handed to the solver too
      (H6 · A). Active frames sync per step in the loop above
      (`syncBubblesGpu`, H2c-8) so multi-step frames spread bubble rate
      across steps; frozen/draining frames sync here.
    */
    {
      // The lead plate only: bubbles sit on the front of the dish, so background layers stay empty.
      const lead = fluidsRef.current[0];
      if (lead?.gpu instanceof WebGPUFluid) {
        // The dye those bubbles displace stays on the plate in the solver (airExclude), so nothing more is laid here.
        if (!isActiveRef.current || drainFrameRef.current !== 0) syncBubblesGpu(lead, bubblesRef.current);
      }
    }
    /*
      What the frame carries besides the picture (PLAN 46n): each solver's
      readback asked since the last frame, encoded before the paint, and
      the flash guard's probe after it, in the frame's own encoder and
      submit rather than one each. A solver is armed once a frame has drawn
      it, so the first frame after a start, a rung's new solver or a
      render's `forgetReadbacks` reads as it always did, in a submit of its
      own (fluid/reads.ts says when else). The list is let go after the
      frame, so a harness's `grabFrame` carries none of it.
    */
    const riders = gpu.stage?.riders;
    if (riders) {
      riders.length = 0;
      for (const f of fluids) if (f.gpu instanceof WebGPUFluid) riders.push(f.gpu.frameRider);
      if (view.outputCfg.flashGuard) {
        gpu.probe ??= new WebGPUFrameProbe(s.device);
        gpu.probe.arm(s.screenGamut, s.screenTop);
        riders.push(gpu.probe);
      }
      // NDI® Out rides in the same frame encoder & submit while active (saves
      // a second command buffer submit per frame and starts mapAsync immediately).
      if (!isDraftRef.current && ndiWanted() && gpu.stage) {
        if (gpu.ndiGrab && gpu.ndiGrab.device !== s.device) { gpu.ndiGrab.dispose(); gpu.ndiGrab = null; }
        const grab = gpu.ndiGrab ??= new WebGPUPadGrab(s.device, { label: 'ndi frame', slots: NDI_GPU_IN_FLIGHT });
        const stage = gpu.stage;
        let start: (() => Promise<{ pixels: Uint8ClampedArray; format: 'RGBX' | 'BGRX' } | null>) | null = null;
        let resolveRead: ((v: { pixels: Uint8ClampedArray; format: 'RGBX' | 'BGRX' } | null) => void) | null = null;
        riders.push({
          after(encoder, target, view) {
            grabNdiFrame((w, h) => {
              // The stage's view of the canvas: a shrink binds it rather than make a second (PLAN 53-13-3c).
              const fn = grab.encode(encoder, target, w, h, true, true, view);
              if (!fn) return null;
              start = fn;
              return new Promise((r) => { resolveRead = r; });
            }, canvas, stage.painted);
          },
          submitted() {
            const fn = start, res = resolveRead;
            start = null; resolveRead = null;
            if (fn && res) void fn().then(res, () => res(null));
          },
        });
      }
    }
    const frame = gpu.stage?.frame();
    if (riders) riders.length = 0;
    if (frame) for (const f of fluids) if (f.gpu instanceof WebGPUFluid) f.gpu.armRide();
    gpu.cpuMs += (performance.now() - t0 - gpu.cpuMs) * 0.1;

    // ── What a pad on Draw sees ──────────────────────────
    // The same frame, shrunk and read back on this device a frame or
    // two behind, as the probe below reads it; only while a remote is
    // asking. The frame task's canvas tap then leaves it alone.
    if (frame && !isDraftRef.current && padPictureWanted()) {
      if (gpu.padGrab && gpu.padGrab.device !== s.device) { gpu.padGrab.dispose(); gpu.padGrab = null; }
      const grab = gpu.padGrab ??= new WebGPUPadGrab(s.device);
      grabPadPicture((w, h) => grab.grab(frame, w, h), frame.width, frame.height);
    }

    // NDI off: its stages (up to 66 MB at 1080p) go now, not at the
    // visualizer's teardown (engine/gpuState.ts releaseGrabs).
    if (gpu.ndiGrab && !ndiWanted()) {
      gpu.ndiGrab.dispose();
      gpu.ndiGrab = null;
    }

    // The fields to the Mac app's ray tracer, when it draws the projector (PLAN 52-13d, ./rays.ts).
    // It is dimmed by the plate's own dimmer, the flash guard's gain in it (PLAN 52-13q), and framed by
    // the plate's own view of its lead layer (PLAN 52-13l), both read from the uniforms the plate was given.
    if (!isDraftRef.current) {
      // Night's grey glass is folded into it too; its colour waits for the tracer's finish to take one (62-3b).
      raysFrame(view, fluids, plate.pack.scalar('dimmer') * nightDim(view.settings), () => rayView({
        width: plate.pack.scalar('resolution', 0), height: plate.pack.scalar('resolution', 1),
        cx: plate.pack.scalar('camCenter', 0), cy: plate.pack.scalar('camCenter', 1),
        zoom: plate.pack.scalar('camZoom'), rotation: plate.pack.scalar('rotation0'), dishSpread: plate.pack.scalar('dishSpread'),
      }), readSpecks);
    }

    // ── What the audience just saw ───────────────────────
    // The delivered frame, reduced on the GPU to an 8×8 grid of tiles of
    // linear light (14i-guard, 14r), a frame or two behind, told how the
    // screen shows it this frame (P3 or sRGB, and how bright its top is,
    // 52-3). The reading goes back rather than the verdict: the loop folds
    // it into the gain that reaches the next frame's view.
    // Measured in the frame's own submit above (PLAN 46n); what has landed is read here.
    if (view.outputCfg.flashGuard && frame && gpu.probe) return gpu.probe.tiles;
    if (gpu.probe) { gpu.probe.dispose(); gpu.probe = null; }
    return null;
  });
}
