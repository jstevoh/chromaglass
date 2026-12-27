# 37x-12e-i: A poured still lands level on a dish that has turned

Ships: 37x-12e-i

The Mac's reading of the client logo (2026-12-26, a made-up logo) poured a still from the desk and
it landed in the middle of the dish, in its own colours, but tipped about sixty degrees: as far as
the dish had turned since it was set down.

`pourPictureCpu` (`src/lib/videoFlow.ts`) laid the picture along the grid's rows. The plate shader
shows the grid turned by the dish's angle (`src/gpu/wgsl/plate/layer0.ts`), so at rest the rows are
the screen's rows and at any other angle they are not. A slide laid on a turning dish is laid level
to the person laying it, and only then turns with the dish. The pour now takes the dish's angle as
it lands: each cell is carried to its place on the screen and takes the picture's pixel there. The
dye turns with the dish from then on, as before.

Measured by `npm run videoflow -- --node`, a four-cornered picture poured on a turned dish and
carried to the screen, its difference from the same pour at rest as a share of the picture:

| the dish has turned | before | after |
|---|---|---|
| 60° | 108.9% | 1.0% |
| −90° | 133.5% | 0.0% |
| 137° | 119.9% | 1.4% |
| 180° | 104.4% | 0.0% |
| 400° | 84.2% | 1.4% |

The bar is 10%; the control, a pour that ignores the turn, stays at 84 to 134%. At rest no number in
the pour differs from the old loop's. 13 of 14 lines before, 14 of 14 after.

The Mac app hands the same pixels to its Metal plate through this function, so it should land level
there too; that has not been read since the fix.

## Found

- **37x-12e-i** (S, bug): a still poured on a dish that had turned landed tipped by the dish's whole turn. Fixed here.
- **37x-12e-j** (S, gap): a film poured on a turned dish probably lands tipped the same way. Neither
  `pourVideoFrameCpu` nor the GPU's `videoSample` and `videoFlow` passes take the dish's angle. Read
  in the code, not run.

## Notes

- **13-native-6c-4**: its poured still on the Metal plate now follows the dish's angle.
