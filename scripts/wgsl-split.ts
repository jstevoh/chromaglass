/*
  The display cut in two passes, held to the one (PLAN 50e-7).

  What was asked. The plate's display is one fragment function of about 180 KB
  once every look's tests are in it, and a look's lean build of it still costs
  a second or more of backend compile the first time the look opens (PLAN
  50e-4: 1.0 s for Classic on the owner's Mac, 2.5 s on software WebGPU). 50e-7
  asks whether two halves, compiled side by side, would open a look sooner,
  and gates the work: the split is built only if the pair's wall time is under
  0.6 of the one. 50e-7a measured that the owner's Mac does build two
  pipelines side by side (a pair costs 1.13 of one), so the rule said: write
  real halves and time them. `src/gpu/displaySplit.ts` writes them; this file
  is what holds them to the one-pass display, and times them.

  What is checked, every run of `npm run halves` (a check of its own beside
  `npm run wgsl`, which builds these lean displays whole; why it is its own
  is told where `runWgsl` takes its `halves` argument, scripts/wgsl-entry.ts):

  1. Every lean display the check already compiles (every look's, each gate
     alone, every gate out) is cut at the best place this device can carry
     and both halves are given to the device as modules. The splitter infers
     each carried value's type from the text (it has no compiler to ask), and
     a wrong guess is a type error in one half or the other, which the
     module's own report names here in seconds.

  2. The picture, for one lean display of each distinct list of carried
     values (`displayHalves` below says why those). Both programs are drawn
     on a small target from the same made-up inputs (every uniform, texture
     and buffer the display binds, filled from a seeded generator, four
     seeds) and the three outputs are read back as 32-bit floats and
     compared value by value. The carry is 32-bit float too, so a value
     crosses the cut exactly, and what is left to differ is only what two
     compiles of the same arithmetic may round differently: measured, none
     (all 34 distinct looks' displays, 24,576 values each, 0 differ). The
     inputs are noise and not a plate: the claim is not that the picture is
     beautiful but that it is the same picture, and a picture that came out
     flat or all NaN would make "the same" mean nothing, so the run refuses
     a display whose seeds do not draw enough rich one-pass pictures.

  3. A red control (`control ok:`), as the other two in this check: the same
     second half is drawn over a carry that was never written. If that still
     drew the one-pass picture, the second half would not be reading what the
     first half computed at all, and (2) would be comparing the display with
     itself. It must change a tenth of a rich picture's values or more
     (measured: 36% to 58%).

  Why made-up inputs and not the lab's plate. The lab draws through
  `src/gpu/plate.ts`, which this PR leaves on the one display (the measured
  cuts below say why), so there is no two-pass plate to photograph. What can
  be asked without one is whether the two programs are the same function of
  their inputs, and noise asks that of more of a display's branches at once
  than the look's own settings do: with every float in the uniform between 0
  and 1, nearly every gate the lean display kept is open.

  The targets' size is even on purpose. A fragment's derivatives (`dpdx`,
  `fwidth`, and the implicit ones under `textureSample`) are differences
  inside a 2x2 block of pixels, and the second half takes them of values the
  first half wrote into the carry, one texel a pixel. On an even-sized target
  every block lies inside the carry; an odd edge would leave a block reading
  its neighbour from outside the texture.

  `--time` (printed, judged by nobody, as the rest of `--time`): Classic's
  lean display against its two real halves, each alone and both asked for at
  once, each text salted so that neither the browser's cache nor Metal's
  answers a round from the last (the 50e-4 trap: Metal's cache keys on the
  Metal source and survives the process). Two cuts are timed. The first is the
  best one this device can carry. The second is the most even cut there is,
  which no device can carry (it sends 60 floats across where eight colour
  targets of four channels hold 32), built with the splitter's `fold` so that
  it compiles all the same: its picture is wrong and it is never drawn, but
  its two halves are the size and shape an even split would have, which is
  the most the split could ever save.
*/
import { CARRY_PER_TARGET, chooseCut, displayCuts, splitDisplayWgsl, type DisplaySplit } from '../src/gpu/displaySplit';
import { PLATE_LAYOUT } from '../src/gpu/wgsl/plateFields';

/** The carry and the read-back are both 32-bit float: exact across the cut, and nothing rounded away before the compare. */
const FLOAT_FORMAT: GPUTextureFormat = 'rgba32float';
/** Bytes a pixel of one such target, which is what `maxColorAttachmentBytesPerSample` counts. */
const FLOAT_BYTES = 16;
/** The picture's side in pixels. Even, see above; small, because software WebGPU draws every pixel of a 90 KB function on a few cores. */
const SIDE = 32;
/** The display's three outputs: colour, the aux the lens pass reads, the focus share. */
const FINALS = 3;
/** Texels a side of each made-up input texture, and elements in each made-up buffer. */
const INPUT_SIDE = 16;
const INPUT_ELEMENTS = 4096;
/**
 * The seeds of the made-up inputs, one picture each. Not every seed draws a picture worth comparing: the integers a seed deals the
 * plate's uniform choose its modes, and some hands leave most of the frame one colour. Measured on software WebGPU when this was
 * written, Classic's lean display, distinct values among the 4,096 of the one-pass colour: seed 0 3,072, seed 2 3,072, seed 4 302,
 * seed 6 3,070 (and 488 and 1,317 on seeds 8 and 10, which are not used). So every seed's picture must be the same in two passes as
 * in one, and at least `RICH_MIN` of the four must be rich: `DISTINCT_MIN` distinct colour values, a quarter of all there are, and
 * `FINITE_SHARE_MIN` of them finite. A flat or all-NaN picture has one or two distinct values and would make "the same" mean nothing.
 */
