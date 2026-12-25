/**
 * Analogue video (PLAN 59-19b): the raster, the lost sync, the colouriser and the
 * tape. The shaders and why they are what they are: wgsl/videoSignal.ts.
 *
 * After the feedback loop and before the film stock: a wall filmed off a tube
 * is what these were for, and what is then photographed is the tube.
 *
 * It keeps nothing between frames but where the picture has rolled to, which
 * is a speed added up over the show's seconds, so a hand on the dial speeds
 * the roll and never makes it jump: brought back to 0 (or with the tape taken
 * off), the picture runs on to square in its frame and the bar closes.
 */
import { Disposer, PipelineCache, layoutFromWgsl, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { UniformPack } from './uniforms';
import { BLANKING, RASTER_LINES_MAX, RASTER_SEGMENTS, RASTER_WGSL, SIGNAL_LAYOUT, SIGNAL_WGSL } from './wgsl/videoSignal';
import type { SceneMapping, VisualizerSettings } from '../types';

type Need = 'tape' | 'tapeTear' | 'tapeRoll' | 'tapeSmear' | 'tapeSnow' | 'tapeLines' | 'glitch'
  | 'colorizer' | 'colorizerBands' | 'colorizerTurn' | 'raster' | 'rasterLines' | 'rasterHeight' | 'rasterSmooth';
export type SignalSettings = Partial<Pick<VisualizerSettings, Need>>;

const up = (v: number | undefined): boolean => (v ?? 0) > 0.001;
export const signalOn = (s: SignalSettings): boolean => up(s.tape) || up(s.glitch) || up(s.colorizer) || up(s.raster);

/**
 * Whether a cord plays one of these from 0. A kick on Lost Sync over a clean plate
 * asks for the chain for a third of a second at a time, and a chain built and
 * let go on every kick is two full pictures of memory a beat: it is kept while
 * the cord is there.
 */
export const corded = (s: { sceneMappings?: SceneMapping[] }, keys: readonly string[]): boolean =>
  (s.sceneMappings ?? []).some((m) => m.depth !== 0 && keys.includes(m.setting));
export const SIGNAL_AMOUNTS = ['tape', 'glitch', 'colorizer', 'raster'] as const;

/** The least tape that still rolls, the speed a let-go picture runs home at (frames a second), and how long the bar takes to open or close. */
const ROLL_TAPE = 0.1, HOME_SPEED = 0.6, BAR_S = 0.4;
/** The noise's frames a second, and where its clock comes round: past an hour a 32-bit float has not a frame of seconds left to spare. */
const FIELD_RATE = 30, CLOCK_WRAP_S = 3600;

function recipe(device: GPUDevice, name: string, code: string, format: GPUTextureFormat, lines: boolean): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, code, name, GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX)] }),
    // Both passes write a texture another pass reads (FLIP_Y in wgsl/plate.ts).
    vertex: { module: module(code), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
    // Two beams on one spot are twice the light.
    fragment: { module: module(code), entryPoint: 'fs', targets: [lines ? { format, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } } } : { format }] },
    primitive: { topology: (lines ? 'triangle-strip' : 'triangle-list') as GPUPrimitiveTopology },
  });
}

export class VideoSignal {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly pack = new UniformPack(SIGNAL_LAYOUT);
  private readonly ubo: GPUBuffer;
  private readonly samp: GPUSampler;
  private rolled = 0;
  private bar = 0;
  private last = -1;

  static prepare(device: GPUDevice, picture: GPUTextureFormat, now: boolean): Prep[] {
    const cache = PipelineCache.for(device, 'post');
    return [
      cache.renderPrep(`raster ${picture}`, recipe(device, 'raster', RASTER_WGSL, picture, true), !now),
      cache.renderPrep(`video signal ${picture}`, recipe(device, 'video signal', SIGNAL_WGSL, picture, false), !now),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly picture: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'post');
    this.ubo = this.disposer.track(device.createBuffer({ label: 'video signal uniforms', size: SIGNAL_LAYOUT.size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  }

  /**
   * The passes this look asks for, from `pair[cur]`, and which of the pair the
   * picture is in after them. A pipeline not built yet is a pass not drawn.
   */
  draw(encoder: GPUCommandEncoder, pair: readonly GPUTexture[], cur: number, s: SignalSettings, seconds: number, physical: boolean): number {
    // The roll, added up; a clock that went back is a show started again, square in its frame.
    if (this.last < 0 || seconds < this.last) { this.rolled = 0; this.bar = 0; }
    else {
      const dt = seconds - this.last, speed = (s.tape ?? 0) > ROLL_TAPE ? s.tapeRoll ?? 0 : 0;
      if (speed) this.rolled = (((this.rolled + speed * dt) % 1) + 1) % 1;
      // Let go: on to square by the nearer way, and only there does the bar close.
      else if (this.rolled > 0) this.rolled = this.rolled < 0.5 ? Math.max(0, this.rolled - HOME_SPEED * dt) : this.rolled + HOME_SPEED * dt >= 1 ? 0 : this.rolled + HOME_SPEED * dt;
      const open = speed || this.rolled ? BLANKING : 0, most = BLANKING * dt / BAR_S;
      this.bar += Math.max(-most, Math.min(most, open - this.bar));
    }
    this.last = seconds;
    const wrapped = seconds % CLOCK_WRAP_S;
    const lines = Math.max(8, Math.min(RASTER_LINES_MAX, Math.round(s.rasterLines ?? 90)));
    this.pack
      .set('resolution', pair[cur].width, pair[cur].height)
      .set('physical', physical ? 1 : 0)
      .set('seconds', wrapped)
      .set('field', Math.floor(wrapped * FIELD_RATE + 1e-4))
      .set('raster', Math.min(1, s.raster ?? 0))
      .set('rasterLines', lines)
      .set('rasterHeight', s.rasterHeight ?? 0.2)
      .set('rasterSmooth', Math.max(0, Math.min(1, s.rasterSmooth ?? 0)))
      .set('glitch', s.glitch ?? 0)
      .set('colorizer', s.colorizer ?? 0)
      .set('bands', Math.max(2, Math.round(s.colorizerBands ?? 6)))
      .set('bandTurn', (((s.colorizerTurn ?? 0) / 360) % 1 + 1) % 1)
      .set('tape', s.tape ?? 0)
      .set('tear', s.tapeTear ?? 0)
      .set('roll', this.rolled)
      .set('bar', this.bar)
      .set('smear', s.tapeSmear ?? 0)
      .set('snow', s.tapeSnow ?? 0)
      .set('lines', s.tapeLines ?? 0);
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);
    if (up(s.raster)) cur = this.pass(encoder, 'raster', RASTER_WGSL, true, pair, cur, 2 * (RASTER_SEGMENTS + 1), lines + 1);
    if (up(s.tape) || up(s.glitch) || up(s.colorizer)) cur = this.pass(encoder, 'video signal', SIGNAL_WGSL, false, pair, cur, 6, 1);
    return cur;
  }

  private pass(encoder: GPUCommandEncoder, name: string, code: string, lines: boolean, pair: readonly GPUTexture[], cur: number, vertices: number, instances: number): number {
    const pipe = this.pipelines.renderPipeline(`${name} ${this.picture}`, recipe(this.device, name, code, this.picture, lines));
    if (!pipe) return cur;
    const to = 1 - cur;
    const pass = encoder.beginRenderPass({ label: name, colorAttachments: [{ view: viewOf(pair[to]), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.ubo, this.samp, pair[cur]]));
    pass.draw(vertices, instances);
    pass.end();
    return to;
  }

  dispose(): void { this.disposer.dispose(); }
}
