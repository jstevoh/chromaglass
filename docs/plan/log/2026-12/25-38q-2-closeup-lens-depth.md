# 38q-2: the closeup's depth of field is the camera lens's, as light

Ships: 38q-2

Domains: `src/lib` (the law), `src/gpu` (one uniform, the plate's decode), `scripts` (the check). The phone
draws the same plate, so it ships there with no file of its own.

**What was wrong.** In the closeup, Depth / Focus drew a soft ring: `wgsl/plate/layer0.ts` works out
`dof = clamp((rad - 0.30) * 1.6, 0, 1) * macroDepth`, a blur that grows with the distance from the middle of
the screen and is the same for both plates, taken over values the screen shows. A lens does none of that.
It holds one plane sharp, spreads a point off that plane over a disc whose size is set by how far off it
lies, and adds light, so a bright point out of focus stays as bright in sum and becomes a disc. Picking a
camera lens (Macro 1:1, Standard, Petzval, Anamorphic, Tilt-shift) changed nothing about it.

**What changed.** With a camera lens picked, in the closeup, and the camera pass not running (it has its own
depth of field), each layer is spread over the thin lens's disc for its own distance from the focal plane:
`src/lib/closeupLens.ts` works the radius out, `0.5 * dz * m / (N * (1 + m))` on the plate (m the lens's
magnification at this zoom, N its stop, dz the layer's distance from where Focus sits between the plates,
the back one deeper by Back Depth), and hands the plate a radius and a number of taps per layer in one new
uniform, `closeLens`. Depth / Focus opens the lens: 0.5 is the lens's own stop, 1 two stops wider, 0 no
depth of field; the lens's f-number dial sets the stop itself. `wgsl/plate/view.ts` `decodeFluidParts`
became a wrapper round the old decode (`decodeFluidOne`): it takes the layer at each tap, puts it over
black and over white, averages both as light (2.2), and reads the blurred layer's colour and cover back
from the two; the lamp's filter (`dyeThrough`) is averaged as light too. The old ring is switched off
while the lens is in charge. Classic, the plate view, every saved look (none sets `lensType`) and Depth 0
draw the picture they drew.

**What it measured** (`npm run stillcloseup`, the lab on software WebGPU, 384 px, the macro lens at 6x, two
plates, the back one a Back Depth of 0.05 (3.75 mm) under the focal plane; levels of 255 over the back
layer's patch):

| | main | this |
|---|---|---|
| lines of the check | 26 of 26 | 39 of 39 (lines 1 to 4c read as on main) |
| the lens at Depth 0 against Classic | the same | the same, 0.000% of pixels |
| the layer in focus, f/2.8 and f/1.4 against Depth 0 | the same | the same, 0.000% of 20102 px |
| the layer 3.75 mm under it, f/2.8 then f/1.4 | unchanged by the lens | 5.2% and 18.9% of its patch on the lamp, 4.4% and 14.7% on the dark ground |
| the disc handed to the plate against the thin lens typed in the check | none | 7.155 px for 7.155, 14.310 px for 14.310 |
| fit to the sharp picture's mean of light over that disc, f/2.8 | no blur | 0.99 of a change of 2.94 (lamp), 1.26 of 3.64 (dark) |
| the same, f/1.4 | no blur | 2.50 of 10.69 (lamp), 3.48 of 12.06 (dark) |
| the radius that fits best, of 0.5, 0.7, 0.85, 1, 1.15, 1.3 and 2 times the law's | none | 1, on both grounds at both stops |
| that error over the best a mean of display values reaches at any radius | none | 0.55, 0.41, 0.57, 0.47 |
| the other stop's disc | none | 6.9, 3.2, 6.2 and 2.6 times worse |
| the picture over the mean of light, signed | none | +0.30, +1.85 (lamp), +0.63, +2.81 (dark) |
| the lens's magnification and the back plate's depth against the ones typed in the check | none | 1.6200 for 1.6200, 3.750 mm for 3.750 |
| Focus at the top and the foot, the f-number dial at 4, half way in, and all three at once | none | each plate's disc as the law gives it (back 9.063, 5.247, 5.008, 3.577, 6.344 px; front 1.908, 1.908, 0, 0, 1.336 px) |
| the front plate with Focus at the top of the gap, a disc of 3.82 px at f/1.4 | never drawn | 0.49 left of a change of 0.88 (lamp), 0.56 of 1.11 (dark); the law's radius fits best of the seven, twice the disc 4.9 and 5.1 times worse |

Before the lamp's filter was averaged as light, the lit ground sat 8.27 from the mean of light and 1.78
from the mean of display values at f/1.4; that is what line 5e holds.

Also run: `npm run lint`, `npm run sizes`, `npm run wgsl` (373 shaders), `npm run lenstypes` 14 of 14.

**Check changes** (`scripts/stillcloseup.mjs`): new lines 5a (five), 5, 5b, 5c, 5d, 5e, 5f, 5g with new bars
`FIT` 0.5 (measured 0.23 to 0.35), `LIGHT` 0.75 (0.41 to 0.57), `WIDER` 2 (2.6 to 6.9) and `FRONT_FIT` 0.75
(0.50 and 0.56: the front plate's disc is 0.28 of a grid cell and the change about one level of 255), new
inputs (the scenes of `LENS`, the stops, the seven radii, the front case `FRONT`, and the lens typed apart
from the library: `LENS_M`, `BACK_DZ_M`, `GAP_M`). No existing bar or input moved. New constants in
`src/lib/closeupLens.ts`: `CLOSE_LENS_MIN_CELLS` 0.05, `CLOSE_LENS_MAX_CELLS` 2.5, `CLOSE_LENS_MIN_TAPS` 8,
`CLOSE_LENS_MAX_TAPS` 24, `CLOSE_LENS_TAP_CELLS` 0.5.

**The one review pass** (the check skeptic, on part 5 before the push) found the check not vacuous (no
blur, a mean of display values, a 1.6 gamma and a 4 px shift each turn it red) and six gaps. Closed here:
the front plate's disc was never anything but zero in a picture (now 5g); Focus, the f-number dial and the
way in were said to be held and were not (now a line of 5a); the reference took its magnification and
depth from the library under test, and the header gave the back plate's depth as 2.5 mm where it is
3.75 mm (now typed in the check and compared); a brightness off by less than `FIT` passes (5d now prints
the signed mean). Left open, with items below: the disc's shape (**38q-2l**) and the app's own wiring
(**38q-2m**).

**Shortcuts, named** (each has its item under Found):
1. The disc is drawn with 8 to 24 taps and stops at 2.5 grid cells. Past that a lens's disc is wider than
   the plate draws it (**38q-2c**).
2. Each layer is one thin sheet at one depth: liquid in a layer is as sharp at its top as at its floor
   (**38q-2b**).
3. The layer's own shading and its place over the ground are worked out after the mean, not for each tap,
   so the blur is exact over black and over the lit lamp and close between: on the dark ground the blurred
   layer reads 2 to 3 levels of 255 brighter than the mean of light (**38q-2d**).
4. The cost on a real GPU is not measured: up to 24 decodes for each pixel of a layer out of focus, none
   for a layer in focus or with no lens (needs `38q-2-closeup-lens-cost-mac.md`).

## Found
- **38q-2b** (M, open): depth of field through a layer's own thickness. `closeLens` holds one disc per
  layer, at the layer's middle; a deep pool (Pool Depth, Layer Depth) has liquid nearer and further than
  that. The real thing integrates the disc over the column the eye looks down, weighted by where the dye
  is (the height field the derive pass already has).
- **38q-2c** (M, open): a wide disc without the clamp. `CLOSE_LENS_MAX_CELLS` 2.5 and 24 taps hold f/1.4 at
  6x and a Back Depth of 0.05; a deeper back plate or a wider stop asks a disc of tens of cells. Blur a
  prefiltered pyramid of the layer (the glare pyramid of 52-2c is the model) and keep the taps for the
  disc's edge, so the cost stops growing with the radius.
- **38q-2d** (M, open): shade each tap, then average. `layer1.ts` (contrast of the cover, `macroDetail`, the
  grade, the photograph's `lit1`) and `layer0.ts` run on the averaged colour and cover, and the layers
  are laid over each other in display values. Measured on the dark ground: the blurred back layer is
  +1.9, +2.8, +3.4 (R, G, B) of 255 brighter than the same taps averaged as light. The files were in
  another open PR's hands (#2180), so the mean was left before the shading.
- **38q-2e** (S, open): the layer's own detail stays sharp on a layer out of focus: the relief, `sharp0` and
  `sharp1`, `macroDetail`, the film over the top (`thinFilmOver`), beads and bubbles are drawn after
  the decode at the pixel itself. They belong inside the same disc.
- **38q-2f** (S, open): Focus only travels the 2 mm between the plates, so it cannot be pulled to a back
  plate set deeper by Back Depth. Let its far end be the back plate's own depth.
- **38q-2g** (S, open): the specks' thin lens (47d) reads `lensStop`, the closeup's reads the camera lens's
  stop and `lensFNumber`. One stop for one lens: with a camera lens picked, the specks should take it.
- **38q-2h** (S, open): with the camera pass on and a camera lens picked, the plate's old ring (`dof` in
  `layer0.ts`) still draws under the camera's own depth of field. Zero it there too once the camera's
  blur is checked to cover both layers.
- **38q-2i** (S, open): the lab loses its device for `backPlate: true` without `layerCount: 2` (on main
  too). The lab should set the count or refuse the camera with a message.
- **38q-2j** (S, open): `npm run leandisplay` loses the device in a cloud session after its first line, on
  main's own code as on this (`--looks macro-bead,cell-bloom`, with and without `PW_WEBGPU=1`,
  2026-12-25), so a cloud session cannot run it before a push. Find what the lean display's lab asks
  that the others do not.
- **38q-2k** (S, open): in the closeup a thin dye on the dark ground reads past the screen's white (733 of
  the patch's pixels at 254 or over with a density under 0.5), and a dye colour over 1 on the lamp reads
  white. The check lays patches that stay under it; the plate's exposure there wants a look.
- **38q-2l** (S, open): the check places the disc's width, not its shape. A Gaussian, a thin ring, a square
  and a four-tap cross of the same spread each pass 5d to 5f (review, 2026-12-25), because the dye field
  is smooth at the disc's scale. Draw one bright dot on the back plate and read the disc's flat face and
  its edge from the picture.
- **38q-2m** (S, open): the check fills the plate's uniforms itself, so it does not ask whether the app's
  frame hands the plate its camera lens (`src/engine/frame/draw.ts`, the plate context's `cameraLens`,
  `cameraOn`, `projectorLensDials`). A line in the app's own harness: pick a camera lens in the closeup
  and read `closeLens` off the plate.
- **38g-2s** (M, open, a bug on main): since main's merge of 38g-2's shared walls (`83df0f7`, PR 2222)
  `npm run stillcloseup` draws no picture in the cloud lab, on main's own code as on this. Measured
  2026-12-25 on software WebGPU, first `ok` line: 96 s at `11bae14` (the commit before), none in 200 s at
  `83df0f7`, none in 7 min on main at `b786004`, none in 9 min on this branch with main at `d7b6618`
  brought in; the check's own bound is 8 minutes, so `Main checks` will read it red. With that merge's
  change to `src/gpu/wgsl/bubbleShape.ts` and `src/gpu/air.ts` taken out of the working tree and nothing
  else touched, this branch reads 39 of 39 in the usual 2 min 46 s. The change walks each pocket's
  neighbours in the air's shape (two loops, four lanes, up to sixteen more `airDiscN` a pixel by a wall);
  whether the time goes to compiling that on software or to drawing it is not yet read. Any lab check
  that draws the air field is likely held the same way. Not fixed here (the bubbles' shader is another
  lane's): `docs/plan/needs/38g-2s-stillcloseup-stalls.md`.

## Notes
- **38q-1c**: not built here; the glare-shape lines for `lenstypes` are still owed.
- **52-9**: this is its depth of field for the closeup's plate path; 52-9b (the shutter) and 52-9d (the
  axial half of the fringe) are untouched. `linthypot` says `src/lib/lens.ts` could lower its `ALLOWED`
  from 6 to 0.
- **38q-2**: left to the owner (needs `38q-2-closeup-lens-owner.md`): whether the closeup looks
  (`macro-bead`, `cell-bloom`, `lace-run`) should pick a camera lens, and so take this depth of field, and
  whether Classic's ring should go the same way. Until then no look changes.