const SEEDS = [0, 2, 4, 6];
const RICH_MIN = 2;
const FINITE_SHARE_MIN = 0.5;
const DISTINCT_MIN = 1024;
/**
 * The red control's bar: over a carry that was never written, the second half must change at least this share of a rich picture's
 * values. Measured on the same run: 4,909, 7,168 and 4,482 of 12,288 on Classic's three rich seeds (36% to 58%; the rest is the third
 * output, which these inputs leave flat, and pixels whose colour does not depend on what crossed the cut).
 */
const BLANK_SHARE_MIN = 0.1;
/**
 * The display's three outputs by name, and how many of them must take more than one value in at least one drawn picture. Two, not
 * three: a review of this check (2026-12-25) counted the third output as (0, 0, 0, 1) at every pixel of every seed, a third of the
 * "values compared" that could not have differed. `wallShare` is only written by `wallAdd`, and nothing these made-up inputs open
 * calls it. So the run says by name which outputs varied and which did not, and is red if fewer than this many do; raising it to
 * three waits on inputs that light the wall (PLAN 50e-7f).
 */
const OUTPUTS = ['colour', 'aux', 'wall share'];
const OUTPUTS_VARY_MIN = 2;

export interface SplitRig {
  device: GPUDevice;
  /** Colour targets of 32-bit float the device will take at once: the most a cut may carry here. */
  budget: number;
  /** What the adapter grants and what a device gets unasked, for the printed line. */
  limits: string;
  carryLayout: GPUBindGroupLayout;
}

/**
 * A device of its own, with the attachment limits raised to what the adapter grants. The check's first device is a default one, whose
 * `maxColorAttachmentBytesPerSample` of 32 holds two float targets, eight carried floats; a plate that wanted to carry more would ask
 * for more, so the halves are tried at the most this adapter gives. An adapter makes one device only, hence the second adapter.
 */
export async function splitRig(): Promise<SplitRig | string> {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return 'display split: no adapter for the second device';
  const want = {
    maxColorAttachments: adapter.limits.maxColorAttachments,
    maxColorAttachmentBytesPerSample: adapter.limits.maxColorAttachmentBytesPerSample,
    maxSampledTexturesPerShaderStage: adapter.limits.maxSampledTexturesPerShaderStage,
  };
  const device = await adapter.requestDevice({ requiredLimits: want });
  const budget = Math.min(device.limits.maxColorAttachments, Math.floor(device.limits.maxColorAttachmentBytesPerSample / FLOAT_BYTES));
  const limits = `${want.maxColorAttachments} colour targets, ${want.maxColorAttachmentBytesPerSample} bytes a pixel across them, ${want.maxSampledTexturesPerShaderStage} sampled textures a stage (a device gets 8, 32 and 16 unasked)`;
  const carryLayout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float', viewDimension: '2d-array' } }],
  });
  return { device, budget, limits, carryLayout };
}

/** One half, or the one display, cut for this device. A message when nothing fits. */
export function cutFor(code: string, budget: number): DisplaySplit {
  const cuts = displayCuts(code);
  return splitDisplayWgsl(code, chooseCut(cuts, budget).cut, budget);
}

async function moduleErrors(device: GPUDevice, label: string, code: string): Promise<string[]> {
  const info = await device.createShaderModule({ code }).getCompilationInfo();
  return info.messages.filter((m) => m.type === 'error').map((m) => `${label}:${m.lineNum}:${m.linePos} ${m.message}`);
}

/** Part 1: cut one lean display and compile both halves as modules. Returns the split, or the errors as lines. */
export async function halvesCompile(rig: SplitRig, label: string, code: string): Promise<DisplaySplit | string[]> {
  let split: DisplaySplit;
  try {
    split = cutFor(code, rig.budget);
  } catch (e) {
    return [`${label} split: ${(e as Error).message}`];
  }
  const errors = [...await moduleErrors(rig.device, `${label} first half`, split.first), ...await moduleErrors(rig.device, `${label} second half`, split.second)];
  return errors.length ? errors : split;
}

// ---- made-up inputs ----

/** A seeded generator (Numerical Recipes' LCG), so a red run can be run again and be red at the same pixel. */
function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Bound { binding: number; name: string; access: string; type: string }

