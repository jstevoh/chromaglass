/**
 * The sound in the dish and the bubbles that shine in it, carried beside the
 * plate (PLAN 34a-22-sonoluminescence).
 *
 * Made by `FluidCover.stepBeside` the first step a look shows Physics Lens 9
 * (Sonolum) and dropped the step it does not, so every other look pays no
 * pass, no memory and no line of a dispatch for it, and its liquid moves as
 * it always did (`npm run sonofield` holds both). The physics, the numbers
 * and one bubble's table are in lib/sono.ts, the kernels in wgsl/sono.ts.
 *
 * The lens reads two textures: `light`, each bubble's own light where it
 * went, as an eye keeps it, and `glow`, that light loose in the liquid and
 * coloured by the dye it met. The solver takes `flow`, the speed in metres a
 * second the bubbles' drag would hold the liquid to, through the kernel the
 * shaken dish's mean flow goes in by (`addFaraday`, wgsl/fluid/forces.ts).
 *
 * Nothing here draws a number of its own: the crevices are laid once from a
 * fixed seed and the dice are thrown from a bubble's place in the list and
 * the step's own count, so the same show comes out the same twice.
 */
import { hypot } from '../lib/hypot';
import { Disposer, type PassTiming, PipelineCache, type RenderRecipe, bindGroup, layoutFromWgsl, type Prep } from './kit';
import type { Opening } from './opening';
import { SONO_FADE_WGSL, SONO_GLOW_SWEEPS, SONO_KERNELS, SONO_STREAK_WGSL, SONO_TURNS, type SonoKernel } from './wgsl/sono';
import { SONO_BUBBLES, SONO_CYCLES, SONO_EYE_S, SONO_LENS_TYPE, SONO_N, SONO_RIM_M, SONO_ROWS, SONO_SITES, SONO_SLOW, SONO_STEPS, SONO_WAIT_S } from '../lib/sono';

const LIGHT_FORMAT: GPUTextureFormat = 'r16float';
const CELLS = SONO_N * SONO_N;
/** Bytes of one bubble (wgsl/sono.ts, Bubble). */
const BUBBLE_BYTES = 32;
/** Cells across the picture of the bubbles: a tenth of a millimetre each, a projector's pixel. A small grid is a phone's or a slow machine's, and half as fine. */
const lightSide = (n: number) => (n >= 384 ? 2048 : 1024);
/** The longest the sound is stepped for in one go, in sixtieths of a second: past it a slow frame would only make the next one slower. */
const MOST = 3;
let made = 0;

/** A copy of all of it, on its way from one solver to the next. */
export interface SonoCarry { readonly buffers: GPUBuffer[]; readonly light: GPUTexture; readonly glow: GPUTexture; readonly beat: number; readonly owed: number; readonly tick: number; readonly parity: number }

/** Where a bubble can start: crevices strewn over the glass, the same ones every night (a fixed seed through a plain congruential step). */
export function sonoSites(): Float32Array<ArrayBuffer> {
  const out = new Float32Array(SONO_SITES * 2);
  let seed = 7;
  const roll = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < SONO_SITES;) {
    const x = (roll() * 2 - 1) * SONO_RIM_M, y = (roll() * 2 - 1) * SONO_RIM_M;
    if (hypot(x, y) < SONO_RIM_M - 0.001) { out[i * 2] = x; out[i * 2 + 1] = y; i++; }
  }
  return out;
}

const drawRecipe = (device: GPUDevice, name: string, code: string, factor: GPUBlendFactor, add: GPUBlendFactor): RenderRecipe => (module) => ({
  label: name,
  layout: device.createPipelineLayout({ label: name, bindGroupLayouts: code.includes('@group(0)') ? [layoutFromWgsl(device, code, name, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)] : [] }),
  vertex: { module: module(code), entryPoint: 'vs' },
  fragment: { module: module(code), entryPoint: 'fs', targets: [{ format: LIGHT_FORMAT, blend: { color: { srcFactor: add, dstFactor: factor, operation: 'add' }, alpha: { srcFactor: add, dstFactor: factor, operation: 'add' } } }] },
  primitive: { topology: name === 'sonoFade' ? 'triangle-list' : 'triangle-strip' },
});
const recipes = (device: GPUDevice) => ({
  sonoFade: drawRecipe(device, 'sonoFade', SONO_FADE_WGSL, 'constant', 'zero'),
  sonoStreak: drawRecipe(device, 'sonoStreak', SONO_STREAK_WGSL, 'one', 'one'),
});

