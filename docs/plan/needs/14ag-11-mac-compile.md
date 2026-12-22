# 14ag-11: Mac GPU timing and lean-display parity for `U.filmRing != 0` gate
Need: mac
Mac: any
Item: 14ag-11
Run: npm run wgsl && npm run wgsl -- --time && npm run leandisplay -- --share 1/2 && npm run leandisplay -- --share 2/2 && npm run videolamp && npm run openingtime -- --runs 1 --variants ""
Waits: GPU compile verification for the new `U.filmRing != 0` gate (38 of 52), timing before/after on Metal/WebGPU, byte-identical lean vs whole parity across all shipped looks, and `videolamp` parity with `filmRing: 1`
Added: 2026-12-22

The gate in `src/gpu/displayLean.ts` drops `videoRing` and 817 bytes from Classic and all 50 shipped presets on CPU. On this run `maclock` stayed at #3 of 3 behind deploy shards for 15 minutes, so the GPU checks were stopped before running and need a run when the Mac queue is free.
