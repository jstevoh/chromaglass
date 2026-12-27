# 53-16r: poured oil stays whole at thirty steps a second, so the carry stops asking for forty passes

Ships: 53-16r, 53-16a

**What was open.** The kernel timer (52-13a-8) read Oil and Water with music at 86 carry passes a step on 512²,
7 steps a second, and put it down to the oil's surface tension overshooting. Separately, 53-16r had a fix for
drops breaking up at thirty steps a second in a draft that had fallen behind main and no longer merged.

**What it was.** They are one fault. The look's music cords pour oil. With oil on the plate a small laptop
cannot hold sixty steps a second, so the governor drops it to thirty. The oil's tension is taken with a
semi-implicit step, calm only while the worst edge wave's g·(3λΔt + 2) is under 4, and every step is spread at
sixty's width (`capPaceOf`), which leaves a thirty's worst wave at 5.2 to 5.6. So at thirty each step overshot,
the poured oil broke into a mist of cells holding a few percent oil, and tension on that mist made fast faces
all over the plate. The carry takes as many passes as the fastest face needs, so the step got slower still.
At sixty the same pours stay whole.

Read on a Metal laptop with the page's own debug hooks, 512², the harness's music, thirty seconds a run:

| Oil and Water | carry passes, median | fastest face, cells a step | plate in mist (2 to 20% oil) | plate in whole oil (over 90%) |
|---|---|---|---|---|
| as it runs (falls to thirty), 5 runs | 42 to 49 | 16.5 to 18.7 | 7.8 to 15.3% | 0.3 to 1.4% |
| held at sixty | 9 | 3.8 | 1.05% | 2.5% |
| held at sixty, Oil Tension 0 | 6 | 3.0 | 0.81% | 3.6% |
| the old draft's tree, falls to thirty, 2 runs | not counted there | 9.7, 8.0 | 0.30%, 0.45% | 0.95%, 0.91% |

Not the cause, each put out alone with the pours kept: bubbles, the melody's drops, the press, the air, the
kick's bloom, the stream and swell, vorticity confinement, fingering, the bass cord on Oil Tension, and the
change that makes an edge's pull ignore the edge across a thin oil wall. With no pour cords there is no oil on
the plate at all, so a run with the cords emptied measures water.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`, `capStepShare`, `stepGain`).** The draft's fix, brought onto
main as it is now (four Gaussians, the deepest glass's width, Film Stick). Each edge cell answers a step by the
share of it the step can hold: 1, or 3 over its law's worst wave at the spread it is laid with. Where the pull
settles is the same whatever the share, so a drop at rest is what it was; a stiff edge gets there over a few
steps and not one. At sixty and faster the share is 1 and the step is the one it was, to the bit. The pass had
no argument left for it (Film Stick took the last), so both laws' shares ride in the one that said "there is a
step before this one".

This is numerics, not a shortcut on the physics: it is the damping an implicit step would give those waves,
taken a cell at a time and not solved along the edge (53-16u is the solve).

**The checks.** `npm run capbound` 11 to 11d (19 of 19): with the share no wave of a whole edge's or a slowed
one's is over the limit at 5 to 120 steps a second, S 0.5 to the stiffest dial (54 steps, the most 3.019), a
whole step at sixty and faster, and the old whole step at thirty (5.18 to 5.61) as the control.
`npm run dropsalive -- --thirty` is the Mac line the draft wrote. The controls of `droplaw`, `capwave` and
`filmrate` put the share out with what they each put out, since the share alone now holds an unspread edge.

## Found
- **53-16u** (M, open): the share is worked out from the worst wave any edge could carry, so at thirty a long
  gentle curve is slowed as much as a one-cell tooth. An implicit solve along the edge would slow each wave by
  its own amount. Worth it only if joining at thirty reads slower than at sixty (`joinpace`).
- **52-13a-16** (S, open): held at sixty with Oil Tension 0, Oil and Water's fastest carried face is three
  times what the thin solve gave it (2.96 cells a step carried, 0.97 solved, in water). Something laid after
  the solve sets the carry's pass count there; find which force it is before anything else is sped up.
- **52-13a-17** (S, open): a step's cost is not in line with its carry passes once oil is on the plate (2
  passes hold sixty steps a second, 5 hold 15, 10 hold 11). Read the kernel timer with oil poured and tension
  off to see what else the oil costs.
- **52-13a-18** (M, open): even whole, poured oil keeps this laptop from sixty at 512² (9 passes, 11.5 steps a
  second held at sixty). The governor's fall to thirty is what exposed the fault; with the share in, read
  whether thirty now holds real time.

## Notes
- **53-16r**: this entry's PR carries the draft's change on today's main; the draft itself is left for its
  thread to close.
- **52-13a-8**: its "86 passes" for Oil and Water is this fault, not a new one.
