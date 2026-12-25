/**
 * Video feedback (docs/filters-plan.md E1, PLAN 59-19): the camera on the
 * wall, fed by our own plate. The shaders and why they are what they are:
 * wgsl/videoLoop.ts.
 *
 * The loop is a ring of its own past pictures. One trip takes Loop Delay
 * seconds, so a step reads the picture from that long ago, not the last one:
 * at a thirtieth the loop is a smear that runs, at a quarter of a second it is
 * separate copies marching in step, and zoom, turn, hue and gain are all "a
 * trip" at either. That is how the real rig behaves (its delay is the camera's
 * and the screen's, or a delay line's), and it is what keeps a look the same
 * at thirty frames a second and at a hundred and twenty: the picture depends
 * on the delay in seconds and not on how often it is drawn.
 *
 * Steps are taken at most sixty times a second, by the show's clock and never
 * by how often the painter runs: a frame grabbed twice, or a paused show, is
 * the same frame. The delay is the nearest whole
 * number of steps, as a real rig's is a whole number of its fields.
 *
 * A step also reads the newest picture, for the lag of the camera's tube
 * (LOOP_LAG in wgsl/videoLoop.ts): without it a delay of two steps or more is
 * that many loops which never meet, shown in turn. The tube holds a picture a
 * step on its way, so the screen is read a step nearer than the delay and a
 * trip still takes Loop Delay. The one thing the lag costs is the shortest
 * trip: the newest picture is the nearest there is to read, so a delay under
 * two steps is two steps (33 ms at sixty a second, 67 ms at thirty).
 */
