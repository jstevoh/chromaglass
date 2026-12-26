/**
 * The liquid kept against a lost device (PLAN 54r-4, 27f-9n).
 *
 * What was reported, by reading the code (27f-9n): a GPU lost mid-show (a
 * projector plugged in, a Mac changing GPUs, a driver reset) took every
 * texture with it, and the recovery brought the plate back from the last
 * readback of the dye and the flow, which are the only fields that ever
 * cross to the CPU. The oil, soap and acid of the mix, the ferrofluid, the
 * poured liquids, the heat's partner fields, the garden and the reactions
 * lived only on the GPU and were gone: the plate came back as its colours in
 * plain water, which on Lava Lamp or Oil & Water is another look. The
 * promise a one-laptop artist can be made is narrower than "never lost" and
 * worth more: back as the same liquid.
 *
 * What this keeps, and how. A governor's move already carries every one of
 * those fields from one solver to the next (`handOver` and `takeOver` in
 * inputs.ts), as GPU copies on the same device; a lost device takes the
 * copies too. So every few seconds the engine asks the solver for the same
 * carry made small (`handOver(KEEP_GRID)`, each field resampled by area with
 * the move's own `carryArea`, so every amount on the plate is the same to
 * the rounding), and this file copies it to mapped buffers and into plain
 * memory (`readKept`). On a new device the bytes go back into textures of
 * the same formats (`uploadKept`), and the result is an ordinary carry on
 * that device, which `takeOver` lays on whatever grid the new solver is at
 * by the same area mean. Nothing about the physics changes: the plate a
 * new device opens on is the plate a move down to 256² and back up would
 * have left, a few seconds old.
 *
 * Why 256². The kept fields are read back to the CPU, and a read is a
 * megabyte a field at 256² in rgba32float, against 16 MB at 1024²: about
 * seven live fields on a busy plate, three kept, so about 20 MB of memory
 * and 2 MB a second of reads at one every three seconds, where the full
 * grid would be ten times that at the top rungs. A finer edge than 256² can
 * hold is lost on the way back; the oil's and the ferrofluid's own
 * separation sharpen theirs again in a few steps, as they do after a move
 * down (scripts/regrid.mjs line 3), and the dye, which has no such force,
 * comes back as soft as a 256² plate is. The dye kept today on a loss came
 * back at the CPU's 192², so this is no softer than what it replaces.
 *
 * Why keep the dye and the flow here too, when the last readback has them a
 * frame old: the kept fields must agree with each other. Oil Bodies' share
 * of the dye (`oilDye`) is a share of the dye at the moment it was copied;
 * a dye a frame old beside a mix three seconds old would put colour where
 * the oil no longer is. The plate comes back whole, a few seconds old.
 *
 * Since 53-12d-4 a keep also waits for its four kernels in the order the
 * behind list builds them (`KEEP_BUILDS`, behind.ts), rather than asking for
 * them itself on the first frame, ahead of what the plate is waiting for.
 *
 * Why a keep never builds a kernel (53-12d). The ring keeps first on the
 * show's first frame (its clock starts at zero), and `carryArea` for each
 * field's format and `mixBeadFold` are built behind the show, not ahead: a
 * look's first steps never run them. So the first keep compiled four
 * pipelines on that frame, the plate stood still while the GPU process did,
 * and the start-up check (`npm run startup`) read them as on-frame builds
 * the opening ought to have waited for, which would only have made the dark
 * before the first step longer for a copy nobody needs yet. A keep, unlike
 * a step, can wait: it takes its kernels only when they are already built
 * (`builtPipeline`, which starts the build off the frame when one is not),
 * and when any is missing it hands over nothing at all rather than a carry
 * with a field left out, since a plate restored without its bead oil or one
 * of its liquids is another look. The ring tries again three seconds later.
 * A move, which cannot wait, still builds what it needs (`handOver()`).
 */
import type { FieldCarry } from './constants';

/** The grid the kept liquid is read back at: small enough to read every few seconds, see the header. */
export const KEEP_GRID = 256;

/** Bytes a texel, for the formats the solver's fields use. A field in any other is not kept. */
const TEXEL_BYTES: Readonly<Record<string, number>> = { r32float: 4, rgba16float: 8, rgba32float: 16 };

