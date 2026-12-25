# Checks for a kick's bubbles, the plate's spin and two presses

Ships: none

`npm run musichands -- --owed=air,spin,press` measures three things the sound does to a plate that no
cord carries, or that two cords cannot both do. The frame's own steps (`makeStepMusic`, `makeStepDish`,
`makeHouse`) and a real `FluidSimulation` run in node, about 36 s, and what reaches the plate is counted.

| on main today | reads |
|---|---|
| 38x-1: every cord pulled, a loud band | still blows 60 bubbles |
| 38x-1: looks whose air is on a cord | 0 of 68 |
| 38x-2: every cord pulled, a loud band | turns the plate at 0.0212 / -0.0503 rad/s; the motor alone turns it at 0.0306 / -0.0306 |
| 38x-3: two Press cords in two places | the deeper presses at 1.00 of its own depth, the other at 0.00 |

15 lines are owed and print ` owed ` while the cord is not there at all. Without `--owed` all 15 FAIL and
the run exits 1. The plain lines hold today's bubble count, motor rate and single press.

**It can pass.** A trial build of all three (not in this PR) passes 27 of 27: half a cord's depth blows 0.42
of the air and turns the plate by 0.50 of the band's share, moved to the snare the air blows 67 bubbles
there and 0 on the kick, and two presses each reach 1.00 of their own depth.

**It can fail.** Three wrong builds each FAIL by name, 24 of 27: a cord laid beside the old kick path
(60 bubbles with it pulled), no step for looks saved before it (0 bubbles on a saved look, 0 of 36 of
Lucky's), and every palm pushed to the deepest one's depth (1.00 and 2.50 of its own).

## Found

- A cord aimed at a band's areas in turn (38x-4) has no check yet.

## Notes

- 38x-1: four looks write their bloom cord by hand (`presetsOwner.ts` three times, `presetsSoap.ts` once),
  so a cord laid only by `musicCordsFor` reaches 64 of the 68. A hit can only be read in `stepMusic`, which
  has the patch bay, so the air is read there and handed to `stepDish`.
- 38x-1: `npm run toolrate` reads two lines of `stepDish.ts` and `stepMusic.ts` as text, and moving the air
  moves them.
- 38x-2: scale only the speed by the cord's depth and take the band's direction whole; scaling both turns
  the plate the wrong way at half depth. Halfway through a Go the cord carries `readingFade`.
- 38x-3: `AreaHands` already keeps every spot and hands on only the deepest; the solver's `pressBass`
  holds one palm.