/**
 * The bindings of group 0 a text declares and uses. A layout written out from the text, not an automatic one, for two reasons: a bind
 * group must name exactly what its layout holds, which an automatic layout does not say; and the second half adds the carry to a
 * stage that already samples sixteen textures on the whole display, the most a default device allows a stage, so which of the
 * sixteen a half still reads is the difference between a half that builds and one that does not. "Uses" is the name appearing
 * anywhere past its own declaration, which is exact enough after `stripDeadWgsl` has removed the functions nothing calls.
 */
function boundOf(code: string): Bound[] {
  const out: Bound[] = [];
  for (const m of code.matchAll(/@group\(0\)\s*@binding\((\d+)\)\s*var(?:<([^>]*)>)?\s+(\w+)\s*:\s*([^;]+);/g)) {
    const name = m[3];
    if ((code.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length > 1) out.push({ binding: +m[1], name, access: m[2] ?? '', type: m[4].trim() });
  }
  return out;
}

function layoutEntry(b: Bound): GPUBindGroupLayoutEntry {
  const base = { binding: b.binding, visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX };
  if (b.access === 'uniform') return { ...base, buffer: { type: 'uniform' } };
  if (b.access === 'storage, read') return { ...base, buffer: { type: 'read-only-storage' } };
  if (b.type === 'sampler') return { ...base, sampler: { type: 'filtering' } };
  if (b.type === 'texture_2d<f32>') return { ...base, texture: { sampleType: 'float' } };
  if (b.type === 'texture_2d<u32>') return { ...base, texture: { sampleType: 'uint' } };
  // A kind of binding this file has no input for is an error line, never a binding quietly left out of the picture.
  throw new Error(`binding ${b.binding} ${b.name}: no made-up input for \`${b.access} ${b.type}\``);
}

/**
 * Something to bind for each of the display's inputs. Floats are noise between 0 and 1 (a second set at 0 to 3 was tried and dropped:
 * with every dial past its top the display drew one flat colour, two distinct values in the picture, and a flat picture cannot tell
 * two programs apart); integers are small (0 to 2), because the
 * display loops to counts it reads from them (bubbles, layers, a tile's beads) and a loop to four billion would never come back; a
 * struct's array (the beads' list) is zeros for the same reason, its counts being fields of it. The plate's own uniform is filled by
 * its layout, `PLATE_LAYOUT`, so an integer field is an integer whatever is added to it later, and `resolution` is the target's.
 */
class Inputs {
  private made = new Map<string, GPUBindingResource>();
  constructor(private device: GPUDevice, private seed: number) {}

  private buffer(usage: number, data: ArrayBuffer): GPUBindingResource {
    const buffer = this.device.createBuffer({ size: data.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
    this.device.queue.writeBuffer(buffer, 0, data);
    return { buffer };
  }

  private floats(n: number, seed: number): ArrayBuffer {
    const next = seeded(seed);
    return Float32Array.from({ length: n }, () => next()).buffer;
  }

  private ints(n: number, seed: number): ArrayBuffer {
    const next = seeded(seed);
    return Uint32Array.from({ length: n }, () => Math.floor(next() * 3)).buffer;
  }

  private plate(): ArrayBuffer {
    const data = this.floats(Math.ceil(PLATE_LAYOUT.size / 16) * 4, 7 + this.seed);
    const f = new Float32Array(data);
    const i = new Int32Array(data);
    const next = seeded(11 + this.seed);
    for (const field of PLATE_LAYOUT.fields) {
      if (field.type !== 'i32' && field.type !== 'u32') continue;
      for (let k = 0; k < field.count; k++) i[field.offset / 4 + k] = Math.floor(next() * 3);
    }
    const resolution = PLATE_LAYOUT.byName.get('resolution');
    if (!resolution) throw new Error('the plate uniform has no `resolution`');
    f[resolution.offset / 4] = SIDE;
    f[resolution.offset / 4 + 1] = SIDE;
    return data;
  }

  private texture(format: GPUTextureFormat, data: ArrayBufferView, bytes: number): GPUBindingResource {
    const texture = this.device.createTexture({ size: [INPUT_SIDE, INPUT_SIDE], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.device.queue.writeTexture({ texture }, data, { bytesPerRow: INPUT_SIDE * bytes }, [INPUT_SIDE, INPUT_SIDE]);
    return texture.createView();
  }

  of(b: Bound): GPUBindingResource {
    const had = this.made.get(b.name);
    if (had) return had;
    const seed = 100 + b.binding * 2 + this.seed;
    let made: GPUBindingResource;
    if (b.type === 'sampler') made = this.device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    else if (b.type === 'texture_2d<f32>') {
      const next = seeded(seed);
      made = this.texture('rgba8unorm', Uint8Array.from({ length: INPUT_SIDE * INPUT_SIDE * 4 }, () => Math.floor(next() * 256)), 4);
    } else if (b.type === 'texture_2d<u32>') made = this.texture('rgba32uint', new Uint32Array(this.ints(INPUT_SIDE * INPUT_SIDE * 4, seed)), 16);
    else {
      const usage = b.access === 'uniform' ? GPUBufferUsage.UNIFORM : GPUBufferUsage.STORAGE;
      const sized = /^array<\s*(\w+)\s*(?:,\s*(\d+)\s*)?>$/.exec(b.type);
      const element = sized?.[1] ?? '';
      const width = /^vec4/.test(element) ? 4 : 1;
      const n = (sized?.[2] ? +sized[2] : INPUT_ELEMENTS) * width;
      if (b.name === 'U') made = this.buffer(usage, this.plate());
      else if (element === 'f32' || element === 'vec4f') made = this.buffer(usage, this.floats(n, seed));
      else if (element === 'u32' || element === 'vec4u') made = this.buffer(usage, this.ints(n, seed));
      // A struct, alone or in an array (the beads' arguments and list): zeros, and room for any struct the display has today.
      else made = this.buffer(usage, new ArrayBuffer(INPUT_ELEMENTS * 16));
    }
    this.made.set(b.name, made);
    return made;
  }
}

// ---- drawing ----

interface Stage {
  pipeline: GPURenderPipeline;
  bound: Bound[];
  layout: GPUBindGroupLayout;
}

async function stage(rig: SplitRig, code: string, targets: number, carry: boolean): Promise<Stage> {
  const { device } = rig;
  const bound = boundOf(code);
  const layout = device.createBindGroupLayout({ entries: bound.map(layoutEntry) });
  const module = device.createShaderModule({ code });
  const pipeline = await device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: carry ? [layout, rig.carryLayout] : [layout] }),
    primitive: { topology: 'triangle-list' },
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: Array.from({ length: targets }, () => ({ format: FLOAT_FORMAT })) },
  });
  return { pipeline, bound, layout };
}

