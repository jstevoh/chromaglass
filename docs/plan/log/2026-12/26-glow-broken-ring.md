# Bubble Glow blackened the plate on a Mac: the last ring's power of nothing

Ships: 38h-16bn

Filmed on the owner's Mac, Bubble Glow (38h-16ap) at 1 turned 97% of the plate pure black, and at a half
it drew a jagged black ring outside each bubble. The live app did the same in three rounds. At 0, the default,
nothing was wrong, and no look sets the dial, so no show was affected.

Each bubble's bent light is drawn as rings, spaced by `1 - pow(1 - n/N, bunch)`. At the last ring the base
is 0 on paper. WGSL lets a GPU divide a hair off, and a power of anything below 0 is not a number. One such ring
is added to every texel it touches, and the plate's blended read spreads it further. The software GPU
in a cloud session divides exactly, so all 43 lines of the check passed.

- `edgeStep` gives both ends by name and works the base out in whole numbers, so no power of nothing is left.
- `landedTexel` reads a half that is infinite or not a number as no light, so a broken texel can't blacken a plate.
- `npm run bubblecaustic` hands the shader over with every power of nothing made not-a-number. Before: 61,096 broken
  halves at a half and 1,955,986 at 1, with 51.5% of the plate black. After: 0 and 0, and 0% black. It also puts the
  fault back, to see that it would be found and that the plate still shows its picture.

That this is the Mac's cause is inferred: forcing that one value gives the film's fault in the lab. The film taken
again on the Mac is what confirms it.

## Found

- **38h-16bn** (bug, S) Bubble Glow turns the plate black on a Mac: the last ring of bent light raises nothing to a
  power, which that GPU answers with not-a-number. Fixed here.

## Notes

- **38h-16ap** At Regular 2x the film shows the dial doing nothing. That is the closeup camera, which this light is
  switched off for by design. The new pass read about 0.8 ms on the Mac at 1; time it again after this fix.
