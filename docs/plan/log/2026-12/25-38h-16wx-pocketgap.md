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
edges cancel and the field sums to `2*pi*H(1) = pi*share*R^2` wherever the pocket lands, for balls,
pancakes and fingered rims alike. Every texel's air still goes through `a /= 16.0;` so the
`SOFT_RIM` (`scripts/airchord.mjs`) and `OLD_FADE` (`scripts/bubblelevel.mjs`) control anchors stay
intact.

**A stretched pocket.** While this waited, main began to draw a pocket oval where a flow pulls it
or two have just met (`stretchAt`, 38h-16ax). The exact-edge splat read the fingers' reach and not
the stretch, so on today's main it left a round hole, of the right volume, under an oval bubble,
and all twelve lines passed. One integral does for every shape: the rim stands at `E(theta)` radii,
fingers times stretch, and `E^2 H(r / E)` over the angle an edge covers is its flux whatever `E`
does, because the vector has no part along the angle.

**Its cost.** The first version walked each edge in sixteen even steps of the angle and worked the
rim out at every one. The integral is now summed along the edge instead, where it is smooth, at four
points of Gauss's rule: a quarter of the rim's readings, and no angle at all for a round pocket.
Worked out off the plate, that holds a pocket 0.3 of a texel in radius to 0.12%, one of a texel and
up to 0.01%, and a fingered one of two texels to 0.03%. A texel wholly inside the flat middle, or
wholly past the furthest finger, takes no sum. On the cloud's software GPU, sixteen pockets of 9.6
cells on 256²: 4 ms before 38h-16x and 7 ms now round, 6 and 13 ms fingered, 4 and 13 ms stretched,
in a step of about 1,200 ms.

`PW_WEBGPU=1 npm run airchord` (1 of 12 failed before the splat, 14 of 14 after):
- One place to another on the grid: a pocket one texel in radius varied by 5.52% and one of two by
  1.67% before; both under 0.05% after.
- The volume line, `R 0.5` to `9.6`: 0.88% off at worst before. On the coarse grids 0.25% on
  average and 1.10% at one place before; 0.01% and 0.05% after.
- New: a pocket stretched by half spreads its air 5.01 times as far along as across, squared
  (5.06 is the oval's). With the stretch left out of the integral it reads 1.00.
- New: a stretched pocket's volume is off by 0.02% at worst, a fingered one's by under 0.01%.

No control or UI changes, so there is no phone work. `src/gpu/wgsl/bubbleOptics.ts` and
`src/gpu/wgsl/plate/bubblesDrops.ts` were not edited.

## Found
- **38h-16di** (M): the liquid beside a fingered pocket bursts into fast flow while the pocket grows
  or drifts. Four pockets of 9.6 cells at fingering 0.5 on 128² (Classic's settings), drifting a tenth
  of a cell a step: the fastest face goes from 0.7 to 13.5 cells a step within four steps, and the
  carry goes from a few substeps to over twenty. A stretched pocket doing the same stays under 2.3.
  Main before 38h-16x does it too (13.5 there, 14.5 with it, at different steps), so the way the air
  is laid is not the cause. The face is a cell the rim barely touches, 0.5% air, next to one of 70%.
- **38h-16dj** (S): `npm run bubblenotch` is red on main, two lines, with the same numbers there and here:
  the rim facing away from the oil reads 57 against a bar of 40, and the control that should draw black
  spikes draws none. It draws Classic's own settings and states neither Bubble Glow nor Bubble Tint, whose
  defaults went from 0 to 0.5 and 0.7 on 2026-12-26 (nine other checks were told then to state 0). Likely
  the cause, not proven: draw it with both at 0 first.

## Notes
- **38h-16w**: When `sheet.live` is false and bubbles are active on a thin gap, `readGapAsync()`
  runs one extra `downsample` compute pass and one async `L × L × 16` B copy (riding `frameRider`,
  zero extra submit, zero blocking read) per stepped frame; when bubbles are empty or off, zero gap
  reads run. Before the first async read lands on a new solver, `pack()` falls back to `gapMetres`
  and `gapCurve` (1–2 frames of async latency, matching `rbDyeView` and `SheetGapSync`).
- **38h-16w**: The duplicate IDs in `docs/plan/log/2026-12/25-bubble-level.md` remain
  separate items; this log closes only the `25-38h-16e-pocket-air-volume.md` pair.
- **38h-16w**: the plan's archive already marks this id shipped with #2332, but that change shipped
  the other item of the same id (the carries). The text the archive holds there, `pack()` and the
  closed-form bow, is what ships here.
- **38h-16x**: the splat sums four edges a texel where it read the depth at sixteen points. What
  that costs a real GPU is asked for in `docs/plan/needs/38h-16x-frame-cost.md`.
