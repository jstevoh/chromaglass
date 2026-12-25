/*
  The made-up inputs `npm run halves` draws the display and its two halves with (scripts/wgsl-split.ts), and which of the
  display's paths each set opens.
*/
import { PLATE_LAYOUT } from '../src/gpu/wgsl/plateFields';

/** The picture's side in pixels. Even, see above; small, because software WebGPU draws every pixel of a 90 KB function on a few cores. */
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
 * struct's array (the beads' list) is zeros for the same reason, its counts being fields of it. The plate's own uniform is filled by
 * its layout, `PLATE_LAYOUT`, so an integer field is an integer whatever is added to it later, and `resolution` is the target's.
 */
export class Inputs {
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
