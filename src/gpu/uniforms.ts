/**
 * One declaration, two sides (docs/webgpu-plan.md, P3).
 *
 * The composite takes ninety-odd uniforms. Written by hand that is a WGSL
 * struct and a TypeScript writer that have to agree about the byte offset of
 * every one of them, and the first time someone adds a field to one and not
 * the other the picture goes subtly wrong with nothing to catch it.
 *
 * So the fields are declared once, here, and both sides are generated: the
 * struct that the shader includes, and the setters that fill the buffer. The
 * offsets come from WGSL's own alignment rules, applied in one place.
 *
 * Rules (WGSL spec, §address-space-layout-constraints): f32 and i32 align to
 * 4 and take 4; vec2 aligns to 8 and takes 8; vec3 aligns to 16 and takes 12;
 * vec4 aligns to 16 and takes 16; an array of vec4 aligns to 16; a struct's
 * size rounds up to its largest alignment.
 */

export type ScalarType = 'f32' | 'i32' | 'u32';
export type VectorType = 'vec2f' | 'vec3f' | 'vec4f';
export type FieldType = ScalarType | VectorType;

export interface Field {
  /** As the shader says it: `U.<name>`. */
  name: string;
  type: FieldType;
  /** How many of them; 1 unless it is an array. */
  count?: number;
  /** What it is, for the reader of the struct. */
  note?: string;
  /**
   * What the GLSL calls it, where that cannot be the WGSL's name — `macro` is
   * a reserved word there. Defaults to `u_` and the name.
   */
  glsl?: string;
}

const ALIGN: Record<FieldType, number> = { f32: 4, i32: 4, u32: 4, vec2f: 8, vec3f: 16, vec4f: 16 };
const SIZE: Record<FieldType, number> = { f32: 4, i32: 4, u32: 4, vec2f: 8, vec3f: 12, vec4f: 16 };
/** Floats in one of them, for the writer. */
const WIDTH: Record<FieldType, number> = { f32: 1, i32: 1, u32: 1, vec2f: 2, vec3f: 3, vec4f: 4 };

export interface Placed extends Field {
  /** Byte offset into the buffer. */
  offset: number;
  count: number;
}

export interface Layout {
  fields: Placed[];
  byName: Map<string, Placed>;
  /** Bytes, rounded up as WGSL rounds a struct. */
  size: number;
}

const roundUp = (n: number, to: number) => Math.ceil(n / to) * to;

/**
 * Where each field lands. Declaration order is kept — an array element's
 * stride is its own alignment, which for vec4 is its size.
 */
export function layOut(fields: Field[]): Layout {
  const placed: Placed[] = [];
  let at = 0;
  let widest = 4;
  for (const f of fields) {
    const count = f.count ?? 1;
    const align = ALIGN[f.type];
    widest = Math.max(widest, align);
    at = roundUp(at, align);
    placed.push({ ...f, count, offset: at });
    at += count > 1 ? count * roundUp(SIZE[f.type], align) : SIZE[f.type];
  }
  const byName = new Map(placed.map((p) => [p.name, p]));
  if (byName.size !== placed.length) throw new Error('two fields share a name');
  return { fields: placed, byName, size: roundUp(at, widest) };
}

/** The struct the shader includes, offsets spelled out so a reader can check them. */
export function wgslStruct(name: string, layout: Layout): string {
  const lines = layout.fields.map((f) => {
    const type = f.count > 1 ? `array<${f.type}, ${f.count}>` : f.type;
    const note = f.note ? `  // ${f.note}` : '';
    return `  @align(${ALIGN[f.type]}) ${f.name}: ${type},${note}`;
  });
  return `struct ${name} {\n${lines.join('\n')}\n};`;
}

interface Slot {
  readonly base: number;
  readonly kind: 0 | 1 | 2;
  readonly width: number;
  readonly stride: number;
  readonly want: number;
  readonly count: number;
}

interface LayoutTables {
  readonly slots: Map<string, Slot>;
  readonly f32Bases: Map<string, number>;
}

const layoutTables = new WeakMap<Layout, LayoutTables>();

