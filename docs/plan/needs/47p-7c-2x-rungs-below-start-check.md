# 47p-7c-2x: cover held rungs below start and pre-grid syncLook in rungs-held.mjs
Need: check
Item: 47p-7c-2x
Waits: Claude check lines in scripts/rungs-held.mjs for held rungs below 512² start
Added: 2026-12-19

`scripts/rungs-held.mjs` only tests the six measured plates that settle on `768²` (above the `512²` start), so it passed while `QualityGovernor.openOnHeld()` ignored every held rung below `start` (`384²` for Chemical Clock, `256²` for Lava Lamp on the 2026-12-18 Air reading). Add check lines to `scripts/rungs-held.mjs` verifying that:

1. A second launch whose memo holds `384@1` (Clock) or `256@1` (Lava Lamp) opens directly on `384@1` / `256@1`, both on a fresh `govern(r, true)` and when the look arrives 2 s later via `syncLook()`.
2. An unheld look applied 2 s after opening on held `384@1` undoes back to `512@1`, and a held `384@1` look applied 30 s into a show swaps the memo and leaves the grid at `512@1`.
3. Under the same load the second launch holds `384@1` / `256@1` with zero moves; on a faster launch `MEMO_DRIFT` clears the stale memo and climbs back to `512@1`.
4. `openingRung` stays `512²`, `steppedDown` stays `false`, `gridCap` still clamps below held, and `ambient` / `Infinity`-failed rungs still refuse `openOnHeld()`.
5. When the look changes before frame 1, `syncLook()` runs before `gridFrame()` picks the solver grid (so `makeLoop` does not attach the default look's grid first).
