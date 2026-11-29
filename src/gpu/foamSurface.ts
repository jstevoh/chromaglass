import type { Disposer, PipelineCache } from './kit';
import { groupOf } from './groupCache';
import { CAP_BOTTOM, CAP_CYCLES, CAP_SMOOTH, FOAM_HEADER, FOAM_STRIDE, FOAM_SURFACE_KERNELS, capLevels, jumpSteps } from './wgsl/foamSurface';

/**
 * The foam's surface for Foam Optics (PLAN 47b-12): the signed distance to
 * each bubble's outline with its corners rounded by the Plateau radius, and
 * the bubble's radius, a grid cell at a time (wgsl/foamSurface.ts says why
 * and how). Run by the plate before its display, on the lead plate's oil
 * share, only while Foam Optics is up: the buffers are made once a grid size
 * and let go when the dial goes down.
 *
 * Each pass reads its step and level from a uniform of its own, written when
 * the grid changes (the Plateau radius's every frame): a value written to one
 * buffer between dispatches of one encoder would reach all of them as the
 * last one written.
 */
export interface FoamSurface {
  n: number;
  seedA: GPUBuffer;
  seedB: GPUBuffer;
  dist: GPUBuffer;
  surf: GPUBuffer;
  /** The cap's multigrid levels, finest first: each one's solution, pressure and mask, and its args for the red and the black sweep. */
  levels: { n: number; x: GPUBuffer; rhs: GPUBuffer; mask: GPUBuffer; red: GPUBuffer; black: GPUBuffer }[];
  oilArgs: GPUBuffer;
  levelArgs: GPUBuffer;
  stepArgs: GPUBuffer[];
  /** The radius's jumps, each with its mode: 1 reads the surface's radius, 2 writes it back (the first and the last). */
  radiusArgs: GPUBuffer[];
  gridArgs: GPUBuffer;
  steps: number[];
  rv: number;
}

const ARGS_BYTES = 16;

function args(n: number, step: number, level: number, mode = 0): ArrayBuffer {
  const b = new ArrayBuffer(ARGS_BYTES);
  new Uint32Array(b, 0, 1)[0] = n;
  new Int32Array(b, 4, 1)[0] = step;
  new Float32Array(b, 8, 1)[0] = level;
  new Uint32Array(b, 12, 1)[0] = mode;
  return b;
}

