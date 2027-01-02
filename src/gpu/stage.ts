/**
 * The WebGPU stage: the canvas, the device, and one frame at a time
 * (docs/webgpu-plan.md). The only stage there is, since the cutover.
 *
 * It started as P1's black plate — the kit, the start-up and the frame loop,
 * proved before anything was drawn with them. The solver, the compositor, the
 * camera, the post chain, the projector and the probe are all passes encoded
 * into this same frame now.
 */

import { requestGpu, type Gpu, type GpuFailure, isGpuFailure } from './device';
import { Disposer, GpuProfiler, PipelineCache } from './kit';
import { chooseScreenRange, halfPixels, probeScreen, SDR_SCREEN, sdrHeld, type ScreenRange } from '../lib/screenRange';

/**
 * Work that rides in the frame's own encoder and submit (PLAN 46n): a
 * solver's readback before the paint, the flash guard's probe after it,
 * each told once the submit has gone (a readback ring maps its slot then;
 * mapped before the submit that copies into it, the submit fails).
 *
 * `after` is given the frame's target and the stage's own view of it, the
 * one the painter drew through (53-13-3c). A rider that reads the picture in
 * a shader binds that view rather than making a second one of the same
 * texture: the probe, and NDI Out when it shrinks the picture to the
 * receiver's size (padGrab.ts). NDI Out at the canvas's own size copies the
 * texture and binds nothing.
 */
export interface FrameRider {
  before?(encoder: GPUCommandEncoder): void;
  after?(encoder: GPUCommandEncoder, target: GPUTexture, view: GPUTextureView): void;
  submitted?(): void;
}

/**
 * Timestamp places in the stage's profiler: the most passes one frame can time.
 *
 * The profiler's usual 32 held the drawing while it was a dozen passes (the
 * splats, the plate, the camera, the finish, a projector's sources and the
 * output). The chain's new effects time up to twenty-one more in one frame:
 * eleven for Living Matter with its three populations on, seven for the optics,
 * one for the lens and two for a poured picture. A look with all of them on
 * would have run past 32, and a pass that finds the profiler full is begun
 * untimed (`GpuProfiler.pass` hands back undefined), which is the fault this
 * was raised to cure: GPU time the governor cannot see. 64 leaves the fullest
 * frame measured so far (`npm run posttimed`, 17 of 64) room to grow; it costs
 * a 128-entry query set and 1 KB buffers, made once.
 */
const STAGE_PASS_SLOTS = 64;

export class WebGPUStage {
  readonly context: GPUCanvasContext;
  readonly format: GPUTextureFormat;
  readonly disposer = new Disposer();
  readonly pipelines: PipelineCache;
  readonly profiler: GpuProfiler;
  /** Frames drawn since the start. */
  frames = 0;
  /**
   * Frames whose painter drew the plate (55-20d). `frames` counts submits, and
   * a submit happens for a painter that declined and for a stage with no
   * painter, which clears to black: a check that read `frames` as "the plate
   * draws" passed on a black one. The engine's loop counts turns, not
   * pictures (`crashLog.beat`), so neither is that answer. This one is.
   */
  paintedFrames = 0;
  /** Frames asked for while the canvas had no texture to give, and so not drawn (13-native-6b-17). */
  skipped = 0;
  /**
   * What puts the picture in a frame. The renderer sets it once; `frame` and
   * `grabFrame` both use it, so what a harness photographs is what the wall
   * gets rather than an empty pass.
   *
   * **It returns whether it painted.** The painter can decline — during a
   * rung change there is a frame or two with no live solver to draw from —
   * and a decline leaves the target exactly as it was acquired, which reads
   * back as every channel zero. A wall harness then measures a picture that
   * was never drawn and calls it a black plate, which is the one thing it
   * exists to catch. Saying so is the difference between a gate that fails
   * once in a few runs for no reason anyone can name and one that is worth
   * believing.
   */
  paint: ((encoder: GPUCommandEncoder, target: GPUTextureView) => boolean) | null = null;
  /** Whether the last frame's painter actually put a picture in the target. */
  painted = false;
  /**
   * What the next frame carries besides the picture (PLAN 46n). Each was a
   * submit of its own a frame: the solvers' readbacks and the probe. The
   * draw writes the list every frame (engine/frame/draw.ts), in place.
   */
  readonly riders: FrameRider[] = [];
  private disposed = false;
  /**
   * What the screen can show (PLAN 52-3, lib/screenRange.ts), decided once,
   * at the start, from the screen's own report and never from whether the
   * browser accepts the canvas. On an HDR screen the canvas is half float
   * for the whole session, and every pass that draws into it or into a
   * texture of the stage's format is built for that: the format cannot
   * change without building them all again. What changes frame by frame is
   * only how the canvas is shown (`screenFor`).
   */
  readonly screen: ScreenRange;
  /** Whether this frame's canvas is shown in its extended range: the screen is HDR and nothing copies the picture. */
  hdrNow = false;
  /** What the finish is told this frame (the uniforms' screenTop and screenGamut): 1 and 0 unless `hdrNow`. */
  screenTop = 1;
  screenGamut = 0;
  /**
   * The screen's `(dynamic-range: high)`, kept: the format is decided once,
   * but a window dragged from the XDR panel to an SDR monitor or projector
   * is on a screen that would clip everything between its white and the
   * assumed top flat, so the extended range follows the screen the window
   * is on now. A MediaQueryList's `matches` is live and costs a read.
   */
  private readonly rangeQuery: MediaQueryList | null;

