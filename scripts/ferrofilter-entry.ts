// The page scripts/ferrofilter.mjs opens: the lab, Ferro Paint's own dye
// (ferrofront-entry), and one helper that runs either copy of the ferrofluid's
// grid-scale filter by itself on a pattern laid by hand. Its own file rather than
// more of lab-entry.ts, which every other lab check carries.
//
// By itself is the point. In a whole step the filter's work is mixed with the
// flow's, the tension's and the redistancing's, and each of those can hide what
// it does wrong: the film of PLAN 9aa was read for weeks as the separation
// failing, because the separation is what was seen losing to it.
import './ferrofront-entry';
import { bindGroup } from '../src/gpu/kit';

/** The lab as this helper uses it (lab-entry.ts sets it; its own type is not exported). */
const lab = (window as unknown as { lab: { solver(): unknown; phase(): Promise<{ data: number[] }> } }).lab;

type Filter = 'phaseSeparate' | 'phaseGrid';

/** The parts of the solver the helper reaches past `private` for. The lab's own solver is the shipping one. */
interface Inside {
  device: GPUDevice;
  sim: GPUBuffer;
  phase: { read: GPUTexture; write: GPUTexture; swap(): void };
  squeeze: { read: GPUTexture };
  pipeline(name: string, format?: GPUTextureFormat): GPUComputePipeline | null;
  arg8(name: string, ...v: number[]): GPUBuffer;
  layer: { prepare(): Promise<void>; isReady(): boolean } | null;
  ensurePhaseGap(): GPUBuffer;
  run(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, reads: GPUTexture[], args: GPUBuffer): void;
}

/**
 * Lay `data` (N x N, row by row) as the ferrofluid and run one filter kernel over
 * it `times` times, with nothing else of the step: no flow, no tension, no
 * sharpening. The gap must exist, so the caller steps the plate once first.
 *
 * `gap`, row by row, stands in for the plate's own: a poured plate's glass is so
 * nearly level that a filter which forgot the gap would still keep its liquid there.
 * `held` lays the magnet's stand-aside window over the whole plate.
 */
async function filterAlone(which: Filter, data: number[], N: number, times: number, gap: number[] | null = null, held = false): Promise<number[]> {
  const s = lab.solver() as Inside;
  s.device.queue.writeTexture({ texture: s.phase.read }, new Float32Array(data), { bytesPerRow: N * 4 }, [N, N]);
  // The stand-aside window (standing.ts), empty. Not the solver's own: Ferro Paint's
  // magnet writes a disc into that one, the filter rightly does nothing inside it, and
  // whether it was written yet depended on how fast its pipeline had built. Passing it
  // here read .0000 in four runs of six and .0123 in the other two, off one source.
  // A new texture is zero.
  const stand = s.device.createTexture({ label: 'stand, empty', size: [N, N], format: 'r32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  if (held) s.device.queue.writeTexture({ texture: stand }, new Float32Array(N * N).fill(1), { bytesPerRow: N * 4 }, [N, N]);
  let gapNow = s.squeeze.read;
  let gapSeen = s.ensurePhaseGap();
  if (gap) {
    gapNow = s.device.createTexture({ label: 'gap, laid by hand', size: [N, N], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    s.device.queue.writeTexture({ texture: gapNow }, new Float32Array(gap.flatMap((g) => [g, 0, 0, 0])), { bytesPerRow: N * 16 }, [N, N]);
    gapSeen = s.device.createBuffer({ label: 'gap seen, laid by hand', size: N * N * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    s.device.queue.writeBuffer(gapSeen, 0, new Float32Array(gap));
  }
  // phaseSeparate's sharpening, tension and pinning all scale with its
  // arguments, so all noughts leaves the filter. phaseGrid's first is the share
  // of the way through a gap change: 1, a plate standing still.
  const args = which === 'phaseSeparate' ? s.arg8('filter alone', 0, 0, 0, 0) : s.arg8('filter alone', 1, 0, 0, 0);
  const enc = s.device.createCommandEncoder();
  const pass = enc.beginComputePass();
  for (let k = 0; k < times; k++) {
    if (which === 'phaseSeparate') {
      s.run(pass, which, s.phase.write, [s.phase.read, stand], args);
    } else {
      const pipe = s.pipeline(which);
      // A kernel that is not there would leave the pattern as laid and read as a filter
      // that keeps every edge, so it stops the check instead.
      if (!pipe) throw new Error(`no ${which} pipeline`);
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bindGroup(s.device, pipe, [s.sim, args, s.phase.read, s.phase.write, gapNow, gapSeen, stand]));
      pass.dispatchWorkgroups(Math.ceil(N / 8), Math.ceil(N / 8));
    }
    s.phase.swap();
  }
  pass.end();
  s.device.queue.submit([enc.finish()]);
  stand.destroy();
  if (gap) { gapNow.destroy(); gapSeen.destroy(); }
  return (await lab.phase()).data;
}

/**
 * Lay `data` as the ferrofluid and run the thin gap's separation over it `times` times,
 * with nothing else of the step and no magnet or maze in it: what the two liquids'
 * tension alone does to a line. `rate` is the kernel's own share of a cell moved a pass.
 */
async function separateAlone(data: number[], N: number, times: number, rate: number): Promise<number[]> {
  const s = lab.solver() as Inside;
  s.device.queue.writeTexture({ texture: s.phase.read }, new Float32Array(data), { bytesPerRow: N * 4 }, [N, N]);
  const blank = (label: string, format: GPUTextureFormat) => s.device.createTexture({ label, size: [N, N], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING });
  const psi = blank('no repulsion', 'r32float'), mazeK = blank('no maze', 'rg32float'), mu = blank('mu, alone', 'rg32float'), stand = blank('stand, empty', 'r32float');
  // The solver skips a kernel that is not there, which would leave the line as laid.
  for (const name of ['phaseMu', 'phaseCHVolume']) if (!s.pipeline(name)) throw new Error(`no ${name} pipeline`);
  const args = s.arg8('separation alone', 0.5, 0.5, 9, 0, rate, 0, 0, 0);
  const enc = s.device.createCommandEncoder();
  const pass = enc.beginComputePass();
  for (let k = 0; k < times; k++) {
    s.run(pass, 'phaseMu', mu, [s.phase.read, psi, mazeK], args);
    s.run(pass, 'phaseCHVolume', s.phase.write, [s.phase.read, mu, s.squeeze.read, stand], args);
    s.phase.swap();
  }
  pass.end();
  s.device.queue.submit([enc.finish()]);
  for (const t of [psi, mazeK, mu, stand]) t.destroy();
  return (await lab.phase()).data;
}

/**
 * Wait for the magnet's standing layer, which a step makes and the driver builds in its
 * own time. Every later step then has it, as a plate that has run a moment does, instead
 * of from whichever step the build happened to finish on.
 */
async function standingReady(): Promise<boolean> {
  const { layer } = lab.solver() as Inside;
  await layer?.prepare();
  return !!layer?.isReady();
}

Object.assign(window, { filterAlone, separateAlone, standingReady });
