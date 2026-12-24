# 19ak-78: the nightly sweep is started by a merge, not only by the cron

Ships: 19ak-78

`sweep.yml` asks GitHub for 11:17 UTC, 3:17 AM Pacific in winter, so that a red is read before the
day's work starts. GitHub's cron is best effort: the first two scheduled sweeps started 17:57 UTC
(12-22) and 17:53 UTC (12-23), about 6 h 40 m late, and on 12-24 it had not started by 14:43, when
a plan run dispatched it by hand.

A push is not queued like a cron, so the first merge to main after 07:00 UTC (11 PM Pacific) now
starts the night's sweep: the last step of `deploy.yml`'s `verified` job runs
`scripts/sweepdue.mjs --dispatch`. The 11:17 cron stays for a night with no merge. 07:00 and not
11:17 because of when merges land: over the 400 deploy push runs in the ten days to 12-24, nine
days had a push between 07:00 and 11:17, eight from 08:00, seven from 09:00, and two hours after
11:17 are the quietest of the day. The other choices: a different cron minute is still a cron, and
a second cron is as late as the first. No new job and no new runner minute beyond that one step.

The sweep's first job asks the same script again, so the late cron, or a second merge racing the
first, stands down. A night's sweep counts when it is waiting, running, green, or red with checks
it measured; one cancelled, or one that died before any check ran, does not. A run by hand always
sweeps, and now waits in its own queue: in one shared queue the late cron could cancel a release
candidate's waiting hand run and then stand itself down.

Checks: `npm run sweepdue -- --selftest` (new, in the logic shard): the two late crons of 12-22 and
12-23 stand down behind a merge's sweep, two merges start one, a run that died leaves the night
open, the script's `$GITHUB_OUTPUT` line is read back from a real run, and the workflow wiring is
matched whole with comment lines stripped (seven planted faults each turn it red). `npm run quick`
7 of 7. The live dispatch is not reachable before the merge.

## Found
- **19ak-78** (S, shipped here): GitHub starts the nightly sweep's cron hours late.
