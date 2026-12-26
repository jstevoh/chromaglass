# 38h-16ax: a merging and a popping bubble move the liquid by their own physics

Ships: 38h-16ax, 38h-16ay

Asked for by the owner ("Let's work on bubbles a lot of possible now. They have the most
distance to go."). Then, on the films of drifting and rafting bubbles, the owner's verdict was
"Bubbles still suck. They're too distracting." So the new dial, **Bubble Wobble**, rests at 0:
nothing here adds a sudden motion to today's looks, and at 0 a merge and a pop are calmer than
they were.

**What was wrong.** Two bubbles that joined were swapped for one round one in a single step.
The merged bubble did carry a stretch, and it was uploaded, but nothing on the GPU read it: the
air field stamped a disc. A popped bubble went off the list in the step it popped, so its hole
filled in one step at whatever speed the step's length made, and the plate was still the next.

**A merge** (`src/lib/bubbleRing.ts`). The outline of the merged bubble is a damped capillary
oscillator, the n = 2 mode of a hole in a liquid layer: k·s̈ + B·ṡ + W·s = 0 with
W = 6σ/ρR³ and B = 12μ/ρb² + 24μ/ρR², solved exactly each step. With k at 0 it is the creeping
law that was there before (Paterson 1981). The air field now holds the bubble as the ellipse it
is, so the air-rate source that was already in the solve makes the four-lobed flow. No
velocity is added.

**A pop** (`src/lib/bubbleClose.ts`). The surface the bubble had, 2σ/b + σ/R, pulls the hole
shut against the gap's drag and the liquid's mass (Rayleigh and Plesset's law in two
dimensions). The hole shrinks over several steps. The liquid still coming when it shuts stands
up over the spot, falls back under its weight and pushes out again; that pile is laid as gap
through the sheet's own channel. The old inward kick (15g-17) stays gone.

**The dial** is k, how much of its own weight the liquid is felt to have: 0 none, the middle
nature, the top sixteen times nature. It is in the Look settings, on the phone's sheet, on the
desks, on MIDI and in patches.

What `npm run bubblewobble` measures (the app's own bubble hand-off on the real solver, 11 lines,
a merged pair lying 30° off the grid):

| what | measured | before, or the control |
| --- | --- | --- |
| a bubble held still | 0.018 mm/s | |
| a merge at nature, liquid carried in the eight steps after the join | 0.47 mm | 0.089 mm with the stretch not stamped |
| the fastest flow at that merge | 11.7 mm/s | 33.2 mm/s |
| a merge at the top of the dial | the stretch swings past round, to −0.17, and the flow turns, 1.9 mm/s | at nature it never turns |
| a merge at the default, fastest at the bubble's rim | 61.0 mm/s | 85.5 mm/s |
| a pop at the default | all of its 0.68 mm is inward, nothing comes back | |
| a pop at nature | in at 22.1 mm/s, back out at 4.7 mm/s | 0 back out without the pile |
| a pop at the top against nature | heaves at step 22, 0.59 mm back out | step 5, 0.24 mm |

At nature a merge moves the liquid about as far as the old single jolt did, but over eight steps
in place of one. Only past nature does it ring and carry farther. In syrup nothing rings,
whatever the dial.

Two checks held the old law for how fast a bubble rounds, and the owner chose to move both to
the fuller physics, bars unchanged: `bubblephysics` block 8 and `bubbleliquid`'s "shape" line.
The old law leaves out the viscosity of the stretching itself, so it is late by a tenth
(syrup 8.745 s by the old law, 7.834 s by the new).

What is ours and not a published law, said in the modules too: k as a dial; the pile's shape,
(1 − r²/F²)², with a footprint no smaller than 2.5 cells; and the pop's flow reaching out to the
dish's edge as if the bubble were in the middle.

The clock glass's and rhythm sheet's steps moved, unchanged, from `fluidSimulation.ts` to
`src/sim/gapLays.ts`, to keep that file under its size.

## Found

- **38h-16ax** (M, shipped here): **a merged bubble rounds as a ringing outline and moves the
  liquid.** Bubble Wobble, off by default.
- **38h-16ay** (M, shipped here): **a popped bubble shuts over several steps and its liquid
  heaves.** The same dial.
- **38h-16az** (M, open): **the cover glass over a pop is a stiff floating body, not a skin.** The pile
  lifts the glass only just over itself, as a free surface would. The clock glass on a real dish
  would lift and tilt whole, so the heave would be lower and wider. Needs the glass as a body
  with a weight.
- **38h-16ba** (S, open): **a stretched bubble is still a disc to its neighbours and to the Physical
  light.** Finding touching pairs and shared walls (`src/lib/bubbles.ts`), and `airThickness` in
  `src/gpu/wgsl/plateSurface.ts`, use the round radius.
- **38h-16bb** (S, open): **a merge leaves only an ellipse.** Two joining bubbles also carry a
  waist (the n = 4 mode), which rounds about ten times faster by the same law and is left out.
- **38h-16bc** (S, open): **a bubble let go at the open rim has no weight in its liquid.** It keeps
  the creeping vent law; only a bubble a drop landed on closes with inertia.