/** The carry's textures, by name: everything `takeOver` reads. */
export const KEPT_FIELDS = [
  'dye', 'vel', 'phase', 'mix', 'filmDrain', 'oilDye', 'rxn', 'lies', 'surfaceHeight',
  'species', 'liquids0', 'liquids1', 'solvent', 'garden', 'chem', 'carrierWet',
] as const;
export type KeptName = typeof KEPT_FIELDS[number];

/** One field in plain memory: its bytes row by row, `row` bytes apart (a copy's rows are 256-byte aligned). */
export interface KeptField { w: number; h: number; format: GPUTextureFormat; row: number; bytes: ArrayBuffer }

/** A carry's numbers, kept as they are. */
type KeptScalars = Pick<FieldCarry, 'mixBeads' | 'oilPoured' | 'soapPoured' | 'oilSigma' | 'oilNuPoured' | 'oilRhoPoured' | 'speciesPoured' | 'reagentLive' | 'airStood'>;

/** The plate's liquid at one moment, in plain memory: what a new device opens on. */
export interface KeptLiquid {
  /** The grid the fields were kept at (`carry.n`). */
  n: number;
  /** When it was copied (performance.now() at the ask). */
  at: number;
  fields: Partial<Record<KeptName, KeptField>>;
  scalars: KeptScalars;
  /** What it holds, for the debug report. */
  bytes: number;
}

/**
 * The textures, read buffers and bind groups a solver's keeps reuse, one set
 * per solver, made on the first keep and let go with the solver (its
 * disposer lets the pool go, and the pool its scratch), never per keep
 * (PLAN 54r-1n-i).
 *
 * What was reported: the native app's WebContent process grew about 190 MB
 * an hour through a show (MacBook Pro soak at 2e5ac5a), all of it WebKit
 * malloc, while the GPU process and Chromium on the same looks stayed flat.
 * What was measured: the growth followed Lava Lamp, about 36 MB a minute it
 * was up (12-minute arm, Classic and Lava Lamp a minute each) against 3 for
 * Ferro Paint and Soap Film and none on Classic alone. In the cloud, with
 * every GPUDevice create wrapped, a 15-second Lava Lamp dwell made 13
 * buffers, 9 textures, 41 bind groups and 19 maps, every one of them this
 * file's (`carried …` and `kept …`): the keep, every three seconds, made a
 * texture and a MAP_READ buffer for every live field, about 6 MB, mapped the
 * buffers, copied them out and destroyed the lot. With `?ring=0` the same
 * dwell made 4 buffers, no textures and 3 maps; Classic, whose plate the
 * keep hands nothing over for, made none either way. A destroyed object is
 * freed in Chromium; WebKit's web process keeps a proxy and, for a mapped
 * buffer, the copy of its bytes it was sent (its map copies the range to the
 * web process, bug 273028), and the 12-24 heap diff's growth was millions of
 * small untyped allocations beside WebGPU::RemoteBufferProxy. So a keep makes
 * nothing: it takes the k-th scratch texture of each size and format, which
 * the next keep overwrites (the ring asks again only once the last read is
 * in, `ring.busy`), reads each into the buffer made for that texture, and
 * binds the same groups. What a keep copies is unchanged; only who owns the
 * scratch it copies through.
 *
 * Why a scratch by kind and order rather than by field: which fields are
 * live changes with the look, and a texture of the right size and format is
 * as good as another for a copy the next keep overwrites; keyed by field, a
 * look that wakes the garden would make a new one where a free one waits.
 *
 * Why the pool owns its scratch rather than each piece being the disposer's
 * (PLAN 54r-1n-k): a keep's maps come back a few frames after they are asked
 * for, and a grid move disposes the solver it moved from in between. With the
 * read buffers on the disposer they were destroyed with their maps pending,
 * every map rejected, and the ring lost that moment just as the plate
 * changed. Here the solver's going only marks the pool; a read in flight
 * (`reads`, `readDone`) finishes from buffers already copied into, and the
 * last one out destroys the lot. Nothing outlives the read, and a pool with
 * none in flight goes at once, as before.
 */
