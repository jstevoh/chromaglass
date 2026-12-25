# The Mac shards run once a night on the MacBook Pro, and readings go first

Ships: 50h-10

The dev audit of 2026-12-24 counted the day before: every deploy sent its five `WebGPU (macOS)`
shards to whichever of the owner's two Macs was idle, and all 65 of them failed, 22 Mac hours.
They held the Air's film queue 2 h 40 min ahead of the readings the Macs are for, a red flipped
between the two machines as shards swapped Macs, and CI never read the calendar that keeps the
show Mac clear before a rehearsal. Three changes, one PR.

**Deploys take no Mac.** `deploy.yml` lost its probe job and its `hosted` input and calls
`checks.yml` with `mac: false`. `sweep.yml` gained the job `Does the MacBook Pro take tonight's
Mac shards` (`scripts/macrunner.mjs`, rewritten around a pure `decide`): all five shards go to
the runner that carries the label `owner-mac-b`, one after another, when it is online and not
held. Otherwise the night has no Mac shards and the job says why; nothing falls back to the Air
or to GitHub's Macs. `checks.yml` takes the label as a new input, `mac_label`. The runner's hook
admits main's `sweep.yml`, and the setup script gives a runner a label of its own name.

**CI reads the hold calendar.** `scripts/maclanes.json` is the repository's copy of the lanes'
`held` switch and `holdDates` (Pacific days); `scripts/maclanes.mjs` answers "is this Mac held
within the next fourteen hours" (five shards at 165 minutes) and compares the copy with the
feeder's (`npm run maclanes -- --lanes <file>`). The night before a hold day is held too, since
a sweep that starts at 11 PM Pacific runs into the morning. The probe looks once and GitHub
keeps a self-hosted job in line for a day, so each shard asks again as its first step, of
main's copy, and stops red on a held Mac (a Mac that slept through the night, a re-run after
a hold was merged).

**Show jobs and readings go ahead.** `maclock run --priority show|reading` (or
`CG_FILM_PRIORITY`) dates the queue ticket back by its class, so even an older copy of maclock
on a Mac honours the order; it never interrupts the holder. A shard gives a show job or a
reading that is next in line a turn of up to 45 minutes (`CG_MACBUSY_PRIORITY_TURN`) where a
film gets 15, whatever its length, so the shard step's bound went 109 → 139 minutes and the
job's 135 → 165.

Measured: `npm run macguard` (maclanes 17 of 17, macrunner 14 of 14, the hook 30, the setup 12
of 12, filmturn 18), `npm run maclock -- --selftest` 16/16, `node scripts/sweepdue.mjs
--selftest`, `node scripts/reach.mjs --selftest`. What the first night does on the Mac is the
need `50h-10-nightly-shards-mbp`.

## Found
- **50h-11** (S, open): the half of 50h-10 this did not do: a film job left waiting by an ended
  session still holds its place. Drop a waiter whose parent process is gone.
- **50h-12** (S, open): nobody names a priority yet. The needs batch (`npm run needs -- batch`),
  the reading briefs and the show cards should start their jobs with `--priority reading` or
  `show`; until they do every job is a film and the order is as before.
- **50h-13** (S, open): the hold calendar has two copies, `scripts/maclanes.json` and the
  feeder's file outside the repository. The compare command catches a drift only when someone
  runs it; make one the source (the plan run could open the PR when a hold changes).
- **50h-14** (S, open): the Mac shards skip every night that touches a hold, so 12-27 to 12-30
  have none. Decide whether the Air should take a held night's shards (its reds would differ
  from the MacBook Pro's, which is what this PR ended).
- **50h-15** (S, open): what reads main's Mac reds still looks at deploys. `culprit`'s 40-run
  window now holds one or two runs with Mac checks. `mainhold` reads deploys only: a new Mac
  red no longer holds main, and a Mac red standing at the merge of this stays its "newest two"
  until 25 finished deploys push it out of the window, since no deploy can turn it green; its
  `NOT_A_CHECK` names the removed probe job. `macwatch.mjs`, not
  run since 19ak-70c, still dispatches the removed `hosted` input: delete it or rewrite it for
  the sweep. `scripts/checks.json`'s macguard and maclock notes still describe deploy shards.
- **50h-16** (S, open): the sweep's `Which merge turned it red` job now waits for the five Mac
  shards, one after another, each up to 165 minutes at worst (13 h 45 min, inside the fourteen
  hours the calendar looks ahead), and a sweep whose shards sit in line for a sleeping Mac keeps
  the sweep's concurrency group, so the next night's Linux sweep waits behind it. Give the Mac
  shards their own end time, or let the culprit job start on the Linux parts alone.
- **50h-17** (S, open): `desktop.yml`'s hand release still asks for the label both Macs share,
  so it can land on a held Mac; and `scripts/maclock.mjs` is 47.4 KB, past the 40 KB warning:
  the priority code could move to a module, but the file is copied alone to each Mac.

## Notes
- **50h-9b**: closed by this in the other direction: deploys no longer send shards to the Macs,
  so "shards start on the Macs within two minutes of a close pair of deploys" has nothing to read.
- **19ak-75**: the fifteen-minute film turn stands for films; only a show job or a reading that
  is next in line gets the longer one.
- **19ak-70**: a hand run of `sweep.yml` takes the Mac only with `mac` ticked. With the Mac
  shards red the sweep is not green, so `--fresh` does not stand the next night down. The
  repository variable `OWNER_MAC_SHARDS` is no longer read; the owner can delete it.
