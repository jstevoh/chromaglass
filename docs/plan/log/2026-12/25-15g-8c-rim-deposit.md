# 15g-8c: the old plate's CPU rim deposit is already gone

Ships: 15g-8c, 38h-16h

A plan-only entry, so neither item is briefed again. A thread was sent to remove the old
bubble rim deposit (Thin Gap off) and found nothing to remove: PR #2234 had deleted the CPU's
painter (`depositBubbleRims`, `src/lib/bubbleDye.ts`, `scripts/pops.mjs`) and left the colour to
the solver. 38h-16h asked that same deposit to stop skipping small pockets, so it goes with it.
The one line 15g-8c still owed after #2234, the drifting bubble's total, was built by 38h-16w
(#2258).

## Notes
- **15g-8c**: read on main at 5fa758d, `npm run bubbleair -- --owed=species,maze,donor,press,refill`,
  all 24 lines pass. With Thin Gap off the plate's colour moves +0.054% under a bubble put down
  whole, +0.014% under a drifting one and +0.053% through a pop (bar 0.1%), the popped hole fills
  back to 0.980 (bar 0.5), and no `depositBubbleRims` is left in src/. `airExclude`, which the
  item's first wording asked to go, stays on purpose: since 38h-16f it keeps the colour.
- **38h-16y**: two entries of 2026-12-25 took this id. The one about the old plate's ring
  deposit reading the mirror half a cell off (filed in `25-38h-16e-pocket-air-volume.md`, "goes
  with 15g-8c") is closed by #2234 too, both of its faults having been in the deleted code. The
  one about the half-float dye path (filed in `25-bubble-level.md`) is a different item and stays
  open, which is why the id is not in the `Ships:` line.
- **15g-8g**: it keeps the app's press on the old plate "until its own air carries the colour
  (15g-8c)". That holds for a bubble put down, drifting or popped (the readings above), not yet
  for one that grows (38h-16ag, open). The item itself is unchanged and open.
