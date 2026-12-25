# 52-13n: the page sends the oil as oil, and says what scene its bytes are

Ships: 52-13n

The rays' fields sent the solver's SurfaceHeight as the liquid's top. That field is the oil's own
thickness (what `plateSurface.ts` reads it as), so a dish with a 0.4 mm drop of oil on it reached
the Mac's tracer as 0.4 mm of water where the drop was and bare glass everywhere round it
(`npm run raycontract` line 4, written red by 50r-2b).

What changed, all on the page:

- `encodeRayFields` takes `oil`, a thickness grid in metres, and writes it as its own tail after
  the spheres and the finish's tail: `CGO1`, the grid's side, the oil's Cauchy A and B (from
  `CAUCHY_OIL` in `lib/optics.ts`, so the law is typed once and the app is told it), then side²
  f32. Every reader so far reads by the header's four counts and stops, so an app built before
  this reads the body it always read and never sees the oil.
- `decodeRayFields` is the page's own reader: the scene a body is, surfaces upper first and media
  by index. With oil: the top as sent (air over oil), and the oil's underside its thickness under
  the top (oil over water), held between the floor and the top; the dye in the water.
- `raysFrame` sends a level top at the dish's depth and SurfaceHeight as the oil.
- `npm run raytrace` line 0c (runs anywhere) holds two things. The page's reader puts an
  off-centre drop of oil under its own cell (0.400 mm) and under none of its three reflections
  (0.00 mm each), on a domed body and on the shape sent live (no heights, the finish's tail
  before the oil's). And the comparison line 7 will use on the Mac agrees with the page's own
  scene and names eleven wrong ones: one surface, an underside 0.04 mm low, another oil, dye in
  the oil, a height that is no number, the grid mirrored left to right, top to bottom and
  transposed, a null layer, a null medium, and the live body read only as far as its finish.
- Line 7 feeds both oil bodies to `cgray-probe live`. It prints as owed, uncounted, only while
  RayFields.swift has no word of the `CGO1` tail in its source; once the reader names it, the
  line counts, and a probe that prints no layers is red.
- The check review's control found the first draft's hole: its drop and dome were centred, as
  raycontract's are, so a reader that mirrored or transposed the oil passed every line. The
  bodies above are the fix on the raytrace side; raycontract's own is 52-13n-7 below.

Measured, `npm run raycontract`:

| | `main` (`92974b3`), `--owed=oil,wall` | this PR, `--owed=wall` |
|---|---|---|
| lines ok | 7, oil and wall owed | 11, wall owed |
| 3. an oil layer comes back as two surfaces | no `decodeRayFields` | 2 layers; top off by 0 m, underside by 2.91e-11 m (bar 1e-7); oil's index off the law by 0.000276 (bar 1e-3), water's by 0 |
| 4. the live fields of a dish with a drop | the liquid 0.400 mm deep in the drop and 0 m deep round it, all water | a level top at the depth, the drop's underside 0.4 mm under it |
| 8. raytrace names the page's reader | not reached | ok |

`npm run raytrace -- --core`: 6 ok before, 7 ok after (line 0c).

There is no phone version to ship: this is the bytes a Mac's Metal tracer is handed, with no
control and nothing a phone draws.

What the picture does until the app's half lands (`docs/plan/needs/52-13n-oil-tail-mac-reader.md`):
with Rays on, the liquid is level dyed water with no oil lens in it. Before, it was no liquid at
all except under each drop. The lens itself arrives when RayFields.swift reads the tail.

## Found

- **52-13n-2. The app reads the oil's tail** (the Mac half of 52-13n; needs file above):
  RayFields.swift reads `CGO1` after the finish's tail, builds media air, oil (A and B from the
  tail), water and layers top (0 over 1) and underside (1 over 2) as `decodeRayFields` does;
  `cgray-probe live` prints `layers` and `media`; `npm run raytrace` line 7 then counts. No PR
  job compiles Swift, so this was not written blind from the cloud.
- **52-13n-3. Zero-thick oil is no oil.** Round the drop the two surfaces are in the same place.
  A tracer that crosses both there loses light twice (air to oil about 3.6%, oil to water about
  0.3%) where one air to water face loses 2%, and two coincident surfaces can catch a ray between
  them. The tracer has to treat a cell with no thickness as one face of air over water. Wants a
  line in `npm run raytrace`: a body with an all-zero oil grid draws the picture of a body with
  none.
- **52-13n-4. A floating lens stands proud.** The contract asks a level top with the oil hung
  under it. A real lens of oil floats with thickness × (1 − ρ oil / ρ water) above the water round
  it (0.04 mm of a 0.4 mm drop of mineral oil) and meets the water in a meniscus at its edge.
  The top's own shape over a drop is the next step, from the solver's densities; the check's bar
  on the top (1e-7 m of level) would then change, which is the owner's call.
- **52-13n-5. The water's index is typed in the app.** The oil's Cauchy pair rides in its tail;
  the water's is typed in RayFields.swift (1.324, 3046) and again in `lib/optics.ts`. Send it in
  the bytes too, so one law feeds both.
- **52-13n-6. Oil-soluble colour.** A show's oil carries its own dye. The solver has one dye
  field and the plate draws it in the water, so the rays' oil is clear. Needs a second dye field
  before the tracer can colour the oil (raycontract's "not held").
- **52-13n-7. raycontract's drop is centred, so a turned oil passes it.** Lines 3 and 4 of
  `npm run raycontract` use a round drop at the dish's middle: a `decodeRayFields` that mirrored
  or transposed the oil's grid still reads "all 11 ok" (the review's control). `npm run raytrace`
  line 0c holds the orientation meanwhile with an off-centre drop. Move raycontract's drop off
  the middle, both axes and both diagonals (its `cells` follow it); a change to that check's
  input, so its own PR with a `Check changes:` line.

## Notes

- **52-13h** (one traversal for the strata that agree), **52-13i** (the denoiser softens what the
  rays drew) and **52-13p** (the denoiser judged on a moving plate): not taken. Each is the Metal
  tracer's own code or MetalFX, built and measured only by `npm run raytrace` on a Mac; nothing
  of them runs in a cloud session and no PR job compiles Swift. They want a Mac lane thread.
- **52-13l-2** (the dish's wall): still owed in `raycontract`; `decodeRayFields` returns no wall,
  and the build that adds one adds it to the reader and to `sameScene` in `raytrace.mjs`.
