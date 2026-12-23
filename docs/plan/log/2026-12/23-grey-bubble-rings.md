# 38h-16j: a bubble's dark ring greys where the condenser's stray glow still reaches the lens

Ships: 38h-16j

The owner said (2026-12-23) "Bubbles still suck", and of the rings: why are they a black
outline and not a lens? Part of the answer was the lamp. The meniscus bends the light leaving a
bubble's edge by an angle δ, and the plate asked how much of the bulb's disc the projection
lens's pupil still caught after that bend (`pupilPass`, bulb fill 0.9 of the aperture). Past
1.9 aperture radii the answer was nothing, so every pixel of the ring past the lens's cut was
pure black, where drops keep 0.15 of the lamp on screen.

A real overhead projector's lamp is not only its bulb. Its Fresnel condenser's draft facets and
groove tips send up to 8% of the light astray (Opt. Rev. 2019, 10.1007/s10043-019-00530-6),
a wide dim glow round the bright cone. `lampPass(d)` (`src/lib/bubbleOptics.ts`, its twin in
`wgsl/bubbleOptics.ts`) now passes the bulb's 92% through the pupil as before, plus that 8%
spread as a uniform disc of 2.36 aperture radii (36° half-angle), normalised so a level plate
passes 1. While the aperture lies wholly inside the glow (bend up to 1.36 radii) it passes
0.0154 of the light, which shows as 0.150 on screen through the display's gamma: the drops'
0.15 floor, now with a cause (`plate/bubblesDrops.ts` bakes it from `LAMP_STRAY_FLOOR`). Further
out it falls to nothing at 3.36 radii (sinOut 0.84, water s ≈ 0.62), so the ring greys from 0.15
down instead of stepping to black. The share is applied as light and then put through the
display curve, where the old code multiplied display values, so a level window reads 0.98 of
the ground and not 0.96.

Measured in the lab, a lamp ground with pockets of 1.5 to 12 cells (share of the radius that is
black, under 3% of the ground; before → after):

| zoom | cells | black share | darkest / ground |
|---|---|---|---|
| 1 | 3 | 0.13 → 0.07 | 0 → 0 |
| 1 | 8 | 0.03 → 0.03 | 0 → 0.020 |
| 1 | 12 | 0.03 → 0.00 | 0.026 → 0.088 |
| 3 | 1.5 | 0.33 → 0.20 | 0 → 0 |
| 3 | 2.5 | 0.20 → 0.13 | 0 → 0 |
| 3 | 4 | 0.10 → 0.05 | 0 → 0 |

The black that is left is the trapped ring, where the light meets the meniscus past the
critical angle and none leaves towards the lens; it is black in real pictures too, but there the
light carried along the layer lights it a little (38h-16l).

## Found
- **38h-16l** (S, open): the trapped ring (total internal reflection at the meniscus) stays pure
  black; in real footage the light carried along the liquid layer and scattered by the dye lights
  it faintly. Model that light rather than a floor.
- **38h-16m** (S, open): the plate's slopes (`plateTransmit`'s edge pass) and the satellites
  (`satellites.ts`) still see the bulb alone; give them `lampPass` too so a steep slope greys the
  same way.

## Notes
- **38h-16j**: the glow is uniform across its disc, a shortcut: a real condenser's stray light
  falls off with angle and carries the groove pattern. `npm run bubbleoptics -- --law` law 15
  holds the floor (0.15 ± 0.01 on screen), the glow's angle (30° to 45°), a level plate passing 1,
  the fall being monotone, and the shader baking the same constants; laws 13 and 14 now read the
  screen through the display curve, and law 14 compares the shader with the CPU read the way the
  picture is read (bilinear round the circle), which the steep screen curve in oil had made
  disagree by a level. `npm run bubbleround`'s field-drawn control is pinned to the lamp as it
  was drawn before (bulb alone, share multiplied as a screen value): with this change its soft
  slope greyed past the 40 levels the polygon line reads, so the control could not be called a
  polygon; the shader's bubbles read 96 of 96 rays either way.
- **38h-16i**: not built here; it waits on the owner seeing this change's films
  (`docs/plan/needs/38h-16j-grey-rings-film.md`).
