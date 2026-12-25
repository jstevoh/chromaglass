# The Air's first green Measure part, and what the MacBook Pro still waits on

Ships: none

**`sound2` ran green on the owner's Air in a real sweep, in 10 min 13 s from start to finish, against a mean
of 11.1 minutes on GitHub's Linux.** It is the timed run that 50h-4g's entry said was still owed.

- *The run.* Sweep 51814396591 on main, started by hand, job `Measure · sound2`, 8:54:03 to 9:04:16 AM
  Pacific on 2026-12-25. The probe printed that the Air's runner was online with no hold in the next 3 h.
  The checks read "14 of 14 checks green on sound2 in 6 min 17 s", the same time as the trial by hand.
- *Where the other four minutes went.* About three and a half were the npm cache's first upload from that
  machine, after the checks had finished at 9:00:33. The job found no cache at its start; whether the next
  one finds this one, and so skips the upload, is not read yet.
- *The guide said the wrong window.* `docs/mac-runner.md` had a part standing down when a hold falls
  within fourteen hours. That is the five GPU shards' window; a part asks three (`SHARD_H`), which covers its
  90 minutes of waiting and 45 of running. The code was right and is unchanged. The guide's example also
  names `sound2` under both Macs without saying a part runs once, on the first that can take it.

## Notes

- **50h-4b**: proven on the Air by the run above. The MacBook Pro has not run a part: on 2026-12-25 its runner
  was reported offline and the Mac could not be reached, so the cause is not known. Its steps are in
  `docs/plan/needs/50h-4b-sound2-mbp.md`. No code is owed for its hold days: the calendar already
  holds it on 12-28, 12-29 and 12-30, and the selftest of `scripts/homeparts.mjs` (in `npm run macguard`) covers those dates.
- **50h-10**: the label and the hook that 50h-4b needs on the MacBook Pro are the same two steps this item
  already waits on, so one visit to that Mac does both.
