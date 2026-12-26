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
  is told at `runHalves`, scripts/wgsl-entry.ts; the run itself is
  scripts/wgsl-split-run.ts):

  1. Every lean display the check already compiles (every look's, each gate
     alone, every gate out) is cut at the best place this device can carry
     and both halves are given to the device as modules. The splitter infers
     each carried value's type from the text (it has no compiler to ask), and
     a wrong guess is a type error in one half or the other, which the
     module's own report names here in seconds.

  2. The picture, for enough of the lean displays that everything the
     splitter writes of its own is drawn at least once (`choose` in
     wgsl-split-run.ts, which also holds the run as a whole to its bars).
     Both programs are drawn on a small target from the same made-up inputs
     (every uniform, texture and buffer the display binds, filled from a
     seeded generator: four seeds, and two hands that open what noise leaves
     shut, wgsl-split-inputs.ts) and the three outputs are read back as
     32-bit floats and compared value by value. The carry is 32-bit float too, so a value
     crosses the cut exactly, and what is left to differ is only what two
     compiles of the same arithmetic may round differently: measured, none. The
     inputs are noise and not a plate: the claim is not that the picture is
     beautiful but that it is the same picture, and a picture that came out
     flat or all NaN would make "the same" mean nothing, so the run refuses
     a display whose seeds do not draw enough rich one-pass pictures.

  3. A red control (`control ok:`), as the other two in this check: the same
     second half is drawn over a carry that was never written. If that still
     drew the one-pass picture, the second half would not be reading what the
     first half computed at all, and (2) would be comparing the display with
     itself. It must change a tenth of a rich picture's values or more
     (measured: 31% at least).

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
  which no device can carry (it sends more floats across than the 32 that
  eight colour targets of four channels hold), built with the splitter's `fold` so that
  it compiles all the same: its picture is wrong and it is never drawn, but
  its two halves are the size and shape an even split would have, which is
  the most the split could ever save.
*/
import { CARRY_PER_TARGET, chooseCut, displayCuts, splitDisplayWgsl, type DisplaySplit } from '../src/gpu/displaySplit';
import { boundOf, Inputs, layoutEntry, NOISE, OPENED, SIDE, type Bound, type Hand } from './wgsl-split-inputs';

/** The carry and the read-back are both 32-bit float: exact across the cut, and nothing rounded away before the compare. */
const FLOAT_FORMAT: GPUTextureFormat = 'rgba32float';
/** Bytes a pixel of one such target, which is what `maxColorAttachmentBytesPerSample` counts. */
const FLOAT_BYTES = 16;
/** The display's three outputs: colour, the aux the lens pass reads, the focus share. */
export const FINALS = 3;
/**
 * The made-up inputs a display is drawn over, one picture each: four of plain noise (`NOISE`) and two of noise with the doors it
 * leaves shut held open (`OPENED`, wgsl-split-inputs.ts). Not every seed of noise draws a picture worth comparing: the integers it
 * deals the plate's uniform choose the modes, and some hands leave most of the frame one colour. Measured on software WebGPU when
 * this was written, Classic's lean display, distinct values among the 4,096 of the one-pass colour: seed 0 3,072, seed 2 3,072,
 * seed 4 302, seed 6 3,070 (and 488 and 1,317 on seeds 8 and 10, which are not used). So every hand's picture must be the same in
 * two passes as in one, and at least `RICH_MIN` of the four of noise must be rich (the opened hands do not count towards it):
 * `DISTINCT_MIN` distinct colour values, a quarter of all there are, and `FINITE_SHARE_MIN` of them finite. A flat or all-NaN
 * picture has one or two distinct values and would make "the same" mean nothing.
 */
export const HANDS: Hand[] = [...NOISE, ...OPENED];
const RICH_MIN = 2;
const FINITE_SHARE_MIN = 0.5;
const DISTINCT_MIN = 1024;
/**
 * The red control's bar: over a carry that was never written, the second half must change at least this share of a rich picture's
 * values. Measured on Classic over the six hands: 31% at least, and 35% on Microscopic Chaos (the rest is the third output where a
 * hand leaves the wall dark, and pixels whose colour does not depend on what crossed the cut).
 */
