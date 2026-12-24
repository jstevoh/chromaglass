/**
 * The slit-scan camera (PLAN 59-20, docs/filters-plan.md E4): a camera with a
 * slit where its shutter should be, filming the liquid.
 *
 * What it is. Film runs past a narrow slit without stopping, so each row of it
 * is a different moment of the same line of the subject. Shown again in
 * perspective the line becomes a corridor: Douglas Trumbull's machine for the end of 2001 (1968), and
 * John Whitney's before it. The owner's rule for these looks (2026-12-23) is
 * camera effects as analogue as possible, and no light that is drawn: every
 * colour on these walls was on the liquid when the film passed the slit.
 * Trumbull's artwork stood still and his slit was carried across it; Slit
 * Sweep does that, because our liquid is slow and a slit left standing over it
 * films little but plain streaks.
 *
 * Which way it runs. Theirs came at you, the oldest film nearest, and so did
 * ours as it first shipped. But theirs was cut to a score afterwards and ours
 * is played to a song as it is filmed: with the newest row at the far end, a
 * dot, a kick's band took ten seconds to reach the walls, and the owner
 * would not use either look ("isn't reactive to the music", round five,
 * PLAN 59-46). So the film is shown the other way: the newest row at the rim
 * of the frame and the old running away from you, as a camera filming its own
 * screen shows it. What is played is on the wall within a frame.
 *
 * What is kept is the film, not the pictures. docs/filters-plan.md had each
 * pixel read whole past frames out of a ring, and ten seconds of those at 720
 * lines would be 2.2 GB. A slit only ever sees one line, so its film is one line
 * a row: 1,024 places by 2,048 rows, 16 MB, and ten seconds deep.
 *
 * The film runs by the show's own seconds, so it is the same length at thirty
 * frames a second and at a hundred and twenty, and a paused show stops it. A
 * camera just switched on finds its film already printed end to end off the
 * liquid as it stands, where film that began blank opened on ten seconds of
 * black.
 */
import { Disposer, PipelineCache, layoutFromWgsl, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { UniformPack } from './uniforms';
import { hypot } from '../lib/hypot.ts';
import { SLIT_DEFAULTS, SLIT_GEL, SLIT_GEL_SPAN, SLIT_LAMP_READY, SLIT_SHAPES, stepSlitLamp, type SlitLamp, type SlitSettings } from '../lib/slitScan';
import { SLIT_AHEAD, SLIT_DEEP, SLIT_EXPOSE_WGSL, SLIT_LAYOUT, SLIT_ROWS, SLIT_SWING, SLIT_VIEW_WGSL, SLIT_WALL, SLIT_WIDE } from './wgsl/slitScan';

/** Rows a second at Slit Speed 1. */
export const SLIT_RATE = 192;
/** Seconds the motor takes to come most of the way to a faster speed, and to a slower one: a cord from the song's level is a run-up through a build and a coast after it, not a lurch at every bar. */
const PACE_UP = 1.5, PACE_DOWN = 3;
/** How much brighter the lamp behind the slit is at Slit Flash 1. */
const FLASH = 1.4;
/** How much of the light the shutter stops at Slit Shutter 1, and how many rows of film its blade takes to cross the slit. */
const SHUT = 0.92, SHUT_ROWS = 2;
const FILM_FORMAT: GPUTextureFormat = 'rgba16float';
/** A row lies over what was printed there ahead of it, as much as its alpha says. */
const OVER: GPUBlendState = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };

