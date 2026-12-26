# 38h-22: a crowd of bubbles no longer jolts the plate, and no longer crushes itself

Ships: 38h-22

The before and after film of bubbles drifting and rafting (38h-20) was made on the MacBook
Pro: Classic, seed 7, a 512 grid, the level curved dish, 40 seconds a take, 35 and 128
bubbles, both dials at 0, 0.5 and 0.8. With 35 bubbles it moved as the law says: half of them
ended within 5.0, 6.9 and 8.6% of the dish from where they started, and 6, 69 and 89% ended
touching another. The owner's verdict on the whole film was that bubbles are too distracting,
which 33q-6 answers with fewer and smaller ones. With 128 bubbles the film showed two faults,
and both are fixed here.

**The jolt, with both dials at 0, so in today's looks.** At 35.5 seconds every bubble jumped
about 2 cells outward within a tenth of a second and left white gaps. The dye moved one frame
before the bubbles did, so the liquid had pushed them. A bubble's air is a source of flow
only where it changed since the last step, and that is read from two textures, this step's air
and the last step's. When the plate moves to another grid, which the quality governor does in
the middle of a show, both start empty. So the first step on the new grid read every standing
bubble as put down that instant, and pushed out the liquid of all 128 at once. That the
governor moved the grid at that second is inferred (the film's log does not hold the grid);
the shove itself is measured. Now the carry says whether air was standing (`FieldCarry.airStood`),
and the first step lays the standing crowd into both textures.

| 128 grid to 192, 6.6% of the plate under air | before | after |
| --- | --- | --- |
| outward flow on the first step, cells/s | 8.35 | 0.00 |
| the dye's mean distance from the middle | +2.8% | 0.0% |
| a crowd really put down on that step (control) | 8.08 | 8.08 |

Check: `npm run bubblemove` (lab48, 8 lines).

**The crushed raft, with Bubble Raft up.** At 0.8 nearly all 128 joined one raft whose middle
was pressed flat, shook, and washed the colour out. The contacts were settled by ten passes
started from nothing each step, and an overlap once made was never given back. A
push has to cross a raft of 110 bubbles from rim to middle, about six bubbles each way, and
ten passes stop short, so the pull won a little every step. Now the passes start from the last
step's pushes, there are up to 40 of them, over-relaxed by 1.4, stopping early once settled,
and any overlap left is moved apart in full.

| 128 bubbles, 512 grid, 40 s, Raft 0.8 | before | after |
| --- | --- | --- |
| pairs overlapping at the end | 180 | 0 |
| deepest overlap, cells | 4.11 | 0.01 |
| time for a step, ms (cloud CPU) | 0.47 | 0.81 |

Check: two crowd lines in `npm run bubbledrift` (both at Raft 0.8: one crowd left
alone, one stirred).
With the dials at 0 this code does not run, so no look changes.

## Found

- **38h-22** A crowd of 128 bubbles must neither jolt when the solver changes its grid nor crush
  itself under Bubble Raft (`npm run bubblemove`, `npm run bubbledrift` 9c).
- **38h-22b** At Bubble Raft 1 (about 32 times nature) up to two pairs of 128 still overlap
  for a moment by as much as 0.12 cells. Two hundred passes do little better, so this is the
  step's length, not the number of passes.
- **38h-22c** An undo or a restored snapshot brings back `airCover`, but whether it brings back
  the last step's air texture is not checked. If it does not, the same shove follows an undo.
- **38h-22d** The film's log should hold the solver's grid, so that a move of it can be read
  from a film rather than inferred.

## Notes

- **38h-20**: filmed and judged, as above; its needs file is deleted.
- **38h-20**: fewer bubbles hide the crushing but not the jolt, which scales with the air standing.
