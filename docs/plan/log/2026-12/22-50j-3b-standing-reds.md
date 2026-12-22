# Which reds on main are new (`npm run culprit -- --standing`)

Ships: 50j-3b

On 2026-12-22 the owner asked why main was "going red like crazy". Deploy 2017 (a1e2acd)
printed 29 red checks. Read across the last 40 deploys and sweeps of main, 24 of them had been
red on every run that ran them since that morning or longer, and 5 were new on that run (green
on 2012). Nothing on the run said which 5. Every deploy since 12-19 09:11Z that ran all the Mac
shards had all six macOS jobs red, and `macbusy` passed on each, so the Mac was not loaded: the
reds were standing, parked as needs (19ak-66, 19ak-67, 19ak-69a/b) with no thread owning them.

- `scripts/standingreds.mjs`, run as `npm run culprit -- --standing [--run <id>] [--back 40]`:
  reads every started checks job of the last 40 runs of main and sorts the reds on the newest
  (or on `--run`) into new (green the last time they ran), standing (how many runs that ran
  them, since when, where last green) and gone green. A run that did not print a check is
  stepped over, so the Mac checks, which run on few deploys, are counted by the runs that ran
  them. About 13 s for 40 runs. Its known-answer cases run in `npm run culprit -- --selftest`.
- `deploy.yml` job "Which reds are new": on a red `Checks`, writes that report at the top of
  the run's summary. Node and GitHub's API only, about a minute of ubuntu.
- The daily plan run's brief now runs it and gives every check standing red on two runs or more
  a fixing thread that day, Mac reds included, instead of a needs file.

## Found

- **19ak-70d** The nightly sweep (`sweep.yml`, cron `17 11 * * *`) has never run on its
  schedule: every one of its runs was started by hand, and nothing reads a sweep that did not
  happen, so nobody noticed.
  The plan run now dispatches it when none has run since 11:17Z; why the cron does not fire is
  open.
- **50j-3c** The 15 checks red on every Mac run since deploy 1982 (the rim oil check, a show
  night, each projector's focus, Lava Lamp's wax, the engine in its web worker, and ten more)
  have had no owner since 12-19. They need one thread on the MacBook Pro, rim oil first.
