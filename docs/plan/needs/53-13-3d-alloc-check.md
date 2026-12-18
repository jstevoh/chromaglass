# 53-13-3d: devicecalls counts askRead/measure allocations per landing
Need: check
Item: 53-13-3d
Waits: check line owed: devicecalls counts askRead/measure allocations per landing
Added: 2026-12-18

Add check lines to `scripts/devicecalls.mjs` (or a sibling check) driving `FluidReads.askRead`'s
landing path with a fake ring returning the same `ArrayBuffer` (both unstrided and strided row
widths) under `--expose-gc`, verifying:
1. Warm calls allocate ~0 bytes on the landing path (no per-landing `new Float32Array(data)`
   and no per-row `src.subarray(...)` views), while a swapped `ArrayBuffer` identity rebuilds
   the kept view.
2. `rbDye` and `rbVel` receive the exact numbers from the ring in both unstrided and strided modes,
   and `rbDyeSeq` tracks `rings.dye.landed`.
