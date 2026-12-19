# 46j-2c: vortexFilaments hypot swap blocked on 56-1b-2 and 56-1k hold (no code changed)

Ships: none

Audited `46j-2c` on `origin/main` (`790e53791`) and PR `#1710` before changing any source or check code. No code was changed because `46j-2c` explicitly waits for `56-1b-2` (the curved-segment kernel, tracked as `56-1h` in `docs/plan/56-vortex-rings.md`), which has not shipped and is on hold under `56-1k` until the owner reopens Vortex Rings.

On `origin/main`, `npm run vortexrings` passes `13/13` with `Math.hypot` (`(b)` `a = R/22.5`: `-17.5%` at 120 points, `-7.8%` at 220). Swapping `ringLength`, `relay`, and `ringRadius` in `src/lib/vortexFilaments.ts` to `Math.sqrt` (`hypot` / `hypot3`) shifts the unstable thin-core `a = R/22.5` trajectory by 1 ULP over 100 steps: `-21.5%` at 120 points / `-11.9%` at 220 on Mac (`ringLength` alone `-20.62%` / `-11.90%`, `relay` alone `-15.54%` / `-7.84%`, `ringRadius` alone `-17.47%` / `-7.84%`), and `-11.3%` at 120 / `-12.3%` at 220 on Linux CI (`#1710`, failing `(b)`). Filed `docs/plan/needs/46j-2c-56-1b-2-hold.md`.

## Notes
- **46j-2c**: **46j-2c audit (2026-12-19, no code changed)**: blocked on `56-1b-2` (`56-1h` curved-segment kernel) which is held under `56-1k` awaiting an owner decision to reopen Vortex Rings; without `56-1b-2`, swapping `ringLength` to `hypot3` shifts the unstable `a = R/22.5` trajectory in `npm run vortexrings` `(b)` (`-20.62%` / `-11.90%` on Mac, `-11.3%` / `-12.3%` on Linux CI in `#1710`, failing `< 12%`), and `vortexFilaments.ts` does not run while `VORTEX_ON_HOLD` is active. Reopening `56-1` and shipping `56-1b-2` (or deciding to decouple `46j-2c` from the hold) clears it.
