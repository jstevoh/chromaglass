# 34a-22-nematics: the Nematics lens is a liquid crystal between crossed polarizers

Ships: 34a-22-nematics, 34a-rev-15

The Nematics material (lens type 4, the look Living Silk) was a formula: bands made from the
clock and a noise function, over a liquid-crystal field that the dye was pushed by but that never
pushed back, with no current of its own. It is now one thing. The plate's liquid carries
rod-shaped particles that push themselves along, and the lens is that liquid between two crossed
polarizers over a white lamp.

**The liquid** (`src/gpu/nematicPlate.ts`, `src/gpu/wgsl/nematic.ts`, constants in
`src/lib/nematic.ts`). A Beris-Edwards Q-tensor on 128 by 128 cells. The rods are carried, turned
and lined up by the plate's own flow (Jeffery's law), ordered by Landau's free energy, straightened
by Frank's elasticity, and laid along the oil's edge. Their stress, `-Z div Q`, drives a flow
screened by the glass (Brinkman), and `besideForce` (`src/gpu/fluid/cover.ts`) puts that flow into
the plate's velocity, so the silk stirs the dye. Active Nematic is the strength of the push; under
about 0.15 the rods' stiffness wins and the liquid settles, which is the real threshold.

**The lens** (`src/gpu/wgsl/lenses/nematics.ts`). `sin^2(2(t-p)) sin^2(pi R/w)` over eight bands of
wavelength, with `R` the birefringence of an fd-virus liquid crystal (Purdy et al., 2003) times the
rods' order and the depth under that pixel. Oil is black, dye is a filter, and the polarizers stay
with the room when the plate turns. The look's text promised four dark brushes to a defect. A
half-charge defect has two, so the text is corrected.

**What it measured** (`npm run lensnematics`, in the lab):

| what | measured | by hand |
|---|---|---|
| the lens, 12 settings of angle, order, dial, dye and turn | 0.0009 apart at worst (bar 0.003) | the formula above |
| brushes: half defect plus, minus, whole (control) | 2, 2, 4 | 2, 2, 4 |
| half a turn in a shear | 2.583 s | 2.510 s (Jeffery) |
| flow of the stress | 1.0001 of the law | Brinkman |
| a bend at 0.92, at 0.05 | grows 0.587/s, dies 0.540/s | 0.694, 0.546 |
| a splay at 0.92 | dies 0.779/s | 0.779 |
| defects from nearly straight rods | 21 plus, 20 minus (0 with no activity) | pairs |

**With it off** (part 7 of the same check, for the shows): a plate without it makes no texture, pass
or dispatch for it; the lens on with no activity changes no bit of the dye or velocity; and of every
shipped look only Living Silk asks for it, on the front plate only.

## Found
- **34a-22-nematics** (L, open): the Nematics lens rebuilt as the plate's own liquid crystal between
  crossed polarizers, with `npm run lensnematics` (this entry ships it).
- **34a-22-nematics-a** (S, open): the light goes straight down through the liquid. The path's slant
  and the slope of the top are left out of `R`. Shortcut, stated: under a press of slope 0.3 the
  path is about 4% longer.
- **34a-22-nematics-b** (S, open): one birefringence for every wavelength. Real rods' rises a little
  toward blue, which would shift the colors slightly. Shortcut, stated.
- **34a-22-nematics-c** (S, open): the texture is about a hundred times larger than a real active
  film's, so that a room can see it. Scale, not law: the lengths are `src/lib/nematic.ts`'s.
- **34a-22-nematics-d** (S, open): the "after" film of Living Silk on the MacBook Pro (native app, seed
  5, SDR) shows a few faint straight creases in pale areas. The lab's own picture at a level depth has
  none, so the suspect is the depth, read by straight-line steps between the plate's cells and then
  multiplied into `R`; not proved. Measure it on a pressed plate before smoothing that read.
- **34a-22-nematics-e** (S, open): the same film's picture takes 5.9 ms of graphics time a frame against
  4.6 before (one run of each; 103 frames a second against 125). Within the budget; find which of the
  flow's sweeps, the lens's sixteen reads and its eight bands takes it.
- **34a-22-nematics-f** (S, open): after about 15 s the dye's folds are so fine that many brushes are
  hard to follow. Wants the owner's eye: a lower Active Nematic or less dye in Living Silk would open it.
- **34a-22-nematics-g** (S, open): two films of one build at seed 5 start at different turns of the plate
  and show different pictures, so a before and after can be compared in character only.

## Notes
- **34a-22j**: Living Silk's "after" is filmed (10 s and 30 s) beside its "before". Brightness 0.25 to 0.24,
  saturation 0.59 to 0.68, liquid speed 2.6% to 4.4% of the frame a second, flicker the same.
- **34a-rev-15**: the nematic plate now makes its bind groups once; `npm run lensnematics -- --only=7`
  counts them (0 after the first steps). The review's second question, whether the slit film needs
  2048 by 2048 and two reads a sample, is not this pass and is still open: it wants a reading on the
  real look.
- **34a-22**: eight lens types are still formulas.
