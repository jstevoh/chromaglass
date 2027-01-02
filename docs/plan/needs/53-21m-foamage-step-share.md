# 53-21m: sample oil share every step in foamage and verify the rim fix on Metal
Need: check
Mac: any
Item: 53-21m
Run: npm run rimhold && npm run oilkept && npm run foam && npm run foamage -- --seconds 20
Waits: this branch fixes the Foam Cells control's 1.28019 trough overshoot in `mixVolumed` (`src/gpu/wgsl/fluid.ts`), but the second half of 53-21m changes `scripts/foamage.mjs` (which Antigravity does not edit): read the oil share's min/max every step instead of only at the 13 sample frames, and ask the coarsening run to stay within the bar of the control's range. Also waiting on a Mac GPU run (deploy shards on `reelreader-mac-2` held `maclock` past 15 min) once PR #2384's missed `handT` binding in `src/gpu/fluid/core.ts:1204-1205` is fixed on `main`: confirm `rimhold`, `oilkept`, `foam`, and `foamage -- --seconds 20` (and `npm run wgsl`) after the `mixVolumed` fix, plus whether a slight overshoot (< 1.01) still occurs in a single substep when `c_t` crosses 1.0 from just below. Since 2027-01-02 (19ak-113) a dish cell past full is let out at the rim at its own share, so the same four runs also read that change on Metal: `oilkept` line 2 should be near 1.025 (1.1218 before), and `foamage` should be as before, since its plate inside the rim never passed 1.002; `foamage` was too slow to finish in the cloud.
Added: 2026-12-26