export class SonoPlate {
  /** The speed the bubbles' drag holds the liquid to, and which plate's it is (for the solver's kept bind groups). */
  readonly flow: { readonly zu: GPUBuffer; readonly n: number; readonly id: string };
  /** Each bubble's light where it went: brightest-drive bubbles to a square millimetre of the dish. */
  readonly light: GPUTexture;
  /** That light loose in the liquid, each primary less what the dye took, in the same unit. */
  readonly glow: GPUTexture;
  private readonly disposer = new Disposer();
  private readonly pipes: Record<SonoKernel, GPUComputePipeline | null>;
  private readonly fade: GPURenderPipeline | null;
  private readonly streak: GPURenderPipeline | null;
  private readonly args: GPUBuffer;
  private readonly nums = new Float32Array(8);
  /** What a grid move carries, in a fixed order: the sound's two moments, the bubbles, what they took, the cells, the glow. */
  private readonly kept: GPUBuffer[];
  private readonly sums: GPUBuffer;
  private readonly bubbles: GPUBuffer;
  private readonly waves: GPUBindGroup[][] = [];
  private readonly amps: GPUBindGroup[] = [];
  private readonly lives: GPUBindGroup[] = [];
  private readonly turns: GPUBuffer[] = [];
  private readonly shades: GPUBuffer[] = [];
  private readonly showGroup: GPUBindGroup | null = null;
  private readonly streakGroup: GPUBindGroup | null = null;
  private readonly read: { bed: GPUBuffer; room: GPUBuffer; field: GPUBuffer; near: GPUBuffer; rows: GPUBuffer; glow: GPUBuffer };
  private readonly bedGroups = new WeakMap<GPUTexture, WeakMap<GPUTexture, GPUBindGroup>>();
  private readonly moveGroups = new WeakMap<GPUTexture, GPUBindGroup[]>();
  private readonly glowGroups = new WeakMap<GPUTexture, GPUBindGroup[]>();
  /** The sounder's step in its cycle, which of the two moments is the present one, steps of sound owed, and how many steps there have been. */
  private beat = 0;
  private parity = 0;
  private owed = 0;
  private tick = 0;
  private rested = false;

