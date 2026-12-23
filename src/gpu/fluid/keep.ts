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
type KeptScalars = Pick<FieldCarry, 'mixBeads' | 'oilPoured' | 'soapPoured' | 'oilSigma' | 'oilNuPoured' | 'oilRhoPoured' | 'speciesPoured' | 'reagentLive'>;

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
 * One field of the solver resampled by area onto an `at`² texture made for
 * the copy (`handOver(at)`), with the solver's own `carryArea` pipeline,
 * its sim uniform and an argument buffer of (this grid, `at`). Null when the
 * pipeline is not there, so the field is left out rather than kept at the
 * wrong size. The texture joins `made`, which the carry lets go.
 */
export function keepSmall(
  device: GPUDevice, enc: GPUCommandEncoder, pipe: GPUComputePipeline | null, sim: GPUBuffer, args: GPUBuffer,
  src: GPUTexture, at: number, made: GPUTexture[],
): GPUTexture | null {
  if (!pipe) return null;
  const t = device.createTexture({
    label: `kept ${src.label}`, size: [at, at], format: src.format,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
  });
  made.push(t);
  const pass = enc.beginComputePass({ label: 'keep small' });
  pass.setPipeline(pipe);
  // Made here rather than by kit's bindGroup: kit sets constants from GPUTextureUsage as it loads, and this module is reached from the engine's state, which must load where WebGPU is not (`npm run enginestate`).
  pass.setBindGroup(0, device.createBindGroup({
    layout: pipe.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: sim } }, { binding: 1, resource: { buffer: args } }, { binding: 2, resource: src.createView() }, { binding: 3, resource: t.createView() }],
  }));
  const w = Math.ceil(at / 8);
  pass.dispatchWorkgroups(w, w);
  pass.end();
  return t;
}

/**
 * The carry's fields copied into plain memory, and the carry let go. Null
 * when the device went while the copies were in flight (a map that never
 * resolves is a lost device's: the caller keeps what it had).
 */
export async function readKept(carry: FieldCarry, at: number): Promise<KeptLiquid | null> {
  const device = carry.device;
  const enc = device.createCommandEncoder({ label: 'keep the liquid' });
  const reads: { name: KeptName; tex: GPUTexture; buf: GPUBuffer; row: number }[] = [];
  for (const name of KEPT_FIELDS) {
    const tex = carry[name];
    const bpp = tex ? TEXEL_BYTES[tex.format] : 0;
    if (!tex || !bpp) continue;
    const row = Math.ceil(tex.width * bpp / 256) * 256;
    const buf = device.createBuffer({ label: `kept ${name}`, size: row * tex.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [tex.width, tex.height]);
    reads.push({ name, tex, buf, row });
  }
  device.queue.submit([enc.finish()]);
  const scalars: KeptScalars = {
    mixBeads: carry.mixBeads, oilPoured: carry.oilPoured, soapPoured: carry.soapPoured, oilSigma: carry.oilSigma, oilNuPoured: carry.oilNuPoured, oilRhoPoured: carry.oilRhoPoured,
    speciesPoured: carry.speciesPoured ? { ...carry.speciesPoured } : null, reagentLive: carry.reagentLive,
  };
  try {
    await Promise.all(reads.map((r) => r.buf.mapAsync(GPUMapMode.READ)));
  } catch {
    for (const r of reads) r.buf.destroy();
    carry.destroy();
    return null;
  }
  const kept: KeptLiquid = { n: carry.n, at, fields: {}, scalars, bytes: 0 };
  for (const r of reads) {
    const bytes = r.buf.getMappedRange().slice(0);
    r.buf.unmap();
    r.buf.destroy();
    kept.fields[r.name] = { w: r.tex.width, h: r.tex.height, format: r.tex.format, row: r.row, bytes };
    kept.bytes += bytes.byteLength;
  }
  carry.destroy();
  return kept;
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
