# 47g-21: what a shallow pool still holds when its levelling clock runs out, and `barweight`'s owed lines

Ships: none

Two checks, nothing built in `src/`.

**The pool.** The review of the pour's volume (47g-17) saw a heap still 4.8 pools high on a
0.1 mm pool when the layer was dropped two minutes after the pour. The cause is that the layer's
life is a clock and not its surface: `layerSettleSeconds` (`src/gpu/fluid/layer.ts`) gives it five
levelling times of a one centimetre bump on the pool at rest, never more than 120 s, and when
the clock runs out `stepLayer` drops the layer whatever stands on it. The plate draws the pool's
depth only while the layer is live (`fields.layer`), so the hill and every drop of what the pour
brought are drawn one frame and gone the next. It is not only thin pools: the clock is 7.65 s on
one millimetre. A heap many pools deep on a thin pool is a viscous gravity current, which spreads
as the eighth root of the time (Huppert, 1982); a clock read off the pool at rest cannot know it.

`npm run poolkeep` (new, lab, about seven minutes in the cloud) pours syrup from the Pour tool for
two seconds, because syrup lays no film and the clock is then the pool's whole life, and reads the
texture the plate is handed (`fields.layer`), not the solver's own copy, every half second:

| | main | asked |
|---|---|---|
| 0.1 mm, the hill when the pool is dropped | 3.81 pools (0.377 mm over rest), at 120.0 s | handed at every look to 135 s, no more than a quarter of the hill gone between two |
| 0.1 mm, the top's fall past the clock's end | no pool | 0.6 or more of its fall before it (0.85 with the clock taken out) |
| 1 mm, the hill when the pool is dropped | 0.27 pools (0.270 mm), at 7.7 s | handed at every look to 9 s, the same quarter |
| 1 mm, the top's fall past the clock's end | no pool | 0.6 or more (0.77 with the clock taken out) |
| water in the pool drawn, both | all that was poured, then none | kept within 0.5% at every look |
| a level pool twice its rest, 10 s on: share of the layer's work a step | 99.8% | 5% at the most |
| a drop poured on it, level again, 3 s on | 99.8% | 5% at the most, handed as it stands |

Eight lines are owed (`--owed=hill,water,rest`) and five are held today: the level pool is handed
as deep as it was laid, a drop and then a film are added to the pool as it stood (so a wake that
lays the pool afresh fails), a pool laid uneven is still being levelled ten seconds on (so a
layer that only ever rests fails), and Pool Depth 0 ends the pool at once. Work is counted in
workgroups on the device's own compute passes: the layer's solve is 23,375 a step at 128 cells,
the plate with no pool 13,830. A longer clock fails the hill line, a pool frozen at the clock's
end fails the pace line, and a layer that never stops fails the two `rest` lines. The check was
proved against a throwaway build that reads the layer back every twentieth step (13 of 13 lines,
not to be shipped: a readback has no place in the frame).

The one review pass the check got found the first version soft in four places, all closed above:
it read the solver's copy and not what the plate is handed, "no hill lost" only asked that the
layer was live, `rest` could be met by a rule for pools laid by hand, and a wake could wipe the pool.

**`barweight`.** The review of 57-36 found that `--owed=` owed a whole style, so the passing lines
of an owed style were held by nothing. It now owes lines, each as it reads today
(`scripts/barweight.owed.json`, by style, tempo and line, with the line's own printed numbers): an
owed line that passes fails the run, so does an owed line that is red with other numbers, and so
does any other red line of an owed style. The songs are seeded, so the numbers are the same every
run. With dembow's weight planted on four and dembow owed, the run exited 0 before and exits 1 now
(four lines); with every kick of five-four pressed full, 0 before and 1 now. The flag is read
strictly: a name that is not a style (`constructor` was one), a style owed no line, an owed style
that is not in the run, an empty name (`--owed=a, b`), and any other flag exit 2; every `--owed=`
is read, not the first. Two lines passed on an ear that presses nothing: "no kick is taken for the
end of a fill" now asks for at least one full press, and "the bar is of 4" asks for the one placed
in nine estimates of ten (one in ten for steppers, `METRE_PLACED`). 213 passed and 64 owed before;
204 passed and 73 owed now, the nine more being those two lines in the styles the ear does not count.

## Found

- **47g-21** (M, open): a shallow pool is dropped by a clock, not when it is level. A pour's heap is lost in one frame with all its water: 0.377 mm at 120 s on a 0.1 mm pool, 0.270 mm at 7.7 s on 1 mm (`npm run poolkeep`, owed `hill,water,rest`). The layer's life has to be its surface: live and drawn while it is uneven or deeper than its rest, not solved once it is level (its solve is 23,375 workgroups a step at 128 cells, more than the rest of the plate), woken by a pour, a film or a pull, and carried as such across a grid move. How level it is has to be read on the GPU without a readback in the frame. A longer clock, a pool frozen at the clock's end and a layer that never stops each fail a line. Touches `src/gpu/fluid/layer.ts` on top of 47g-20, keeping its 2^-20 depth step; then the owner's eyes on a real GPU.
- **47g-22** (S, open): the pour's heap takes its levelling time from `THIN_GAP_THICKNESS` and not from the step's own `gapThickness` (`addLayerCap`), and the pour's film share is worked out on `DISH_METRES` where the heap uses the solver's own dish. On another dish or viscosity the two disagree with the step. From the review of 47g-17; no check yet.
- **47g-23** (S, open): `readLayer()` goes on returning the layer after it has ended, so a check that waits for it to be null waits for ever and one that reads it after the end reads a pool the plate no longer draws. `npm run poolkeep` reads the texture the plate is handed for that reason. Answer null once the layer is not live, or say in its comment that it is the last layer.

## Notes

- **57-36**: `barweight` owes by line now (above). What is owed today, by style: five-four, seven-eight and drum-and-bass are not counted at all (every line but the beat, both tempos); samba is counted in four on a click and not at all with the tempo wandering; dembow presses 2 of 34 on four on a click and is clean with the tempo wandering; the slow six-eight is counted in three.
- **47g-17**: the heap it builds is what 47g-21 loses; the volume and heap lines of `npm run pourheap` are unchanged.