import { Disposer, PipelineCache, layoutFromWgsl, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { UniformPack } from './uniforms';
import { LOOP_COPY_WGSL, LOOP_LAG, LOOP_LAYOUT, LOOP_STEP_WGSL, LOOP_VIEW_WGSL } from './wgsl/videoLoop';
import type { VisualizerSettings } from '../types';

/** The pictures kept: the longest delay at the most steps a second (0.4 s at 66), and the one being written. */
export const LOOP_LAYERS = 28;
/** Loop Delay's ends, seconds. */
export const LOOP_DELAY_MIN = 1 / 60, LOOP_DELAY_MAX = 0.4;
/** The least time between two steps; a little under a sixtieth, so a display at sixty never skips one for being early. */
const STEP_S = 1 / 66;
/** The loop's lines, at most: a sharper one costs 28 pictures of itself and the lens blurs it anyway. */
export const LOOP_LINES = 720;
/*
  Ten bits a channel and no alpha, four bytes: a half float's eight would be
  200 MB of ring at 720 lines. Eight bits is not enough, since a trail that
  loses a hundredth each trip rounds back to where it was and never goes out.
*/
const RING_FORMAT: GPUTextureFormat = 'rgb10a2unorm';

type Need = 'feedback' | 'feedbackZoom' | 'feedbackTurn' | 'feedbackShiftX' | 'feedbackShiftY' | 'feedbackDelay' | 'feedbackFocus'
  | 'feedbackPeaking' | 'feedbackContrast' | 'feedbackGain' | 'feedbackHue' | 'feedbackKey' | 'feedbackGlass' | 'feedbackGlassTurn' | 'feedbackEdge';
export type LoopSettings = Partial<Pick<VisualizerSettings, Need>>;

export const loopOn = (s: LoopSettings): boolean => (s.feedback ?? 0) > 0.001;

function recipe(device: GPUDevice, name: string, code: string, format: GPUTextureFormat): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, code, name, GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX)] }),
    // Both passes write a texture another pass reads (FLIP_Y in wgsl/plate.ts).
    vertex: { module: module(code), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
    fragment: { module: module(code), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

const RAD = Math.PI / 180;

export class VideoLoop {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly pack = new UniformPack(LOOP_LAYOUT);
  private readonly ubo: GPUBuffer;
  private readonly samp: GPUSampler;
  private readonly blank: GPUTexture;
  private ring: GPUTexture | null = null;
  private layers: GPUTextureView[] = [];
  /** A ring let go this frame, whose last picture the frame's own commands still read. */
  private leaving: GPUTexture | null = null;
  /** When each picture was made, by the show's clock; -1 is none. */
  private readonly madeAt = new Float64Array(LOOP_LAYERS).fill(-1);
  /** The newest picture's layer, -1 with none. */
  private head = -1;
  private steps = 0;
  /** When the loop was switched on: nothing was on the screen before it. */
  private bornAt = 0;
  private readonly viewName: string;

  /** The two pipelines, for `prepareShow`. */
  static prepare(device: GPUDevice, picture: GPUTextureFormat, now: boolean): Prep[] {
    const cache = PipelineCache.for(device, 'post');
    return [
      cache.renderPrep('video loop step', recipe(device, 'video loop step', LOOP_STEP_WGSL, RING_FORMAT), !now),
      cache.renderPrep('video loop copy', recipe(device, 'video loop copy', LOOP_COPY_WGSL, RING_FORMAT), !now),
      cache.renderPrep(`video loop view ${picture}`, recipe(device, 'video loop view', LOOP_VIEW_WGSL, picture), !now),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly picture: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'post');
    this.viewName = `video loop view ${picture}`;
    this.ubo = this.disposer.track(device.createBuffer({ label: 'video loop uniforms', size: LOOP_LAYOUT.size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    // A loop's first trip films a dark screen: a new texture reads as zeros.
    this.blank = this.disposer.track(device.createTexture({ label: 'dark screen', size: [1, 1], format: RING_FORMAT, usage: GPUTextureUsage.TEXTURE_BINDING }));
  }

  /** Steps taken since the loop was made, for the checks. */
  get stepsTaken(): number { return this.steps; }

  /**
   * The ring at the wall's shape. The governor changes the canvas's size in the
   * middle of a show, so a new ring starts from the old one's last picture:
   * emptied, the loop went dark at every change, and one cut free of the plate
   * (Loop Key at either end) never came back. A pixel's difference in width is
   * the canvas's own rounding and changes nothing.
   */
  private ensure(encoder: GPUCommandEncoder, width: number, height: number): void {
    if (this.leaving) { this.disposer.release(this.leaving); this.leaving = null; }
    const h = Math.min(LOOP_LINES, height), w = Math.max(1, Math.round((width * h) / height));
    if (this.ring && Math.abs(this.ring.width - w) <= 1 && this.ring.height === h) return;
    const was = this.ring, last = this.head >= 0 ? this.layers[this.head] : null, at = this.head >= 0 ? this.madeAt[this.head] : -1;
    this.ring = this.disposer.track(this.device.createTexture({
      label: 'video loop ring', size: [w, h, LOOP_LAYERS], format: RING_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.layers = Array.from({ length: LOOP_LAYERS }, (_, i) => this.ring!.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));
    this.clear();
    if (!was) return;
    this.leaving = was;
    const copy = this.pipelines.renderPipeline('video loop copy', recipe(this.device, 'video loop copy', LOOP_COPY_WGSL, RING_FORMAT));
    if (!last || !copy) return;
    const pass = encoder.beginRenderPass({ label: 'video loop copy', colorAttachments: [{ view: this.layers[0], loadOp: 'clear', storeOp: 'store' }] });
    pass.setPipeline(copy);
    pass.setBindGroup(0, groupOf(this.device, copy, [this.samp, last]));
    pass.draw(6);
    pass.end();
    this.head = 0;
    this.madeAt[0] = at;
  }

  private clear(): void { this.madeAt.fill(-1); this.head = -1; }

  /** The picture nearest to `at`, never the one about to be written over. */
  private pictureAt(at: number, writing: number): number {
    // A young loop filmed a dark screen: the first picture stood in here once, and the first trips were as short as the loop was old.
    if (at < this.bornAt - STEP_S / 2) return -1;
    let best = -1, off = Infinity;
    for (let i = 0; i < LOOP_LAYERS; i++) {
      if (i === writing || this.madeAt[i] < 0) continue;
      const d = Math.abs(this.madeAt[i] - at);
      if (d < off) { off = d; best = i; }
    }
    return best;
  }

  /**
   * One frame: a trip round the loop when the clock has moved on by one, and
   * the loop laid over `live` into `out`. False when a pipeline is not built
   * yet: the frame goes on without the loop.
   */
  draw(encoder: GPUCommandEncoder, live: GPUTexture, out: GPUTexture, s: LoopSettings, time: number, physical: boolean): boolean {
    const stepPipe = this.pipelines.renderPipeline('video loop step', recipe(this.device, 'video loop step', LOOP_STEP_WGSL, RING_FORMAT));
    const viewPipe = this.pipelines.renderPipeline(this.viewName, recipe(this.device, 'video loop view', LOOP_VIEW_WGSL, this.picture));
    if (!stepPipe || !viewPipe) return false;
    this.ensure(encoder, live.width, live.height);
    // A clock that went back is a song started again (or a render): the loop starts dark, as it did the first time.
    if (this.head >= 0 && time < this.madeAt[this.head] - 1e-6) this.clear();
    const stepping = this.head < 0 || time - this.madeAt[this.head] >= STEP_S;
    if (this.head < 0) this.bornAt = time;
    if (stepping) this.steps = this.head < 0 ? 1 : this.steps + 1;

    this.pack
      .set('aspect', live.width / live.height)
      .set('amount', s.feedback ?? 0)
      .set('zoom', s.feedbackZoom ?? 1)
      .set('turn', (s.feedbackTurn ?? 0) * RAD)
      .set('shiftX', s.feedbackShiftX ?? 0)
      .set('shiftY', s.feedbackShiftY ?? 0)
      .set('focus', s.feedbackFocus ?? 1)
      .set('peaking', s.feedbackPeaking ?? 0)
      .set('contrast', s.feedbackContrast ?? 0)
      .set('gain', s.feedbackGain ?? 1)
      .set('hue', (s.feedbackHue ?? 0) * RAD)
      .set('key', s.feedbackKey ?? 0.25)
      .set('glass', s.feedbackGlass ?? 0)
      .set('glassTurn', (s.feedbackGlassTurn ?? 0) * RAD)
      .set('edge', Math.max(0, Math.min(1, s.feedbackEdge ?? 0)))
      .set('physical', physical ? 1 : 0)
      .set('step', this.steps >>> 0);
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);

    if (stepping) {
      const to = (this.head + 1) % LOOP_LAYERS;
      const delay = Math.max(LOOP_DELAY_MIN, Math.min(LOOP_DELAY_MAX, s.feedbackDelay ?? LOOP_DELAY_MIN));
      /*
        The tube passes half of a picture on at once, a quarter a step late, an
        eighth two steps late (LOOP_LAG): a step late in all. Read from the
        delay ago, every trip was a step longer than its dial, and a camera that
        turns turned slower for it: by a third at Screen Maze's two steps, a
        sixth at Howlround's five. So the screen is read that much nearer.
      */
      const held = this.head < 0 ? 0 : (time - this.madeAt[this.head]) * LOOP_LAG / (1 - LOOP_LAG);
      const from = this.pictureAt(time - delay + held, to);
      // The newest picture is what is left on the tube; the first step's tube is as dark as its screen.
      this.pass(encoder, 'video loop step', stepPipe, this.layers[to], live, from < 0 ? viewOf(this.blank) : this.layers[from], this.head < 0 ? viewOf(this.blank) : this.layers[this.head]);
      this.madeAt[to] = time;
      this.head = to;
    }
    this.pass(encoder, 'video loop view', viewPipe, viewOf(out), live, this.layers[this.head]);
    return true;
  }

  private pass(encoder: GPUCommandEncoder, label: string, pipe: GPURenderPipeline, to: GPUTextureView, live: GPUTexture, screen: GPUTextureView, last?: GPUTextureView): void {
    const pass = encoder.beginRenderPass({ label, colorAttachments: [{ view: to, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, last ? [this.ubo, this.samp, live, screen, last] : [this.ubo, this.samp, live, screen]));
    pass.draw(6);
    pass.end();
  }

  dispose(): void { this.disposer.dispose(); this.ring = null; this.leaving = null; this.layers = []; this.clear(); }
}
