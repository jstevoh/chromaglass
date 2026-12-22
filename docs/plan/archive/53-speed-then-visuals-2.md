# Archive: 53. Speed, then visuals: one order for the solver and the picture (continued)

The closed items of [`docs/plan/53-speed-then-visuals-2.md`](../53-speed-then-visuals-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage E. Each liquid family (as threads free)

- **53-20a** — **Shipped** 2026-12-21, #1862 (`docs/plan/log/2026-12/21-53-20a-soapdrain.md`). (M, open): the soap film's drain as Monier 2024 measures it and its bottom border as
  a reservoir that grows and sucks as σ/r (32f-2), in src/lib/soapFilm.ts and its WGSL port with
  `npm run soapgpu` held to 5%; answers `npm run soapdrain`'s `collapse` and `border` lines. The
  split the 53-20 audit (row 20 of 53-speed-then-visuals-2.md) suggested.
  - 2026-12-21, #1862: `scripts/soapfilm.mjs` C8 moved, a bar change put to the owner (the PR merges only on his answer): the three lines that   pinned the old one-cell hydrostatic Frankel ring (frame-only change after one step, Frankel's   thickness with r(z) shrinking up the frame, quarter means rising top to bottom from `t = 30 s`,   which read `720 745 746 714` before buoyancy finishes sorting the bottom-drained film) became   lines on the new law: which faces drain and which row loses (bottom, never the top wire),   the same read upside down plus the gravity mirror, Laplace-suction ratios, and a thin top from   40 s with rising quarters at 120 s. A review against five wrong drains (half top and half   bottom, top wire instead of bottom, bottom only, fixed r, gravity's sign ignored) found the   first two passed a face count alone, so the row-loss reads were added; now each of the five   fails C8 (31, 32, 30, 30, 31 of 33). In   `src/gpu/wgsl/soapFilm.ts`, `soapTransport` binds `stats` as `read_write` so it keeps cumulative   `drained` in `stats[6]` and `borderRadius` in `stats[7]` (zeroed on `write(h)`), reusing the   existing `fluxes` and `stats` buffers with no new allocations.