/** A stack of float layers to draw into: one layer a target, so the second half reads them all through one binding. */
function layers(device: GPUDevice, n: number): { texture: GPUTexture; views: GPUTextureView[] } {
  const texture = device.createTexture({
    size: [SIDE, SIDE, n], format: FLOAT_FORMAT,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
  });
  const views = Array.from({ length: n }, (_, i) => texture.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));
  return { texture, views };
}

function draw(rig: SplitRig, encoder: GPUCommandEncoder, s: Stage, inputs: Inputs, into: GPUTextureView[], carry?: GPUTexture): void {
  const { device } = rig;
  const pass = encoder.beginRenderPass({
    colorAttachments: into.map((view) => ({ view, loadOp: 'clear' as const, storeOp: 'store' as const, clearValue: [0, 0, 0, 0] })),
  });
  pass.setPipeline(s.pipeline);
  pass.setBindGroup(0, device.createBindGroup({ layout: s.layout, entries: s.bound.map((b) => ({ binding: b.binding, resource: inputs.of(b) })) }));
  if (carry) pass.setBindGroup(1, device.createBindGroup({ layout: rig.carryLayout, entries: [{ binding: 0, resource: carry.createView({ dimension: '2d-array' }) }] }));
  pass.draw(6);
  pass.end();
}

/** A stack's first `n` layers as floats, layer after layer: the three outputs, or every target of a carry. */
async function read(device: GPUDevice, texture: GPUTexture, n = FINALS): Promise<Float32Array> {
  const row = SIDE * FLOAT_BYTES;
  const buffer = device.createBuffer({ size: row * SIDE * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow: row, rowsPerImage: SIDE }, [SIDE, SIDE, n]);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const out = new Float32Array(buffer.getMappedRange().slice(0));
  buffer.unmap();
  buffer.destroy();
  return out;
}

interface Differ { differ: number; worst: number; total: number }

/** Value by value. Two NaNs are the same value here (the one-pass display's NaN, if it has one, must be the halves' too). */
function compare(a: Float32Array, b: Float32Array): Differ {
  let differ = 0, worst = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (x === y || (Number.isNaN(x) && Number.isNaN(y))) continue;
    differ++;
    const d = Math.abs(x - y);
    worst = Number.isFinite(d) ? Math.max(worst, d) : Infinity;
  }
  return { differ, worst, total: a.length };
}

/** A name for each carried scalar, in the order the targets hold them: `milkGap`, `fuv0.x`, a matrix's or a struct's `name[5]`. */
function scalarNames(split: DisplaySplit): string[] {
  return split.carried.flatMap((c) => Array.from({ length: c.floats }, (_, k) => (c.floats === 1 ? c.name : c.floats <= 4 ? `${c.name}.${'xyzw'[k]}` : `${c.name}[${k}]`)));
}

/**
 * Another number for one carried float, and one its type can hold whatever that type is: the echo sends it through the restore's
 * conversion and back, so a bool must stay 0 or 1 and an unsigned integer must not go below nought. A whole number becomes 0 or 1
 * (whichever it was not), any other becomes one minus itself (a half would stay a half, so it becomes a quarter), and a NaN, which
 * equals nothing and so could never be seen to change, becomes 0.
 */
function turn(v: number): number {
  if (Number.isNaN(v)) return 0;
  if (Number.isInteger(v)) return v === 0 ? 1 : 0;
  return v === 0.5 ? 0.25 : 1 - v;
}

