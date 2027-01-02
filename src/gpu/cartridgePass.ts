/**
 * Live WebGPU Cartridge render pass (`src/gpu/cartridgePass.ts`, PLAN 34a-10).
 *
 * Runs inside `WebGPUPostChain` right before `post.stock()` and `post.finish()`, giving
 * every Cartridge zero-copy access to the live Hele-Shaw fluid solver's GPU textures
 * (`plateTex`, `fluidVel`, `fluidDye`, `fluidField`), ping-pong feedback (`prevFrame`),
 * live audio FFT/waveform (`audioTex`), and tileable noise (`noiseTex`) — while inheriting
 * ChromaGlass's Kodak film stocks, projector dimmer, Night Lamp warm filter, flash guard,
 * keystone mapping, and NDI/recording output automatically.
 *
 * Allocated lazily ONLY when a Cartridge is loaded and disposed immediately on unload:
 * default ChromaGlass frames pay zero passes, zero VRAM, and zero allocations.
 */
import { Disposer, PipelineCache, type PassTiming, type Prep, type RenderRecipe } from './kit';
import { viewOf } from './groupCache';
import { WebGPULensMix } from './lensMix';
import { CARTRIDGE_UNIFORM_FLOATS, wrapCartridgeWgsl } from './wgsl/cartridge';
import { BUILTIN_PHYSICS_CARTRIDGES, type BuiltInPhysicsCartridge } from './wgsl/physicsCartridges';
import { REBUILT_LENSES } from './wgsl/lenses';
import { CARTRIDGE_AUDIO_BINS, CARTRIDGE_MAX_PARAMS, reportCartridgeCompile } from '../lib/cartridgeBridge';

/** Layer-0 fluid textures & live auxiliary solver fields exposed read-only by `WebGPUPlate.leadFields`. */
export interface PlateFluidFields {
  readonly size: number;
  readonly dye: GPUTexture;
  readonly vel: GPUTexture;
  readonly derived: GPUTexture;
  readonly faradayEta?: GPUBuffer | null;
  readonly faradayN?: number;
  readonly surfaceHeight?: GPUTexture | null;
  readonly mix?: GPUTexture | null;
  readonly nematicQ?: GPUTexture | null;
  /** The elastic liquid's stretch (Cxx, Cxy, Cyy, and the share that holds no threads) (gpu/polymerPlate.ts), for Physics Lens 2. */
  readonly polymerC?: GPUTexture | null;
  /** The walking drops (gpu/walkers.ts), for Physics Lens 6. */
  readonly walkers?: GPUBuffer | null;
  /** The bubbles' own light, and that light loose in the liquid (gpu/sonoPlate.ts), for Physics Lens 9. */
  readonly sonoLight?: GPUTexture | null;
  readonly sonoGlow?: GPUTexture | null;
  /** The plate's real surface this frame (gpu/surface.ts), or null when it wrote none: what a rebuilt lens reads (wgsl/lensSurface.ts). */
  readonly surface?: GPUBuffer | null;
  /** The plate's view as its display maps a pixel: cos and sin of the turn, the shot's zoom, the shot's centre x and y. */
  readonly view?: Float32Array;
}

/** How many more times one revision is built after a failure that was not the shader's. */
const COMPILE_RETRIES = 2;

/** Per-frame inputs filled into a reused scratch object by `engine/frame/draw.ts`. */
export interface CartridgeFrameInput {
  revision: number;
  id: string;
  wgsl: string;
  usesFeedback: boolean;
  time: number;
  frame: number;
  bpm: number;
  beatPhase: number;
  barPhase: number;
  onset: number;
  energy: number;
  bass: number;
  mid: number;
  treble: number;
  level: number;
  hit: number;
  gain: number;
  speed: number;
  lamp: number;
  night: number;
  mix: number;
  physical: boolean;
  paletteRgb: Float32Array;
  params: Float32Array;
  audioPixels: Uint8Array;
  audioRevision: number;
}

const NOISE_SIDE = 256;
/*
  The tileable noise texture is 65,536 texels computed on the page's thread
  and identical for every lens and cartridge on a device. Making it per pass
  forced every lens turned off and back on to rebuild and upload it again
  (PLAN 34a-rev-3). Keeping it in a WeakMap lets it live with the GPUDevice
  and drop automatically if the device is lost or collected; passes must NOT
  register it with their disposer, or the first unload would destroy the
  texture every later pass binds.
*/
const SHARED_NOISE = new WeakMap<GPUDevice, GPUTexture>();

