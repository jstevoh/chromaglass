# 50h-9d, 50h-9e: main's checks finish instead of being cancelled, and a shard waits out a film

Ships: 50h-9d, 50h-9e

In the 24 hours to 2026-12-17, main had 40 deploy runs: 28 cancelled, 8 failed, none green.
About 47% of GitHub's job-minutes went to jobs that were cancelled later, and the owner's Mac
spent 933 job-minutes without one green shard. There were two causes.

- **50h-9d.** `deploy.yml`'s `checks` job had `cancel-in-progress: true` in `main-checks-<ref>`.
  Merges landed every 8 to 30 minutes against a suite of 55 to 60, so almost no suite finished,
  and `npm run culprit` had no green to walk back to. The group now lets a running suite finish.
  GitHub keeps only the newest run waiting behind it and cancels older pending ones. The deploy
  job has its own group and needs only `verified`, so a merge is still live in minutes.
  - `scripts/macrunner.mjs`: the probe's rule that "busy with an older deploy counts as free"
    still holds, because this run's shards can't start before the older suite ends. Its wording
    and messages are updated; the selftest passes 10 of 10.
  - `scripts/macwatch.mjs`: the watchdog had watched run 50132118321 for its whole 150 minutes.
    That run's checks were replaced before any shard existed. The watchdog now stops (`done`)
    when a `Checks` job is cancelled, every `Checks` job has finished, and none of its own
    shards is still pending. It also stops when no shard of its own has appeared within
    `NONE_MIN` (220) minutes, long enough to wait behind a whole older suite. Its job bound is
    raised from 150 to 300 minutes to hold that wait and the shards after it. The selftest
    passes 27/0, with five new cases.
  - `scripts/macdeploy.mjs`: a harness that already holds `film.lock` (`CG_FILM_LOCK_HELD`
    names a live pid) no longer waits on a deploy's mark when it relaunches its browser.
    Otherwise it and a shard waiting on its lock would hold each other until the film wait
    ran out. Selftest 26/0, four new cases.
- **50h-9e.** `scripts/macbusy.sh` failed a shard when a film held `film.lock` past its
  two-minute wait. The watchdog then re-ran the whole deploy on GitHub's Macs.
  - A film ends by itself, and maclock starts no new film while a deploy mark is up. So at its
    first look, macbusy now waits up to 15 minutes (`CG_MACBUSY_FILM_WAIT`) for a film to end,
    then gives the usual two minutes for anything else. A film still there after that wait
    fails the shard as before. This is a wait, never a skip.
  - `checks.yml` raises the step's bound from 4 to 19 minutes. On the owner's Mac the shard's
    bound is 42 minutes instead of 25.
  - The selftest passes 18/0. New cases: a film that ends in time passes; the same film with no
    film wait fails; a film that outlives the wait fails; `--again` doesn't wait.

The tools that read deploys don't need a change:
- `deploygate.sh` still reads attempt 1 with every job cancelled as a replaced run.
- `culprit.mjs` and `mainhold.mjs` skip cancelled runs, and now get finished suites to read.
- The foreman's fingerprints (`fingerprints.mjs`) read a red run's failed log, and now see every
  red run instead of losing most of them to cancels.

## Found
- **50h-9d** (S, shipped): main's checks finish instead of being cancelled by the next merge,
  and the watchdog stops on a run whose checks were replaced before any shard.
- **50h-9e** (S, shipped): the Mac shard's first look waits up to 15 minutes for a film under
  maclock, instead of failing the shard.

## Notes
- **50h-9**: the probe's "busy with the deploy this one replaces" now means busy with an older
  deploy whose suite finishes first (`docs/mac-runner.md`).
