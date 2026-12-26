# A check for what lights a bubble's ring: the dye's colour, what lies past it, its neighbours

Ships: none

`npm run guidelight -- --owed=albedo,trace,menisci` draws a bubble on the lab's plate, reads the light in the
dark band of its ring (where the meniscus sends the lamp away and only the layer's own light is left), and
holds it against that light worked out in the check. About 3 minutes on software WebGPU.

| on main today | the ring reads | it should read |
|---|---|---|
| 38h-16o: clear water past the dye beside it | 1.00 times a level dye's light | 0.63 |
| 38h-16o: a dark pool there | 1.00 | 1.81 |
| 38h-16o: a pool on the right only | right 1.01 times left | about 1.8 |
| 38h-16p: six bubbles round it, clear water | 0.0 of 255 | 22.8 by rays followed through the walls |
| 38h-16p: one bubble beside it | 0.0 | 10.5 |
| 38h-16n: magenta, the green it passes | 0.90 times a carbon black's | over 1.5 |

These six lines print ` owed ` while the thing is not
there at all, which is read from the picture. The plain lines hold what is right today: a level grey dye
gives the ring 0.94 of its law's light, a pool nine gaps off changes nothing, a bubble alone in clear water
is dark, the plate between bubbles stays lit (250 of 255 or more) with only the neighbours' own rims dark,
and magenta sends the ring no more of the red and blue it absorbs than carbon would (0.70).

**It can pass.** A trial build of all three (not in this PR) passes 15 of 15: 0.60, 1.84, right 1.87 times
left, 20.8 for six bubbles and 9.2 for one, magenta's green 2.01 and its red and blue 0.38.

**It can fail.** Two builds with several faults each, every fault caught by name:

| wrong build | what gives it away |
|---|---|
| every colour's albedo three times higher, and each bubble's own wall glowing with no neighbour | together: grey dye 6.13 times its law's light, magenta's red 3.44 (the albedo by itself would give about 3) |
| the same glow | a bubble alone reads 9.7; one gives as much as six |
| both sides of the bubble averaged round the ring | right 1.08 times left |
| the trace looks twice as far | the far pool reads 1.24; clear water 0.41 |
| the neighbours' walls twelve times too bright | 9.70 times the rays' light; the neighbours' rims 65.9 where under 60 is asked |
| the green's albedo past what a dye can scatter | 0.00 times a carbon black's |

It reads the same on main with the open ring light work (38h-16q, r, s) merged in.

## Notes

- **38h-16n**: only the pigment half is asked for: about 0.26 or more in the green a magenta passes. The plate knows three absorbances a cell and not which
  ink made them, so a dissolved dye's low scatter and a fluorescent dye's moved light wait for 53-19b.
  No new setting should be added for them before that.
- **38h-16p**: an oil drop's edge against water turns a lamp ray at most about 50 degrees, and 48.6 are
  needed to stay in the layer, so drop edges feed the ring next to nothing. The neighbours' walls are what
  matters.
- **38h-16p**: `Air.setBubbles` in `src/gpu/air.ts` finds touching pairs on the CPU already; near ones are
  the same loop.
- **52-8d** has no check on purpose: it was built and measured (log entry `25-52-8c-back-plate-caustics.md`)
  and is parked.