/** The buffers for an n grid, or the ones already made for it. */
export function foamSurfaceFor(device: GPUDevice, disposer: Disposer, have: FoamSurface | null, n: number): FoamSurface {
  if (have && have.n === n) return have;
  if (have) releaseFoamSurface(disposer, have);
  const store = (label: string, bytes: number) => disposer.track(device.createBuffer({ label, size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
  const uni = (label: string, data: ArrayBuffer) => {
    const b = disposer.track(device.createBuffer({ label, size: ARGS_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    device.queue.writeBuffer(b, 0, data);
    return b;
  };
  const steps = jumpSteps(n);
  const distinct = [...new Set(steps)];
  const stepBufs = distinct.map((s) => uni(`foam jump ${s}`, args(n, s, 0)));
  return {
    n,
    seedA: store('foam seeds A', n * n * 8),
    seedB: store('foam seeds B', n * n * 8),
    dist: store('foam outline distance', n * n * 4),
    surf: disposer.track(device.createBuffer({ label: 'foam surface', size: (FOAM_HEADER + FOAM_STRIDE * n * n) * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })),
    levels: capLevels(n).map((m, l) => ({
      n: m,
      x: store(`foam cap ${l}`, m * m * 4),
      rhs: store(`foam cap pressure ${l}`, m * m * 4),
      mask: store(`foam cap mask ${l}`, m * m * 4),
      red: uni(`foam cap red ${l}`, args(m, 1 << l, 0, 0)),
      black: uni(`foam cap black ${l}`, args(m, 1 << l, 0, 1)),
    })),
    oilArgs: uni('foam oil level', args(n, 0, 0.5)),
    levelArgs: uni('foam plateau level', args(n, 0, 0)),
    stepArgs: steps.map((s) => stepBufs[distinct.indexOf(s)]),
    radiusArgs: steps.map((s, i) => uni(`foam radius ${i}`, args(n, s, 0, (i === 0 ? 1 : 0) | (i === steps.length - 1 ? 2 : 0)))),
    gridArgs: uni('foam grid', args(n, 1, 0)),
    steps,
    rv: -1,
  };
}

export function releaseFoamSurface(disposer: Disposer, fs: FoamSurface): void {
  for (const l of fs.levels) for (const b of [l.x, l.rhs, l.mask, l.red, l.black]) disposer.release(b);
  for (const b of [fs.seedA, fs.seedB, fs.dist, fs.surf, fs.oilArgs, fs.levelArgs, fs.gridArgs, ...new Set(fs.stepArgs), ...fs.radiusArgs]) disposer.release(b);
}

/** Jump flood from the seeds in A; gives back the buffer the last jump wrote. */
function jumpFlood(device: GPUDevice, pass: GPUComputePassEncoder, jump: GPUComputePipeline, fs: FoamSurface, g: number): GPUBuffer {
  let from = fs.seedA, to = fs.seedB;
  pass.setPipeline(jump);
  for (let i = 0; i < fs.steps.length; i++) {
    pass.setBindGroup(0, groupOf(device, jump, [fs.stepArgs[i], from, to]));
    pass.dispatchWorkgroups(g, g);
    [from, to] = [to, from];
  }
  return from;
}

/** `sweeps` red-black Gauss-Seidel sweeps of one cap level. */
function smoothCap(device: GPUDevice, pass: GPUComputePassEncoder, pipe: GPUComputePipeline, lv: FoamSurface['levels'][number], sweeps: number): void {
  const gl = Math.ceil(lv.n / 8);
  pass.setPipeline(pipe);
  for (let i = 0; i < sweeps; i++) {
    pass.setBindGroup(0, groupOf(device, pipe, [lv.red, lv.x, lv.rhs, lv.mask]));
    pass.dispatchWorkgroups(gl, gl);
    pass.setBindGroup(0, groupOf(device, pipe, [lv.black, lv.x, lv.rhs, lv.mask]));
    pass.dispatchWorkgroups(gl, gl);
  }
}

/**
 * Encode the surface's passes for the oil share `mix` (the lead plate's), with
 * the Plateau radius `rv` in cells. Gives back the buffer the plate reads, or
 * null if a pipeline is not built yet (the plate then draws without the foam).
 */
export function runFoamSurface(device: GPUDevice, pipelines: PipelineCache, encoder: GPUCommandEncoder, fs: FoamSurface, mix: GPUTexture, rv: number): GPUBuffer | null {
  const K = FOAM_SURFACE_KERNELS;
  const seedOil = pipelines.computePipeline('foamSeedOil', K.seedOil);
  const seedLevel = pipelines.computePipeline('foamSeedLevel', K.seedLevel);
  const jump = pipelines.computePipeline('foamJump', K.jump);
  const distOil = pipelines.computePipeline('foamDistOil', K.distOil);
  const finish = pipelines.computePipeline('foamFinish', K.finish);
  const radius = pipelines.computePipeline('foamRadius', K.radius);
  const capInit = pipelines.computePipeline('foamCapInit', K.capInit);
  const capSmooth = pipelines.computePipeline('foamCapSmooth', K.capSmooth);
  const capDown = pipelines.computePipeline('foamCapDown', K.capDown);
  const capUp = pipelines.computePipeline('foamCapUp', K.capUp);
  const capOut = pipelines.computePipeline('foamCapOut', K.capOut);
  const smoothDist = pipelines.computePipeline('foamSmoothDist', K.smoothDist);
  const putDist = pipelines.computePipeline('foamPutDist', K.putDist);
  if (!seedOil || !seedLevel || !jump || !distOil || !finish || !radius || !capInit || !capSmooth || !capDown || !capUp || !capOut || !smoothDist || !putDist) return null;
  if (rv !== fs.rv) {
    device.queue.writeBuffer(fs.levelArgs, 0, args(fs.n, 0, rv));
    fs.rv = rv;
  }
  const g = Math.ceil(fs.n / 8);
  const pass = encoder.beginComputePass({ label: 'foam surface' });
  pass.setPipeline(seedOil);
  pass.setBindGroup(0, groupOf(device, seedOil, [fs.oilArgs, mix, fs.seedA]));
  pass.dispatchWorkgroups(g, g);
  const near = jumpFlood(device, pass, jump, fs, g);
  pass.setPipeline(distOil);
  pass.setBindGroup(0, groupOf(device, distOil, [fs.oilArgs, mix, near, fs.dist]));
  pass.dispatchWorkgroups(g, g);
  pass.setPipeline(seedLevel);
  pass.setBindGroup(0, groupOf(device, seedLevel, [fs.levelArgs, fs.dist, fs.seedA]));
  pass.dispatchWorkgroups(g, g);
  const eroded = jumpFlood(device, pass, jump, fs, g);
  pass.setPipeline(finish);
  pass.setBindGroup(0, groupOf(device, finish, [fs.levelArgs, fs.dist, eroded, fs.surf]));
  pass.dispatchWorkgroups(g, g);
  // The distance smoothed of its scallops (the dist buffer is free by now), before anything reads its slope.
  pass.setPipeline(smoothDist);
  pass.setBindGroup(0, groupOf(device, smoothDist, [fs.gridArgs, fs.surf, fs.dist]));
  pass.dispatchWorkgroups(g, g);
  pass.setPipeline(putDist);
  pass.setBindGroup(0, groupOf(device, putDist, [fs.gridArgs, fs.dist, fs.surf]));
  pass.dispatchWorkgroups(g, g);
  // The radius ping-ponged through the two buffers free by now (dist, and seedB read as floats), never in place (wgsl/foamSurface.ts says why).
  pass.setPipeline(radius);
  for (let i = 0; i < fs.steps.length; i++) {
    const [rIn, rOut] = i % 2 === 0 ? [fs.seedB, fs.dist] : [fs.dist, fs.seedB];
    pass.setBindGroup(0, groupOf(device, radius, [fs.radiusArgs[i], fs.surf, rIn, rOut]));
    pass.dispatchWorkgroups(g, g);
  }
  const L = fs.levels;
  pass.setPipeline(capInit);
  pass.setBindGroup(0, groupOf(device, capInit, [fs.gridArgs, fs.surf, L[0].x, L[0].rhs, L[0].mask]));
  pass.dispatchWorkgroups(g, g);
  for (let c = 0; c < CAP_CYCLES; c++) {
    for (let l = 0; l < L.length - 1; l++) {
      smoothCap(device, pass, capSmooth, L[l], CAP_SMOOTH);
      const gl = Math.ceil(L[l + 1].n / 8);
      pass.setPipeline(capDown);
      pass.setBindGroup(0, groupOf(device, capDown, [L[l].red, L[l].x, L[l].rhs, L[l].mask, L[l + 1].x, L[l + 1].rhs, L[l + 1].mask]));
      pass.dispatchWorkgroups(gl, gl);
    }
    smoothCap(device, pass, capSmooth, L[L.length - 1], CAP_BOTTOM);
    for (let l = L.length - 2; l >= 0; l--) {
      const gl = Math.ceil(L[l].n / 8);
      pass.setPipeline(capUp);
      pass.setBindGroup(0, groupOf(device, capUp, [L[l].red, L[l].x, L[l].mask, L[l + 1].x]));
      pass.dispatchWorkgroups(gl, gl);
      smoothCap(device, pass, capSmooth, L[l], CAP_SMOOTH);
    }
  }
  pass.setPipeline(capOut);
  pass.setBindGroup(0, groupOf(device, capOut, [fs.gridArgs, L[0].x, fs.surf]));
  pass.dispatchWorkgroups(g, g);
  pass.end();
  return fs.surf;
}

/** What the plate keeps between frames: the buffers, and the surface the display reads this frame (null while the dial is down). */
export interface FoamHold { fs: FoamSurface | null; buf: GPUBuffer | null }

/**
 * The plate's one call a frame: with `mix` (the lead plate's oil share, null
 * while Foam Optics is down) run the surface at the Plateau radius `rvShare`
 * of the plate's width; without, let the buffers go.
 */
export function holdFoamSurface(device: GPUDevice, disposer: Disposer, pipelines: PipelineCache, encoder: GPUCommandEncoder, hold: FoamHold, mix: GPUTexture | null | undefined, rvShare: number): void {
  if (!mix) {
    if (hold.fs) releaseFoamSurface(disposer, hold.fs);
    hold.fs = null;
    hold.buf = null;
    return;
  }
  hold.fs = foamSurfaceFor(device, disposer, hold.fs, mix.width);
  hold.buf = runFoamSurface(device, pipelines, encoder, hold.fs, mix, Math.max(0.5, rvShare * mix.width));
}