  private constructor(readonly gpu: Gpu, readonly canvas: HTMLCanvasElement, context: GPUCanvasContext) {
    this.context = context;
    this.pipelines = PipelineCache.for(gpu.device, 'stage');
    this.profiler = new GpuProfiler(gpu.device, this.disposer, gpu.timestamps, STAGE_PASS_SLOTS);
    const probe = probeScreen();
    let screen = chooseScreenRange(probe);
    if (screen.hdr && !this.extendedHolds(screen)) {
      screen = { ...SDR_SCREEN, why: `${screen.why}, but this browser shows its canvas in standard range` };
    }
    this.screen = screen;
    this.format = screen.hdr ? 'rgba16float' : navigator.gpu.getPreferredCanvasFormat();
    // Asked again every frame (a property read), unless HDR was asked for by hand.
    this.rangeQuery = screen.hdr && probe.ask !== 'hdr' ? rangeQuery() : null;
    this.configure();
  }

  /**
   * Whether this browser keeps an extended-range canvas extended. Asked
   * only after the screen has said it has headroom: a browser that does
   * not know `toneMapping` ignores it, configures the canvas anyway and
   * clamps it at white, and only `getConfiguration()` tells the two apart.
   * One that has no `getConfiguration` is taken at its word that it does
   * not (Chromium has had both since 131).
   */
  private extendedHolds(screen: ScreenRange): boolean {
    try {
      this.context.configure({
        device: this.gpu.device, format: 'rgba16float', alphaMode: 'opaque',
        colorSpace: screen.p3 ? 'display-p3' : 'srgb', toneMapping: { mode: 'extended' },
      });
      const got = (this.context as GPUCanvasContext & { getConfiguration?: () => { toneMapping?: { mode?: string } } | null }).getConfiguration?.();
      return got?.toneMapping?.mode === 'extended';
    } catch {
      return false;
    }
  }

  /**
   * How this frame is shown: in the screen's extended range and primaries
   * when it goes straight to the canvas (`direct`, lib/screenRange.ts
   * screenDirect) and nothing holds it SDR, otherwise as every screen has
   * always shown it. Called before the frame's uniforms are packed, which
   * read `screenTop` and `screenGamut`; reconfigures the canvas only on the
   * frame the answer changes (a recording starting, a projector plugged
   * in), and keeps the format, so no pipeline is built again.
   */
  screenFor(direct: boolean): void {
    const hdr = this.screen.hdr && direct && !sdrHeld() && (this.rangeQuery === null || this.rangeQuery.matches);
    if (hdr !== this.hdrNow) {
      this.hdrNow = hdr;
      this.configure();
    }
    this.screenTop = hdr ? this.screen.headroom : 1;
    this.screenGamut = hdr && this.screen.p3 ? 1 : 0;
  }

  /**
   * The device and the canvas, or why not. The canvas must not have been
   * given a WebGL context: a canvas holds one kind of context for life.
   */
  static async start(canvas: HTMLCanvasElement): Promise<WebGPUStage | GpuFailure> {
    const gpu = await requestGpu();
    if (isGpuFailure(gpu)) return gpu;
    const context = canvas.getContext('webgpu');
    if (!context) {
      gpu.device.destroy();
      return { failure: 'no-webgpu', detail: 'the canvas refused a webgpu context' };
    }
    return new WebGPUStage(gpu, canvas, context);
  }

  get device(): GPUDevice { return this.gpu.device; }
  /** Settles when the device is lost (recovery arrives in P4). */
  get lost(): Promise<GPUDeviceLostInfo> { return this.gpu.device.lost; }

  private configure(): void {
    this.context.configure({
      device: this.gpu.device,
      format: this.format,
      alphaMode: 'opaque',
      // COPY_SRC so grabFrame can read the frame: WebGPU has no
      // preserveDrawingBuffer. TEXTURE_BINDING so the flash probe can reduce
      // the frame the wall just got, which is the only luminance worth
      // guarding against.
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING,
      // On an HDR screen (52-3) the half-float canvas is shown extended and
      // in P3 only while hdrNow; otherwise in sRGB's standard range, which
      // clamps at white exactly as the 8-bit canvas does. Not said at all on
      // any other screen, so its canvas is configured as it always was.
      ...(this.screen.hdr ? {
        colorSpace: this.hdrNow && this.screen.p3 ? 'display-p3' : 'srgb',
        toneMapping: { mode: this.hdrNow ? 'extended' : 'standard' },
      } satisfies Partial<GPUCanvasConfiguration> : {}),
    });
  }

