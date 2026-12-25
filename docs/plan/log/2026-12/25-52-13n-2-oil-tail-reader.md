# 52-13n-2, 52-13n-3: the Mac app reads the rays' oil, and bare water beside it is one face

Ships: 52-13n-2, 52-13n-3

The page has sent the rays the oil as its own tail since 52-13n (`CGO1`: the grid's side, the
oil's Cauchy pair, a thickness a cell), and the Mac app stepped over it: with Rays on, a dish
with oil on it was drawn as level dyed water. This is the app's half, and the fault it uncovered.

What changed, all in `mac/`:

- `RayFields.swift` walks the tails after the spheres by their magic (the finish's, the oil's, in
  either order, only a whole one), and `scene()` builds what `decodeRayFields` builds: media air,
  oil and dyed water, the top (air over oil) and the oil's underside (oil over water) on the oil's
  own grid, never above the top or under the floor. A body with no oil tail makes the scene it
  always made.
- `cgray-probe live` prints the layers and media it built, so `npm run raytrace` line 7 can hold
  them to the page's own reading of the same bytes.
- `trace.msl`: where the oil has no thickness (under half a micrometre), its underside lies in the
  top. A ray met one face, stepped past the other, because they are nearer than the shortest step
  a ray takes, and went on down through the water as if it were oil: undyed, bent by the wrong
  index. Such a hit is one face now, air over water, with the top's normal; a second hit on the
  same face passes through.

Measured on an M4 (`npm run raytrace`), of 255:

| | the reader alone | with the one face |
|---|---|---|
| a grid of no oil against no oil tail, domed top (to 1) | 89.6 | 0.00 |
| the same, the shape sent live (to 1) | 44.1 | 0.00 |
| the bare half beside a 1.2 mm drop, domed top (to 1) | 52.7 | 0.00676 |
| the same, the shape sent live (to 1) | 27.5 | 0.00370 |
| what the drop itself moves, domed top (over 2) | 73.7 | 11.6 |
| the same, the shape sent live (over 2) | 37.0 | 6.63 |
| lines | 2 of 31 red | all 31 ok |

The old column is the shader before the fix under the same check. The oil's two scene lines (a
domed top, and the shape sent live) agree with the page's reader in both: 2 layers, 3 media, each
height within 1e-7 m.

The check: its two new lines hold an empty oil grid to no oil tail at all, with a drop of oil as
the control the same means have to see. The control first used line 0c's 0.4 mm drop, and on the
live body it moved the means 1.99 against a bar of 2 (the domed body's 3.32, through a dimmer of
0.6). The bar stayed; the control's drop is 1.2 mm of the dish's 2. The review then found that the
fault in the bare cells beside the drop would itself have carried the control, so the half of the
picture with no oil in it is held to the no-oil picture too. The two lines that waited for this
reader have lost their `owed` branch and always count.

There is no phone version: this is the Mac's Metal tracer reading bytes the page already sends.

## Found

- **52-13n-8. Bare water under a domed top on another grid.** The app and `decodeRayFields` hang the
  oil's underside from the nearest cell of the top. If the top is domed and its grid is not the
  oil's, a cell with no oil can still leave the two surfaces more than half a micrometre apart, and
  the one-face rule misses it. Nothing sends that today (the live top is level). It has to be
  settled before 52-13n-4 gives the top a shape: sample the top as the tracer does, in both readers.
- **52-13n-9. An oil film under half a micrometre is drawn as no oil.** Real films that thin are the
  coloured ones (thin-film interference). The rays' oil is two refracting faces and has no film
  colour at any thickness; `filmRgb` is in the shared optics already and colours the bubbles' walls.

## Notes

- **52-13n**: its needs file is answered by this PR and deleted. 52-13n-4 to 52-13n-7 stay open.
- **52-13h**: a hit on the second of two faces in one place still costs the ray one of its bounces.