function cartridgeNoiseTexture(device: GPUDevice): GPUTexture {
  let tex = SHARED_NOISE.get(device);
  if (!tex) {
    tex = device.createTexture({
      label: 'cartridge noise',
      size: [NOISE_SIDE, NOISE_SIDE],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const noiseBytes = buildNoisePixels();
    device.queue.writeTexture(
      { texture: tex },
      noiseBytes.buffer as ArrayBuffer,
      { bytesPerRow: NOISE_SIDE * 4, rowsPerImage: NOISE_SIDE },
      [NOISE_SIDE, NOISE_SIDE],
    );
    SHARED_NOISE.set(device, tex);
  }
  return tex;
}

/*
  A person's own cartridge is kept per GPUDevice by its picture format and
  full WGSL text so reloading the same cartridge draws on its very first
  frame without recompiling (PLAN 34a-rev-3). Because the designer compiles
  new text at every pause in typing, the cache is capped at the last 8
  entries (LRU, dropping the oldest) so old drafts cannot accumulate
  pipelines across a session. Only validated, successfully built pipelines
  enter the cache: a broken shader must fail and report its error every time
  it is loaded.
*/
const OWN_PIPELINE_CAP = 8;
const OWN_PIPELINES = new WeakMap<GPUDevice, Map<string, GPURenderPipeline>>();

function ownPipelineKey(picture: GPUTextureFormat, wgslBody: string): string {
  return `${picture}\0${wgslBody}`;
}

function takeOwnPipeline(device: GPUDevice, picture: GPUTextureFormat, wgslBody: string): GPURenderPipeline | null {
  const map = OWN_PIPELINES.get(device);
  if (!map) return null;
  const key = ownPipelineKey(picture, wgslBody);
  const pipe = map.get(key);
  if (!pipe) return null;
  map.delete(key);
  map.set(key, pipe);
  return pipe;
}

function keepOwnPipeline(device: GPUDevice, picture: GPUTextureFormat, wgslBody: string, pipe: GPURenderPipeline): void {
  let map = OWN_PIPELINES.get(device);
  if (!map) {
    map = new Map();
    OWN_PIPELINES.set(device, map);
  }
  const key = ownPipelineKey(picture, wgslBody);
  map.delete(key);
  map.set(key, pipe);
  while (map.size > OWN_PIPELINE_CAP) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

function buildNoisePixels(): Uint8Array {
  const raw = new Uint8Array(NOISE_SIDE * NOISE_SIDE);
  let seed = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    raw[i] = (seed >>> 24) & 255;
  }
  const px = new Uint8Array(NOISE_SIDE * NOISE_SIDE * 4);
  const at = (x: number, y: number) => raw[((y & 255) << 8) | (x & 255)];
  for (let y = 0; y < NOISE_SIDE; y++) {
    for (let x = 0; x < NOISE_SIDE; x++) {
      const idx = (y * NOISE_SIDE + x) * 4;
      const r = at(x, y);
      const g = at(x + 37, y + 17);
      const smooth = (
        at(x - 1, y - 1) + at(x, y - 1) * 2 + at(x + 1, y - 1)
        + at(x - 1, y) * 2 + r * 4 + at(x + 1, y) * 2
        + at(x - 1, y + 1) + at(x, y + 1) * 2 + at(x + 1, y + 1)
      ) >> 4;
      const coarse = (
        at(x >> 1, y >> 1) + at((x >> 1) + 1, y >> 1)
        + at(x >> 1, (y >> 1) + 1) + at((x >> 1) + 1, (y >> 1) + 1)
      ) >> 2;
      px[idx] = r;
      px[idx + 1] = g;
      px[idx + 2] = smooth;
      px[idx + 3] = coarse;
    }
  }
  return px;
}

/*
  The built-in lenses as they are drawn today, by `physicsLensType`: the
  rebuilt lens where one stands (wgsl/lenses), the formula otherwise. One
  list, read by the painter for the source it hands over each frame
  (engine/frame/draw.ts) and by `prepare` for what it builds ahead, so the
  two cannot name different shaders: a lens rebuilt tomorrow is built ahead
  tomorrow, with no line changed here.
*/
export const BUILT_IN_LENSES: readonly BuiltInPhysicsCartridge[] = BUILTIN_PHYSICS_CARTRIDGES.map((formula, kind) => REBUILT_LENSES[kind]?.lens ?? formula);

/** A look's `physicsLensType` as an index into `BUILT_IN_LENSES`: rounded and held inside the list, 0 for no number at all. */
export function builtInLensKind(type: number | undefined): number {
  return Math.max(0, Math.min(BUILT_IN_LENSES.length - 1, Math.round(Number(type) || 0)));
}

const LENS_SCOPE = 'cartridge';

/*
  The cache knows a render pipeline by its name alone (kit.ts), so a name
  here stands for exactly one source: a built-in lens is known by its own
  text, and only the texts in the list above have a name. A formula drawn
  where a rebuilt lens stands (the lab's comparison) and a person's own
  cartridge have none, and keep the path they had.
*/
const LENS_ID_BY_SOURCE: ReadonlyMap<string, string> = new Map(BUILT_IN_LENSES.map((lens) => [lens.wgsl, lens.id]));
const OWN_FIELD_BY_SOURCE: ReadonlyMap<string, BuiltInPhysicsCartridge['ownField']> = new Map(BUILT_IN_LENSES.map((lens) => [lens.wgsl, lens.ownField]));
const REBUILT_BY_ID: ReadonlySet<string> = new Set(
  REBUILT_LENSES.filter((r): r is NonNullable<typeof r> => r !== null).map((r) => r.lens.id),
);
const PLACES_BY_ID: ReadonlyMap<string, BuiltInPhysicsCartridge['ownPlaces']> = new Map(BUILT_IN_LENSES.map((lens) => [lens.id, lens.ownPlaces]));
const lensName = (id: string, picture: GPUTextureFormat) => `lens ${id} ${picture}`;

/*
  Built-in lenses shade at half width and height when the picture is wider
  than HD (1920): 4K is four times the pixels for optics that are mostly smooth
  (PLAN 34a-rev-5). HD and below stay whole, and a person's own cartridge
  stays whole at every size.
*/
const HALF_SIZE_MIN_WIDTH = 1920;

/** Test switch read by `scripts/lenspass.mjs` to compare half-size shading against whole-size shading at 4K. */
export const lensSizeTest = { whole: false };

interface CartridgeLayouts { bind: GPUBindGroupLayout; pipeline: GPUPipelineLayout }
const LAYOUTS = new WeakMap<GPUDevice, CartridgeLayouts>();

/*
  What every cartridge binds, once per device: the pass's bind groups and
  every pipeline, built ahead or on a pick, are made against this one
  layout, so a binding added to it (the plate's surface at 14 was the last)
  is added in one place. No texture is: the ten here, a cartridge's four
  passes and its two pictures are the sixteen a shader may read, used or not.
  A lens with a field of its own takes place 13 for a texture, place 10 for
  a buffer (`ownField`).
*/
function cartridgeLayouts(device: GPUDevice): CartridgeLayouts {
  let made = LAYOUTS.get(device);
  if (!made) {
    const bind = device.createBindGroupLayout({
      label: 'cartridge layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 9, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 10, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
        { binding: 12, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
        { binding: 13, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
        { binding: 14, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
      ],
    });
    made = { bind, pipeline: device.createPipelineLayout({ label: 'cartridge pipeline layout', bindGroupLayouts: [bind] }) };
    LAYOUTS.set(device, made);
  }
  return made;
}

/*
  How a cartridge's pipeline is made from its body, in one place: `prepare`
  builds the built-in lenses from it ahead of the show, a lens picked finds
  them by it, and a person's own cartridge is compiled through it too, with
  a module it has validated first. Three copies of this descriptor would be
  three chances for a pipeline built ahead to differ from the one drawn.
*/
function cartridgeRecipe(device: GPUDevice, wgslBody: string, picture: GPUTextureFormat): RenderRecipe {
  return (mod) => {
    const module = mod(wrapCartridgeWgsl(wgslBody));
    return {
      layout: cartridgeLayouts(device).pipeline,
      vertex: { module, entryPoint: 'vs', constants: { FLIP_Y: -1 } },
      fragment: { module, entryPoint: 'fs', targets: [{ format: picture }] },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    };
  };
}

export class WebGPUCartridgePass {
  private readonly disposer = new Disposer();
  private readonly ubo: GPUBuffer;
  private readonly uniformScratch = new Float32Array(CARTRIDGE_UNIFORM_FLOATS);
  private readonly samp: GPUSampler;
  private readonly repeatSamp: GPUSampler;
  private readonly bindGroupLayout: GPUBindGroupLayout;
  private readonly noiseTex: GPUTexture;
  private readonly audioTex: GPUTexture;
  private readonly blankTex: GPUTexture;
  private readonly blankStore: GPUBuffer;
  private readonly blankSurface: GPUTexture;
  private readonly blankNematic: GPUTexture;
  private readonly blankPlateSurface: GPUBuffer;
  private readonly lensMix: WebGPULensMix;

  private halfTex: GPUTexture | null = null;
  private halfW = 0;
  private halfH = 0;
  private prevTex: GPUTexture | null = null;
  private prevW = 0;
  private prevH = 0;
  private pipeline: GPURenderPipeline | null = null;
  private pipelineBuiltIn = false;
  /** Where the drawn lens keeps its own fields, or none: a person's cartridge and most built-in lenses. */
  private pipelinePlaces: BuiltInPhysicsCartridge['ownPlaces'];
  private pipelineRebuilt = false;
  /** The field of the drawn lens's own, which takes the nematic's place in the group, or the shaken dish's for a buffer; undefined for a lens without one and for every cartridge that is not ours. */
  private pipelineOwnField: BuiltInPhysicsCartridge['ownField'];
  private compilingRevision = -1;
  /*
    Which revision the pipeline in hand was compiled from, and whether that
    one keeps a ring of its last frame. A lens picked while another draws
    takes a few frames to compile, and until it is ready the old pipeline
    goes on drawing: with the old lens's own dials and colours (held in the
    scratch), not the new lens's laid over the old shader, which drew a
    frame or more of one effect under another's numbers (the review of
    2027-01-02, A10). `npm run lensreal` holds the dials; the ring's flag
    follows the same rule and has no line of its own (PLAN 34a-22k).

    A shader that did not compile is the other case: a visitor's edit with
    a mistake in it leaves the last good pipeline drawing, and its dials,
    colours and mix must go on answering, as they did before this rule. So
    the revision that failed counts as the drawn one's.
  */
  private pipelineRevision = -1;
  private failedRevision = -1;
  private pipelineFeedback = false;
  /*
    A build that failed for a reason that is not the shader's is tried again
    (PLAN 19ak-a9d). `draw` started one build per revision with `void
    this.compile(...)` and never looked at it again, so a pipeline the driver
    refused once (a GPUPipelineError whose reason is 'internal': out of memory,
    a compiler that fell over) left that revision dark for good, and the only
    way back was to switch the cartridge off and on. Two more tries, on later
    frames, and only while the device is alive: a lost device gets a new pass
    from post.ts, which builds afresh, and a shader's own error (reason
    'validation', or a compiler message) is the same on every try, so it is
    reported at once and never retried.
  */
  private tryAgain = false;
  private triesLeft = COMPILE_RETRIES;
  private deviceLost = false;
  private uploadedAudioRev = -1;
  private disposed = false;

  // Cached bind group keyed by texture/buffer identity to avoid per-frame bind group allocations.
  private cachedBg: GPUBindGroup | null = null;
  private cachedPlate: GPUTexture | null = null;
  private cachedVel: GPUTexture | null = null;
  private cachedDye: GPUTexture | null = null;
  private cachedDerived: GPUTexture | null = null;
  private cachedPrev: GPUTexture | null = null;
  private cachedLensStore: GPUBuffer | null = null;
  private cachedSurface: GPUTexture | null = null;
  private cachedMix: GPUTexture | null = null;
  private cachedLensField: GPUTexture | null = null;
  private cachedNoise: GPUTexture | null = null;
  private cachedPlateSurface: GPUBuffer | null = null;

  /**
   * Every built-in lens, built before it is first drawn
   * (`WebGPUPostChain.prepare`, `gpu/prepare.ts`): the one the show's first
   * look opens on (`open`, its index here, or -1 for a look with no lens up)
   * is waited for, and the rest are built behind the show.
   *
   * Until PLAN 19ak-30h none of them was built before it was picked. The
   * pass compiled a lens on the frame that first asked for it, off the
   * thread, and drew nothing of it until the compile came back: a look
   * change onto a lens in the middle of a show ran the plate bare for as
   * many frames as that took, then the lens cut in. PLAN 19ak-30e gave the
   * chain's other three passes a `prepare`; this is the fourth, and
   * `npm run fxprep` holds all four. A person's own cartridge is not on
   * this list, its text being unknown until it is loaded.
   */
  static prepare(device: GPUDevice, picture: GPUTextureFormat, open: number): Prep[] {
    const cache = PipelineCache.for(device, LENS_SCOPE);
    return [
      ...BUILT_IN_LENSES.map((lens, kind) => cache.renderPrep(lensName(lens.id, picture), cartridgeRecipe(device, lens.wgsl, picture), kind !== open)),
      // Detail-restore pass for half-size built-in lenses above 1920 wide: waited for when a look opens on a lens, built behind otherwise.
      ...WebGPULensMix.prepare(device, picture, open < 0),
    ];
  }

  /** Whether a built-in lens's pipeline is already in the device cache (does not record a ledger ask). */
  static builtInReady(device: GPUDevice, picture: GPUTextureFormat, wgsl: string): boolean {
    const lensId = LENS_ID_BY_SOURCE.get(wgsl);
    if (lensId === undefined) return false;
    return PipelineCache.for(device, LENS_SCOPE).hasRender(lensName(lensId, picture));
  }

  /** Whether this pass already holds a built pipeline for `revision` (covers a fallback compile outside the cache). */
  hasDrawnRevision(revision: number): boolean {
    return this.pipeline !== null && this.pipelineRevision === revision;
  }

  constructor(private readonly device: GPUDevice, private readonly pictureFormat: GPUTextureFormat) {
    void device.lost.then(() => { this.deviceLost = true; });
    this.ubo = this.disposer.track(device.createBuffer({
      label: 'cartridge uniforms',
      size: CARTRIDGE_UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.samp = device.createSampler({
      magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });
    this.repeatSamp = device.createSampler({
      magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat',
    });

    this.bindGroupLayout = cartridgeLayouts(device).bind;

    // Shared per device (see SHARED_NOISE above); intentionally not tracked by this.disposer.
    this.noiseTex = cartridgeNoiseTexture(device);

    this.audioTex = this.disposer.track(device.createTexture({
      label: 'cartridge audio',
      size: [CARTRIDGE_AUDIO_BINS, 2],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));

    this.blankTex = this.disposer.track(device.createTexture({
      label: 'cartridge blank',
      size: [1, 1],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    const zeroPx = new Uint8Array([0, 0, 0, 255]);
    device.queue.writeTexture(
      { texture: this.blankTex },
      zeroPx.buffer as ArrayBuffer,
      { bytesPerRow: 4, rowsPerImage: 1 },
      [1, 1],
    );

    this.blankStore = this.disposer.track(device.createBuffer({
      label: 'cartridge blank faraday',
      size: 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    }));
    device.queue.writeBuffer(this.blankStore, 0, new Float32Array([0]));

    // Four words of zeros where the plate wrote no surface: its first word is not the surface's tag, so the reader says "none".
    this.blankPlateSurface = this.disposer.track(device.createBuffer({
      label: 'cartridge blank plate surface',
      size: 16,
      usage: GPUBufferUsage.STORAGE,
    }));

    this.blankSurface = this.disposer.track(device.createTexture({
      label: 'cartridge blank surface',
      size: [1, 1],
      format: 'r32float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture(
      { texture: this.blankSurface },
      new Float32Array([0]).buffer,
      { bytesPerRow: 4, rowsPerImage: 1 },
      [1, 1],
    );

    this.blankNematic = this.disposer.track(device.createTexture({
      label: 'cartridge blank nematic',
      size: [1, 1],
      format: 'rgba32float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture(
      { texture: this.blankNematic },
      new Float32Array([0, 0, 0, 0]).buffer,
      { bytesPerRow: 16, rowsPerImage: 1 },
      [1, 1],
    );

    this.lensMix = new WebGPULensMix(device, pictureFormat);
  }

  /** Compile a Cartridge WGSL shader safely inside a validation error scope so bad user code never breaks the device. */
  async compile(wgslBody: string, revision: number, id: string): Promise<{ ok: boolean; error: string }> {
    this.device.pushErrorScope('validation');
    // The one recipe, handed a module of this pass's own making: unknown text is compiled here, inside the scope, where its errors can be read.
    let mod!: GPUShaderModule;
    const desc = cartridgeRecipe(this.device, wgslBody, this.pictureFormat)((code) => (mod = this.device.createShaderModule({ label: `cartridge:${id}`, code })));
    const info = await mod.getCompilationInfo();
    const errs = info.messages.filter((m) => m.type === 'error');
    if (errs.length > 0) {
      await this.device.popErrorScope().catch(() => null);
      const msg = errs.map((e) => `Line ${e.lineNum}:${e.linePos} ${e.message}`).join('\n');
      if (revision === this.compilingRevision) this.failedRevision = revision;
      reportCartridgeCompile(revision, id, false, msg);
      return { ok: false, error: msg };
    }
    let pipe: GPURenderPipeline | null = null;
    try {
      pipe = await this.device.createRenderPipelineAsync({ label: `cartridge:${id}`, ...desc });
    } catch (err) {
      await this.device.popErrorScope().catch(() => null);
      const msg = err instanceof Error ? err.message : String(err);
      const notTheShaders = (err as { reason?: string } | null)?.reason === 'internal';
      if (notTheShaders && !this.deviceLost && !this.disposed && revision === this.compilingRevision && this.triesLeft > 0) {
        this.triesLeft--;
        this.tryAgain = true;
        return { ok: false, error: msg };
      }
      // Tried and done with: only now is this revision the failed one, whose dials the last good pipeline goes on answering.
      if (revision === this.compilingRevision) this.failedRevision = revision;
      reportCartridgeCompile(revision, id, false, msg);
      return { ok: false, error: msg };
    }
    const scopeErr = await this.device.popErrorScope().catch(() => null);
    if (scopeErr || !pipe) {
      const msg = scopeErr?.message || 'Cartridge pipeline validation failed.';
      if (revision === this.compilingRevision) this.failedRevision = revision;
      reportCartridgeCompile(revision, id, false, msg);
      return { ok: false, error: msg };
    }
    if (!this.deviceLost && !this.disposed && LENS_ID_BY_SOURCE.get(wgslBody) === undefined) {
      keepOwnPipeline(this.device, this.pictureFormat, wgslBody, pipe);
    }
    /*
      Only the revision asked for last is taken. This read "at or after":
      with lens 3 still compiling and lens 1 picked, 3's pipeline arrived
      later, passed (100003 >= 100001) and was drawn under lens 1's name
      until the next pick.
    */
    if (!this.disposed && revision === this.compilingRevision) {
      const builtInId = LENS_ID_BY_SOURCE.get(wgslBody);
      this.pipeline = pipe;
      this.pipelineRevision = revision;
      this.pipelineBuiltIn = builtInId !== undefined;
      this.pipelinePlaces = builtInId === undefined ? undefined : PLACES_BY_ID.get(builtInId);
      this.pipelineRebuilt = builtInId !== undefined && REBUILT_BY_ID.has(builtInId);
      this.pipelineOwnField = OWN_FIELD_BY_SOURCE.get(wgslBody);
      reportCartridgeCompile(revision, id, true, '');
    }
    return { ok: true, error: '' };
  }

  /*
    A person's own cartridge: reuse the cached pipeline for this device,
    picture format and full source immediately on reload, or compile it off
    the frame when absent (failures are never cached; see OWN_PIPELINES).
  */
  private loadOwn(wgslBody: string, revision: number, id: string): void {
    const kept = takeOwnPipeline(this.device, this.pictureFormat, wgslBody);
    if (kept) {
      this.pipeline = kept;
      this.pipelineRevision = revision;
      this.pipelineBuiltIn = false;
      this.pipelinePlaces = undefined;
      this.pipelineRebuilt = false;
      this.pipelineOwnField = undefined;
      reportCartridgeCompile(revision, id, true, '');
      return;
    }
    void this.compile(wgslBody, revision, id);
  }

  /*
    A built-in lens, taken from the cache (PLAN 19ak-30h). Built ahead
    (`prepare`), it is found and drawn in the frame that picks it. Not built
    yet (the show still preparing behind itself, or a page that never asked
    for the list), it is built as it was before: off the frame, and taken
    when it arrives. Never by the cache's own build on a miss, which compiles
    on the frame and holds it: a lens that cuts in a moment late is the
    smaller fault on a wall. The ask is written in the ledger either way
    (`hasRender`'s second argument), so a harness reading what a look asked
    for sees the lens beside the rest.

    The rule `compile` keeps is kept here: only the revision asked for last
    is taken, and the report says "compiled" only then.

    A build the cache could not make goes to `compile`. The cache remembers a
    failure for as long as the page lives, which is right for a shader with a
    mistake in it and wrong for a driver that fell over once (19ak-a9d), and
    it keeps the reason to itself; `compile` asks again on later frames when
    the fault was the driver's, and reports the shader's own message when it
    was not.
  */
  private builtIn(lensId: string, wgslBody: string, revision: number, id: string): void {
    const cache = PipelineCache.for(this.device, LENS_SCOPE);
    const name = lensName(lensId, this.pictureFormat);
    const recipe = cartridgeRecipe(this.device, wgslBody, this.pictureFormat);
    const take = (): boolean => {
      const pipe = cache.hasRender(name, true) ? cache.renderPipeline(name, recipe) : null;
      if (!pipe) return false;
      if (!this.disposed && revision === this.compilingRevision) {
        this.pipelineRevision = revision;
        this.pipelineBuiltIn = true;
        this.pipelinePlaces = PLACES_BY_ID.get(lensId);
        this.pipelineRebuilt = REBUILT_BY_ID.has(lensId);
        this.pipelineOwnField = OWN_FIELD_BY_SOURCE.get(wgslBody);
        this.pipeline = pipe;
        reportCartridgeCompile(revision, id, true, '');
      }
      return true;
    };
    if (take()) return;
    void cache.prepareRender(name, recipe).then((ok) => {
      if (ok && take()) return;
      if (!this.disposed && revision === this.compilingRevision) void this.compile(wgslBody, revision, id);
    });
  }

  private ensureHalfTexture(w: number, h: number): GPUTexture {
    if (this.halfTex && this.halfW === w && this.halfH === h) return this.halfTex;
    this.releaseHalfTexture();
    this.halfTex = this.device.createTexture({
      label: 'cartridge half',
      size: [w, h],
      format: this.pictureFormat,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    });
    this.halfW = w;
    this.halfH = h;
    return this.halfTex;
  }

  private releaseHalfTexture(): void {
    if (!this.halfTex) return;
    this.halfTex.destroy();
    this.halfTex = null;
    this.halfW = 0;
    this.halfH = 0;
  }

  private ensurePrevTexture(w: number, h: number): GPUTexture {
    if (this.prevTex && this.prevW === w && this.prevH === h) return this.prevTex;
    this.prevTex?.destroy();
    this.prevTex = this.device.createTexture({
      label: 'cartridge prevFrame',
      size: [w, h],
      format: this.pictureFormat,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    this.prevW = w;
    this.prevH = h;
    this.cachedBg = null;
    return this.prevTex;
  }

  private bindGroupFor(
    plateTex: GPUTexture,
    vel: GPUTexture,
    dye: GPUTexture,
    derived: GPUTexture,
    prev: GPUTexture,
    lensStore: GPUBuffer,
    surfaceHeight: GPUTexture,
    mixTex: GPUTexture,
    lensField: GPUTexture,
    plateSurface: GPUBuffer,
    noise: GPUTexture,
  ): GPUBindGroup {
    if (
      this.cachedBg
      && this.cachedPlate === plateTex
      && this.cachedVel === vel
      && this.cachedDye === dye
      && this.cachedDerived === derived
      && this.cachedPrev === prev
      && this.cachedLensStore === lensStore
      && this.cachedSurface === surfaceHeight
      && this.cachedMix === mixTex
      && this.cachedLensField === lensField
      && this.cachedPlateSurface === plateSurface
      && this.cachedNoise === noise
    ) {
      return this.cachedBg;
    }
    this.cachedPlate = plateTex;
    this.cachedVel = vel;
    this.cachedDye = dye;
    this.cachedDerived = derived;
    this.cachedPrev = prev;
    this.cachedLensStore = lensStore;
    this.cachedSurface = surfaceHeight;
    this.cachedMix = mixTex;
    this.cachedLensField = lensField;
    this.cachedPlateSurface = plateSurface;
    this.cachedNoise = noise;
    this.cachedBg = this.device.createBindGroup({
      label: 'cartridge bg',
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.ubo } },
        { binding: 1, resource: this.samp },
        { binding: 2, resource: this.repeatSamp },
        { binding: 3, resource: viewOf(plateTex) },
        { binding: 4, resource: viewOf(vel) },
        { binding: 5, resource: viewOf(dye) },
        { binding: 6, resource: viewOf(derived) },
        { binding: 7, resource: viewOf(prev) },
        { binding: 8, resource: viewOf(this.audioTex) },
        { binding: 9, resource: viewOf(noise) },
        { binding: 10, resource: { buffer: lensStore } },
        { binding: 11, resource: viewOf(surfaceHeight) },
        { binding: 12, resource: viewOf(mixTex) },
        { binding: 13, resource: viewOf(lensField) },
        { binding: 14, resource: { buffer: plateSurface } },
      ],
    });
    return this.cachedBg;
  }

  /**
   * Run the active Cartridge pass from `pair[cur]` into `pair[1 - cur]`, returning the
   * updated target index (or `cur` unchanged while a new shader is still compiling).
   */
  draw(
    encoder: GPUCommandEncoder,
    pair: readonly GPUTexture[],
    cur: number,
    fields: PlateFluidFields | null,
    frame: CartridgeFrameInput,
    timing?: PassTiming,
  ): number {
    if (frame.revision !== this.compilingRevision || this.tryAgain) {
      if (frame.revision !== this.compilingRevision) this.triesLeft = COMPILE_RETRIES;
      this.tryAgain = false;
      this.compilingRevision = frame.revision;
      const lensId = LENS_ID_BY_SOURCE.get(frame.wgsl);
      if (lensId === undefined) this.loadOwn(frame.wgsl, frame.revision, frame.id);
      else this.builtIn(lensId, frame.wgsl, frame.revision, frame.id);
    } else if (this.pipelineRevision !== frame.revision) {
      // Pick up a cached built-in synchronously if prepareRender resolved between frames before its .then() ran,
      // keeping draw() in lockstep with builtInReady() when draw.ts skips the hidden plate under Fractal Tunnel.
      const lensId = LENS_ID_BY_SOURCE.get(frame.wgsl);
      if (lensId !== undefined && WebGPUCartridgePass.builtInReady(this.device, this.pictureFormat, frame.wgsl)) {
        this.builtIn(lensId, frame.wgsl, frame.revision, frame.id);
      }
    }
    if (!this.pipeline) return cur;

    const srcTex = pair[cur];
    const outIdx = 1 - cur;
    const dstTex = pair[outIdx];
    const w = srcTex.width;
    const h = srcTex.height;

    // Pack uniforms into reused Float32Array (zero per-frame allocations)
    const u = this.uniformScratch;
    u[0] = w;
    u[1] = h;
    u[2] = frame.time;
    u[3] = frame.frame;
    u[4] = frame.bpm;
    u[5] = frame.beatPhase;
    u[6] = frame.barPhase;
    u[7] = frame.onset;
    u[8] = frame.energy;
    u[9] = frame.bass;
    u[10] = frame.mid;
    u[11] = frame.treble;
    u[12] = frame.level;
    u[13] = frame.hit;
    u[14] = frame.gain;
    u[15] = frame.speed;
    u[16] = frame.lamp;
    u[17] = frame.night;
    const surfaceHeight = fields?.surfaceHeight ?? null;
    const mixTex = fields?.mix ?? null;
    // By the lens that is drawn, not the one picked: both fields can be live at once, and one lens goes on drawing while the next compiles.
    const ownField = this.pipelineOwnField;
    const drawnOwn = ownField ? fields?.[ownField] ?? null : null;
    const nematicQ = ownField === 'polymerC' ? null : fields?.nematicQ ?? null;
    const lensField = ownField === 'polymerC' ? fields?.polymerC ?? null : nematicQ;
    const faradayEta = ownField === 'walkers' ? null : fields?.faradayEta ?? null;
    const lensStore = ownField === 'walkers' ? fields?.walkers ?? null : faradayEta;
    const plateSurface = fields?.surface ?? null;
    const sonoLight = fields?.sonoLight ?? null;
    u[19] = (fields ? 1 : 0) + (frame.physical ? 2 : 0) + (faradayEta ? 4 : 0) + (surfaceHeight ? 8 : 0) + (mixTex ? 16 : 0) + (nematicQ ? 32 : 0) + (plateSurface ? 64 : 0) + (drawnOwn ? 128 : 0) + (sonoLight ? 256 : 0);
    // The mix, dials and colours are the drawn pipeline's own: while another lens compiles, the scratch keeps the last ones written.
    if (this.pipelineRevision === frame.revision || this.failedRevision === frame.revision) {
      if (this.pipelineRevision === frame.revision) this.pipelineFeedback = frame.usesFeedback;
      u[18] = frame.mix;
      // col0, col1, col2 (vec4f each)
      u[20] = frame.paletteRgb[0]; u[21] = frame.paletteRgb[1]; u[22] = frame.paletteRgb[2]; u[23] = 1;
      u[24] = frame.paletteRgb[3]; u[25] = frame.paletteRgb[4]; u[26] = frame.paletteRgb[5]; u[27] = 1;
      u[28] = frame.paletteRgb[6]; u[29] = frame.paletteRgb[7]; u[30] = frame.paletteRgb[8]; u[31] = 1;
      // 64 parameter floats (u[32..95])
      for (let i = 0; i < CARTRIDGE_MAX_PARAMS; i++) {
        u[32 + i] = frame.params[i] ?? 0;
      }
    }
    // The plate's view (u[96..103]): at rest when no plate hands one, which is what fluidUv assumes.
    const pv = fields?.view;
    u[96] = pv ? pv[0] : 1; u[97] = pv ? pv[1] : 0; u[98] = pv ? pv[2] : 1; u[99] = 0;
    u[100] = pv ? pv[3] : 0.5; u[101] = pv ? pv[4] : 0.5; u[102] = 0; u[103] = 0;
    this.device.queue.writeBuffer(this.ubo, 0, u.buffer, u.byteOffset, u.byteLength);

    if (frame.audioRevision !== this.uploadedAudioRev) {
      this.uploadedAudioRev = frame.audioRevision;
      this.device.queue.writeTexture(
        { texture: this.audioTex },
        frame.audioPixels.buffer as ArrayBuffer,
        { bytesPerRow: CARTRIDGE_AUDIO_BINS * 4, rowsPerImage: 2 },
        [CARTRIDGE_AUDIO_BINS, 2],
      );
    }

    const useHalf = !lensSizeTest.whole && this.pipelineBuiltIn && w > HALF_SIZE_MIN_WIDTH && this.lensMix.ready();
    const tw = useHalf ? Math.ceil(w / 2) : w;
    const th = useHalf ? Math.ceil(h / 2) : h;
    if (!useHalf) this.releaseHalfTexture();
    const lensTarget = useHalf ? this.ensureHalfTexture(tw, th) : dstTex;

    const feedback = this.pipelineFeedback;
    // The drawn lens's own fields, in the places it has no other use for (`ownPlaces`): by the pipeline in hand and not the lens picked, which may still be compiling.
    const own = this.pipelinePlaces;
    const prev = own?.[7] ? fields?.[own[7]] ?? this.blankTex : feedback ? this.ensurePrevTexture(tw, th) : this.blankTex;
    const velTex = fields ? fields.vel : this.blankTex;
    const dyeTex = fields ? fields.dye : this.blankTex;
    const derivedTex = fields ? fields.derived : this.blankTex;
    const bg = this.bindGroupFor(
      srcTex,
      velTex,
      dyeTex,
      derivedTex,
      prev,
      lensStore ?? this.blankStore,
      surfaceHeight ?? this.blankSurface,
      mixTex ?? this.blankTex,
      lensField ?? this.blankNematic,
      plateSurface ?? this.blankPlateSurface,
      own?.[9] ? fields?.[own[9]] ?? this.blankTex : this.noiseTex,
    );

    // Timed like the plate it is drawn over (kit.ts `PassTiming` says why): at full size the lens is the dearest pass of its frame.
    const pass = encoder.beginRenderPass({
      label: 'cartridge',
      timestampWrites: timing?.('cartridge'),
      colorAttachments: [{
        view: viewOf(lensTarget),
        loadOp: 'clear',
        storeOp: 'store',
        clearValue: { r: 0, g: 0, b: 0, a: 1 },
      }],
    });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, bg);
    pass.draw(6);
    pass.end();

    if (feedback && this.prevTex) {
      encoder.copyTextureToTexture(
        { texture: lensTarget },
        { texture: this.prevTex },
        [tw, th, 1],
      );
    }

    // Put the plate's full-resolution detail back after a half-size lens pass,
    // using the drawn lens's own mix (u[18]) and light-space rule.
    if (useHalf) {
      this.lensMix.draw(encoder, this.samp, srcTex, lensTarget, dstTex, u[18], this.pipelineRebuilt && !frame.physical, timing);
    }
    return outIdx;
  }

  dispose(): void {
    this.disposed = true;
    this.releaseHalfTexture();
    this.lensMix.dispose();
    this.prevTex?.destroy();
    this.prevTex = null;
    this.cachedBg = null;
    this.pipeline = null;
    this.disposer.dispose();
  }
}
