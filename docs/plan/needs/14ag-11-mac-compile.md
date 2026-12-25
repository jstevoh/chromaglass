# 14ag-11: Mac GPU timing and lean-display parity for `U.filmRing != 0` gate
Need: mac
Mac: any
Item: 14ag-11
Run: npm run wgsl && npm run wgsl -- --time && npm run leandisplay -- --share 1/2 && npm run leandisplay -- --share 2/2 && npm run videolamp && npm run openingtime -- --runs 1 --variants ""
Waits: GPU compile verification for the new `U.filmRing != 0` gate (38 of 52), timing before/after on Metal/WebGPU, byte-identical lean vs whole parity across all shipped looks, and `videolamp` parity with `filmRing: 1`
Added: 2026-12-22

The gate in `src/gpu/displayLean.ts` drops `videoRing` and 817 bytes from Classic and all 50 shipped presets on CPU. On this run `maclock` stayed at #3 of 3 behind deploy shards for 15 minutes, so the GPU checks were stopped before running and need a run when the Mac queue is free.

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): the parity half: the same wgsl and leandisplay as 47b-9; videolamp 17 of 17 ok. Air timings for context only (Apple metal-3): the whole 411.8 KB pipeline 2396 to 2549 ms, unstripped 994 to 1014 ms, stripped 90.1 KB 828 to 841 ms, pair over one 1.10. The timing half stays on the MacBook Pro.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `wgsl` and `wgsl --time` exit 0. Lean display 152 ok, 3 FAIL, each a byte or three of 102400 off the whole display: roy (closeup) 3 bytes, milk-marble (plate) 1, red-cabbage (plate) 1. The other 17 checks passed.

Reading 2026-12-25 on the MacBook Pro at `0ea4fc01d` (plan log `docs/plan/log/2026-12/25-mbp-readings-followup.md`): leandisplay 2/2 67 ok, 4 FAIL (1 byte each); videolamp 17/17; openingtime exit 0.
