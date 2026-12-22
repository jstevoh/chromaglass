# 15e-11: keep the first pour off the CPU's stand-aside liquid copy

Ships: 15e-11

`FluidSimulation.stepLiquid` previously set `liquid.gpuNative = !!this.gpu?.addLiquidDrop` only after its `if (!this.liquid.active) return;` guard. On a new solver with `addLiquidDrop`, the first pour landed in the CPU's `LiquidPhase` arrays too (which never decayed because `LiquidPhase.step` returned early once `gpuNative` turned true), so `stepLiquid` ran `setTilt`, `apply`, and `step` on every step until a Clear for a copy nobody reads.

`attachGpu` now sets `this.liquid.gpuNative = !!gpu.addLiquidDrop`, `detachGpu` and `dropGpu` reset it to `false`, and `stepLiquid` refreshes `gpuNative` and `thickOnGpu` at the top and returns before `setTilt`, `apply`, `step`, and `this.dirty = true` when `this.liquid.gpuNative || !this.liquid.active`.

`speciesPoll.poll` stays above the `gpuNative` return (when `thickOnGpu`, or to clear an existing `latest`/`gpuShare` reading when leaving a thin gap) because it polls the GPU's `speciesShare` and `speciesSnapshot` for automation headroom (18d-2, `src/sim/tools.ts:129`) and bubble physics (33f, `src/sim/speciesPoll.ts:130`), not the CPU copy. Returning before it would have permanently silenced both on WebGPU; moving it above the guard also restores polling after a Clear, when `liquid.active` stays `false`.

Measured with a scratch node script (`scratch/measure-15e11.mjs`) against `FluidSimulation` with a stand-in solver implementing `addLiquidDrop`, `pour`, `speciesShare`, and `speciesSnapshot`:

- Before (`001a9376e`): `gpuNative@attach=false gpuDrops=1 activeAfterPour=true cpuSoapNZ=305 cpuBodyNZ=305 cpuWeightNZ=305 tiltCalls=60 applyCalls=60 stepCalls=60 dirty=false speciesCalls=1 gpuShare=0.12`; `afterClear: active=false speciesCalls=0 gpuShare=null`; `lifecycle: onAttach=false onDetach=false activeAfterDetach=true`; `dropGpu: gpuNative=false`.
- After: `gpuNative@attach=true gpuDrops=1 activeAfterPour=false cpuSoapNZ=0 cpuBodyNZ=0 cpuWeightNZ=0 tiltCalls=0 applyCalls=0 stepCalls=0 dirty=false speciesCalls=1 gpuShare=0.12`; `afterClear: active=false speciesCalls=1 gpuShare=0.12`; `lifecycle: onAttach=true onDetach=false activeAfterDetach=true`; `dropGpu: gpuNative=false`.

Existing checks: `frameuploads --node` 10/10, `speciesread` all ok, `oillaid --node` 11/11, `toolrate` 33/33, `lint` ok, `sizes` all passed (`src/sim/fluidSimulation.ts` shrank slightly).

## Notes

- **15e-11**: check owed for the lifecycle invariants above (`gpuNative` set at `attachGpu` and cleared at `detachGpu`/`dropGpu`, first pour leaves CPU `LiquidPhase` inactive and zeroed, `stepLiquid` skips `setTilt`/`apply`/`step`/`dirty`, and `speciesPoll` still polls on a thin gap with `pour` before and after a Clear).
- **15e-11**: `src/sim/fluidSimulation.ts` stayed inside its size ceiling.
- **33f**: previously, after a Clear on a `gpuNative` solver, `liquid.active` stayed `false` so `stepLiquid` stopped calling `speciesPoll.poll`; keeping `speciesPoll.poll` above the `gpuNative` return fixes that too.
