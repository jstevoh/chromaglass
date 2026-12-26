# 38h-16cd: a flat bubble shows the dye nearest each part of it, not one average

Ships: 38h-16cd

The owner asked when a bubble sits on top of the dye and bends it, colors and texture coming through, and when it reaches the plate and shows only the lamp, because something about ours still seemed off.

**The answer.** It depends on whether the bubble is smaller than the gap between the glasses. A small round one has dyed liquid under it, so it shows that dye, bent like a lens. A big one is pressed flat against both glasses, so there is no liquid column left in it and the lamp comes through; what a real one keeps is a thin film of the dyed liquid on each glass. With Bubble Tint at 0 ours leaves that film out, and in the lab the middle of a 10, 5 or 2.5 mm bubble was 5.75, 4.61 and 10.29 times as bright as the dye beside it.

**What was wrong.** With Bubble Tint up the film was there, but its color was one flat average of six points round the rim. A bubble lying across a red and a blue dye was one mauve disc from side to side, so nothing of the plate came through it. The film is the liquid that stood there, so each part of it should be nearest in color to the dye nearest to it.

**What changed.** The six points are now weighted for each place in the bubble by Poisson's kernel (`ringShare` in `src/gpu/wgsl/plate/bubbleLit.ts`), which is the smoothest film that meets the dye all round the rim. Same six samples, no new texture read. On a bubble across two dyes, in the lab:

| Bubble | Red, red side / blue side: before | After | The smoothest film | Blue: before | After | The smoothest film |
| --- | --- | --- | --- | --- | --- | --- |
| 10 mm | 1.446 / 1.446 | 1.802 / 1.088 | 1.805 / 1.074 | 1.588 / 1.587 | 1.294 / 1.881 | 1.277 / 1.879 |
| 5 mm | flat | 1.807 / 1.085 | 1.793 / 1.095 | flat | 1.288 / 1.884 | 1.291 / 1.866 |

Overall brightness does not move (1.77 to 1.78 at 10 mm), so this gives a bubble color and texture; it does not make it quieter. With Bubble Tint at 0 the picture is identical, so no shipped look changes until the opening values of the two dials do.

`npm run bubblethrough` is the new check: 10 lines, four red on the old shader, four red with the ring flipped, four red with the bubble's own turn left out, two red with the kernel turned 30 degrees. `npm run bubbletint` had a line holding the middle to one color from side to side, which was the fault itself written down as a rule; it now holds the lean across the bubble to the smoothest film's (off by 0.011, bar 0.02), and is red on the old shader.

**Shortcut, said plainly.** The film's color is worked out from the dye round the rim now, not from the liquid the bubble really slid over. 38h-16bl, the film carried by the solver, is the real thing and stays open.

Phone: the same shader draws the phone's plate, so it ships there in the same change; no control was added.

## Found

- **38h-16cd** (S, done): the film inside a flat bubble takes the color of the dye nearest each part of it.
- **38h-16ce** (S, open): with Bubble Glow up, a ball small enough to stay round goes dark: at Glow 0.5 a 0.8 mm one is 0.31 and a 0.7 mm one 0.26 as bright as the dye beside it, where a real one is a little paler than the dye. A fix is written and set aside (0.65 and 0.78). It needs a line of `scripts/bubblecaustic.mjs` changed, which waits for the owner. Its own "does not go black" line passes on the old shader too and has to be redesigned first.
- **38h-16cf** (S, open): six samples round the rim are few. A narrow clear gap or a sliver of another dye that one of them lands on counts for a sixth of the ring, so the film reads up to 0.07 too pale, or a sliver tints a wide part of one side. Sample by the length of rim each stands for, or more finely on big bubbles.
- **38h-16cg** (M, open): the second plate's dye disappears inside every bubble of the first (`layer0.ts`, `layer1.ts`, `display.ts` under `src/gpu/wgsl/plate`). A bubble in one layer should not clear the other. Read in the code, not yet measured.

## Notes

- **38h-16bl**: still open. 38h-16cd gives the film its color from the rim; carrying it would give it the texture the bubble slid over.
- **38h-16bk**: Bubble Tint's film is no longer one color from side to side.