  /**
   * Encode and submit one frame into the canvas's current texture.
   *
   * The painter is given the encoder and the frame's target and puts the
   * picture there; with none set the frame is a clear, which is what the black
   * plate was before the compositor arrived.
   *
   * Null when the canvas has no texture to give (13-native-6b-17). A browser
   * canvas always has one, but the Mac helper's canvas is a facade over the
   * wall's imported surfaces (scripts/dawnplate-app.ts), and while the
   * device those surfaces were imported on is lost, and the engine has not
   * yet mounted its replacement, it has none: a frame is drawn in that gap
   * anyway (measured on the Mac helper's control, 6b-17b: the new engine's
   * first frame, which its start draws at once when this stage resolves,
   * outside any helper frame), and `target.createView()` on null threw
   * "Cannot read properties of null (reading 'createView')" into the loop,
   * which logged "a frame threw" and carried on. A frame with nowhere to draw
   * is now a frame skipped here, counted in `skipped`, rather than an
   * exception: nothing was drawn, `painted` says so, and the callers that
   * already tolerate a missing frame (engine/frame/draw.ts) take it as one.
   */
  frame(paint = this.paint): GPUTexture | null {
    const device = this.gpu.device;
    const target = this.context.getCurrentTexture() as GPUTexture | null;
    if (!target) {
      this.painted = false;
      this.skipped++;
      return null;
    }
    /*
      One view of the canvas a frame, made here and handed to everything
      that draws into it or reads it (53-13-3c). The painter drew through one
      and the flash guard's probe, riding after it, made a second of the same
      texture with the same (default) descriptor to read the picture back:
      two `createView` calls a frame for one view's worth of meaning. The
      canvas hands out a new texture every frame (`getCurrentTexture`), so
      this one view is the floor: nothing can keep last frame's.
      `npm run devicecalls` drives this method and counts the views.
    */
    const view = target.createView();
    const encoder = device.createCommandEncoder({ label: 'frame' });
    const riders = this.riders;
    for (let i = 0; i < riders.length; i++) riders[i].before?.(encoder);
    if (paint) {
      // `=== true` rather than a truthiness test: a painter that forgets to
      // say is a painter that has not said, and guessing is what this is for.
      this.painted = paint(encoder, view) === true;
    } else {
      this.painted = false;
      const pass = encoder.beginRenderPass({
        label: 'plate',
        colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
        timestampWrites: this.profiler.pass('plate'),
      });
      pass.end();
    }
    for (let i = 0; i < riders.length; i++) riders[i].after?.(encoder, target, view);
    this.profiler.resolveInto(encoder);
    device.queue.submit([encoder.finish()]);
    for (let i = 0; i < riders.length; i++) riders[i].submitted?.();
    this.profiler.afterSubmit();
    this.frames++;
    if (this.painted) this.paintedFrames++;
    return target;
  }

  /**
   * The picture, read back as RGBA rows from the top. For the harnesses: a
   * presented WebGPU canvas reads black to drawImage, so this draws a frame
   * and copies it out in the same task.
   */
  async grabFrame(): Promise<{ width: number; height: number; pixels: Uint8Array; painted: boolean }> {
    const device = this.gpu.device;
    const tex = this.frame();
    if (!tex) throw new Error('the canvas has no texture to grab');
    const painted = this.painted;
    const { width, height } = tex;
    // A half-float canvas (an HDR screen, 52-3) is eight bytes a pixel, read back as 8-bit levels clamped at white.
    const half = this.format === 'rgba16float';
    const row = Math.ceil((width * (half ? 8 : 4)) / 256) * 256;
    const buf = device.createBuffer({ size: row * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = device.createCommandEncoder({ label: 'grab' });
    encoder.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [width, height]);
    device.queue.submit([encoder.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const padded = new Uint8Array(buf.getMappedRange());
    const pixels = new Uint8Array(width * height * 4);
    const bgra = this.format.startsWith('bgra');
    if (half) {
      pixels.set(halfPixels(padded, row, width, height));
      buf.unmap();
      buf.destroy();
      return { width, height, pixels, painted };
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const s = y * row + x * 4, d = (y * width + x) * 4;
        pixels[d] = padded[s + (bgra ? 2 : 0)];
        pixels[d + 1] = padded[s + 1];
        pixels[d + 2] = padded[s + (bgra ? 0 : 2)];
        pixels[d + 3] = padded[s + 3];
      }
    }
    buf.unmap();
    buf.destroy();
    return { width, height, pixels, painted };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disposer.dispose();
    try { this.context.unconfigure(); } catch { /* already gone */ }
    this.gpu.device.destroy();
  }
}

/** The screen's HDR report as a live query, or none outside a window. */
function rangeQuery(): MediaQueryList | null {
  try { return typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(dynamic-range: high)') : null; } catch { return null; }
}
