# 38h-16cy: the oil's edges keep their tension at 1024², so Classic no longer breaks into noise

Ships: 38h-16cy

**What was wrong.** On the 1024² grid the plate turned to black and white noise within seconds. It
needs no music, no bubbles and nothing laid on it. The Mac app, a local build and a desktop browser
with a Pro licence may pick 1024² by themselves on a screen up to 1920x1200 with speed to spare; the
hosted site stops at 512². On the show Mac at 1080p the app settled on 512² and no noise showed live.
Since 38h-16al (ae7d16ae) Lava Pop's own dish is flatter (Plate Shape 0.2), which hides most of it:
seen frame by frame at 1024² that look now only grows toothed edges. The same look on the default
dish (0.5) still broke.

**The cause, two parts.** The oil's surface tension is held stable by spreading its pull along the edge.

1. The spread's width was worked out for the plate's mean gap. The dish is a dome, 1.5 times as deep in
   the middle, and an edge there pulls 2.25 times as hard: its worst wave stood at 6.1 against the
   step's own bound of 4. (4.1 at Plate Shape 0.2.)
2. The spread was one Gaussian, 6.9 cells wide at 1024². That gives a wave a few cells long no pull at
   all (8e-24 of what it lacks, a step), so a tooth, once made, stayed.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`, `src/gpu/fluid/passes.ts`).** The width is the deepest
glass's (`capDeepOf`). A whole edge's spread is four Gaussians, each 1.9 times narrower than the last
with a share as its width cubed, so a wave of any length keeps some pull. And it is held at 2.5, not 3,
of the bound's 4 (`CAP_LIMIT_WHOLE`), because a real edge is curved and goes ten cells a step in the
first half second. Threads and beads keep their one Gaussian. The physics is the same law of tension;
only how the step carries it changed.

Classic at 1024²'s tension on the default dish, 36 steps at 60 a second (software WebGPU):

| | seed | before: steps at the ceiling, specks | after |
| --- | --- | --- | --- |
| 512² | 3 | 27, 2053 | 0, 68 |
| 512² | 7 | 26, 1268 | 0, 63 |
| 512² | 11 | 26, 2149 | 1, 116 |
| 256² (`npm run capdome`) | 7 | 26, 500 | 3, 377 |

Specks are cells a quarter or more off their four neighbours. On 256² they do not tell the two apart at
one moment, so `capdome` asks for the capped steps (10 at most) and the fastest face over the last twelve
steps (under 16 cells a step: 7.6 now, 19.2 before).

**Checks.** `npm run capdome` is new: Classic on the default dish at 1024²'s tension stays drops for 36
steps, and the step as it was fails it. `capbound` asks both laws at their own limits, and has two new
lines: no wave down to four cells is let go of (one Gaussian fails it), and the deepest glass is held
(the mean gap's width fails it). `capwave`'s control and `filmrate`'s note follow the new spread.

**Tried and dropped.** Weighing a source by the way its edge faces, so a thin wall's two edges do not
cancel: clean for 28 steps, noise over 64% of the plate at 12 s on a Mac film. The four Gaussians at the
mean gap's width: ran away (20 of 36 at the ceiling). The deep width with one Gaussian: held the step,
kept the teeth. Reading last step's σκ and pull where the edge came from, by the velocity, either way:
worse (256², 24 of 36 at the ceiling and 4074 specks one way, 11 of 22 the other). A limit of 2.25: no
better than 2.5.

## Found

- **38h-16cy** (M, shipped here): the plate turns to black and white noise on the 1024² grid within
  seconds, on every build since at least fbcbcc4.
- **38h-16cy-1** (S, open): only Classic was read at 1024², and no nightly check runs a look there.

## Notes

- **38h-16cq**: may share this cause; look at it again on a build with this in.
- **59-37e** (`bottle.ts`): the guess that the history read at a fixed cell is what limits a long step was
  tried on Classic and moving it with the edge made it worse.
- **53-16s**, **47p-7c-2w-d-3h**: Classic's own runaway at 1024², left open by both, was this.

Phones run the same solver on smaller grids: the same change, no control of its own to add.
