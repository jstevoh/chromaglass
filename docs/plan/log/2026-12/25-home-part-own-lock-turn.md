# A Measure part on the owner's Mac no longer waits on its own turn of the lock

Ships: 50h-4g

**The first real run of a Measure part on the owner's Air went red with nothing measured, because the
busy gate read the part's own lock as someone else's film.** The switch of 50h-4b was turned on for
`sound2` on the Air and a sweep was started by hand on main (2026-12-25). What the run proved: the probe
gave `sound2` to the Air's runner, the calendar step agreed, `actions/setup-node` and `npm ci` (3 s) work
on the self-hosted Mac, and the part waited 38 minutes in the Mac's lock behind six other jobs without
disturbing one. Then it took the lock as `measure-sound2`, and the shard's first step
(`scripts/macbusy.sh`) printed `film.lock held (0s): measure-sound2`, waited two minutes on itself and
stopped: "0 of 0 checks green on sound2 in 0 s".

- *Why.* `macbusy.sh` asks `maclock status` whether a live film holds the Mac, and a part that runs
  inside `maclock run` is, to that question, a film. The trials before the merge ran the part's checks
  by hand under the lock but not through `checks.mjs --ci`, which is what makes the gate look, so none
  of them met it.
- *The fix.* `maclock` already tells what it starts whose turn it is (`CG_FILM_LOCK_HELD`, the holder's
  pid, its nesting rule). The gate now leaves out a lock held by that pid, at the first look and before
  each check. It compares the pid and not the label, so a film of the same name, or any lock held by
  another pid, is waited on as before.
- *The check.* `scripts/macbusy.sh --selftest` (in `npm run macguard`) gains three cases, with the real
  `maclock run` starting the shard and not a variable set by hand: a shard inside its own turn does not
  wait on itself, nor before a check, and a lock held by a pid other than the turn's own is still busy.
  Without the fix the first two are red (18 passed, 3 failed on the Air, the third red being that
  machine's own busy list, another job's test browser); with it, 21 passed, 0 failed once that browser
  had gone. The one review pass of the cases found two things, both taken: the real `maclock run` in
  the selftest would have pruned the owner's real scratch folder (now `CG_DISK_PRUNE=0`, as maclock's
  own selftest sets), and exit 0 alone would also be the answer if no lock had been written where the
  gate reads, so the shard first finds its own pid in the made-up lock and says 97 if it is not there.
- *The switch* was turned off again (`HOME_PARTS` is `{}`) the minute the red was read, and goes back on
  for one run once this is on main.

## Found

- **50h-4g** (S, shipped here): *A Measure part on the owner's Mac waited on its own turn of the lock.*
  The busy gate counted the turn the part itself held as a film and stopped the part. One run lost,
  nothing measured.
- **50h-4h** (S, open): *How long a home part waits on other GPU work inside its turn.* Its two-minute
  wait on other GPU work is short beside the 38 minutes it waited for its turn. Inside its turn nothing that takes the lock can draw, so what is left is work that does
  not take it (a browser by hand). Whether that should send the part back to GitHub's the same night,
  and not only to the next sweep, is not decided.

## Notes

- **50h-4b**: its proof run is this entry's. Routing, the calendar step, Node and the install are proven by
  a real run; a green, timed part on the Air is still owed and follows this merge.
- **50h-4c**: the container trial's numbers are in `docs/plan/needs/50h-4c-linux-container-on-the-macs.md`:
  three checks that draw passed in a Linux container on the Air (28 of 28 lines) but 4 to 11 times
  slower than on GitHub's.