/** The echo with its first two channels read the wrong way round: the red control of the echo test. Throws if there was nothing to cross. */
function crossedEcho(echo: string): string {
  const crossed = echo.replace(/\bcarry0\.([xy])\b/g, (_m, ch: string) => `carry0.${ch === 'x' ? 'y' : 'x'}`);
  if (crossed === echo || !/\bcarry0\.x\b/.test(echo) || !/\bcarry0\.y\b/.test(echo)) throw new Error('the echo reads no `carry0.x` and `carry0.y` to cross');
  return crossed;
}

export interface PictureResult {
  /** Lines that are errors (any line fails the run). */
  errors: string[];
  /** What to say when there are none. */
  said: string;
  /** The least share of a rich picture's values the blank-carry control changed: the control is good only at `BLANK_SHARE_MIN` or more. */
  blankShare: number;
  /** Values compared between two passes and one, over every seed. */
  total: number;
  /** The most distinct values any one channel of each of the three outputs took on any seed, in one pass. One means that output was never tested. */
  distinct: number[];
  /** Carried floats asked of the echo, and how many came back as sent on every seed, alone and all together. */
  floats: number;
  echoed: number;
  /** The most values, on any seed, the echo with two channels crossed got wrong once the first float was turned: the echo's red control is good only above 0. */
  crossCaught: number;
}

/**
 * Parts 2 and 3 for one display: the one-pass picture, the two-pass picture and the second half over a blank carry, on each seed's
 * inputs; then the echo (see `DisplaySplit.echo`) over that seed's carry as the first half wrote it, over the same carry with one
 * float turned into another number, for every float in turn, and, with the first float turned, through an echo that reads two
 * channels the wrong way round, which must be caught.
 *
 * Why the echo and not the picture for the carried floats one by one. The picture was tried first: turn one float of the carry,
 * draw the second half, ask whether any output changed. On the display with every gate shut, 13 of 29 floats changed nothing on
 * any seed (`fuv0.xy` and `glowFilter.xyz`, which go only into `coversOver`, a function this lean display has stripped to nothing;
 * `fluid0.xyz` and `normal0.z`, read where `U.mixPos.z` equals a whole number, which noise between 0 and 1 never is;
 * `dyeThrough.xyz`, read inside the bubble loop, over bubble lists these inputs fill with zeros; `milkGap`, read where there is
 * milk), and the same 13 of 32 on the display that fills the budget. Each of those was a restore that could have read the wrong
 * channel with the check green. Opening each of those paths with inputs made for it would tie this file to the shader's every
 * gate and still prove nothing of the next carried value someone adds; the echo asks the restores directly, needs no gate open,
 * and costs a small pipeline and some forty draws a seed. What it leaves, and what the pictures still only partly cover, is
 * whether the LIST of carried values is whole on a path the inputs keep shut (PLAN 50e-7f).
 *
 * Everything the device objects to (a layout over a limit, a target of the wrong kind, a bind group that does not fit) is
 * caught in one error scope and comes back as an error line.
 */
