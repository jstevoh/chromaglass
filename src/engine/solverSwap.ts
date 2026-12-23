/**
 * A grid move made beside the show (PLAN 47p-7c-2t, `npm run gridmove`).
 *
 * The governor moves the solver to another grid when the frame's cost
 * crosses a rung, and the app used to make the move on one frame: let the
 * old solver go, build the new one, carry the plate across and step it. On
 * the owner's new Mac a climb from 512² to 768² was one 729 ms frame, the
 * plate standing still for 87 refreshes, and every move paid 0.1 to 0.7 s of
 * it. Most of the worst was compiles (fluid/move.ts). What a new solver is
 * besides is about forty textures and buffers, a couple of hundred megabytes
 * at the top rungs, which the GPU process allocates and clears (the
 * constructor fills every one) in the queue ahead of the next frame.
 *
 * So the new solver is built on the frame the governor asks for it, and the
 * old one keeps stepping and drawing while the GPU makes it; the move itself
 * comes on a later frame, once the GPU has done everything that was asked of
 * it up to the build (`onSubmittedWorkDone`) and no allocation failed. That
 * frame carries the plate across as before (`detachGpu`, `attachGpu`:
 * `handOver`, `takeOver`, the same resample and projection, so the physics
 * is the same) and finds the new solver's memory made and cleared.
 *
 * Why this and not what start.ts did before, the old solver let go before
 * the new one was built: that was written to keep the peak down at the
 * moment the governor had decided there was room. It is one layer's extra
 * here, never the whole show's: one solver is built beside at a time, and a
 * second layer's waits for the first to land. And running out of memory is
 * better beside than in place. In place, a grid that would not allocate
 * took the plate back to the seed the new solver opened on and stepped the
 * governor down (`outOfMemory`); beside, the new solver is let go and the
 * old one is still there, playing what it was playing, and the governor is
 * stepped down the same way.
 */
import type { FluidSimulation } from '../sim/fluidSimulation';
import type { WebGPUFluid } from '../gpu/fluid';

export interface SwapBuildOpts {
  skipClear?: boolean;
  prewarmFrom?: WebGPUFluid;
  layerCount?: number;
  /*
    The plate's width in metres the new solver is made at (FluidCore.dishMetres,
    PLAN 58-2). Left out, a grid move keeps the old solver's dish (start.ts reads
    prewarmFrom's), and a first build takes the default 0.2 m: a move between
    grids is a change of resolution, never of the dish, which only a mode
    change (Regular to Macro, PLAN 58-3) asks for.
  */
  dishMetres?: number;
}

interface Building {
  fluid: FluidSimulation;
  grid: number;
  solver: WebGPUFluid;
  oom: Promise<GPUError | null>;
  slice: number;
  clearingDone: boolean;
  /** The GPU has done all clear slices and no allocation failed. */
  ready: boolean;
}

export interface SolverSwap {
  /**
   * For a fluid that has a solver on another grid: true when the move is
   * made on this frame (the plate now on `grid`), false while the fluid
   * stays on its old grid for now (the new one building/clearing, or another
   * layer's building first).
   */
  move(fluid: FluidSimulation, grid: number, layerCount?: number): boolean;
  /** Let a building solver go: the device went, or the fluid is on the grid it is on. */
  drop(fluid?: FluidSimulation): void;
  /** Whether a solver is being built for `fluid` (for `?debug`). */
  building(fluid: FluidSimulation): number;
  /** Moves made beside so far (`?debug`'s `gridMoves`, which `npm run gridmove` asks for). */
  readonly made: number;
}

/**
 * `build` makes a solver at a grid inside the caller's own error scope and
 * hands back the scope's answer (null for none) with the solver, or throws
 * as the constructor does. `failed` is told when the GPU could not hold it.
 */
export function makeSolverSwap(
  device: GPUDevice,
  build: (grid: number, opts?: SwapBuildOpts) => { solver: WebGPUFluid; oom: Promise<GPUError | null> },
  failed: (grid: number, why: string) => void,
  dropStaged?: () => void,
): SolverSwap {
  let b: Building | null = null;
  let made = 0;
  const letGo = () => {
    if (b) { b.solver.dispose(); b = null; }
    dropStaged?.();
  };
  return {
    move(fluid, grid, layerCount = 1) {
      // A layer taken away while its solver was building: nothing will ask for it.
      if (b && b.fluid !== fluid && !b.fluid.gpu) letGo();
      if (b && b.fluid === fluid && b.grid !== grid) letGo();
      if (b) {
        if (b.fluid !== fluid) return false;
        if (!b.clearingDone) {
          const here = b;
          const done = here.solver.clearSlice(here.slice++);
          if (done) {
            here.clearingDone = true;
            void Promise.all([here.oom, device.queue.onSubmittedWorkDone()]).then(([oom]) => {
              if (b !== here) return;
              if (!oom) { here.ready = true; return; }
              letGo();
              failed(grid, oom.message);
            }, () => { if (b === here) letGo(); });
          }
          return false;
        }
        if (!b.ready) return false;
        const { solver } = b;
        b = null;
        fluid.detachGpu();
        fluid.attachGpu(solver);
        made++;
        return true;
      }
      /*
        The playing solver, when it is one this can prewarm from. Asked of the
        solver's shape, not `instanceof`: a value import of the GPU solver
        would pull the whole of it into this module, which the node harness
        (`npm run swapslices`) loads without a GPU.
      */
      const playing = fluid.gpu as Partial<WebGPUFluid> | null;
      const old = playing && typeof playing.prewarmFrom === 'function' && playing.regridNeeds ? playing as WebGPUFluid : undefined;
      const built = build(grid, { skipClear: true, prewarmFrom: old, layerCount });
      const here: Building = {
        fluid, grid, solver: built.solver, oom: built.oom,
        slice: 0, clearingDone: false, ready: false,
      };
      b = here;
      void built.oom.then((oom) => {
        if (b !== here || !oom) return;
        letGo();
        failed(grid, oom.message);
      }, () => { if (b === here) letGo(); });
      return false;
    },
    drop(fluid) {
      if (!fluid || b?.fluid === fluid) letGo();
    },
    building(fluid) {
      return b?.fluid === fluid ? b.grid : 0;
    },
    get made() { return made; },
  };
}
