# 18a-13h-2: the rhythm sheet's dent read beside the squeeze film (`npm run onepress` lines 4-7)

Ships: 18a-13h-2

Off the whole-glass looks (no kickGlass, Frame Sway 0) the kick is one radius, the rhythm sheet's
dent, and #1639 left it handed to the dish as a pressure head (`layKick`, `sloshStep`). The sheet
is a lid over the same thin film, so the gap's squeeze solve already moves the liquid at
continuity's law; the dish's head is a second push. `npm run onepress` now presses the sheet at
the middle as the app lays it (`lab.sheetPress`, Classic's liquid, radius 0.125, 16 cells) in the
same two arms as the glass, reading rings at a quarter, a half and three quarters of the dent's
radius inside it, and 1.25, 1.5 and 2 radii past it, apart.

Measured (SwiftShader, 192², 60 steps):
- The sheet alone (control): inside, the down stroke's travel 0.998-1.018 of the law, the whole
  run 0.2-1.7% off; past it, 0.0-0.2% of the dent's push off the law.
- The app (dish handed the dent): inside, 1.71-2.70 times the law on the down stroke and 0.83-1.78
  off over the run; past it, 0.74-1.12 of the dent's push. The dish's press follows glassHeld's
  hold and release (to step 29) while the sheet lifts at its ninth, so after the sheet is up the
  dish's flow runs back in at five to ten times the law and rings on past the dent.

Lines 6 [dent] and 7 [ring] run owed (`--owed=dent,ring` in scripts/checks.json) inside bands of
main's way of failing; lines 2 and 3 (the whole glass) pass since #1639. The dish's kick comes
from the app's own `layKick` on a stand-in plate (the solved sheet's branch), not a copy of it, so
dropping its push turns 6 and 7 red as no longer owed: tried by hand, they then read 1.018 of the
law and 0.2% past the dent, and line 4 still holds (no kick handed, no drive).

## Found
- **18a-13h-3. The dish stops taking the sheet's dent too** (the fix 18a-13h-2 measured): `layKick`
  and `stepPlateSlosh`/`sloshStep` drop the one-radius kick on a thin gap as #1639 dropped the
  whole glass, so on Classic's thin gap the dish takes no kicks; lib/slosh.ts shortcut (h) and
  src/sim/README.md say so; take `dent,ring` out of `--owed` (never edit a line or a bar). The
  dish's kernel and its ring on a deep tray stay (`npm run sloshgpu` drives the kernel with its
  own frames, not through `layKick`; `scripts/classichand.mjs` stubs `dishKicks: []`). Moves what
  `npm run squeeze` reads on the rhythm sheet, so films on the MacBook Pro as #1639's are owed.

## Notes
- **18a-13h-2** The sheet closes its middle 1.2% short of the depth `sheetPress` reports (64.2%
  of the rest gap against 65.0%), likely because the sheet lifts at step 9 while its middle is
  still closing about 0.0008 of the gap a step; the glass reads its own depth exactly. Line 4
  allows 5%.