function tablesOf(layout: Layout): LayoutTables {
  let tables = layoutTables.get(layout);
  if (tables) return tables;
  const slots = new Map<string, Slot>();
  const f32Bases = new Map<string, number>();
  const fields = layout.fields;
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const width = WIDTH[f.type];
    const stride = f.count > 1 ? roundUp(SIZE[f.type], ALIGN[f.type]) / 4 : width;
    const want = f.count > 1 ? f.count * width : width;
    const kind: 0 | 1 | 2 = f.type === 'i32' ? 1 : f.type === 'u32' ? 2 : 0;
    const base = f.offset / 4;
    slots.set(f.name, { base, kind, width, stride, want, count: f.count });
    if (kind === 0 && stride === width) f32Bases.set(f.name, base);
  }
  tables = { slots, f32Bases };
  layoutTables.set(layout, tables);
  return tables;
}

/**
 * The buffer, and a setter that knows where everything goes.
 *
 * `set` takes the numbers as they come — one for a scalar, several for a
 * vector, a whole array for an array — and a name the layout does not know is
 * an error rather than a silent no-op, because that is exactly the drift this
 * file exists to prevent.
 */
export class UniformPack {
  readonly bytes: ArrayBuffer;
  private readonly f32: Float32Array;
  private readonly i32: Int32Array;
  /** The effects' frame counter and seed are unsigned: PCG hashing wants the wrap. */
  private readonly u32: Uint32Array;
  private readonly slots: Map<string, Slot>;
  private readonly f32Bases: Map<string, number>;
  /** Flags set since the last `clearSeen`, indexed by word offset for zero-alloc tracking. */
  private readonly seen: Uint8Array;

  constructor(readonly layout: Layout) {
    this.bytes = new ArrayBuffer(layout.size);
    this.f32 = new Float32Array(this.bytes);
    this.i32 = new Int32Array(this.bytes);
    this.u32 = new Uint32Array(this.bytes);
    const t = tablesOf(layout);
    this.slots = t.slots;
    this.f32Bases = t.f32Bases;
    this.seen = new Uint8Array(layout.size / 4);
  }

  private slotOf(name: string): Slot {
    const s = this.slots.get(name);
    if (!s) throw new Error(`no such uniform: ${name}`);
    return s;
  }

  private targetOf(kind: 0 | 1 | 2): Float32Array | Int32Array | Uint32Array {
    return kind === 1 ? this.i32 : kind === 2 ? this.u32 : this.f32;
  }

  /** Word offset of a scalar/vec float field for `write1..write4` (throws if missing or non-f32). */
  baseOf(name: string): number {
    const b = this.f32Bases.get(name);
    if (b === undefined) throw new Error(`no contiguous f32 uniform: ${name}`);
    return b;
  }

  /** Zero-overhead scalar f32 write by pre-resolved word offset (V8 always-inline). */
  write1(b: number, v0: number): void {
    this.f32[b] = v0;
    this.seen[b] = 1;
  }

  /** Zero-overhead vec2 f32 write by pre-resolved word offset. */
  write2(b: number, v0: number, v1: number): void {
    const t = this.f32;
    t[b] = v0; t[b + 1] = v1;
    this.seen[b] = 1;
  }

  /** Zero-overhead vec3 f32 write by pre-resolved word offset. */
  write3(b: number, v0: number, v1: number, v2: number): void {
    const t = this.f32;
    t[b] = v0; t[b + 1] = v1; t[b + 2] = v2;
    this.seen[b] = 1;
  }

  /** Zero-overhead vec4 f32 write by pre-resolved word offset. */
  write4(b: number, v0: number, v1: number, v2: number, v3: number): void {
    const t = this.f32;
    t[b] = v0; t[b + 1] = v1; t[b + 2] = v2; t[b + 3] = v3;
    this.seen[b] = 1;
  }

  set(name: string, v0: number): this;
  set(name: string, v0: number, v1: number): this;
  set(name: string, v0: number, v1: number, v2: number): this;
  set(name: string, v0: number, v1: number, v2: number, v3: number): this;
  set(name: string, ...values: number[]): this;
  set(name: string, v0?: number, v1?: number, v2?: number, v3?: number): this {
    const s = this.slots.get(name);
    if (!s) throw new Error(`no such uniform: ${name}`);
    const len = v3 !== undefined ? 4 : v2 !== undefined ? 3 : v1 !== undefined ? 2 : v0 !== undefined ? 1 : 0;
    if (len > s.want) throw new Error(`${name} takes ${s.want} numbers, got ${len}`);
    if (s.stride !== s.width) return this.setSlowArgs(name, s, arguments);
    const t = s.kind === 1 ? this.i32 : s.kind === 2 ? this.u32 : this.f32;
    const b = s.base;
    if (len >= 1) t[b] = v0!;
    if (len >= 2) t[b + 1] = v1!;
    if (len >= 3) t[b + 2] = v2!;
    if (len >= 4) t[b + 3] = v3!;
    this.seen[b] = 1;
    return this;
  }

