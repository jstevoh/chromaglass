# 47b-9: Mac GPU compile and parity for `U.darkField > 0.001` gate
Need: mac
Mac: any
Item: 47b-9
Run: npm run wgsl && npm run leandisplay -- --share 1/2 && npm run leandisplay -- --share 2/2 && npm run darkfield
Waits: GPU compile verification for the new `U.darkField > 0.001` gate (39 of 52), byte-identical lean vs whole parity across shipped looks, and the `darkfield` check on Metal
Added: 2026-12-22

The gate in `src/gpu/displayLean.ts` folds both rewritten sites in `src/gpu/wgsl/plateDarkField.ts` (`fieldLight`, `darkWall`) to `false`, cutting 83 bytes from Classic and 49 of 50 shipped presets on CPU. On this run the harness waited 15 minutes behind deploy run `51096057387` on `owner-mac`, so it was stopped before running and needs a GPU run once the Mac queue is free.

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): `wgsl` exit 0 (373 shaders; 76 lean displays 85.0 to 107.8 KB against 411.8 KB; 293 compute and 88 render pipelines; controls ok). leandisplay part 1 68 ok, 1 FAIL (roy closeup: 3 of 102400 bytes differ); part 2 67 ok, 2 FAIL (milk-marble and red-cabbage plate: 1 of 102400 bytes each, = 46u-b). darkfield 11 ok, 2 FAIL: the foam's cell middles go black (mean 213.10 levels over 116884 middle pixels); the films are lit but the light is on the edges (98th percentile 255; 48783 of 195065 lit pixels on a bright-field edge).

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: darkfield 13 of 13 ok on Metal (the Air had 2 FAILs). wgsl and leandisplay were not re-run here; the parity answer is still the Air's 3 one-to-three-byte FAILs.
