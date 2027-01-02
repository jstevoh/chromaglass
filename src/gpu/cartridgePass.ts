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
import { Disposer, type PassTiming } from './kit';
import { viewOf } from './groupCache';
import { CARTRIDGE_UNIFORM_FLOATS, wrapCartridgeWgsl } from './wgsl/cartridge';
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

export class WebGPUCartridgePass {
  private readonly disposer = new Disposer();
  private readonly ubo: GPUBuffer;
  private readonly uniformScratch = new Float32Array(CARTRIDGE_UNIFORM_FLOATS);
  private readonly samp: GPUSampler;
  private readonly repeatSamp: GPUSampler;
  private readonly bindGroupLayout: GPUBindGroupLayout;
  private readonly pipelineLayout: GPUPipelineLayout;
  private readonly noiseTex: GPUTexture;
  private readonly audioTex: GPUTexture;
  private readonly blankTex: GPUTexture;
  private readonly blankStore: GPUBuffer;
  private readonly blankSurface: GPUTexture;
  private readonly blankNematic: GPUTexture;
  private readonly blankPlateSurface: GPUBuffer;

  private prevTex: GPUTexture | null = null;
  private prevW = 0;
  private prevH = 0;
  private pipeline: GPURenderPipeline | null = null;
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
  private cachedFaraday: GPUBuffer | null = null;
  private cachedSurface: GPUTexture | null = null;
  private cachedMix: GPUTexture | null = null;
  private cachedNematic: GPUTexture | null = null;
  private cachedPlateSurface: GPUBuffer | null = null;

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

    this.bindGroupLayout = device.createBindGroupLayout({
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
    this.pipelineLayout = device.createPipelineLayout({
      label: 'cartridge pipeline layout',
      bindGroupLayouts: [this.bindGroupLayout],
    });

    this.noiseTex = this.disposer.track(device.createTexture({
      label: 'cartridge noise',
      size: [NOISE_SIDE, NOISE_SIDE],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    const noiseBytes = buildNoisePixels();
    device.queue.writeTexture(
      { texture: this.noiseTex },
      noiseBytes.buffer as ArrayBuffer,
      { bytesPerRow: NOISE_SIDE * 4, rowsPerImage: NOISE_SIDE },
      [NOISE_SIDE, NOISE_SIDE],
    );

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
  }

  /** Compile a Cartridge WGSL shader safely inside a validation error scope so bad user code never breaks the device. */
  async compile(wgslBody: string, revision: number, id: string): Promise<{ ok: boolean; error: string }> {
    const src = wrapCartridgeWgsl(wgslBody);
    this.device.pushErrorScope('validation');
    const mod = this.device.createShaderModule({ label: `cartridge:${id}`, code: src });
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
      pipe = await this.device.createRenderPipelineAsync({
        label: `cartridge:${id}`,
        layout: this.pipelineLayout,
        vertex: { module: mod, entryPoint: 'vs', constants: { FLIP_Y: -1 } },
        fragment: { module: mod, entryPoint: 'fs', targets: [{ format: this.pictureFormat }] },
        primitive: { topology: 'triangle-list' },
      });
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
    /*
      Only the revision asked for last is taken. This read "at or after":
      with lens 3 still compiling and lens 1 picked, 3's pipeline arrived
      later, passed (100003 >= 100001) and was drawn under lens 1's name
      until the next pick.
    */
    if (!this.disposed && revision === this.compilingRevision) {
      this.pipeline = pipe;
      this.pipelineRevision = revision;
      reportCartridgeCompile(revision, id, true, '');
    }
    return { ok: true, error: '' };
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
    faradayEta: GPUBuffer,
    surfaceHeight: GPUTexture,
    mixTex: GPUTexture,
    nematicQ: GPUTexture,
    plateSurface: GPUBuffer,
  ): GPUBindGroup {
    if (
      this.cachedBg
      && this.cachedPlate === plateTex
      && this.cachedVel === vel
      && this.cachedDye === dye
      && this.cachedDerived === derived
      && this.cachedPrev === prev
      && this.cachedFaraday === faradayEta
      && this.cachedSurface === surfaceHeight
      && this.cachedMix === mixTex
      && this.cachedNematic === nematicQ
      && this.cachedPlateSurface === plateSurface
    ) {
      return this.cachedBg;
    }
    this.cachedPlate = plateTex;
    this.cachedVel = vel;
    this.cachedDye = dye;
    this.cachedDerived = derived;
    this.cachedPrev = prev;
    this.cachedFaraday = faradayEta;
    this.cachedSurface = surfaceHeight;
    this.cachedMix = mixTex;
    this.cachedNematic = nematicQ;
    this.cachedPlateSurface = plateSurface;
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
        { binding: 9, resource: viewOf(this.noiseTex) },
        { binding: 10, resource: { buffer: faradayEta } },
        { binding: 11, resource: viewOf(surfaceHeight) },
        { binding: 12, resource: viewOf(mixTex) },
        { binding: 13, resource: viewOf(nematicQ) },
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
      void this.compile(frame.wgsl, frame.revision, frame.id);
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
    const faradayEta = fields?.faradayEta ?? null;
    const surfaceHeight = fields?.surfaceHeight ?? null;
    const mixTex = fields?.mix ?? null;
    const nematicQ = fields?.nematicQ ?? null;
    const plateSurface = fields?.surface ?? null;
    u[19] = (fields ? 1 : 0) + (frame.physical ? 2 : 0) + (faradayEta ? 4 : 0) + (surfaceHeight ? 8 : 0) + (mixTex ? 16 : 0) + (nematicQ ? 32 : 0) + (plateSurface ? 64 : 0);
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

    const feedback = this.pipelineFeedback;
    const prev = feedback ? this.ensurePrevTexture(w, h) : this.blankTex;
    const velTex = fields ? fields.vel : this.blankTex;
    const dyeTex = fields ? fields.dye : this.blankTex;
    const derivedTex = fields ? fields.derived : this.blankTex;
    const bg = this.bindGroupFor(
      srcTex,
      velTex,
      dyeTex,
      derivedTex,
      prev,
      faradayEta ?? this.blankStore,
      surfaceHeight ?? this.blankSurface,
      mixTex ?? this.blankTex,
      nematicQ ?? this.blankNematic,
      plateSurface ?? this.blankPlateSurface,
    );

    // Timed like the plate it is drawn over (kit.ts `PassTiming` says why): at full size the lens is the dearest pass of its frame.
    const pass = encoder.beginRenderPass({
      label: 'cartridge',
      timestampWrites: timing?.('cartridge'),
      colorAttachments: [{
        view: viewOf(dstTex),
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
        { texture: dstTex },
        { texture: this.prevTex },
        [w, h, 1],
      );
    }
    return outIdx;
  }

  dispose(): void {
    this.disposed = true;
    this.prevTex?.destroy();
    this.prevTex = null;
    this.cachedBg = null;
    this.pipeline = null;
    this.disposer.dispose();
  }
}