function recipe(device: GPUDevice, name: string, code: string, format: GPUTextureFormat, blend?: GPUBlendState): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, code, name, GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(code), entryPoint: 'vs' },
    fragment: { module: module(code), entryPoint: 'fs', targets: [blend ? { format, blend } : { format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class SlitCamera {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly pack = new UniformPack(SLIT_LAYOUT);
  private readonly ubo: GPUBuffer;
  private readonly samp: GPUSampler;
  private readonly film: GPUTexture;
  /** Rows run past the slit, and the second they were at; no film yet below 0. */
  private at = 0;
  private when = -1;
  private pace = 0;
  private turn = 0;
  private shape = -1;
  private lamp: SlitLamp = { ...SLIT_LAMP_READY };
  /** The shutter: what its dial asked last frame, the row of film its last crossing is on, and how dark. */
  private shutAsked = 0;
  /** The gel: what its dial asked last frame, and where along the slit the flag was last dropped. */
  private gelAsked = 0;
  private gelAt = 0.1;
  private shutRow = -1e9;
  private shutDeep = 0;

  /** The two pipelines, for `prepareShow`. */
  static prepare(device: GPUDevice, picture: GPUTextureFormat, now: boolean): Prep[] {
    const cache = PipelineCache.for(device, 'post');
    return [
      cache.renderPrep('slit expose', recipe(device, 'slit expose', SLIT_EXPOSE_WGSL, FILM_FORMAT, OVER), !now),
      cache.renderPrep('slit view', recipe(device, 'slit view', SLIT_VIEW_WGSL, picture), !now),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly picture: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'post');
    this.ubo = this.disposer.track(device.createBuffer({ label: 'slit uniforms', size: SLIT_LAYOUT.size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' });
    this.film = this.disposer.track(device.createTexture({
      label: 'slit film', size: [SLIT_WIDE, SLIT_ROWS], format: FILM_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
  }

  /** Rows of film run so far, for the checks. */
  get rowsRun(): number { return this.at; }

  /** One frame: the film that ran since the last one exposed, and the film shown in `out`. False when a pipeline is not built yet, and the frame goes on without it. */
  draw(encoder: GPUCommandEncoder, live: GPUTexture, out: GPUTexture, s: Partial<SlitSettings>, seconds: number): boolean {
    const expose = this.pipelines.renderPipeline('slit expose', recipe(this.device, 'slit expose', SLIT_EXPOSE_WGSL, FILM_FORMAT, OVER));
    const view = this.pipelines.renderPipeline('slit view', recipe(this.device, 'slit view', SLIT_VIEW_WGSL, this.picture));
    if (!expose || !view) return false;
    const within = (v: number | undefined, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, typeof v === 'number' && Number.isFinite(v) ? v : d));
    const shape = Math.max(0, SLIT_SHAPES.findIndex(k => k.id === s.slitShape)), speed = within(s.slitSpeed, SLIT_DEFAULTS.slitSpeed, 0, 4);
    const turnRow = within(s.slitTurn, SLIT_DEFAULTS.slitTurn, -1, 1) * 2 * Math.PI / SLIT_ROWS;
    // A clock that went back is a song started again, or a render; another slit is another camera: fresh film either way.
    const fresh = this.when < 0 || seconds < this.when - 1e-6 || shape !== this.shape;
    const dt = fresh ? 0 : seconds - this.when;
    this.when = seconds; this.shape = shape;
    if (fresh) { this.at = 0; this.pace = speed; this.turn = 0; }
    this.pace += (speed - this.pace) * (1 - Math.exp(-dt / (speed > this.pace ? PACE_UP : PACE_DOWN)));
    const from = Math.floor(this.at), ran = this.pace * SLIT_RATE * dt;
    this.at += ran;
    this.turn = (this.turn + ran * turnRow) % (2 * Math.PI);
    const rows = fresh ? SLIT_ROWS : Math.min(SLIT_ROWS, Math.floor(this.at) - from);
    const last = Math.floor(this.at) % SLIT_ROWS;

    // The flash lamp (lib/slitScan.ts): down with its dial at once, up only as a flash from a full charge, or at a creep.
    const ask = within(s.slitFlash, SLIT_DEFAULTS.slitFlash, 0, 1);
    if (fresh) { this.lamp = { ...SLIT_LAMP_READY, flash: ask, asked: ask }; this.shutRow = -1e9; this.shutDeep = 0; }
    this.lamp = stepSlitLamp(this.lamp, ask, dt);
    /*
      The shutter's blade crosses the slit once for each hit, however long the
      hit's tail: a few rows of film, a hairline. By the hit's whole length it
      was a band a fifth of the wall wide at the rim, eight times a second on a
      hi-hat. The line is by the row, so every frame that prints those rows
      (ahead, and again as they run) leaves the same ones dark.
    */
    const shut = within(s.slitShut, SLIT_DEFAULTS.slitShut, 0, 1);
    if (shut > this.shutAsked + 0.05) { this.shutRow = this.at + SHUT_ROWS + 2; this.shutDeep = shut; }
    else if (this.at < this.shutRow) this.shutDeep = Math.max(this.shutDeep, shut);
    this.shutAsked = shut;
    // Each hit drops the gel at another place: on by the golden section, which comes back to nowhere.
    const gel = within(s.slitGel, SLIT_DEFAULTS.slitGel, 0, 1), light = 1 + FLASH * this.lamp.flash;
    if (gel > this.gelAsked + 0.05) this.gelAt = (this.gelAt + 0.382) % 1;
    this.gelAsked = gel;
    const short = Math.min(live.width, live.height), hx = live.width / short / 2, hy = live.height / short / 2;
    this.pack
      .set('hs', hx, hy)
      // Nobody's camera stands dead centre for long: the far end wanders a few hundredths, by the film and so not with the beat.
      .set('eye', 0.07 * Math.sin(this.at * 0.0016), 0.05 * Math.sin(this.at * 0.0012))
      .set('px', 1 / short)
      .set('shape', shape)
      .set('amount', within(s.slitScan, SLIT_DEFAULTS.slitScan, 0, 1))
      .set('place', within(s.slitAt, SLIT_DEFAULTS.slitAt, 0, 1))
      .set('sweep', within(s.slitSweep, SLIT_DEFAULTS.slitSweep, 0, 1))
      .set('phase', (Math.floor(this.at) % SLIT_SWING) * 2 * Math.PI / SLIT_SWING)
      .set('at', this.at % SLIT_ROWS)
      .set('reach', 520 + 1480 * within(s.slitReach, SLIT_DEFAULTS.slitReach, 0, 1))
      .set('turn', this.turn)
      .set('turnRow', turnRow)
      .set('last', last)
      .set('lamp', light)
      .set('gel', ...SLIT_GEL.map(g => 1 + (g - 1) * gel) as [number, number, number])
      .set('gelAt', this.gelAt)
      .set('gelSpan', SLIT_GEL_SPAN)
      // Out of the ring once the film has run on past it, so the same rows are not dark again a film's length later.
      .set('shutRow', this.at - this.shutRow < 4 * SLIT_AHEAD ? ((this.shutRow % SLIT_ROWS) + SLIT_ROWS) % SLIT_ROWS : -1e6)
      .set('shut', SHUT * this.shutDeep)
      .set('shutRows', SHUT_ROWS)
      .set('near', SLIT_WALL * SLIT_DEEP / (hypot(hx, hy) + 0.09))
      // More rows than were printed ahead (a long stall): nothing to go from, so all of them see this picture.
      .set('ran', fresh || rows > SLIT_AHEAD ? 0 : rows);
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);

    if (rows > 0) {
      const pass = encoder.beginRenderPass({ label: 'slit expose', colorAttachments: [{ view: viewOf(this.film), loadOp: fresh ? 'clear' : 'load', storeOp: 'store' }] });
      pass.setPipeline(expose);
      pass.setBindGroup(0, groupOf(this.device, expose, [this.ubo, this.samp, live]));
      // The film is a ring: a run over its end is printed in two pieces.
      const start = (last - rows + 1 + SLIT_ROWS) % SLIT_ROWS, long = Math.min(SLIT_ROWS, rows + SLIT_AHEAD), first = Math.min(long, SLIT_ROWS - start);
      pass.setScissorRect(0, start, SLIT_WIDE, first);
      pass.draw(3);
      if (long > first) { pass.setScissorRect(0, 0, SLIT_WIDE, long - first); pass.draw(3); }
      pass.end();
    }
    const pass = encoder.beginRenderPass({ label: 'slit view', colorAttachments: [{ view: viewOf(out), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    pass.setPipeline(view);
    pass.setBindGroup(0, groupOf(this.device, view, [this.ubo, this.samp, live, this.film]));
    pass.draw(3);
    pass.end();
    return true;
  }

  dispose(): void { this.disposer.dispose(); }
}
