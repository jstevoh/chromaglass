# 38h-16cy: the oil's edges keep their tension at 1024², so Classic no longer breaks into noise

Ships: 38h-16cy

**What was wrong.** On the 1024² grid the plate turned to black and white noise within seconds. It
needs no music, no bubbles and nothing laid on it. The Mac app, a local build and a desktop browser
with a Pro licence may pick 1024² by themselves on a screen up to 1920x1200 with speed to spare; the
hosted site stops at 512². On the show Mac at 1080p the app settled on 512² and no noise showed live.
Since 38h-16al (ae7d16ae) Lava Pop's own dish is flatter (Plate Shape 0.2), which hides most of it:
seen frame by frame at 1024² that look now only grows toothed edges. The same look on the default
dish (0.5) still broke.

**The cause, three parts.** The oil's surface tension is held stable by spreading its pull along the edge.

1. The spread's width was worked out for the plate's mean gap. The dish is a dome, 1.5 times as deep in
   the middle, and an edge there pulls 2.25 times as hard: its worst wave stood at 6.1 against the
   step's own bound of 4. (4.1 at Plate Shape 0.2.)
2. The spread was one Gaussian, 6.9 cells wide at 1024². That gives a wave a few cells long no pull at
   all (8e-24 of what it lacks, a step), so a tooth, once made, stayed.