export class KeepPool {
  private readonly textures = new Map<string, GPUTexture[]>();
  private readonly taken = new Map<string, number>();
  private readonly buffers = new Map<GPUTexture, GPUBuffer>();
  private readonly groups = new Map<GPUTexture, { src: GPUTexture; pipe: GPUComputePipeline; group: GPUBindGroup }[]>();
  /**
   * Reads whose maps are not back yet. The ring asks for one at a time, and
   * must: a second would copy into buffers the first is mapping, and fail.
   * Counted all the same, so that one failing never takes the scratch from
   * under the other.
   */
  private reading = 0;
  /** A read failed: the scratch may be a lost device's, or still mapped, so it goes with the last read and the next keep makes its own. */
  private spoilt = false;
  /** The solver has gone: nothing new is read, and the scratch goes with the last read. */
  private gone = false;
  /** `owner` is the solver's disposer (structural, so this module loads without kit, which reads GPU constants as it loads). */
  constructor(private readonly device: GPUDevice, owner: { track<T extends { destroy(): void }>(o: T): T }) { owner.track(this); }

  /** A read of the scratch starts; false when the solver has gone, and there is nothing left to read. */
  reads(): boolean { if (this.gone) return false; this.reading++; return true; }

  /** That read is over, whichever way; the last one out of a gone solver's pool, or a spoilt one, lets the scratch go. */
  readDone(): void { this.reading--; if ((this.gone || this.spoilt) && this.reading === 0) this.forget(); }

  /** This read failed; called before its `readDone`. */
  spoil(): void { this.spoilt = true; }

  /** The solver goes (its disposer's call): the scratch with it, or with the read in flight. */
  destroy(): void { this.gone = true; if (this.reading === 0) this.forget(); }

  /** A keep starts: every scratch is free again. */
  begin(): void { this.taken.clear(); }

  /** The next free scratch texture of this kind, made only the first time a keep needs one more. */
  texture(w: number, h: number, format: GPUTextureFormat, usage: number): GPUTexture {
    const kind = `${w} ${h} ${format} ${usage}`;
    const k = this.taken.get(kind) ?? 0;
    this.taken.set(kind, k + 1);
    const list = this.textures.get(kind) ?? [];
    this.textures.set(kind, list);
    if (!list[k]) list[k] = this.device.createTexture({ label: `kept ${format} ${w} ${k}`, size: [w, h], format, usage });
    return list[k];
  }

  /** The read buffer for one scratch texture, made once. */
  buffer(tex: GPUTexture, size: number): GPUBuffer {
    let b = this.buffers.get(tex);
    if (!b || b.size !== size) {
      b?.destroy();
      b = this.device.createBuffer({ label: `kept read ${tex.label}`, size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      this.buffers.set(tex, b);
    }
    return b;
  }

  /** The bind group from `src` into scratch `dest`, made once for each source (a field's two ping-pong sides make two). */
  group(dest: GPUTexture, src: GPUTexture, pipe: GPUComputePipeline, make: () => GPUBindGroup): GPUBindGroup {
    const list = this.groups.get(dest) ?? [];
    this.groups.set(dest, list);
    const hit = list.find((g) => g.src === src && g.pipe === pipe);
    if (hit) return hit.group;
    // A field remade (a look that resizes it) leaves its old groups behind; four per scratch is two fields' worth.
    if (list.length >= 4) list.shift();
    const group = make();
    list.push({ src, pipe, group });
    return group;
  }

  /** Whether a texture is scratch (so a carry must not destroy it). */
  holds(tex: GPUTexture): boolean { for (const l of this.textures.values()) if (l.includes(tex)) return true; return false; }

  /** Destroy the scratch and forget it: the solver gone, or a read that failed (the device going), so no later keep reads a destroyed buffer. */
  private forget(): void {
    this.spoilt = false;
    for (const b of this.buffers.values()) b.destroy();
    for (const l of this.textures.values()) for (const t of l) t.destroy();
    this.buffers.clear(); this.textures.clear(); this.groups.clear(); this.taken.clear();
  }
}

/**
 * One field of the solver resampled by area onto an `at`² texture made for
 * the copy (`handOver(at)`), with the solver's own `carryArea` pipeline,
 * its sim uniform and an argument buffer of (this grid, `at`). Null when the
 * pipeline is not there, so the field is left out rather than kept at the
 * wrong size. The texture joins `made`, which the carry lets go.
 */
export function keepSmall(
  device: GPUDevice, enc: GPUCommandEncoder, pipe: GPUComputePipeline | null, sim: GPUBuffer, args: GPUBuffer,
  src: GPUTexture, at: number, made: GPUTexture[], pool?: KeepPool,
): GPUTexture | null {
  if (!pipe) return null;
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;
  // A keep (`pool`) writes into the solver's scratch, which outlives it; a move's carry makes its own and lets it go with the carry.
  const t = pool ? pool.texture(at, at, src.format, usage) : device.createTexture({ label: `kept ${src.label}`, size: [at, at], format: src.format, usage });
  if (!pool) made.push(t);
  const pass = enc.beginComputePass({ label: 'keep small' });
  pass.setPipeline(pipe);
  // Made here rather than by kit's bindGroup: kit sets constants from GPUTextureUsage as it loads, and this module is reached from the engine's state, which must load where WebGPU is not (`npm run enginestate`).
  const group = (): GPUBindGroup => device.createBindGroup({
    layout: pipe.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: sim } }, { binding: 1, resource: { buffer: args } }, { binding: 2, resource: src.createView() }, { binding: 3, resource: t.createView() }],
  });
  pass.setBindGroup(0, pool ? pool.group(t, src, pipe, group) : group());
  const w = Math.ceil(at / 8);
  pass.dispatchWorkgroups(w, w);
  pass.end();
  return t;
}

