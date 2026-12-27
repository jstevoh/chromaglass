# The Macs are no longer kept for the late-December rehearsal

Ships: none

The owner set the rehearsals aside until about January 10 (2026-12-26). The plan runs' copy of the
hold calendar was cleared that day; the repository's copy, `scripts/maclanes.json`, which is the one
the sweep reads, still kept the second Mac for December 28, 29 and 30 and the first for the 26th.

It mattered from the same afternoon: the drawing checks were switched on for the second Mac
(50h-25), and a check leaves GitHub's machines only after two full sweeps running are green in both
places. With the old dates the sweeps of the 28th to the 30th would have run on Linux alone, so the
second answer could have come on the 31st at the soonest.

Measured with `node scripts/maclanes.mjs --lanes <the plan runs' copy>`: two differences before
(one a Mac), none after.

## Notes

- **50h-13** the two copies drifted within a day of the first change made to only one of them.
