# Owed check lines: eight needs files answered

Ships: 46j-6

Eight `docs/plan/needs/` files asked for a check line that an item's own PR had left owed. Each
line below was run on the tree before its item (or with the item's mechanism switched off) and
fails there, then passes on main.

- **54i-3e**, `npm run onsettime` ("Onsets on the audio clock"): a hop's cost is now asked under
  200 µs, not a tenth of the hop (about 530 µs at 48 kHz). Main 15/15; the tree before 54i-3e
  (e9f09b3^) reads 321 µs at 48 kHz and 285 at 44.1 kHz and fails, 13/15.
- **46j-6**, `npm run eargc` ("The ear's detectors"): a second, fuller view of `fillPlateUniforms`
  (the ear on, the macro window, bubbles, a second layer, the camera), and the bar from 3 KB a
  frame to 1.25 KB at rest and 1.5 KB on the fuller view. Main 32/32 (721 B, 376 B); the tree
  before the uniforms' reuse (447543e~1) reads 2093 B and 2770 B and fails, 30/32.
- **51a-5**, `npm run projectors` ("The projector bank"), new block 0b: a variac step glows down
  in 0.1–0.3 s, up a little slower, and reddens as it dims. Main fall 0.233 s, rise 0.283 s,
  160→100 V 0.200 s, red over blue 1.19, 10/10; before 51a-5 (f7d756a~1) 0.017 s everywhere and
  no reddening, 9/10. It lives in projectors because `lamp` is a browser lab and this is the
  model's own clock, which node can read.
- **47n-8**, `npm run tankgpu` ("The tank on the GPU (SwiftShader)"): at Glow 0.25 the tank's
  chroma is the dye's to 5% in four hues, the empty half black. Main 0.0% off, 25/25; before
  47n-8 (5205e6f~1) 24.7% off in every hue (the white core), 24/25.
- **29a-9**, `npm run bubblephysics`, new section 16: a drop's speed across a cell's edge steps
  under 1e-4 cells a step. Main 1.1e-8 (shear) and 1.1e-7 (gradient), 32/32; nearest-cell
  (c5f0478~1) 1.1e-3 and 6.0e-4, 31/32.
- **38r-11**, `npm run sheet`: a sprung row 6b (nine steps at the app's spring with the finger
  down, the volume within reach the stamp's to 3%) reads water 98.25%, the default oil 97.48%,
  glycerine 100.37% and fails with the hold switched off (`hasHold` false: the oil 96.54%); and
  8b, an earlier dent keeps at least half its spring share while another is pressed (25 cells
  away the oil 4.31% against 4.78% with no press), which read 0.00% in every liquid before 38r-11
  (a33c74c~1). 13/13. `npm run rides`' "is local" line now also prints the stamp's own falloff (its bowl kicked on the near ring too); asking the sheet's falloff against it waits on a Mac reading (`docs/plan/needs/38r-11-rides-falloff-mac.md`), as the lab part ran past 17 minutes on SwiftShader.
- **8e-1, 28h-5, 28h-11**: `npm run remotesongs` registered in `scripts/checks.json` (browser2),
  16/16 in the cloud.
- **55-13b, 30a-4**: their lines in `readable` and `stripsoffscreen` now say why in the manifest
  (readable's run time measured from main's runs: about eight minutes on CI's Linux runner).

## Found
- **38r-11c** (S, open): `npm run sheet` 6b asks the sprung volume to 3% while 38r-11's hold covers
  only the fingertip's Gaussian; once 38r-11b spreads the load through the sheet, put it back to
  the 2% §6 keeps, and tighten 8b's half (water keeps 63% of its spring share at 25 cells, the
  subtraction of the press's own run being inexact on a cubed gap).

## Notes
- **38r-11b**: the sprung row is where it shows: the default oil 97.48% of the stamp after nine
  steps at 0.00048 (2.5% short), against 100.32% before 38r-11 skipped the whole sheet's keep.
- **47n-8**, **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