/**
 * The carry's fields copied into plain memory, and the carry let go. Null
 * when the device went while the copies were in flight (a map that never
 * resolves is a lost device's: the caller keeps what it had), or when the
 * solver had already gone before the read began. A solver that goes during
 * the read does not cost the moment (KeepPool, PLAN 54r-1n-k).
 *
 * `take`, when given, hands back plain memory the caller no longer holds, of
 * the byte length asked, for a field to be copied into instead of a new
 * ArrayBuffer (PLAN 54r-1n-l). The show's ring keeps every 3 s in every look,
 * and once Lava Lamp has run its solver keeps eight fields live, so each keep
 * used to slice ~5 MB of fresh copies out of the mapped ranges: ~100 MB a
 * minute of memory made and dropped in the page. The KeepPool (54r-1n-i)
 * stopped the GPU objects' churn and cut the native app's growth by a third,
 * but WebKit's malloc still grew ~24 MB a look on the MacBook Pro, and these
 * copies were what was left being made at that rate (cloud `ring()` report:
 * 3.9 MB a moment in Lava Lamp, 5 MB in Classic after it). The copy is the
 * same bytes either way; only who owns the memory changes. Called only after
 * every map has resolved, so memory handed over is written at once and
 * never left half filled for a lay to read.
 */
