# 61c-3, 47g-21, 52-13a-9: a starter that turned nothing, and what three reviews left for the checks

Ships: none

The review of the three starter add-ons (#2823) found that `held-note.json` moved a dial and nothing on the
plate. It raised `spinRpm`, which is the speed of Auto Spin's motor, and the motor is off as the app opens
(`spinAuto` 0, and no look sets it). It also always added, so on a dish turning the negative way a held note
slowed the swirl it says it speeds up. `npm run addontry` passed it, because it read where the dial went and not
whether the dial does anything.

The starter now raises the Swirl dial (`vorticityConfinement`), which works in every look and only goes one way,
by 0.2 to 1.5 of its 2. The example in `docs/addons.md` had the same dead dial and is mended with it, with a
paragraph that says a dial can wait on another.

`npm run addontry` has one new line, "and what it moves does something in a show as it opens". On the starter as
it was merged: 1 FAILED, 23 passed ("only spinRpm, and Auto Spin opens off"). Now: all 48 passed. No line that was
there has changed.

`scripts/mutants.json` has a new fault, `pool-dropped-by-its-clock`: the levelling clock put back in
`src/gpu/fluid/layer.ts`, as it was before 47g-21 (#2809). With it in, the
`npm run poolkeep` lines on the 1 mm pool all fail: the pool is dropped 7.7 s after the pour with a hill of 0.27 pools
on it, and holds 0.0% of the water poured (10.0% with the fix).

The review of the air's tile mark (#2827) left two things for the checks.

`npm run carryheld` (52-13a-9c) lays out the air kernels' bindings by hand, and had none for the mark each of them now
takes last: 12 of 163 failed, every one a carry of the air that did not run at all (the whole submit refused, the total
"kept" to −100%). It now binds a mark with every tile on. All 163 passed, and every line reads to the digit what it
read on `main` before #2827. No input, bar or reading changed.

`npm run airoffair` (52-13a-9b) has a new line, `edge`. Its small bubble and the ring round it lie inside one tile, in clear liquid,
so it could not see a mark that forgets the tile next door. `edge` puts four bubbles on the tiles' edges, over colour,
lets them drift for eight steps, and asks for the same bits with every tile on. With the mark as merged:
0 differing bits, 11 passed. With the four border reads taken out: 10 passed, 1 failed, `edge` alone (44,485 of the
dye's 65,536 words differ).
No line that was there has changed.

`scripts/mutants.json` gets both faults the review planted: `air-tile-border-unmarked`, which only `edge` sees, and
`air-all-tiles-read-once`, which `same` sees.

No phone work: add-on files and checks only.

## Found

- **61c-3b. An add-on turned off in the middle of a move leaves the dial where it was.** The guard levels a
  dish that an add-on tilted, and stops its glides, but a dial it had raised stays raised: turn off the held note
  starter while a note is held and Swirl stays up until somebody moves it. Idea: the guard remembers where each
  dial stood before the add-on first moved it, and glides it back when the add-on ends, unless a hand moved it since.
- **47g-21b. A quiet pool does not wake when the cover glass comes off.** With the glass on, the pool is solved
  inside the round dish only. If it has gone quiet there and the glass is then taken off, the step at the dish's
  edge stands until the next pour wakes the pool. Read in the code (`stepLayer`, `src/gpu/fluid/layer.ts`), not
  seen on a plate. The mend is to wake the layer when `thinGap` changes.
- **38h-16cn-2. `npm run bubbleair` is red on main by a hair since #2660.** The line for a bubble shrinking in the oil asks that
  the ring it frees is 0.98 to 1.02 of the pool. The same arm by itself: 0.9852 to 0.9951 at 2a29998, the commit before #2660;
  0.9941 to 1.0201 at d5773c4, #2660 itself, and the same digits on `main` since, with and without #2827. #2660 stopped
  Oil Bodies from counting cells under air as full of liquid. A little colour is now left over in the freed ring (its mean
  went from 0.991 to 1.006) where a little was missing. To find: which hand-over in `bodyPartition` leaves it, first at a cell whose air is
  leaving. The bar stays where it is.

## Notes

- **52-13a-9c**: done here.
- **52-13a-9b**: both planted faults are kept in `scripts/mutants.json`, and `edge` sees the one nothing saw.
- **61c-3**: the held note starter raises Swirl since this entry, not `spinRpm`; `npm run addontry` has 48 lines.
- **47g-21**: reviewed and merged as #2809. On software WebGPU: poolkeep 14 of 14, regrid 8 of 8, marangonidrop 9 of 9, wgsl 440
  shaders. What is left is the owner's look at it on a real GPU (`docs/plan/needs/47g-21-pool-life-owner-eyes.md`).