  private setSlowArgs(name: string, s: Slot, args: IArguments): this {
    const len = args.length - 1;
    if (len > s.want) throw new Error(`${name} takes ${s.want} numbers, got ${len}`);
    const target = this.targetOf(s.kind);
    const base = s.base;
    if (s.stride === s.width) {
      for (let i = 0; i < len; i++) target[base + i] = args[i + 1] as number;
    } else {
      const width = s.width;
      const stride = s.stride;
      for (let i = 0; i < len; i++) {
        const el = Math.floor(i / width);
        target[base + el * stride + (i % width)] = args[i + 1] as number;
      }
    }
    this.seen[base] = 1;
    return this;
  }

  /** The same, from an array (a packed list of vec4s, say). */
  setAll(name: string, values: ArrayLike<number>): this {
    const s = this.slotOf(name);
    const len = values.length;
    if (len > s.want) throw new Error(`${name} takes ${s.want} numbers, got ${len}`);
    const target = this.targetOf(s.kind);
    const base = s.base;
    if (s.stride === s.width) {
      for (let i = 0; i < len; i++) target[base + i] = values[i];
    } else {
      const width = s.width;
      const stride = s.stride;
      for (let i = 0; i < len; i++) {
        const el = Math.floor(i / width);
        target[base + el * stride + (i % width)] = values[i];
      }
    }
    this.seen[base] = 1;
    return this;
  }

  /**
   * One element of an array field, leaving the rest alone — for a list built
   * an entry at a time, where `set` would want the whole thing at once.
   */
  setAt(name: string, index: number, v0: number): this;
  setAt(name: string, index: number, v0: number, v1: number): this;
  setAt(name: string, index: number, v0: number, v1: number, v2: number): this;
  setAt(name: string, index: number, v0: number, v1: number, v2: number, v3: number): this;
  setAt(name: string, index: number, ...values: number[]): this;
  setAt(name: string, index: number, v0?: number, v1?: number, v2?: number, v3?: number): this {
    const s = this.slotOf(name);
    if (index < 0 || index >= s.count) throw new Error(`${name} has ${s.count} elements, asked for ${index}`);
    const len = arguments.length - 2;
    if (len > s.width) throw new Error(`${name} takes ${s.width} numbers an element, got ${len}`);
    const target = this.targetOf(s.kind);
    const base = s.base + index * s.stride;
    if (len >= 1) target[base] = v0!;
    if (len >= 2) target[base + 1] = v1!;
    if (len >= 3) target[base + 2] = v2!;
    if (len >= 4) target[base + 3] = v3!;
    this.seen[s.base] = 1;
    return this;
  }

  /** Read a scalar element of a uniform field without allocating an array. */
  scalar(name: string, index = 0): number {
    const s = this.slotOf(name);
    const target = this.targetOf(s.kind);
    if (index === 0) return target[s.base];
    const el = Math.floor(index / s.width);
    return target[s.base + el * s.stride + (index % s.width)];
  }

  get(name: string, out?: number[]): number[] {
    const s = this.slotOf(name);
    const target = this.targetOf(s.kind);
    const base = s.base;
    const dst = out ?? [];
    dst.length = 0;
    for (let el = 0; el < s.count; el++) for (let i = 0; i < s.width; i++) dst.push(target[base + el * s.stride + i]);
    return dst;
  }

  /** Which fields have never been set — a harness's way of finding a forgotten one. */
  unset(): string[] {
    const fields = this.layout.fields;
    const out: string[] = [];
    for (let i = 0; i < fields.length; i++) if (!this.seen[fields[i].offset / 4]) out.push(fields[i].name);
    return out;
  }

  clearSeen(): void { this.seen.fill(0); }
}