export async function pictureSame(rig: SplitRig, label: string, code: string, split: DisplaySplit): Promise<PictureResult> {
  const { device } = rig;
  const errors: string[] = [];
  const seen: string[] = [];
  let blankShare = 1, total = 0, differ = 0, rich = 0, crossCaught = 0;
  const distinct = new Array<number>(FINALS).fill(0);
  const names = scalarNames(split);
  const failedBack = new Set<string>();
  device.pushErrorScope('validation');
  try {
    const one = await stage(rig, code, FINALS, false);
    const first = await stage(rig, split.first, split.targets, false);
    const second = await stage(rig, split.second, FINALS, true);
    const echo = await stage(rig, split.echo, split.targets, true);
    const crossed = await stage(rig, crossedEcho(split.echo), split.targets, true);
    for (const seed of SEEDS) {
      const inputs = new Inputs(device, seed);
      const carry = layers(device, split.targets);
      const blank = layers(device, split.targets);
      const outs = [layers(device, FINALS), layers(device, FINALS), layers(device, FINALS)];
      const encoder = device.createCommandEncoder();
      draw(rig, encoder, one, inputs, outs[0].views);
      draw(rig, encoder, first, inputs, carry.views);
      draw(rig, encoder, second, inputs, outs[1].views, carry.texture);
      draw(rig, encoder, second, inputs, outs[2].views, blank.texture);
      device.queue.submit([encoder.finish()]);
      const [whole, halves, overBlank] = await Promise.all(outs.map((o) => read(device, o.texture)));
      const same = compare(whole, halves);
      differ += same.differ;
      total += same.total;
      if (same.differ) errors.push(`${label} picture, seed ${seed}: ${same.differ} of ${same.total} values differ between two passes and one, worst by ${same.worst}`);
      // Is this seed's one-pass colour (the first layer) a picture? Only a rich one is asked to tell the blank carry apart.
      const colour = whole.subarray(0, SIDE * SIDE * 4);
      const outputValues = SIDE * SIDE * 4;
      // Counted a channel at a time: an output that is (0, 0, 0, 1) everywhere holds two numbers and one picture.
      for (let o = 0; o < FINALS; o++) {
        for (let ch = 0; ch < 4; ch++) {
          const values = new Set<number>();
          for (let i = o * outputValues + ch; i < (o + 1) * outputValues; i += 4) values.add(whole[i]);
          distinct[o] = Math.max(distinct[o], values.size);
        }
      }
      const finite = colour.filter(Number.isFinite);
      const colours = new Set(finite).size;
      seen.push(`${colours}`);
      if (finite.length / colour.length >= FINITE_SHARE_MIN && colours >= DISTINCT_MIN) {
        rich++;
        blankShare = Math.min(blankShare, compare(whole, overBlank).differ / whole.length);
      }
      // The echo: this seed's carry sent straight back, as the first half wrote it, then with each float turned in turn.
      const sent = await read(device, carry.texture, split.targets);
      const back = layers(device, split.targets);
      const echoOver = async (s: Stage) => {
        const again = device.createCommandEncoder();
        draw(rig, again, s, inputs, back.views, carry.texture);
        device.queue.submit([again.finish()]);
        return read(device, back.texture, split.targets);
      };
      const plain = compare(sent, await echoOver(echo));
      if (plain.differ) errors.push(`${label} echo, seed ${seed}: ${plain.differ} of ${plain.total} carried values did not come back as the first half sent them, worst by ${plain.worst}`);
      const layerFloats = SIDE * SIDE * CARRY_PER_TARGET;
      for (let c = 0; c < split.floats; c++) {
        const layer = Math.floor(c / CARRY_PER_TARGET);
        const base = sent.subarray(layer * layerFloats, (layer + 1) * layerFloats);
        const turned = base.slice();
        for (let i = c % CARRY_PER_TARGET; i < turned.length; i += CARRY_PER_TARGET) turned[i] = turn(turned[i]);
        const write = (data: Float32Array) => device.queue.writeTexture({ texture: carry.texture, origin: [0, 0, layer] }, data, { bytesPerRow: SIDE * FLOAT_BYTES }, [SIDE, SIDE, 1]);
        write(turned);
        const want = sent.slice();
        want.set(turned, layer * layerFloats);
        // The red control, on the first float: the crossed echo hands the turned number back in its neighbour's place. Asked with
        // a float turned and not of the carry as it stood, because the first two floats of a carry can be equal everywhere (the
        // background's red and green are, on these inputs: the crossed echo of the untouched carry got 0 values wrong).
        if (c === 0) crossCaught = Math.max(crossCaught, compare(want, await echoOver(crossed)).differ);
        const got = compare(want, await echoOver(echo));
        if (got.differ) {
          failedBack.add(names[c]);
          errors.push(`${label} echo, seed ${seed}: with ${names[c]} turned into another number, ${got.differ} of ${got.total} carried values came back other than sent, worst by ${got.worst}`);
        }
        write(base);
      }
      back.texture.destroy();
      for (const t of [carry, blank, ...outs]) t.texture.destroy();
    }
    if (rich < RICH_MIN) errors.push(`${label} picture: only ${rich} of ${SEEDS.length} seeds drew a one-pass colour of ${DISTINCT_MIN} distinct values, ${FINITE_SHARE_MIN * 100}% finite (distinct by seed: ${seen.join(', ')}); too flat to compare, want ${RICH_MIN}`);
  } catch (e) {
    errors.push(`${label} picture: ${(e as Error).message}`);
  }
  const refused = await device.popErrorScope();
  if (refused) errors.push(`${label} picture: ${refused.message.split('\n')[0]}`);
  const echoed = split.floats - failedBack.size;
  const said = `${label} at statement ${split.cut} of ${split.statements} (${split.floats} floats on ${split.targets} targets): ${total} values the same over ${SEEDS.length} seeds, ${differ} differ; distinct one-pass colour values by seed ${seen.join(', ')}; most distinct values in ${OUTPUTS.map((o, i) => `${o} ${distinct[i]}`).join(', ')}; a blank carry changes ${(blankShare * 100).toFixed(0)}% at least; ${echoed} of ${split.floats} carried floats came back as sent, each turned alone; a crossed restore, its first float turned, got ${crossCaught} values wrong`;
  return { errors, said, blankShare: rich ? blankShare : 0, total, distinct, floats: split.floats, echoed, crossCaught };
}

/** Part 1's second step for a display that is not drawn: both halves as pipelines, on the layouts `pictureSame` draws with. Returns the refusals as lines. */
async function halvesBuild(rig: SplitRig, label: string, split: DisplaySplit): Promise<string[]> {
  const errors: string[] = [];
  rig.device.pushErrorScope('validation');
  try {
    await stage(rig, split.first, split.targets, false);
    await stage(rig, split.second, FINALS, true);
  } catch (e) {
    errors.push(`${label} halves as pipelines: ${(e as Error).message}`);
  }
  const refused = await rig.device.popErrorScope();
  if (refused) errors.push(`${label} halves as pipelines: ${refused.message.split('\n')[0]}`);
  return errors;
}

