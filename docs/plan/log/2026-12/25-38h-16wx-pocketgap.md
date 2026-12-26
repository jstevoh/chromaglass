# A pocket's air is its real gap and stays whole wherever it lands

Ships: 38h-16w, 38h-16x

Both items come from `## Found` in `docs/plan/log/2026-12/25-38h-16e-pocket-air-volume.md`
(not the separate bubble-carry items with the same IDs in `25-bubble-level.md`).

**38h-16w, `pack()` reads the solver's live gap field.** `BubbleField.pack()` read only the
closed-form rest bow (`gapCurve`), while the plate's `airHalfGap` reads `viewAt(uv).gap`, so a
pocket under a press or on a groove was packed for a gap it was not in. `BubbleField` now carries
`gapField` / `gapFieldSize` (`src/lib/bubbles.ts`), sampled bilinearly at `(b.x / N, b.y / N)` with
the same `> 0.001` guard as `airHalfGap`, falling back to the closed-form rest law before a read
lands or off a thin gap. `src/sim/sheetGapSync.ts` adds `requestGapRead(gpu, wanted)` so
`stepPlateBubbles` (`src/sim/speciesPoll.ts`) keeps the solver's existing non-blocking,
rider-carried `readGapAsync()` running while bubbles live on a thin gap (and turns it off when
empty via `syncBubblesGpu` and `src/engine/frame/stepDish.ts`), without touching `SheetGapSync`'s
matched read when the rhythm sheet is live or growing `src/sim/fluidSimulation.ts`.

`npm run bubblephysics` (36/37 before, 37/37 after):
- Under a press (`0.015` vs rest `0.030`): `0.6763` before → `0.8161` after (solid `0.8161`).
- On grooves (channel `0.0495`, land `0.0105`): `0.6763` / `0.6763` before → `0.4209` / `0.8666`
  after (solid `0.4209` / `0.8666`).
- Half-texel interpolation (`0.0225`): `0.6763` before → `0.7407` after (solid `0.7407`).
- Flat rest plate (`0.030` everywhere): `0.676319` vs `0.676319` (unchanged).
- Step wiring (`stepPlateBubbles` with `rbGapLanded: 0` vs `-1`): `0.8161` landed, `0.6763`
  unlanded (both `0.6763` before).
- `npm run airchord` live pressed solver: `rbGapView 0.00728 vs squeeze 0.00728 (rest 0.03000)`.

**38h-16x, Green's theorem canonical-edge splat.** `src/gpu/wgsl/air.ts` used a 4×4 midpoint
average inside each texel, which left sub-texel volume spread at 5.52% for a 1-texel pocket and
1.67% for a 2-texel pocket (64 eighth-texel offsets). It now converts the area integral over each
texel square into a boundary integral of `H(u) = int_0^u s * airChord(s, share, wall) ds` along the
texel's four canonical edges (from `in.pos.xy +- 0.5` against the bubble centre in texels, passed via
flat `boxTex`). Adjacent texels evaluate the exact same shared edge with opposite sign, so interior
edges cancel and the field sums to `2*pi*H(1) = pi*share*R^2` wherever the pocket lands — for balls,
pancakes and fingered rims alike — using a 16-point midpoint loop ending in `a /= 16.0;` so the
`SOFT_RIM` (`scripts/airchord.mjs`) and `OLD_FADE` (`scripts/bubblelevel.mjs`) control anchors stay
intact.

`PW_WEBGPU=1 npm run airchord` (1 of 12 failed before, 12/12 passed after):
- Sub-texel spread over 64 offsets: `R 0.5` (1 tex) `0.9708 to 1.0260 (spread 5.52%)` before →
  `0.9994 to 1.0000 (spread 0.06%)` after; `R 1` (2 tex) `0.9911 to 1.0078 (spread 1.67%)` before →
  `0.9994 to 0.9999 (spread 0.04%)` after.
- Main volume line (`R 0.5` to `9.6`): `0.88%` off at worst before → `0.04%` off at worst after
  (`1.000` at every size).
- Coarse volume lines: `0.25%`/`0.72%`, `0.19%`/`0.96%`, `0.21%`/`1.10%` before →
  `0.03%`/`0.05%`, `0.03%`/`0.04%`, `0.03%`/`0.04%` after.
- Ball middle (`R 0.8`): `0.8071` before → `0.8057` after (against `0.8056`); bare ball middle:
  `0.7163` before → `0.7119` after (against `0.7117`); pancake middle: `1.0000`.
- Soft-rim control: `0.7686, middle 1.0000`; empty control: `0.0e+0`.

No control or UI changes, so there is no phone work. `src/gpu/wgsl/bubbleOptics.ts` and
`src/gpu/wgsl/plate/bubblesDrops.ts` were not edited.

## Found
none

## Notes
- **38h-16w**: When `sheet.live` is false and bubbles are active on a thin gap, `readGapAsync()`
  runs one extra `downsample` compute pass and one async `L × L × 16` B copy (riding `frameRider`,
  zero extra submit, zero blocking read) per stepped frame; when bubbles are empty or off, zero gap
  reads run. Before the first async read lands on a new solver, `pack()` falls back to `gapMetres`
  and `gapCurve` (1–2 frames of async latency, matching `rbDyeView` and `SheetGapSync`).
- **38h-16w**: The duplicate IDs in `docs/plan/log/2026-12/25-bubble-level.md` remain
  separate items; this log closes only the `25-38h-16e-pocket-air-volume.md` pair.
- **38h-16x**: The remaining ~0.04%–0.06% spread is `rgba16float` storage rounding, not quadrature
  error.