3. With both mended the default dish still ran away on 1024² itself. An edge that is a thread's is pulled by
   a slowed law, and which law an edge has is voted by the edges round it. In the dish's middle the glass is
   15 cells deep at 1024², so a wall of oil between a hole and its drop's edge is narrower than the gap and
   reads as a thread. A fifth of a patch being such walls slowed the whole patch of a fat drop's edge, some
   180 times weaker than the edge beside it, and it tore where the two met.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`, `src/gpu/fluid/passes.ts`).** A whole edge's spread is
four Gaussians, each 1.9 times narrower than the last with a share as its width cubed, so a wave of any
length keeps some pull. On 1024² the width is the deepest glass's (`capDeepOf`), with a quarter more
(`CAP_CURVED`), because a real edge is curved and goes ten cells a step in the first half second. Up to
768² the width stays the mean gap's (`capStiffOf`; 38h-16cy-5 below). Threads and beads keep their one Gaussian. And
a patch is slowed only where nearly all its edge is a thread's own (`VOTE_THREAD`, 0.2 to 0.85). The physics is the same law of tension;
only how the step carries it changed.

Classic at 1024²'s tension on the default dish, 36 steps at 60 a second (software WebGPU):

| | seed | before: steps at the ceiling, specks | after |
| --- | --- | --- | --- |
| 512² | 3 | 27, 2053 | 0, 68 |
| 512² | 7 | 26, 1268 | 0, 63 |
| 512² | 11 | 26, 2149 | 1, 116 |
| 256² (`npm run capdome`) | 7 | 26, 500 | 3, 377 |

On the show Mac, 900 steps, seed 7 unless said, steps at the ceiling and how the plate looks at 0.5, 2, 8 and 15 s:

| grid, Plate Shape | main | this |
| --- | --- | --- |
| 1024², 0.5 | 894, black and white noise | 0, whole, short rows of teeth that come and go |
| 1024², 0.5, Oil Tension 0.5 (halfway in) | 849, noise | 0, whole |
| 1024², 0.2 | not read again | 0, whole |
| 1024², 0.2, seed 3 | not read | 2 (the last at least 10 s before the end), whole; teeth on two drops in the last frames |
| 768², 0.5 | 2, whole, long teeth in the first half second | 0, whole and smoother |
| 512², 0.5 | not read again | 0, whole |

The mean gap's width on 1024² (with the other two mended) tears into frilly edges in half a second, with only 23
steps at the ceiling: read the pictures, not only the count.

With parts 1 and 2 alone 1024² read 893. `joinpace` is green with this (5/5, 4/5 before), and `classicdish`
holds what main holds: 13 of 34 at 384², 10 of 81 at 512² (main 11).

Specks are cells a quarter or more off their four neighbours. On 256² they do not tell the two apart at
one moment, so `capdome` asks for the capped steps (10 at most) and the fastest face over the last twelve
steps (under 16 cells a step: 7.6 now, 19.2 before).

**Checks.** `npm run capdome` is new: Classic on the default dish at 1024²'s tension stays drops for 36
steps, and the step as it was fails it. `capbound` asks both laws, and has three new
lines: no wave down to four cells is let go of (one Gaussian fails it), on 1024² the deepest glass is held
(the mean gap's width fails it), and up to 768² the width is the mean gap's. `capwave`'s control and `filmrate`'s note follow the new spread.

**Tried and dropped.** Measuring a deep gap's threads further out (`THREAD_REACH` 12 to the gap's own
length) for part 3: worse, away from the fifth step, for it finds more such walls. Weighing a source by the way its edge faces, so a thin wall's two edges do not
cancel: clean for 28 steps, noise over 64% of the plate at 12 s on a Mac film. The four Gaussians at the
mean gap's width: ran away (20 of 36 at the ceiling). The deep width with one Gaussian: held the step,
kept the teeth. Reading last step's σκ and pull where the edge came from, by the velocity, either way:
worse (256², 24 of 36 at the ceiling and 4074 specks one way, 11 of 22 the other). A limit of 2.25: no
better than 2.5. The deepest glass's width on every grid: Classic kept 4 of 34 drops of water held in
its oil where main keeps 13 (`classicdish`, 384²), and 1 of 81 where main keeps 11 on 512².

## Found

- **38h-16cy** (M, shipped here): the plate turns to black and white noise on the 1024² grid within
  seconds, on every build since at least fbcbcc4.
- **38h-16cy-1** (S, open): only Classic was read at 1024², and no nightly check runs a look there.
- **38h-16cy-2** (S, open): on seed 3 at 1024², at Lava Pop's own 0.2, a patch at the left edge still
  speckles in the first second and heals by the fifth (15 of 900 steps at the ceiling, all in the first
  two seconds, against 83 before, where the patch stayed). Not had on 512² at the same tension (1 of 36
  capped), so it belongs to the real grid or to what the app lays there.

- **38h-16cy-3** (S, open): where the glass is deeper than 12.5 cells (the default dish's middle at 1024²) the
  walk that asks whether oil is broad (`broad`, `THREAD_REACH`) cannot reach two gaps, so every edge there
  reads thin. With the vote as it is now nothing comes of it; a true thread there is still told by its width.
- **38h-16cy-4** (S, open): on the default dish at 1024²'s stiffness, when the wall of a hole bursts, one or
  two drops can keep a row of teeth, 8 to 9 cells apart, for half a second or more. On the real 1024² they
  are a few small bumps where two drops sit close, and do not spread. In the lab only with Film Hold on:
  its push holds the two sides of a notch in one drop apart, as it does two drops. On the Mac's 1024² each row
  heals in a second or two and new ones keep coming, mostly on the big drops, through 25 s. A guess, not
  tested: the edge fingers as the heaving glass draws it back.

- **38h-16cy-5** (M, open): the wider spread comes in between 768²'s stiffness and 1024²'s, a choice for the
  picture and not the law's. Below it the middle of the dome still stands past the step's own bound (6.1 of
  4), as it always has, and no look has been seen to break there; above it small held drops round slower than
  they should. A width found for each cell's own gap would need no such choice.
- **38h-16cy-6** (S, open): Classic already holds fewer water drops in its oil than `classicdish` asks, on
  main and before this: 13 of 34 at 384², 11 of 81 at 512², against its bar of 75%.
- **38h-16cy-7** (S, open): `lavaround` does not start, on main either: its control looks for a line
  (`let g = vec2f(-8.0, 8.0);`) that `oilDyeCarry` no longer has.
- **38h-16cy-8** (S, open): `macturns`' line "a turn ends at its limit" went red once in CI on a change that does
  not touch the lock (L1 S1 L2 S2 S3 S4). The made-up turn is 3.4 s and its first short job holds 1.8, read up
  to a second older because a lock's start is in whole seconds, so 0.6 s is left for the machine. Holding that
  job 0.7 s longer printed the same order in 1 of 3 runs; as written it passed 5 of 5 here, two of them with
  every core busy. A longer turn, with the short jobs longer to match, would not depend on the machine's speed.

## Notes

- **38h-16cq**: may share this cause; look at it again on a build with this in.
- **59-37e** (`bottle.ts`): the guess that the history read at a fixed cell is what limits a long step was
  tried on Classic and moving it with the edge made it worse.
- **53-16s**, **47p-7c-2w-d-3h**: Classic's own runaway at 1024², left open by both, was this.

Phones run the same solver on smaller grids: the same change, no control of its own to add.