/** One display for `displayHalves`: its label, its text, and whether this rig can draw it in one pass (a lean display, yes; the whole one, no, see below). */
export interface Shown { label: string; code: string; draw: boolean }

/**
 * The regular run's three parts over every display it is given; the lines it returns are the check's own, so one that starts with
 * neither `display halves:` nor `control ok:` is an error and fails the run.
 *
 * Every display is cut, both halves compiled as modules and both built as pipelines on the layout a draw would use (the second
 * half's with the carry's group beside the display's own, so a half that needed a seventeenth sampled texture, or a target this
 * adapter does not grant, is refused here and not on a show machine). The first version of this check compiled the modules only
 * for the displays it did not draw, 63 of 74, and said "compile and build" of all of them; the review caught it.
 *
 * Which displays are drawn. A picture costs a display's two backend compiles over again (software WebGPU compiles a pipeline at
 * its first draw: 8 to 21 s a display measured here, 448 s for all 34 distinct looks' displays, every one the same in two passes
 * as in one), so the regular run draws one lean display for each distinct list of what crosses the cut, the first that has it:
 * the carried values by name and type, and how many statements the second half replays. That list is everything the splitter
 * writes of its own (the packing, the loads, the restores, the replays); the rest of both halves is the display's statements as
 * they stood. The echo's proof of the restores rests on exactly this key: two displays with the same carried names and types get
 * the same restore lines. What the key does NOT hold is where the cut falls in the statements that remain after a display's
 * gates are stripped, so two displays under one key can be cut around different text; their halves are compiled and built, not
 * drawn. One list fills the budget to its last float (32 on eight targets), the packing's edge and so the one most worth drawing.
 * The whole display (every gate in) is compiled and built in halves but not drawn: this rig's one-pass draw of it takes software
 * WebGPU's GPU process down some 13 s in (exit code 11, with all-zero inputs and with a 2 by 2 scissor too; no pixels drawn, it
 * survives), before any half is involved, and a comparison needs its one-pass side (PLAN 50e-7e).
 */
export async function displayHalves(shown: Shown[]): Promise<string[]> {
  const rig = await splitRig();
  if (typeof rig === 'string') return [rig];
  const out: string[] = [];
  const cut: { shown: Shown; split: DisplaySplit; draw: boolean }[] = [];
  const drawn = new Set<string>();
  for (const d of shown) {
    const split = await halvesCompile(rig, d.label, d.code);
    if (Array.isArray(split)) { out.push(...split); continue; }
    const key = `${split.replayed} replayed; ${split.carried.map((c) => `${c.name}: ${c.type}`).join(', ')}`;
    const draw = d.draw && !drawn.has(key);
    if (draw) drawn.add(key);
    // A display that is drawn builds its pipelines there, inside the picture's own error scope; building them here too would
    // only pay its two backend compiles twice.
    const refused = draw ? [] : await halvesBuild(rig, d.label, split);
    if (refused.length) out.push(...refused);
    else cut.push({ shown: d, split, draw });
  }
  const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}` : `${Math.min(...xs)} to ${Math.max(...xs)}`);
  let pictures = 0, values = 0, blankLeast = 1, crossLeast = Infinity, floats = 0, echoed = 0;
  const most = new Array<number>(FINALS).fill(0);
  const said: string[] = [];
  let built = cut.length;
  for (const { shown: d, split, draw } of cut) {
    if (!draw) continue;
    const picture = await pictureSame(rig, d.label, d.code, split);
    floats += picture.floats;
    if (picture.errors.length) { out.push(...picture.errors); built--; continue; }
    said.push(`display halves: picture ${picture.said}`);
    pictures++;
    values += picture.total;
    echoed += picture.echoed;
    blankLeast = Math.min(blankLeast, picture.blankShare);
    crossLeast = Math.min(crossLeast, picture.crossCaught);
    picture.distinct.forEach((n, o) => { most[o] = Math.max(most[o], n); });
  }
  if (built) out.push(`display halves: ${built} of ${shown.length} displays cut in two, both halves compiled and built as pipelines; this adapter grants ${rig.limits}, so a cut may carry ${rig.budget * CARRY_PER_TARGET} floats; the cuts carry ${span(cut.map((c) => c.split.floats))} floats on ${span(cut.map((c) => c.split.targets))} targets`);
  out.push(...said);
  const varied = OUTPUTS.filter((_, o) => most[o] > 1);
  const flat = OUTPUTS.filter((_, o) => most[o] <= 1);
  out.push(`display halves: ${pictures} of ${drawn.size} pictures the same in two passes as in one, ${values} values compared; ${varied.join(' and ') || 'no output'} varied${flat.length ? `; ${flat.join(' and ')} took one value in every picture and ${flat.length > 1 ? 'are' : 'is'} not tested` : ''}`);
  if (varied.length < OUTPUTS_VARY_MIN) out.push(`outputs: only ${varied.length} of the display's ${FINALS} outputs took more than one value in any picture (${OUTPUTS.map((o, i) => `${o} ${most[i]}`).join(', ')}); want ${OUTPUTS_VARY_MIN}, or "the same" was said of constants`);
  out.push(`display halves: ${echoed} of ${floats} carried floats came back through the restores as sent, each turned alone, over ${pictures} pictures`);
  if (pictures && blankLeast >= BLANK_SHARE_MIN) out.push(`control ok: a second half over a carry never written draws another picture (${(blankLeast * 100).toFixed(0)}% of a picture's values change at least, against ${BLANK_SHARE_MIN * 100}%)`);
  else out.push(`control.carry: a second half over a carry never written changed ${(blankLeast * 100).toFixed(0)}% of a picture's values at least, of ${pictures} pictures; want ${BLANK_SHARE_MIN * 100}%, or the halves were compared with nothing crossing the cut`);
  if (pictures && crossLeast > 0) out.push(`control ok: a restore that reads two channels the wrong way round is caught in every picture, once the first carried float is turned (${crossLeast} carried values wrong at least)`);
  else out.push(`control.restore: an echo with its first two channels crossed, the first carried float turned, came back as asked in one of ${pictures} pictures; the echo cannot tell a wrong restore from a right one`);
  rig.device.destroy();
  return out;
}