export async function readKept(carry: FieldCarry, at: number, take?: (size: number) => ArrayBuffer | undefined): Promise<KeptLiquid | null> {
  const device = carry.device;
  if (carry.pool && !carry.pool.reads()) { carry.destroy(); return null; }
  const reads: { name: KeptName; tex: GPUTexture; buf: GPUBuffer; row: number }[] = [];
  try {
    const enc = device.createCommandEncoder({ label: 'keep the liquid' });
    for (const name of KEPT_FIELDS) {
      const tex = carry[name];
      const bpp = tex ? TEXEL_BYTES[tex.format] : 0;
      if (!tex || !bpp) continue;
      const row = Math.ceil(tex.width * bpp / 256) * 256;
      // A keep reads through the buffer its scratch texture owns (made once per solver); a move makes one and lets it go.
      const buf = carry.pool?.holds(tex) ? carry.pool.buffer(tex, row * tex.height) : device.createBuffer({ label: `kept ${name}`, size: row * tex.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      reads.push({ name, tex, buf, row });
      enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [tex.width, tex.height]);
    }
    device.queue.submit([enc.finish()]);
    const scalars: KeptScalars = {
      mixBeads: carry.mixBeads, oilPoured: carry.oilPoured, soapPoured: carry.soapPoured, oilSigma: carry.oilSigma, oilNuPoured: carry.oilNuPoured, oilRhoPoured: carry.oilRhoPoured,
      speciesPoured: carry.speciesPoured ? { ...carry.speciesPoured } : null, reagentLive: carry.reagentLive, airStood: carry.airStood,
    };
    try {
      await Promise.all(reads.map((r) => r.buf.mapAsync(GPUMapMode.READ)));
    } catch {
      carry.pool?.spoil();
      return null;
    }
    const kept: KeptLiquid = { n: carry.n, at, fields: {}, scalars, bytes: 0 };
    for (const r of reads) {
      const mapped = r.buf.getMappedRange();
      const into = take?.(mapped.byteLength);
      if (into) new Uint8Array(into).set(new Uint8Array(mapped));
      const bytes = into ?? mapped.slice(0);
      r.buf.unmap();
      kept.fields[r.name] = { w: r.tex.width, h: r.tex.height, format: r.tex.format, row: r.row, bytes };
      kept.bytes += bytes.byteLength;
    }
    return kept;
  } catch (e) {
    // Thrown part way (no memory for the copy, say): a buffer may still be mapped, so the next keep must not find it.
    carry.pool?.spoil();
    throw e;
  } finally {
    // Every way out counts the read out, or a gone solver's scratch would wait for it for ever.
    for (const r of reads) if (!carry.pool?.holds(r.tex)) r.buf.destroy();
    carry.pool?.readDone();
    carry.destroy();
  }
}

/**
 * Whether every kept value is a number. A plate carried across a rebuild
 * must not carry whatever broke the one before it (the same rule as
 * `restoreFrom` in sim/fluidSimulation.ts): a NaN or an infinity anywhere
 * and this one is passed over for an older one. Half floats by their bits
 * (an exponent of all ones is an infinity or a NaN).
 */
export function keptFinite(k: KeptLiquid): boolean {
  for (const name of KEPT_FIELDS) {
    const f = k.fields[name];
    if (!f) continue;
    const bpp = TEXEL_BYTES[f.format];
    const used = f.w * bpp;
    if (f.format === 'rgba16float') {
      const u = new Uint16Array(f.bytes);
      for (let y = 0; y < f.h; y++) {
        const o = y * f.row / 2;
        for (let i = 0; i < used / 2; i++) if ((u[o + i] & 0x7c00) === 0x7c00) return false;
      }
    } else {
      const v = new Float32Array(f.bytes);
      for (let y = 0; y < f.h; y++) {
        const o = y * f.row / 4;
        for (let i = 0; i < used / 4; i++) if (!Number.isFinite(v[o + i])) return false;
      }
    }
  }
  return true;
}

/**
 * The kept liquid as a carry on `device`: each field back in a texture of
 * its own format, ready for `takeOver` on a solver made on that device. Its
 * `destroy` lets the textures go, as a move's carry's does.
 */
export function uploadKept(device: GPUDevice, k: KeptLiquid): FieldCarry {
  const made: GPUTexture[] = [];
  const tex = (name: KeptName): GPUTexture | null => {
    const f = k.fields[name];
    if (!f) return null;
    const t = device.createTexture({
      label: `kept ${name}`, size: [f.w, f.h], format: f.format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture: t }, f.bytes, { bytesPerRow: f.row }, [f.w, f.h]);
    made.push(t);
    return t;
  };
  return {
    n: k.n, device,
    dye: tex('dye'), vel: tex('vel'), phase: tex('phase'), mix: tex('mix'), filmDrain: tex('filmDrain'),
    oilDye: tex('oilDye'), rxn: tex('rxn'), lies: tex('lies'), surfaceHeight: tex('surfaceHeight'),
    species: tex('species'), liquids0: tex('liquids0'), liquids1: tex('liquids1'), solvent: tex('solvent'),
    garden: tex('garden'), chem: tex('chem'), carrierWet: tex('carrierWet'),
    ...k.scalars,
    speciesPoured: k.scalars.speciesPoured ? { ...k.scalars.speciesPoured } : null,
    destroy: () => { for (const t of made.splice(0)) t.destroy(); },
  };
}
