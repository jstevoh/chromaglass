# 19ak-20c: read `npm run liquids` step cost by median instead of mean

Ships: 19ak-20c

Section 7 of `scripts/liquids.mjs` timed 240 steps as one wall-clock span and took the mean, so a single scheduler stall on a shared two-core runner pushed a fast step over the 4.0 ms bar (it read 4.10 ms once against 2.85, 2.07 and 2.02 alone). It now times each of the 240 steps into a preallocated `Float64Array` and checks the exact median (`(times[STEPS / 2 - 1] + times[STEPS / 2]) * 0.5`), keeping `STEPS = 240`, the 60-step warm-up, the `4.0` ms bar and the non-empty channel guard unchanged, while printing `mean` and `worst` alongside the median.

Measured locally before and after (`npm run liquids`):
- Before (`212eb14a2`): `0.230 ms a step at 96², about 0.92 ms at 192²` (three runs: `0.230`, `0.230`, `0.231` ms), `23/23 checks passed`.
- After: `0.232 ms median a step at 96² (mean 0.233, worst 0.267), about 0.93 ms at 192²`, `23/23 checks passed`.

Stall and slowdown controls (against `212eb14a2`'s mean):
- Single 250 ms stall on step 120: old mean FAIL `5.09 ms at 192²`, new median ok `0.92 ms median at 192² (mean 5.09, worst 1001.01)`.
- 12 x 25 ms stalls every 20 steps: old mean FAIL `5.93 ms at 192²`, new median ok `0.93 ms median at 192² (mean 5.94, worst 101.06)`.
- +0.90 ms every step: old mean FAIL `4.55 ms at 192²`, new median FAIL `4.64 ms median at 192² (mean 4.64, worst 4.82)`.
- 125/240 steps +0.90 ms: old mean ok `2.92 ms at 192²`, new median FAIL `4.49 ms median at 192² (mean 2.92, worst 4.86)`.
- Soap emptied after warm-up: both FAIL (`carrying 0 / 521 / 540 / 86 / 266`).

## Notes
- **19ak-20c**: shipped by reading the median of 240 individual step timings in `scripts/liquids.mjs`; the `per * 4 < 4.0` bar stays.