// ---- timing ----

/** As `unique` in wgsl-entry.ts, for either half: a number no other round has, where the backend's source will carry it. */
function salted(code: string, note: string): string {
  const salt = 1 + Math.floor(Math.random() * 1e6);
  const fs = code.indexOf('@fragment fn fs(');
  const end = /\n\s*return (result|carryOut);\s*\n\}/.exec(code.slice(fs));
  if (fs < 0 || !end) throw new Error('display half: no `return` to make the round unique');
  const at = fs + end.index;
  const line = end[1] === 'result' ? `result.color.a = max(result.color.a, -${salt}.0);` : `carryOut.c0.x = max(carryOut.c0.x, -${salt}.0);`;
  return `${code.slice(0, at)}\n  ${line}${code.slice(at)}\n// ${note} ${salt}\n`;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2;
};

/**
 * `--time`: Classic's lean display against its halves. The pipelines are on automatic layouts, as the rest of `--time`: nothing is
 * drawn, and the backend compile being timed does not depend on the layout's source.
 */
export async function timeHalves(rig: SplitRig, code: string, rounds = 4): Promise<string[]> {
  const { device } = rig;
  const out: string[] = [`display halves: this adapter grants ${rig.limits}; so a cut may carry ${rig.budget * CARRY_PER_TARGET} floats here`];
  const cuts = displayCuts(code);
  const legal = chooseCut(cuts, rig.budget);
  const even = chooseCut(cuts, Infinity);
  const splits: [string, DisplaySplit][] = [[`the best cut this device carries`, splitDisplayWgsl(code, legal.cut, rig.budget)]];
  if (even.cut !== legal.cut) splits.push([`the most even cut, folded (wrong picture, timing only)`, splitDisplayWgsl(code, even.cut, rig.budget, true)]);
  const build = async (text: string, targets: number) => {
    const module = device.createShaderModule({ code: text });
    await module.getCompilationInfo();
    const t = performance.now();
    await device.createRenderPipelineAsync({
      layout: 'auto', primitive: { topology: 'triangle-list' },
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: Array.from({ length: targets }, () => ({ format: FLOAT_FORMAT })) },
    });
    return performance.now() - t;
  };
  for (const [what, split] of splits) {
    const larger: number[] = [], together: number[] = [];
    out.push(`display halves: ${what}: statement ${split.cut} of ${split.statements}, ${split.floats} floats on ${split.targets} targets (${split.targets * FLOAT_BYTES} bytes a pixel), first ${(split.first.length / 1000).toFixed(1)} KB, second ${(split.second.length / 1000).toFixed(1)} KB against one ${(code.length / 1000).toFixed(1)} KB`);
    for (let r = 0; r < rounds; r++) {
      const one = await build(salted(code, `${r} one`), FINALS);
      const first = await build(salted(split.first, `${r} first`), split.targets);
      const second = await build(salted(split.second, `${r} second`), FINALS);
      const t = performance.now();
      await Promise.all([build(salted(split.first, `${r} first at once`), split.targets), build(salted(split.second, `${r} second at once`), FINALS)]);
      const both = performance.now() - t;
      larger.push(Math.max(first, second) / one);
      together.push(both / one);
      out.push(`display halves: time ${r} one ${one.toFixed(0)} ms, first ${first.toFixed(0)} ms, second ${second.toFixed(0)} ms, both at once ${both.toFixed(0)} ms (${(both / one).toFixed(2)} of the one)`);
    }
    out.push(`display halves: ${what}: median larger half ${median(larger).toFixed(2)} of the one, both at once ${median(together).toFixed(2)}, against 50e-7's 0.6`);
  }
  return out;
}
