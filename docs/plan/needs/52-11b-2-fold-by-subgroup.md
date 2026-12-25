# 52-11b-2: fold divTiles and divFold by subgroup
Need: check
Item: 52-11b-2
Run: npm run wgsl && npm run gpufeat
Waits: a thread that owns `scripts/wgsl-entry.ts`, `src/gpu/wgsl/fluid/pressure.ts` and `scripts/gpufeat*`
Added: 2026-12-25

The row is buildable in the cloud as far as compiling goes: `scripts/wgsl-entry.ts` must
compile `KERNELS` through `specialise(code, shaderCaps(device))` before any `/*#if subgroups*/`
mark can live in a kernel, then `divTiles` and `divFold` move onto `wgsl/fold.ts`. Whether
software WebGPU offers subgroups decides how much of the re-association line a cloud session
can read; the rest is a Mac reading. None of its files are the light's, and the pressure
kernels are busy tonight, so it was left for its own thread.
