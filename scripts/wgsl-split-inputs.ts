/*
  The made-up inputs `npm run halves` draws the display and its two halves with (scripts/wgsl-split.ts), and which of the
  display's paths each set opens.
*/
import { AIR_GEO_VEC4S } from '../src/gpu/wgsl/bubbleShape';
import { PLATE_LAYOUT } from '../src/gpu/wgsl/plateFields';

/** The picture's side in pixels. Even, so the 2 by 2 blocks a derivative is taken over are whole; small, because software WebGPU draws every pixel of a 90 KB function on a few cores. */
export const SIDE = 32;
/** Texels a side of each made-up input texture, and elements in each made-up buffer. */
const INPUT_SIDE = 16;
const INPUT_ELEMENTS = 4096;

/** A seeded generator (Numerical Recipes' LCG), so a red run can be run again and be red at the same pixel. */
function seeded(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** One set of made-up inputs: noise from `seed`, and over it the plate fields named in `set`, whole (a vector gives all its numbers). */
export interface Hand {
  name: string;
  seed: number;
  set?: Record<string, number | number[]>;
  /** One round bubble over the middle of the plate, in place of the air field's noise. */
  bubble?: boolean;
}

/** The four hands of plain noise. How rich a picture each draws is judged in scripts/wgsl-split.ts (`RICH_MIN`). */
export const NOISE: Hand[] = [0, 2, 4, 6].map((seed) => ({ name: `seed ${seed}`, seed }));

/** What both opened hands share; see `OPENED`. */
const OPEN = {
  lampGround: 0.7, exposure: 0.8, derivedOn: 1, layerCount: 2, projA: [0.9, 0.7, 0.8, 1], twoProjectors: 0,
  filmOn: 1, filmRing: 0, filmMix: 0.7, filmKey: 0.1, mixLevel: [0.8, 0.9, 0.7, 0.8], mixBlend: [0, 0, 0, 0],
  markRect: [0.5, 0.5, 0.4, 0.4], markOn: 1, bubbleStrength: 0.8, camZoom: 1,
  moireAmount: 0.8, moireSheetA: 1, moireSheetB: 2, moireDensity: 12, moireGap: 6,
  blendMode: 0, backBlend: 0, darkField: 1, uvLamp: 1, fireLamp: 0.5, inkWater: 0.5, edgeLamp: 0.5, clockGlow: 0.5, ringInner: [1, 0.6, 0.2], ringOuter: [0.2, 0.5, 1], logicalGrid: 4,
};

/**
 * Hands that open what noise leaves shut. Noise between 0 and 1 is a good way to fill a dial and a bad way to answer a question:
 * the mixer lays the film where `U.mixPos.z` equals a row, a whole number noise never is, and a bubble is drawn where the air field
 * names one and the bubble's list says it is there. Behind each of those the second half reads carried values, so on noise alone a
 * value the splitter had left out of the carry there would have drawn the same picture (PLAN 50e-7f). Two hands and not one,
 * because the film is laid at one place in the stack or the other: with the back plate's rows (read before the front plate's own
 * light is done) or above everything (read last).
 *
 * The third output, the wall share, took three doors at once, which is why no seed ever lit it. The back plate must be under the
 * ring light (`backRing`, on the second hand only, so that `onWall` is drawn both ways); it must be laid with the plain blend, since
 * any other goes round the lamp's arithmetic (`blendMode` and `backBlend` 0, where the seeds deal other modes); and its light must
 * bend by an angle the ring sits at, between 1.1 and 2 times the lens's own. The bend is the plate's gradient times `logicalGrid`,
 * 192 on a real plate, whose gradients are small. These textures are noise, a full swing from one texel to the next, so at 192
 * nearly every pixel bends past the ring into the dark (77 distinct values among the share's 4,096) and at the 0 to 1 the seeds give
 * few reach it. At 4 the share took 2,969 values on Microscopic Chaos; at 1, 2,567; at 20, 875.
 *
 * The moire sheets are the one reader of the plate's normal's z: where the glass tilts, the lower sheet is seen moved by its
 * distance from the liquid times the tilt. At the 0 to 1 lines a frame and the 0 to 1 mm that the seeds deal, that move is a sliver
 * of one line and no pixel changed, so `normal0.z` crossed the cut on trust. Twelve lines a frame at 6 mm make it one that shows.
 *
 * A name a display's gates have stripped is simply not read, so the same hands serve every lean display.
 */
export const OPENED: Hand[] = [
  { name: 'film on top', seed: 2, bubble: true, set: { ...OPEN, mixPos: [6, 0, 4, 5], mixPos2: [6, 6, 3, 6] } },
  { name: 'film behind', seed: 6, bubble: true, set: { ...OPEN, backRing: 1, mixPos: [6, 3, 1, 2], mixPos2: [6, 6, 0, 6] } },
];

export interface Bound { binding: number; name: string; access: string; type: string }

/**
 * The bindings of group 0 a text declares and uses. A layout written out from the text, not an automatic one, for two reasons: a bind
 * group must name exactly what its layout holds, which an automatic layout does not say; and the second half adds the carry to a
 * stage that already samples sixteen textures on the whole display, the most a default device allows a stage, so which of the
 * sixteen a half still reads is the difference between a half that builds and one that does not. "Uses" is the name appearing
 * anywhere past its own declaration, which is exact enough after `stripDeadWgsl` has removed the functions nothing calls.
 */
export function boundOf(code: string): Bound[] {
  const out: Bound[] = [];
  for (const m of code.matchAll(/@group\(0\)\s*@binding\((\d+)\)\s*var(?:<([^>]*)>)?\s+(\w+)\s*:\s*([^;]+);/g)) {
    const name = m[3];
    if ((code.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length > 1) out.push({ binding: +m[1], name, access: m[2] ?? '', type: m[4].trim() });
  }
  return out;
}

export function layoutEntry(b: Bound): GPUBindGroupLayoutEntry {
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
 * struct's array (the beads' list) is zeros for the same reason, its counts being fields of it. The one texture of integers is the
 * exception and gets whole random words: its texels are packed fractions (`view0`, unpacked by `viewTexel`), and in words of 0 to 2
 * every fraction came out as nothing, so the reaction's clock never ran and one carried value (`view.phase`) reached no picture.
 * The plate's own uniform is filled by its layout, `PLATE_LAYOUT`, so an integer field is an integer whatever is added to it later,
 * and `resolution` is the target's.
 */
export class Inputs {
  private made = new Map<string, GPUBindingResource>();
  private seed: number;
  constructor(private device: GPUDevice, private hand: Hand) { this.seed = hand.seed; }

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

  /** Whole random words, for the view texture (`viewTexel`, view.ts), whose texels are packed fractions and never a count. */
  private words(n: number, seed: number): Uint32Array {
    const next = seeded(seed);
    return Uint32Array.from({ length: n }, () => Math.floor(next() * 4294967296));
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
    for (const [name, value] of Object.entries(this.hand.set ?? {})) {
      const field = PLATE_LAYOUT.byName.get(name);
      if (!field) throw new Error(`hand ${this.hand.name}: the plate uniform has no \`${name}\``);
      const into = field.type === 'i32' || field.type === 'u32' ? i : f;
      into.set([value].flat(), field.offset / 4);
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
    if (this.hand.bubble && b.name === 'airGeo') {
      // Bubble nought (the list's first two vec4s): centre, radius, there; then a rim a little out of round. No neighbours, so no wall, and no stretch: both parts of the list past the discs are zeros.
      const list = new Float32Array(this.floats(INPUT_ELEMENTS * 4, seed));
      list.fill(0, Math.floor(INPUT_ELEMENTS / AIR_GEO_VEC4S) * 2 * 4);
      list.set([0.5, 0.5, 0.3, 1, 0.2, 3, 1, 0.5]);
      made = this.buffer(GPUBufferUsage.STORAGE, list.buffer);
    } else if (this.hand.bubble && b.name === 'air0') {
      // The field's fourth channel names bubble nought everywhere (1 is the first of the list, `airIndex`); the list says where it ends.
      const next = seeded(seed);
      made = this.texture('rgba8unorm', Uint8Array.from({ length: INPUT_SIDE * INPUT_SIDE * 4 }, (_, i) => (i % 4 === 3 ? 255 : Math.floor(next() * 256))), 4);
    } else if (b.type === 'sampler') made = this.device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    else if (b.type === 'texture_2d<f32>') {
      const next = seeded(seed);
      made = this.texture('rgba8unorm', Uint8Array.from({ length: INPUT_SIDE * INPUT_SIDE * 4 }, () => Math.floor(next() * 256)), 4);
    } else if (b.type === 'texture_2d<u32>') made = this.texture('rgba32uint', this.words(INPUT_SIDE * INPUT_SIDE * 4, seed), 16);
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
