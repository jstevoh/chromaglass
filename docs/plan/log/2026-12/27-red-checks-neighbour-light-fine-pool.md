# Red checks for a neighbour's light on a bubble, and for a shallow pool on a fine grid

Ships: none

Six items had no check to build against. Each now has one that is red on main for the item's own reason, was green with a
fix tried in a copy and taken back, and was run on wrong fixes as well. No app file changes here.

| item | command | today | with the trial fix |
|---|---|---|---|
| 38h-16p-2, 38h-16p-3 | `npm run neighbourlight -- --owed=cone,ball` | 6 held, 5 lines owed | all 11 lines pass |
| 47g-11, 47g-15, 47g-20 | `npm run finelayer -- --owed=pull,lag,kept` | 5 held, 3 lines owed | all 8 lines pass |
| 38h-16ba-2 (new, below) | `npm run bubblecrowd -- --owed=length` | 5 held, 1 line owed | all 6 lines pass |

What each one saw today. Under Dark Field's ring a neighbour's light lands 0.053 radians off the straight line, where the
ring's own rays land 0.108 off it, and a blue outer gel lands no further out than a red inner one. A ball of 0.4 or 0.5 of
half the gap sends a bubble nothing, where its rays give 0.14 and 0.19 of a full wall's light. On cells the size of the 512
grid's, a drop's front in a 1 mm pool has gone 0.74 of its way after a fifth of a second at the app's longest step (a
thirtieth of a second). On coarse cells the rim it raises is 1.21 times as tall as at a short step. The pool gains 3.9e-9 of
its water a step. Two bubbles that join
at the end of a stretched one start stretched by 0.53, where the length of the two of them is 0.69.

## Found
- **38h-16ba-2** (S, Antigravity; open; check written, `npm run bubblecrowd -- --owed=length`): two bubbles that join start as
  long as their round radii reached, not their ellipses (`stepBubbleMerges` in `src/lib/bubbleStep.ts`), so a pair met at a
  stretched one's end starts too short. Use the reach the contact test has already worked out: working it out a second time
  moves `npm run eargc` line 46j-4c from 1.00 to 1.12 times its bytes a merge.
- **38h-16ba-3** (S; open; no check yet): the second half of 38h-16ba. The Physical light still reads a stretched bubble as a
  circle (`airThickness` in `src/gpu/wgsl/plateSurface.ts`), while the push and the join now read the ellipse.

## Notes
- **47g-11**: raising how far a face may move in one sub-step is the wrong way out: at 0.9 in place of 0.24 the pool bursts into
  a checkerboard, and the check says so.
- **47g-15**: the item waited for a rim that rings. It does not ring; it stands a fifth too tall, for the reason the item
  gives (the head is worked out once a step). Working it out four times a step brings that to 1.06.
- **47g-20**: it is rounding. With every face's flow and every depth rounded to one step of 2^-20, so that no sum is
  rounded again, the water stands still to the last digit. Scaling the pool back to its total is not a mend.
- **38h-16p-3**: finding a small ball by its name in the field, or by any air at all in place of 0.4, both give it its light.
- **38h-16p-2**: the outer zone's light is dimmer on the straight line than beside it, so widening the bulb's arc fails.
- **38q-2b**: no check written. Worked out from `npm run stillcloseup` line 5g and not measured: liquid that fills the 2 mm gap
  would blur by about 0.3 of a level of 255 at f/1.4 and 6x, too little to hold a build to.
- **38h-16y**: no check written. The old ring deposit it names is gone from main.
- **47g-6c**: no check written. It needs the drop's own volume (47g-17) first.
- **47z-6a**: no check written. It needs the thin film field (28k-2a) first.
