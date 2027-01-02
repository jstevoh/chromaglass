# 9aa: the magnet stops making ferrofluid, and the six red ferrofluid checks traced

Ships: 9aa-11

Six ferrofluid checks had been red on the Mac since the first whole sweep of 2026-12-27. They were
filed as one group, so the first question was whether they had one cause. They do not: one is a
fault in the solver, one is a fault in how a check finds its pool, and the other four read
ferrofluid that no longer leaks, against bars set while it did.

**The solver's fault (`npm run ferropour`, 9aa-11).** A ring poured over the magnet gained 0.5% of
its ferrofluid in its first seconds: 11836.4 cells' worth to 11896.1 on Metal, against 0.1% allowed.
The flux-limited carry (9aa-2) keeps an edge sharp and leaves a cell beside it two to four
hundredths below empty, which its neighbour balances. The magnet's standing film read such a cell
as thinner than the film it keeps on the glass, filled it up to that, and had nobody to take the
filling from in the corners of its square patch. So every moving edge near a magnet made a little
ferrofluid. The film now takes only what a cell really holds and hands the dip back untouched
(`filmGather`, `filmScatter` in `src/gpu/wgsl/standing.ts`).

| ring pour, 256² | before | after |
|---|---|---|
| ferrofluid after 45 steps (lab) | +0.517% | 0.000% |
| ferrofluid after 240 steps | 11836.4 → 11896.1 (Metal) | 11836.4 → 11836.4 (lab) |
| ferropour's red lines | 3 | 1 (the control below) |

**The check's fault (`npm run ferrolook`).** The dark pool was found as the centre of everything
dark. Since real absorption (38j) the check's second, thinner pour is rightly black too, so the
centre fell between the two bodies. It now takes the largest dark body, prints the size of the next,
and refuses if they are close in size. 8 of 10 lines to 10 of 10, with no bar or input moved.

**Traced, not moved.** Every bar below was set while the ferrofluid leaked a thin film past its own
edge. Whether each moves is the owner's call.

- `ferropress`, line 3 (0.041 of a full cell, bar 0.03): first red at the haze fix (9aa, 160e4552).
  In the lab: 0.011 on 2026-12-23 and on the commit before it, 0.058 on the commit before the
  sharper carry, 0.041 now. The pressed pool comes back to the size of the one never pressed
  (its half-full circle at 6.49 rings against 6.45, 0.6% out) and holds the same volume; its
  rim is steeper. The glass pressed it full, and a full cell stays full when the glass lifts.
  Before, the leak blurred both pools to one soft profile and hid that.
- `ferrodye`, lines 1 and 3 (49% of the dye left, bar 30%; 89%, bar 90%): the water column over a
  drop (29b, 3893715a) is real, and dye in the water above low ferrofluid stays where it is.
- `ferropour`'s "worked through the whole plate": its control, the old ring pour, now reads 72% to
  77% of the tiles against a bar of 70%. The scatter it is compared with reads 100%.

- `standing`, line 4 (peak 1.24 after the field is turned down, bar 1.2) and `fingers`, line 3 (gaps
  lit 13%, bar 33%): the same on Metal with the fix as on main, so the fix is not their cause. Still
  being traced: `docs/plan/needs/9aa-11-ferro-reds-left.md`.

**On Metal with the fix** (an M4, 2027-01-02): domes 4/4, spikes 7/7, ferrohold 5/5, ferrorest 6/6,
maze 4/4, so nothing that stands, rests or is dragged got worse. ferropour 15/16 (11836.4 → 11836.4),
ferropress 6/7, standing 4/5, fingers 6/7: one line each, the ones above.

## Found

- **9aa-11** (M): the magnet's standing film filled cells the carry had left just below empty and so
  made ferrofluid, 0.5% of a ring pour in its first seconds. Shipped with this entry.
- **9aa-12** (M, open): the ferrofluid's carry leaves cells two to four hundredths below empty beside
  a moving edge. The sum is exact, so nothing is lost, but every reader of the share has to know it
  (the standing film did not: 9aa-11). The cure is a limit on what a cell may give up in one step.
- **19ak-30r** (S, open): `engineside` line 2 goes red now and then: a 300 ms wait read 299 ms on
  this entry's own pull request. Node may fire a timer just before `Date.now()` has counted it
  out, and the line asks for 300 or more. The cure is in the wait (`scripts/engineside.mjs`): when
  the timer fires, look at the clock and wait out the last millisecond. The limit stays.

## Notes

- **38j**: the edge check's half of `docs/plan/needs/38j-ferro-checks.md` is done.
