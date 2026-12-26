# Bubble Glow blackened the plate on a Mac: the last ring's power of nothing

Ships: 38h-16bn, 38h-16bo

Filmed on the owner's Mac, Bubble Glow (38h-16ap) at 1 turned 97% of the plate pure black, and at a half
it drew a jagged black ring outside each bubble. The live app did the same in three rounds. At 0, the default,
nothing was wrong, and no look sets the dial, so no show was affected.

Each bubble's bent light is drawn as rings, spaced by `1 - pow(1 - n/N, bunch)`. At the last ring the base
is 0 on paper. WGSL lets a GPU divide a hair off, and a power of anything below 0 is not a number. One such ring
is added to every texel it touches, and the plate's blended read spreads it further. The software GPU
in a cloud session divides exactly, so all 43 lines of the check passed.

- `edgeStep` gives both ends by name and works the base out in whole numbers, so no power of nothing is left.
- `rimAt` (the outline of a bubble with lobes, `air.ts`) multiplies its fifth power out instead of asking `pow` for it: at
  the foot of a trough its base is nothing too. Same shape, no export changed.
- `landedTexel` reads a half that is infinite or not a number as no light, so a broken texel can't blacken a plate.
- `npm run bubblecaustic` hands the shader over with every power of nothing made not-a-number, one bubble lobed with a
  trough on a sector's edge, and holds the light laid to what the untouched shader lays. It also puts the fault back, with
  the plate's own `max(light, 0)` made to keep a not-a-number as a GPU may. Eight new lines.

| broken halves in the light | at 0.5 | at 1 | the plate at 1 |
|---|---|---|---|
| before | 61,096 | 1,955,986 | 51.5% black |
| after | 0 | 0 | 0% black, light the same as untouched to 5 figures |

Each guard taken away on its own turns it red: `edgeStep` as above; `rimAt`'s, 10 and 34 broken halves and 0.7% of the
light gone; `landedTexel`'s, 1.91% of the plate black at 0.5 and 61.34% at 1.

That this is the Mac's cause is inferred: forcing that one value gives the film's fault in the lab. The film taken
again on the Mac is what confirms it.

Two bubble checks had stopped at their first step since Bubble Tint (38h-16bk) merged: `bubbleround` and `bubblelook` each
build a control by swapping one line of the plate shader, and Tint changed that line (`lampBg` became `lampBg * wetTint`),
so each found 0 of 1 and threw. Both now look for the line as it is. No bar and no scene changed.

## Found

- **38h-16bn** (bug, S) Bubble Glow turns the plate black on a Mac: the last ring of bent light raises nothing to a
  power, which that GPU answers with not-a-number. Fixed here.
- **38h-16bo** (bug, S) `bubbleround` and `bubblelook` could not build their controls after Bubble Tint reworded the line they
  swap. Fixed here.

## Notes

- **38h-16ap** At Regular 2x the film shows the dial doing nothing. That is the closeup camera, which this light is
  switched off for by design. The new pass read about 0.8 ms on the Mac at 1; time it again after this fix.