export const BLANK_SHARE_MIN = 0.1;
/**
 * The display's three outputs by name, and how many of them must take more than one value in at least one drawn picture: all of
 * them. It was two until PLAN 50e-7f: a review of this check (2026-12-25) counted the third output as (0, 0, 0, 1) at every pixel
 * of every seed, a third of the "values compared" that could not have differed, because `wallAdd`, the only thing that writes
 * `wallShare`, was behind three doors noise never opened at once. The hand `film behind` opens them.
 */
export const OUTPUTS = ['colour', 'aux', 'wall share'];
export const OUTPUTS_VARY_MIN = 3;
/** And how many values "varies" is: a quarter of a thousand of a picture's 1,024 pixels. More than one was the first bar, which two stray pixels meet. The wall share, the flattest of the three, takes 998. */
export const OUTPUT_DISTINCT_MIN = 256;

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

/** Part 1: both halves of one cut display compiled as modules. Returns the errors as lines. */
export async function halvesModules(rig: SplitRig, label: string, split: DisplaySplit): Promise<string[]> {
  return [...await moduleErrors(rig.device, `${label} first half`, split.first), ...await moduleErrors(rig.device, `${label} second half`, split.second)];
}

// ---- drawing ----

interface Stage {
  pipeline: GPURenderPipeline;
  bound: Bound[];
  layout: GPUBindGroupLayout;
}

