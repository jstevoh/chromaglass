/**
 * Staged solver regrid (PLAN 47p-7c-2t): build the next grid's GPU solver and
 * packed plate layers beside the active solver across frames, fault them in
 * slice by slice (~2 ms GPU per frame), and swap in one frame once ready.
 *
 * Doing all of that synchronously on the move frame compiled unused old-plate
 * projection pipelines (`takeOver -> project`), cleared the solver twice, and
 * faulted ~200 MB of new textures in one burst — freezing the plate for up to
 * 0.7 s on the owner's Mac. Keeping the active solver running until the new
 * one is built, cleared, and verified under `out-of-memory` keeps every frame
 * within budget across the move.
 */

import type { GpuState } from './gpuState';
import type { FluidSimulation } from '../sim/fluidSimulation';
import { GRID_SIZE } from '../sim/constants';
import { STAGE_TIMINGS } from '../sim/stepping';
import type { WebGPUStage } from '../gpu/stage';
import { WebGPUFluid } from '../gpu/fluid';
import type { WebGPUPlate } from '../gpu/plate';
import { PipelineCache } from '../gpu/kit';
import { R32, RGBA32, VEL } from '../gpu/fluid/constants';
import { kernel } from '../gpu/wgsl/fluid';

type Stage = 'pipelines-wait' | 'alloc' | 'clear' | 'wait-gpu' | 'ready';

interface StagedJob {
  targetN: number;
  stage: Stage;
  next: WebGPUFluid | null;
  slice: number;
  oomChecked: boolean;
  oom: boolean;
}

export interface StagedRegrid {
  step(fluid: FluidSimulation, wantRes: number, layerCount: number): boolean;
  cancel(fluid: FluidSimulation): void;
  dispose(): void;
}

export function makeRegrid(
  s: WebGPUStage,
  gpu: GpuState,
  plate: WebGPUPlate,
  outOfMemory: (grid: number, detail: string) => void,
): StagedRegrid {
  const jobs = new Map<FluidSimulation, StagedJob>();
  let lastWorkFrame = -1;

  const missingPipelines = (old: WebGPUFluid): { key: string; code: string }[] => {
    const cache = PipelineCache.for(s.device, 'fluid');
    const needs = old.regridNeeds;
    const list: [string, string][] = [
      [`carryArea:${R32}`, kernel('carryArea', R32)],
      [`carryArea:${RGBA32}`, kernel('carryArea', RGBA32)],
      [`carryArea:${VEL}`, kernel('carryArea', VEL)],
    ];
    if (needs.solvent) list.push([`ouzoView:${RGBA32}`, kernel('ouzoView', RGBA32)]);
    if (needs.garden) list.push([`gardenView:${RGBA32}`, kernel('gardenView', RGBA32)]);
    return list
      .filter(([key, code]) => !cache.hasCompute(key, code))
      .map(([key, code]) => ({ key, code }));
  };

  const cancel = (fluid: FluidSimulation) => {
    const job = jobs.get(fluid);
    if (!job) return;
    jobs.delete(fluid);
    job.next?.dispose();
    job.next = null;
  };

  const dispose = () => {
    for (const job of jobs.values()) {
      job.next?.dispose();
      job.next = null;
    }
    jobs.clear();
  };

  const step = (fluid: FluidSimulation, wantRes: number, layerCount: number): boolean => {
    if (gpu.cancelled || gpu.stage !== s) {
      dispose();
      return false;
    }
    const old = fluid.gpu;
    if (!(old instanceof WebGPUFluid)) return false;

    let job = jobs.get(fluid);
    if (job && job.targetN !== wantRes) {
      cancel(fluid);
      job = undefined;
    }

    if (!job) {
      const missing = missingPipelines(old);
      job = {
        targetN: wantRes,
        stage: missing.length ? 'pipelines-wait' : 'alloc',
        next: null,
        slice: 0,
        oomChecked: false,
        oom: false,
      };
      jobs.set(fluid, job);
      if (missing.length) {
        const cache = PipelineCache.for(s.device, 'fluid');
        const created = job;
        void (async () => {
          for (const { key, code } of missing) {
            if (gpu.cancelled || gpu.stage !== s || jobs.get(fluid) !== created) return;
            await cache.prepareCompute(key, code);
          }
          if (!gpu.cancelled && gpu.stage === s && jobs.get(fluid) === created && created.stage === 'pipelines-wait') {
            created.stage = 'alloc';
          }
        })();
        return true;
      }
    }

    if (job.stage === 'pipelines-wait' || job.stage === 'wait-gpu') return true;

    if (job.stage === 'alloc') {
      if (lastWorkFrame === s.frames) return true;
      lastWorkFrame = s.frames;
      const created = job;
      try {
        s.device.pushErrorScope('out-of-memory');
        const next = new WebGPUFluid(s.device, wantRes, GRID_SIZE, {
          float32Filterable: s.gpu.float32Filterable,
          timestamps: s.gpu.timestamps,
          skipClear: true,
        });
        next.stageTimings = STAGE_TIMINGS;
        next.prewarmFrom(old);
        plate.prepareLayers(layerCount, wantRes, old.regridNeeds.oilBodies);
        void s.device.popErrorScope().then((oom) => {
          if (gpu.cancelled || gpu.stage !== s) return;
          if (!oom) {
            created.oomChecked = true;
            return;
          }
          created.oom = true;
          if (jobs.get(fluid) === created) jobs.delete(fluid);
          next.dispose();
          outOfMemory(wantRes, oom.message);
        }, () => { /* the device went; the loss handler has it */ });
        created.next = next;
        created.slice = 0;
        created.stage = 'clear';
      } catch (err) {
        cancel(fluid);
        console.warn(`ChromaGlass: staged solver would not allocate at ${wantRes}²; reporting OOM.`, err);
        outOfMemory(wantRes, String(err).slice(0, 120));
      }
      return true;
    }

    if (job.stage === 'clear') {
      if (lastWorkFrame === s.frames) return true;
      lastWorkFrame = s.frames;
      const done = job.next!.clearSlice(job.slice++);
      if (done) {
        const created = job;
        created.stage = 'wait-gpu';
        void s.device.queue.onSubmittedWorkDone().then(() => {
          if (!gpu.cancelled && gpu.stage === s && jobs.get(fluid) === created && created.stage === 'wait-gpu') {
            created.stage = 'ready';
          }
        }, () => { /* device lost */ });
      }
      return true;
    }

    // stage === 'ready'
    if (job.oom || !job.oomChecked || !job.next) return true;
    const next = job.next;
    jobs.delete(fluid);
    next.markPreCleared();
    fluid.attachGpu(next);
    return true;
  };

  return { step, cancel, dispose };
}