  /** The kernels: waited for when the show opens on this lens, built behind it when it does not (prepare.ts). */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'sono');
    const later = open.physicsLens !== SONO_LENS_TYPE;
    const draw = recipes(device);
    return [
      ...(Object.keys(SONO_KERNELS) as SonoKernel[]).map((k) => cache.computePrep(k, SONO_KERNELS[k], later)),
      ...(Object.keys(draw) as (keyof typeof draw)[]).map((k) => cache.renderPrep(k, draw[k], later)),
    ];
  }

  constructor(private readonly device: GPUDevice, grid: number) {
    const cache = PipelineCache.for(device, 'sono');
    this.pipes = Object.fromEntries((Object.keys(SONO_KERNELS) as SonoKernel[]).map((k) => [k, cache.computePipeline(k, SONO_KERNELS[k])])) as Record<SonoKernel, GPUComputePipeline | null>;
    const draw = recipes(device);
    this.fade = cache.renderPipeline('sonoFade', draw.sonoFade);
    this.streak = cache.renderPipeline('sonoStreak', draw.sonoStreak);
    const uniform = (label: string, v?: number[]) => {
      const b = this.disposer.track(device.createBuffer({ label, size: v ? 16 : 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      if (v) device.queue.writeBuffer(b, 0, new Float32Array([...v, 0, 0, 0, 0].slice(0, 4)));
      return b;
    };
    const store = (label: string, bytes: number, data?: Float32Array<ArrayBuffer>) => {
      const b = this.disposer.track(device.createBuffer({ label, size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
      if (data) device.queue.writeBuffer(b, 0, data);
      return b;
    };
    this.args = uniform('sono args');
    const wave = [store('sono wave a', CELLS * 4), store('sono wave b', CELLS * 4)];
    this.sums = store('sono sums', CELLS * 16);
    this.bubbles = store('sono bubbles', SONO_BUBBLES * BUBBLE_BYTES);
    const room = store('sono room', CELLS * 16);
    const glow = store('sono glow', CELLS * 16);
    this.kept = [...wave, this.sums, this.bubbles, room, glow];
    const rows = new Float32Array(SONO_ROWS.length * 8);
    SONO_ROWS.forEach((r, i) => rows.set(r, i * 8));
    this.read = { bed: store('sono bed', CELLS * 16), room, field: store('sono field', CELLS * 16), near: store('sono near', SONO_BUBBLES * 16), rows: store('sono rows', rows.byteLength, rows), glow };
    const sites = sonoSites();
    const siteBuf = store('sono sites', sites.byteLength, sites);
    this.flow = { zu: store('sono flow', CELLS * 8), n: SONO_N, id: `sono${++made}` };
    const side = lightSide(grid);
    const texture = (label: string, n: number, format: GPUTextureFormat, usage: number) => this.disposer.track(device.createTexture({ label, size: [n, n], format, usage: usage | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST }));
    this.light = texture('sono light', side, LIGHT_FORMAT, GPUTextureUsage.RENDER_ATTACHMENT);
    this.glow = texture('sono glow shown', SONO_N, 'rgba16float', GPUTextureUsage.STORAGE_BINDING);
    for (let i = 0; i < SONO_TURNS; i++) this.turns.push(uniform(`sono turn ${i}`, [i === 0 ? 1 : 0, i === SONO_TURNS - 1 ? 1 : 0]));
    for (let i = 0; i < 2; i++) this.shades.push(uniform(`sono glow half ${i}`, [i]));
    const p = this.pipes;
    if (p.sonoWave) {
      const beats = Array.from({ length: SONO_STEPS }, (_, i) => uniform(`sono beat ${i}`, [Math.sin((2 * Math.PI * i) / SONO_STEPS)]));
      for (let k = 0; k < 2; k++) this.waves.push(beats.map((b) => bindGroup(device, p.sonoWave!, [this.args, b, this.read.bed, wave[k], wave[1 - k]])));
    }
    if (p.sonoAmp) for (let k = 0; k < 2; k++) this.amps.push(bindGroup(device, p.sonoAmp, [wave[k], wave[1 - k], room, this.read.field]));
    if (p.sonoLive) for (const t of this.turns) this.lives.push(bindGroup(device, p.sonoLive, [this.args, t, this.read.field, this.read.rows, siteBuf, this.bubbles, this.read.near]));
    if (p.sonoShow) this.showGroup = bindGroup(device, p.sonoShow, [glow, this.glow]);
    if (this.streak) this.streakGroup = bindGroup(device, this.streak, [this.args, this.bubbles]);
  }

  /** The sound's own picture, (in step, a quarter cycle behind, depth, oil) a cell, and the bubbles: for the check. */
  get seen(): { field: GPUBuffer; bubbles: GPUBuffer } { return { field: this.read.field, bubbles: this.bubbles }; }

  /** Let it go quiet: the next step starts with no sound and no bubbles (a cleared plate). */
  reset(): void { this.rested = false; }

  /**
   * All of it as it stands, copied for the solver that takes the plate over
   * when the grid moves (`FluidCover.handOver`): left behind, the dish went
   * dark and filled again. None of it is on the plate's grid, so it is a
   * copy, save the picture of the bubbles where its own fineness differs.
   */
  keep(enc: GPUCommandEncoder): SonoCarry | null {
    if (!this.rested) return null;
    const buffers = this.kept.map((b) => {
      const c = this.device.createBuffer({ label: `carried ${b.label}`, size: b.size, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
      enc.copyBufferToBuffer(b, 0, c, 0, b.size);
      return c;
    });
    const copy = (from: GPUTexture) => {
      const t = this.device.createTexture({ label: `carried ${from.label}`, size: [from.width, from.height], format: from.format, usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
      enc.copyTextureToTexture({ texture: from }, { texture: t }, [from.width, from.height]);
      return t;
    };
    return { buffers, light: copy(this.light), glow: copy(this.glow), beat: this.beat, owed: this.owed, tick: this.tick, parity: this.parity };
  }

  /** Start from what `keep` copied. */
  take(enc: GPUCommandEncoder, c: SonoCarry, timing?: PassTiming): void {
    c.buffers.forEach((b, i) => enc.copyBufferToBuffer(b, 0, this.kept[i], 0, b.size));
    // The picture at another fineness is not resampled: it is a third of a second of the eye's memory, and the bubbles it is of are all here.
    if (c.light.width === this.light.width) enc.copyTextureToTexture({ texture: c.light }, { texture: this.light }, [c.light.width, c.light.height]);
    else this.dark(enc, timing);
    enc.copyTextureToTexture({ texture: c.glow }, { texture: this.glow }, [SONO_N, SONO_N]);
    this.beat = c.beat; this.owed = c.owed; this.tick = c.tick; this.parity = c.parity;
    this.rested = true;
  }

  private dark(enc: GPUCommandEncoder, timing?: PassTiming): void {
    enc.beginRenderPass({ label: 'sono dark', timestampWrites: timing?.('sono dark'), colorAttachments: [{ view: this.light.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] }).end();
  }

  /** No sound, no light, and every bubble's place waiting its turn. */
  private rest(enc: GPUCommandEncoder, timing?: PassTiming): void {
    for (const b of this.kept) if (b !== this.bubbles) enc.clearBuffer(b);
    enc.clearBuffer(this.flow.zu);
    const cells = new Float32Array((SONO_BUBBLES * BUBBLE_BYTES) / 4);
    // Strewn over the wait, so they do not all start, and all end, on one step.
    for (let i = 0; i < SONO_BUBBLES; i++) cells[i * 8 + 4] = -1e-3 - ((i * 0.61803399) % 1) * SONO_WAIT_S;
    this.device.queue.writeBuffer(this.bubbles, 0, cells);
    this.dark(enc, timing);
    this.beat = 0; this.owed = 0; this.tick = 0;
    this.rested = true;
  }

  private bedOver(gap: GPUTexture, oil: GPUTexture): GPUBindGroup {
    let by = this.bedGroups.get(gap);
    if (!by) this.bedGroups.set(gap, by = new WeakMap());
    let g = by.get(oil);
    if (!g) by.set(oil, g = bindGroup(this.device, this.pipes.sonoBed!, [gap, oil, this.sums, this.read.bed, this.read.room, this.flow.zu, this.args]));
    return g;
  }

  /**
   * One step: `seconds` of the plate's clock, with the sounder pushing
   * `drive` atmospheres, over the gap field `gap`, with `oil` lying in it (its
   * first channel, a blank where there is none), the flow `vel` carrying a
   * bubble `vel * travel` plate widths, and `dye` taking the loose light.
   */
  step(enc: GPUCommandEncoder, drive: number, seconds: number, travel: number, vel: GPUTexture, gap: GPUTexture, oil: GPUTexture, dye: GPUTexture, timing?: PassTiming): void {
    const { pipes: p, fade, streak } = this;
    if (!p.sonoBed || !p.sonoWave || !p.sonoAmp || !p.sonoLive || !p.sonoMove || !p.sonoGlow || !p.sonoShow || !fade || !streak) return;
    if (!this.rested) this.rest(enc, timing);
    const dt = Number.isFinite(seconds) ? Math.max(0, Math.min(MOST / 60, seconds)) : 0;
    // A plate held still is held: no sound runs and no bubble moves, and the picture is the last one's to the bit.
    if (dt <= 0) return;
    this.owed += dt * 60 * SONO_CYCLES * SONO_STEPS;
    const steps = Math.floor(this.owed + 1e-6);
    this.owed = Math.max(0, this.owed - steps);
    this.tick = (this.tick + 1) % 1048576;
    const n = this.nums;
    const keep = Math.exp(-dt / SONO_EYE_S);
    n[0] = Number.isFinite(drive) ? Math.max(0, drive) : 0;
    n[1] = dt / SONO_SLOW / SONO_TURNS;
    n[2] = dt / SONO_TURNS;
    n[3] = Number.isFinite(travel) ? travel / SONO_TURNS : 0;
    n[4] = this.tick;
    n[5] = keep;
    n[6] = n[0] > 0 ? 1 : 0;
    this.device.queue.writeBuffer(this.args, 0, n);
    const w = SONO_N / 8, b = Math.ceil(SONO_BUBBLES / 64);

    let pass = enc.beginComputePass({ label: 'sono sound', timestampWrites: timing?.('sono sound') });
    pass.setPipeline(p.sonoBed);
    pass.setBindGroup(0, this.bedOver(gap, oil));
    pass.dispatchWorkgroups(w, w);
    pass.setPipeline(p.sonoWave);
    for (let i = 0; i < steps; i++) {
      pass.setBindGroup(0, this.waves[this.parity][this.beat]);
      pass.dispatchWorkgroups(w, w);
      this.parity = 1 - this.parity;
      this.beat = (this.beat + 1) % SONO_STEPS;
    }
    pass.setPipeline(p.sonoAmp);
    pass.setBindGroup(0, this.amps[this.parity]);
    pass.dispatchWorkgroups(w, w);
    pass.end();
    // Read above, and laid again below by the bubbles' last turn.
    enc.clearBuffer(this.sums);

    let moves = this.moveGroups.get(vel);
    if (!moves) this.moveGroups.set(vel, moves = this.turns.map((t) => bindGroup(this.device, p.sonoMove!, [this.args, t, this.read.field, this.read.rows, this.read.near, this.bubbles, this.sums, vel])));
    let glows = this.glowGroups.get(dye);
    if (!glows) this.glowGroups.set(dye, glows = this.shades.map((s) => bindGroup(this.device, p.sonoGlow!, [dye, this.read.room, this.read.glow, s])));
    pass = enc.beginComputePass({ label: 'sono bubbles', timestampWrites: timing?.('sono bubbles') });
    for (let i = 0; i < SONO_TURNS; i++) {
      pass.setPipeline(p.sonoLive);
      pass.setBindGroup(0, this.lives[i]);
      pass.dispatchWorkgroups(b);
      pass.setPipeline(p.sonoMove);
      pass.setBindGroup(0, moves[i]);
      pass.dispatchWorkgroups(b);
    }
    pass.setPipeline(p.sonoGlow);
    for (let i = 0; i < SONO_GLOW_SWEEPS; i++) {
      pass.setBindGroup(0, glows[i & 1]);
      pass.dispatchWorkgroups(w, w);
    }
    pass.setPipeline(p.sonoShow);
    pass.setBindGroup(0, this.showGroup!);
    pass.dispatchWorkgroups(w, w);
    pass.end();

    const draw = enc.beginRenderPass({ label: 'sono light', timestampWrites: timing?.('sono light'), colorAttachments: [{ view: this.light.createView(), loadOp: 'load', storeOp: 'store' }] });
    draw.setPipeline(fade);
    draw.setBlendConstant([keep, keep, keep, keep]);
    draw.draw(3);
    draw.setPipeline(streak);
    draw.setBindGroup(0, this.streakGroup!);
    draw.draw(4, SONO_BUBBLES);
    draw.end();
  }

  dispose(): void { this.disposer.dispose(); }
}
