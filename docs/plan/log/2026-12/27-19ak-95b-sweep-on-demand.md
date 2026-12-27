# 19ak-95b: the full sweep runs when it is asked for
Ships: 19ak-95b

The owner, 2026-12-26, wants the repository private soon and with no bill, and a private
repository's hours on GitHub's machines are counted. The full sweep was about thirteen of them a
night, and every nightly run that measured was red, mostly on checks already known to be red.

**What stopped, and where it is caught instead**

| No longer runs | Caught instead |
|---|---|
| The full sweep every night (the cron, and the first merge after 07:00 UTC) | The sweep the release train starts at its cut, about twice a week, or one started by hand |
| The Mac shards every night | A sweep started with `mac` ticked |

**The check.** `npm run sweepdue` used to hold the nightly start; it now holds the opposite: that
`sweep.yml` answers to a hand run and nothing else, that no workflow or script here starts it, and
that a hand run reaches `checks.yml` and is not cancelled by a second. 16 of 16, thirteen of them
controls with the old lines put back.

**What it costs, plainly.** A red in a lab or browser check that a wide merge reached is found at
the next release's cut, up to about four days later, because `Main checks` leaves those to the
sweep, and `npm run culprit` then has more merges to walk. After a busy evening whose last merges
are fewer than five, a `Main checks` run by hand reads them.

## Found
- **19ak-95c** (S, open): nothing starts the Mac shards by itself now, and the release train leaves
  `mac` unticked at its midday cut because the MacBook Pro is in use then. Once the third Mac or a
  quiet evening can take them, start one sweep a week with `mac` ticked, or have the train start the
  shards the evening before a cut.

## Notes
- **50h-10**: there is no nightly run to read any more. The reading it waits for is the next sweep
  started with `mac` ticked (`docs/plan/needs/50h-10-nightly-shards-mbp.md`, reworded).
- **50h-4b**: `HOME_PARTS` still works, on the sweeps that are started by hand.
- **19ak-70b**: its nightly start is gone; the workflow, the culprit job and the train's use stay.
