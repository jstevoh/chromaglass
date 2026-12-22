# 38d-2: One period at each point, from the field there

Ships: none

Draft implementation for **38d-2** (per-cell Ohta–Kawasaki `m²` and `α` fields from local normal magnetic field `B_z` and local gap `h`). Waiting on Mac GPU verification because the deploy and test-mac queue (`run 51132801600` on `owner-mac`, then `run 51141794979` on `reelreader-mac-2`) held past the 15-minute wait cap (20 minutes elapsed).

What changed:
- `src/gpu/wgsl/fluid/labyrinth.ts`: added `mazePeriod` kernel computing per-cell `(m², α)` into `rg32float` texture `mazeKT` from the local gap (`squeeze.read.r * DISH_GAP_FIELD_METRES`) and local normal field `abs(coilTesla + magnetsVec(uv, A.a, S.mags).z * SPIKE_B_REF * MAGNET_BR)` via 24-step bisection on the demagnetised Langevin curve (≤ `2.74e-7` relative error vs `mazeBond.ts` across `0..5 T` in float32) and the `mazeBond.ts` Bond-number closed form (`1.906 * exp(4π/N) - 0.5`), divided by `mazeDetailScale`, capped at `MAZE_WIDEST`, and floored at 12 cells. Updated `screenJacobi` and `phaseMu` to read `m²` (`.r`) and `α` (`.g`, scaled by `A.b.y`) from `mazeK` at `@binding(4)` (`dst` moved to `@binding(5)`).
- `src/gpu/fluid/core.ts`: added `protected mazeKT: GPUTexture | null = null`.
- `src/gpu/fluid/wet.ts`: prewarmed `mazeKT` in `prewarmFrom` beside `phaseMuT`.
- `src/gpu/fluid.ts`: registered `['mazePeriod', [RG32], open.phase]` in `prepare`, swapped `mazePeriodOf` for `COIL_TESLA` (dropping unused `MAZE_PERIOD` and `phaseMazeK` imports; both stay exported in their modules), allocated `mazeKT` beside `psi` and `phaseMuT`, dispatched `mazePeriod` once before the 16 `screenJacobi` sweeps when `field > 0.001`, and bound `mazeKT` to `screenJacobi` and `phaseMu` (with `A.b.y = field > 0.001 ? 0.5 + 0.5 * field : 0`).
- `src/gpu/wgsl/fluid/README.md`: documented `mazePeriod` and `mazeKT`.

Measured on `origin/main` before edits:
- `npm run wgsl` → `checked 367 shaders`
- `npm run bondmaze` → `all 5 passed`
- `scratch/measure-38d2.mjs` (`maclock`, Metal):
  - `dome(curve=-0.6, coil=0.7): in(h=0.96mm) w=0.0414 cover=23.7% edge=447 | out(h=2.20mm) w=0.0433 cover=32.9% edge=2064 | ratio=1.046`
  - `magnet(s=0.9, coil=0.7): near(0.05-0.17) w=0.0789 cover=88.7% edge=716 | far(0.30-0.45) w=0.0415 cover=29.7% edge=1946 | ratio=0.525`
  - `flat(curve=0, coil=1.0): in w=0.0295 cover=23.3% edge=617 | out w=0.0304 cover=31.6% edge=2821 | ratio=1.030`

Measured on branch after edits:
- `npm run lint` → `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`
- `npm run sizes` → `ok   2486 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against 320fb9823`
- `npm run bondmaze` → `all 5 passed`

## Notes
- **38d-2**: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
