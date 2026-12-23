/**
 * The lumia's light, worked out once a frame (PLAN 59-36, wgsl/plate/lumia.ts,
 * lib/lumia.ts). Run by the plate before its display only while the Lumia row
 * is up; the display reads the grid at binding 28.
 */
import type { Disposer, PipelineCache, Prep } from './kit';
import { groupOf } from './groupCache';
import type { Opening } from './opening';
import { LUMIA_BYTES, LUMIA_COLUMNS, LUMIA_KERNEL, LUMIA_ROWS } from './wgsl/plate/lumia';

/** The grid, there from the start (the display's layout asks for all of it, dark while the lumia is off), and the kernel's two numbers. */
export interface LumiaGrid { grid: GPUBuffer; args: GPUBuffer; put: Float32Array<ArrayBuffer> }

export function makeLumiaGrid(device: GPUDevice, disposer: Disposer): LumiaGrid {
  return {
    grid: disposer.track(device.createBuffer({ label: 'bent metal light', size: LUMIA_BYTES, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.UNIFORM })),
    args: disposer.track(device.createBuffer({ label: 'bent metal args', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })),
    put: new Float32Array(4),
  };
}

/** Pre-build the kernel: ahead when the opening look has the lumia up. */
export function prepareLumia(cache: PipelineCache, open: Opening): Prep[] {
  return [cache.computePrep('bentMetal', LUMIA_KERNEL, !open.lumia)];
}

/** The frame's light at show time `seconds` on a picture `aspect` wide for its height. Nothing while `level`, the row's own, is down. */
export function throwLumia(device: GPUDevice, pipelines: PipelineCache, encoder: GPUCommandEncoder, hold: LumiaGrid, level: number, aspect: number, seconds: number): void {
  if (level <= 0.001) return;
  const pipe = pipelines.computePipeline('bentMetal', LUMIA_KERNEL);
  if (!pipe) return;
  hold.put[0] = aspect;
  hold.put[1] = seconds;
  device.queue.writeBuffer(hold.args, 0, hold.put);
  const pass = encoder.beginComputePass({ label: 'bent metal light' });
  pass.setPipeline(pipe);
  pass.setBindGroup(0, groupOf(device, pipe, [hold.args, hold.grid]));
  pass.dispatchWorkgroups(Math.ceil(LUMIA_COLUMNS * LUMIA_ROWS / 4 / 64));
  pass.end();
}