export async function stage(rig: SplitRig, code: string, targets: number, carry: boolean): Promise<Stage> {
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
  return split.carried.flatMap((c) => c.scalars);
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

/**
 * The restores of one display without its picture: a carry of noughts and ones, each float of each pixel its own toss, sent through
 * the echo once. Every channel then holds a pattern no other holds (1,024 tosses), so a restore that reads its neighbour's is seen
 * whichever two were crossed; nought and one are what every carried type can hold, a bool among them. It costs a pipeline of a few
 * lines, so every display is asked, where `pictureSame` turns each float alone over a real carry and only the drawn ones are. The
 * crossed echo must get it wrong on this carry too, or the tosses told nothing.
 */
export async function echoRandom(rig: SplitRig, label: string, split: DisplaySplit, inputs: Inputs): Promise<string[]> {
  const { device } = rig;
  const errors: string[] = [];
  device.pushErrorScope('validation');
  try {
    const carry = layers(device, split.targets), back = layers(device, split.targets);
    const sent = new Float32Array(SIDE * SIDE * CARRY_PER_TARGET * split.targets);
    const layerFloats = SIDE * SIDE * CARRY_PER_TARGET;
    // Channels past the last carried float are written 0 by the packing, so they are sent 0.
    for (let i = 0; i < sent.length; i++) {
      const c = Math.floor(i / layerFloats) * CARRY_PER_TARGET + (i % CARRY_PER_TARGET);
      sent[i] = c < split.floats && Math.random() < 0.5 ? 1 : 0;
    }
    device.queue.writeTexture({ texture: carry.texture }, sent, { bytesPerRow: SIDE * FLOAT_BYTES, rowsPerImage: SIDE }, [SIDE, SIDE, split.targets]);
    const over = async (code: string) => {
      const s = await stage(rig, code, split.targets, true);
      const encoder = device.createCommandEncoder();
      draw(rig, encoder, s, inputs, back.views, carry.texture);
      device.queue.submit([encoder.finish()]);
      return compare(sent, await read(device, back.texture, split.targets)).differ;
    };
    const wrong = await over(split.echo);
    if (wrong) errors.push(`${label} restores: ${wrong} of ${sent.length} random carried values came back other than sent`);
    if (!await over(crossedEcho(split.echo))) errors.push(`${label} control.restores: an echo with two channels crossed sent the random carry back as it was`);
    for (const t of [carry, back]) t.texture.destroy();
  } catch (e) {
    errors.push(`${label} restores: ${(e as Error).message}`);
  }
  const refused = await device.popErrorScope();
  if (refused) errors.push(`${label} restores: ${refused.message.split('\n')[0]}`);
  return errors;
}

export interface PictureResult {
  /** Lines that are errors (any line fails the run). */
  errors: string[];
  /** What to say when there are none. */
  said: string;
  /** The least share of a rich picture's values the blank-carry control changed: the control is good only at `BLANK_SHARE_MIN` or more. */
  blankShare: number;
  /** Values compared between two passes and one, over every hand. */
  total: number;
  /** The most distinct values any one channel of each of the three outputs took on any hand, in one pass. One means that output was never tested. */
  distinct: number[];
  /** Carried floats asked of the echo, and how many came back as sent on every hand, alone and all together. */
  floats: number;
  echoed: number;
  /** The most values, on any hand, the echo with two channels crossed got wrong once the first float was turned: the echo's red control is good only above 0. */
  crossCaught: number;
  /** The carried floats, by name, that change the picture on some hand when they alone are turned: on those the picture itself would catch the value left out. */
  open: string[];
  /** Those that change it on some hand only over a carry whose every other float is turned too: their reader runs, but not on any carry the first half wrote here, so the picture would not catch them. */
  openTogether: string[];
}

/**
 * Parts 2 and 3 for one display: the one-pass picture, the two-pass picture and the second half over a blank carry, on each hand's
 * inputs; then the echo (see `DisplaySplit.echo`) over that hand's carry as the first half wrote it, over the same carry with one
 * float turned into another number, for every float in turn, and, with the first float turned, through an echo that reads two
 * channels the wrong way round, which must be caught.
 *
 * Two questions are asked of each carried float, because neither answers the other.
 *
 * The echo asks whether the value ARRIVES: whether the second half's restore reads the channel the first half wrote. The picture was
 * tried for this first, and could not do it. On four seeds of noise, 13 of the 29 floats the display with every gate shut then
 * carried changed nothing when turned, each a restore that could have read the wrong channel with the check green. The echo needs
 * no gate open and costs a small pipeline and some forty draws a hand.
 *
 * The picture asks whether the value is USED: turn one float, draw the second half, does any output change (`open`). A float no
 * hand ever opens stands for code neither the one pass nor the two ever ran, and there the echo is no help: it proves every value
 * the splitter chose to carry, and says nothing of one it wrongly left out (PLAN 50e-7f). Some of those thirteen are no longer
 * carried at all (50e-7g: nothing past the cut reads them), and the opened hands reach the film's row, the bubbles and the milk.
 * One display cannot open them all, since its gates may have stripped the reader, so the bar is on the whole run: REACH, in
 * `sumHalves` (wgsl-split-run.ts).
 *
 * Everything the device objects to (a layout over a limit, a target of the wrong kind, a bind group that does not fit) is
 * caught in one error scope and comes back as an error line.
 */
export async function pictureSame(rig: SplitRig, label: string, code: string, split: DisplaySplit, within = 0): Promise<PictureResult> {
  const { device } = rig;
  const errors: string[] = [];
  const seen: string[] = [];
  let blankShare = 1, total = 0, differ = 0, worst = 0, rich = 0, crossCaught = 0;
  const distinct = new Array<number>(FINALS).fill(0);
  const names = scalarNames(split);
  const failedBack = new Set<string>();
  const open = new Set<string>(), together = new Set<string>();
  device.pushErrorScope('validation');
  try {
    const one = await stage(rig, code, FINALS, false);
    const first = await stage(rig, split.first, split.targets, false);
    const second = await stage(rig, split.second, FINALS, true);
    const echo = await stage(rig, split.echo, split.targets, true);
    const crossed = await stage(rig, crossedEcho(split.echo), split.targets, true);
    for (const hand of HANDS) {
      const inputs = new Inputs(device, hand);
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
      worst = Math.max(worst, same.worst);
      if (same.differ && same.worst > within) errors.push(`${label} picture, ${hand.name}: ${same.differ} of ${same.total} values differ between two passes and one, worst by ${same.worst}${within ? `, and ${within} is the most it may be` : ''}`);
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
        if (NOISE.includes(hand)) rich++;
        blankShare = Math.min(blankShare, compare(whole, overBlank).differ / whole.length);
      }
      // The echo: this seed's carry sent straight back, as the first half wrote it, then with each float turned in turn.
      const sent = await read(device, carry.texture, split.targets);
      const back = layers(device, split.targets);
      const echoOver = async (s: Stage) => {
        const encoder = device.createCommandEncoder();
        draw(rig, encoder, s, inputs, back.views, carry.texture);
        device.queue.submit([encoder.finish()]);
        return read(device, back.texture, split.targets);
      };
      // The second half over the carry as it stands now, for asking whether a turned float changes the picture.
      const again = layers(device, FINALS);
      const redrawn = async () => {
        const encoder = device.createCommandEncoder();
        draw(rig, encoder, second, inputs, again.views, carry.texture);
        device.queue.submit([encoder.finish()]);
        return read(device, again.texture);
      };
      const plain = compare(sent, await echoOver(echo));
      if (plain.differ) errors.push(`${label} echo, ${hand.name}: ${plain.differ} of ${plain.total} carried values did not come back as the first half sent them, worst by ${plain.worst}`);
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
          errors.push(`${label} echo, ${hand.name}: with ${names[c]} turned into another number, ${got.differ} of ${got.total} carried values came back other than sent, worst by ${got.worst}`);
        }
        if (!open.has(names[c]) && compare(halves, await redrawn()).differ) open.add(names[c]);
        write(base);
      }
      // A float that changed nothing alone may be hidden behind another (the gap over the milk, where there is no milk): asked again
      // over a carry whose every other float is turned too. Kept apart from the others: no first half here wrote such a carry, so
      // this says the statement that reads the float is there and runs, not that a picture of this run would miss the float.
      const shut = names.map((_, c) => c).filter((c) => !open.has(names[c]));
      if (shut.length) {
        const every = sent.map(turn);
        const writeAll = (data: Float32Array) => device.queue.writeTexture({ texture: carry.texture }, data, { bytesPerRow: SIDE * FLOAT_BYTES, rowsPerImage: SIDE }, [SIDE, SIDE, split.targets]);
        writeAll(every);
        const turnedAll = await redrawn();
        for (const c of shut) {
          const but = every.slice();
          const layer = Math.floor(c / CARRY_PER_TARGET);
          for (let i = layer * layerFloats + (c % CARRY_PER_TARGET); i < (layer + 1) * layerFloats; i += CARRY_PER_TARGET) but[i] = sent[i];
          writeAll(but);
          if (compare(turnedAll, await redrawn()).differ) together.add(names[c]);
        }
      }
      back.texture.destroy();
      for (const t of [carry, blank, again, ...outs]) t.texture.destroy();
    }
    if (rich < RICH_MIN) errors.push(`${label} picture: only ${rich} of ${NOISE.length} seeds drew a one-pass colour of ${DISTINCT_MIN} distinct values, ${FINITE_SHARE_MIN * 100}% finite (distinct by seed: ${seen.join(', ')}); too flat to compare, want ${RICH_MIN}`);
  } catch (e) {
    errors.push(`${label} picture: ${(e as Error).message}`);
  }
  const refused = await device.popErrorScope();
  if (refused) errors.push(`${label} picture: ${refused.message.split('\n')[0]}`);
  const echoed = split.floats - failedBack.size;
  const said = `${label} at statement ${split.cut} of ${split.statements} (${split.floats} floats on ${split.targets} targets): ${total} values compared over ${HANDS.length} hands, ${differ} differ${within ? ` (worst by ${worst.toExponential(1)}, and up to ${within.toExponential(1)} is let pass on this one)` : ''}; distinct one-pass colour values by hand ${seen.join(', ')}; most distinct values in ${OUTPUTS.map((o, i) => `${o} ${distinct[i]}`).join(', ')}; a blank carry changes ${(blankShare * 100).toFixed(0)}% at least; ${echoed} of ${split.floats} carried floats came back as sent, each turned alone; a crossed restore, its first float turned, got ${crossCaught} values wrong; ${open.size} of ${split.floats} carried floats change the picture on some hand${open.size < split.floats ? `, not ${names.filter((n) => !open.has(n)).join(' ')}` : ''}`;
  return { errors, said, blankShare: rich ? blankShare : 0, total, distinct, floats: split.floats, echoed, crossCaught, open: [...open], openTogether: [...together].filter((n) => !open.has(n)) };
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
