# 50h-21: short jobs take turns between long ones on the Macs

Ships: 50h-21

The line for each Mac's GPU was first come first served inside three classes. A two-minute
check waited behind every film in front of it, and a film waited behind every reading that
came after it, for as long as readings kept coming.

- **`maclock run --short`**: stopped at five minutes, and goes ahead of the long jobs that were
  there first. Short jobs get ten minutes between two long ones, one at a time, so a turn is
  over by at most one short job.
- **Nothing waits for ever**: a job that has waited four hours goes ahead of readings and films.
  Only a show job goes before it.
- **`maclock offer`** (or `offerTurn()`): a long job lets others in between two of its pieces and
  gets the Mac back next. Nothing is let in that the job did not offer, so a reading of speed or
  a film being shot is never interrupted.
- **`~/cg-scratch/film-holds.log`**: one line per hold and per wait, with the label, the seconds
  waited and held, and how it ended. Never the command or the folder; a home folder, an account
  name or an email address in a label is taken out.

Exclusion is as it was: the lock is still one file made with `wx`. Every copy of the script takes
the ticket with the smallest name as next, so a place in line is given by the date in a ticket's
name, and a waiter only ever renames its own. That is why a copy from before this rule can wait
in the same line.

Measured (`npm run macturns`, 47 checks in about 23 s, real processes on a temporary lock):
twenty-eight jobs, half of them run by the copy main had before this, about 42 pieces of work and
no overlap. On eight made-up runs of five days with more work than a Mac can do, 0 of 5,329 jobs
started past their limit (four hours, the work in line when they came, and its turns), where the
old order was late with 2,722, and the longest wait of a film went from 119.5 h to 31.6 h.
Twenty-one rules broken on purpose, one at a time, each turned the check red.

A review before the push found what the first version got wrong, each now with its own line: a
waiter that was signalled and lived on was told it had the lock; so was a job whose way back
from an offered turn failed; a show job that offered a turn could be kept out by a stream of
short ones (it now has nobody to let in); jobs past four hours went by an older copy's ticket
for ever; and a short job from a copy without `macturns.mjs` kept everyone else from the turn.

## Found
- **50h-21** (M, done): short jobs take turns between long ones in each Mac's line, nothing waits
  for ever, a long job can offer a turn, and every hold and wait is logged.
- **50h-22** (S, open): no harness offers a turn yet. The ones worth it are the long sets that
  shoot film after film (`npm run film`, the needs batches): one `offerTurn()` between films.
- **50h-23** (S, open): a long job that never offers still holds the Mac for its whole length, up
  to its `--timeout`. The log now says which ones do; read a week of it before cutting any up.

- **50h-24** (S, open): an old race in `clearStaleLock`, there before this and forced only by
  patching a system call: three waiters meet over a dead lock, one moves away the lock another has
  just taken, a third takes the gap, and two run at once. A few system calls wide. The dead lock's
  clearing should itself be a thing only one process can do.

## Notes
- **50h-10**: the scripts to copy to each Mac are now `maclock.mjs`, `macturns.mjs`,
  `macdeploy.mjs` and `filmturn.mjs` (the need's step 3 says so).
