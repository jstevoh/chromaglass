# A front bubble no longer shades the second projector's light, and the foam check builds again

Ships:

Two checks were red on main at c51a1e7 (found by hand, reported by the Antigravity queue).

`npm run projectors`, 9 of 10. A bubble's shade (38h-16cu, PR 2474) dims the wall beside the bubble. With two projectors the
wall there holds both lamps' light, and the shade was laid on both, though B's beam never meets the front plate: with the
crossfade all the way at B, a bubble on A's dark plate still drew a ring on B's picture. The line read 41 levels at most
(mean 0.15) where it asks for 1; it read 0 at the commit before (5a4842f). The bubble's thrown light also took its dye from
the two pictures added together. Both now use the front projector's light alone (`wallShare` gives B's part), and B's is put
back whole. After: 0 levels, 10 of 10. A bubble half way across the crossfade, over dye: off the sum of the two pictures by
4.92 levels at most before, 2.65 after. With one projector B's share is nothing and the picture is as it was.

`npm run backfoam` did not build. It holds the front head's caustic plane still by swapping one expression in
`plateUniforms.ts`, and asks to find it once; Bubble Glow (38h-16ap, PR 2347) wrote the same expression a second time. The
plane is now worked out once and used in both places, so the check finds what it holds and is unchanged.

No check, mark or input was changed.

## Found
- **38h-16dh**: the last 2.65 levels are all on the bubble's rim, one pixel wide. The likely cause, not proven: the rim's
  eight samples across a pixel are averaged in display values rather than in light (`cp` in `plate/bubblesDrops.ts`), which
  is also a slightly wrong edge with one projector. Averaging in light would move every bubble's edge, so it wants its own
  before and after.
