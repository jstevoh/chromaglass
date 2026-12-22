# 47b-9: Mac GPU compile and parity for `U.darkField > 0.001` gate
Need: mac
Mac: any
Item: 47b-9
Run: npm run wgsl && npm run leandisplay -- --share 1/2 && npm run leandisplay -- --share 2/2 && npm run darkfield
Waits: GPU compile verification for the new `U.darkField > 0.001` gate (39 of 52), byte-identical lean vs whole parity across shipped looks, and `darkfield` check after moving `scripts/darkfield.mjs:86`
Added: 2026-12-22

The gate in `src/gpu/displayLean.ts` folds both rewritten sites in `src/gpu/wgsl/plateDarkField.ts` (`fieldLight`, `darkWall`) to `false`, cutting 83 bytes from Classic and 49 of 50 shipped presets on CPU. On this run the harness waited 15 minutes behind deploy run `51096057387` on `owner-mac`, so it was stopped before running and needs a GPU run once the Mac queue is free (and after `scripts/darkfield.mjs:86`'s `BEFORE` control string is updated to match the rewritten `darkWall`).
