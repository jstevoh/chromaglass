# The owner's Mac as a runner for main's deploys (PLAN.md 19ah)

A deploy whose change reaches the GPU runs five Mac shards (`scripts/checks.json`
`.shards.mac`). On GitHub's macOS machines they wait in a queue first: over the 14 days to
2026-10-28, the 13 deploys that ran them waited a mean 50 minutes per shard (80 for the
slowest), for about 17 minutes of work each, and took 124 minutes from push to live against
17 for a deploy without them. The owner's Mac runs the same shards with no queue, one after
another, so a deploy is live in about the shards' summed work (about 75 minutes) when the
Mac is free, and on GitHub's machines as before when it is not.

## What runs where

- **Only `main`'s deploys.** `checks.yml` sends a shard to the label `owner-mac` only when
  the run is not a pull request's and the deploy listed that shard. A pull request's run,
  a fork's included, always asks for `macos-15`.
- **The runner refuses everything else itself.** Which runner a job asks for is up to the
  workflow, and any branch pushed here can carry a workflow of its own that asks for
  `owner-mac`. So before every job the runner runs a job-started hook
  (`scripts/macrunner-hook.sh`, installed by the setup script as
  `~/.chromaglass-runner/job-started.sh` and named in `~/actions-runner/.env`), which fails
  the job before its first step unless it is `deploy.yml` on `main`, started by a push or
  by hand, or `desktop.yml` on `main` started by hand (the native app's release, which
  builds with the owner's macOS 27 SDK; the owner's choice, 2026-12-11). A `pull_request_target`, `workflow_run` or scheduled run also has `main` as its
  ref, hence the event as well. `bash scripts/macrunner-hook.sh --selftest` runs it
  against each of those. The hook lives outside the runner's folder so neither a job nor a
  runner update can rewrite it. As well, pull requests from every outside contributor wait
  for the owner's approval before anything runs (Settings → Actions → General; the setup
  script sets it): a fork's pull request brings its own workflow too.
- **A probe decides, before the shards queue.** A job that asks for a self-hosted label
  waits up to a day for it, and the queue counts toward no timeout, so a deploy cannot
  simply try the Mac and fall back. `deploy.yml`'s job `Is the owner's Mac free` asks
  GitHub's API for a runner labelled `owner-mac` that is online and idle
  (`scripts/macrunner.mjs`) and lists the shards it may take; with none, or no token, or
  any error, it lists none and every shard goes to GitHub as before.
- **Its token** is `MAC_RUNNER_PROBE`, a fine-grained token for this repository with
  Administration: Read-only (listing runners needs it; the workflow's own token cannot),
  kept in the `mac-runner` environment, which only `main` may use.
- **How many shards** the Mac takes is the repository variable `OWNER_MAC_SHARDS` (a
  count, from the first; unset is all five). Set it lower to keep the Mac's share short
  and leave the rest to GitHub's queue.
- **More than one at a time** (PLAN.md 19ah-6). Each runner takes one job, so the Mac
  runs as many shards at once as it has runners: `--runners 2` below puts `owner-mac-2`
  beside `owner-mac`, on the same label, and GitHub hands the deploy's shards to whichever
  is free.
- **Ports.** Every harness serves the app on its own port with `--strictPort`, and many
  share one (4351 is `bottles`, `mirror`, `moving` and `render-app`). Each runner on the
  Mac has a block of ports of its own: its `.env` sets `HARNESS_PORT_SHIFT` (10000 for the
  first, 20000 for the second), and every harness serves on its port plus that
  (`scripts/ports.mjs`; unset, as on GitHub's machines and for a session by hand, the
  ports are what they always were). So two shards never meet on a port, and neither meets
  a harness the owner or a session runs by hand. The shard's first step
  (`scripts/macports.sh`) still waits up to ten minutes for its own block to be free, of
  a cancelled job's server, and then fails with the process that holds it. Before it
  waits, it stops any server listening in its block whose working folder is this
  runner's own checkout: that is CI's own leftover (PLAN.md 19ak-50, after one held
  14178 on the Air for sixteen hours on 2026-12-10), and a session's run from another
  folder is still only waited for. `checks.mjs` also signals a check's whole process
  tree on its timeout or a cancel, not only its group, since harnesses start their
  servers in groups of their own (`scripts/harnessreap.mjs`).
- **A watchdog, for a Mac that sleeps after the probe said free (gone since PLAN.md 19ak-70c,
  2026-12-21).** Its re-runs were whole every-part runs on Linux, about 108 job-hours a week;
  now a stalled shard waits for the Mac, and whoever minds main cancels the run or runs
  `deploy.yml` by hand with `hosted`. What it did, kept for history: the shards would wait for
  it, and every deploy behind them. `deploy.yml`'s `Watchdog` job (`scripts/macwatch.mjs`)
  reads the run's jobs; when a shard has been queued for the owner's Mac for 15 minutes with
  none running, it starts `deploy.yml` again with `hosted` set (every shard on GitHub's
  Macs) and cancels the stalled run, which the new one replaces in the queue.
- **Busy with an older deploy is free** (PLAN.md 50h-9, 50h-9d). Until 2026-12-17 a
  deploy's checks cancelled the older deploy's, but only once the probe had answered, so on
  two merges close together the probe used to find both runners busy with shards it was
  about to end, and sent the newest tree to GitHub's Macs (three times on the evening of
  2026-12-07). When every runner is busy, the probe reads the jobs of older deploys still
  running on main with the run's own token; a runner busy with one of those counts as free.
- **Main's checks finish; they are not cancelled** (PLAN.md 50h-9d). Merges land every 8 to
  30 minutes and a suite takes about an hour, so cancelling the older suite meant almost
  none finished: in the 24 hours to 2026-12-17, 40 deploys, 28 cancelled, none green, about
  half of the job-minutes spent on jobs later cancelled, and `npm run culprit` had no green
  run to walk back to. `deploy.yml`'s checks group now lets a running suite finish; GitHub
  keeps only the newest run waiting behind it, and the deploy itself never waits (its own
  group, needing only `verified`). So the probe's answer above still holds: this run's
  shards start once the older suite ends. The watchdog waits up to its four hours behind
  that suite, and stops when the checks are replaced before any shard of its run exists.
- **The same move for a Mac busy with other work** (PLAN.md 19ah-9). The probe can only see
  whether the runner is idle, not whether a session, a build queue or the ChromaGlass app
  is drawing with the GPU; two deploys of 2026-11-08 ran beside such work three times
  slower than the Mac alone and went red. So each shard's first step on the Mac
  (`scripts/macbusy.sh`) looks for another test browser or the app at work (5% of a core or
  more) that is not a deploy's own, waits up to two minutes for it to end, and then fails,
  listing it; the
  watchdog reads that failure and moves the deploy to GitHub's Macs at once. A film under
  `maclock` waits longer, up to thirty minutes (`CG_MACBUSY_FILM_WAIT`), since it ends by
  itself and no new film starts while the shard's mark is up (PLAN.md 50h-9e). Before the shard
  marks the Mac, the films already in line take a turn of up to fifteen minutes
  (`CG_MACBUSY_FILM_TURN`, `scripts/filmturn.mjs`, PLAN.md 19ak-75); a long soak next in line
  ends the turn. The owner's
  own Chrome, editors and an idle Antigravity do not count. The ChromaGlass app always
  does while it is open (it never throttles, even hidden): close it, or every deploy moves
  to GitHub's Macs.
- **And for work that starts after that first look** (PLAN.md 19ah-9a). From its first line
  that step marks the Mac held (`~/.chromaglass-runner/deploy-<runner>.json`), and the
  shard's last step marks it ended. A harness a session or a build queue starts on the Mac
  meanwhile (anything that launches its browser through `scripts/chromium.mjs`, and `npm
  run desktop`) waits while a shard holds it and for two minutes after one ends, for the
  next shard (`scripts/macdeploy.mjs`; `node scripts/macdeploy.mjs` says what holds it
  now). A mark whose runner worker has exited holds nothing. What does not read the mark
  (a session's own script, the app opened by hand) the shard looks for again before each
  check and after the last; still there after two minutes, or there at all right after a
  red check, the shard stops, its last step "The owner's Mac stayed free of other work"
  fails, and the watchdog moves the deploy to GitHub's Macs as for the first step. So the
  watchdog now watches until every Mac shard has finished.

## Setting it up (at the Mac, once)

```bash
bash scripts/macrunner-setup.sh
```

It sets the approval policy, downloads GitHub's runner into `~/actions-runner` (checked
against the release's checksum), registers it with the repository as `owner-mac`, installs
the job-started hook (run it from an up-to-date `main`: the hook is copied from the
checkout; run it again after a change to the hook), starts
it as a LaunchAgent (as the owner, not root, so Chromium has the GPU), makes the
`mac-runner` environment and asks for the probe's token at a hidden prompt. Each step is
skipped when already done. The last line is what a deploy would do now.

```bash
bash scripts/macrunner-setup.sh --runners 2
```

does the same for a second runner in `~/actions-runner-2` (and gives the first its block of
ports, which restarts it: run it when no deploy is on the Mac). Up to three. The second
keeps its own npm cache, so two jobs never restore one into the same folder at once.

Keep the Mac awake on power (System Settings → Energy: "Prevent automatic sleeping when
the display is off"). A Mac that sleeps after the probe said free holds that run's shards
until it wakes (no watchdog since PLAN.md 19ak-70c). To move a stalled deploy by hand: Cancel workflow,
then **Re-run all jobs** (the probe asks again) or Run workflow with `hosted` ticked.
Never **Re-run failed jobs**: it keeps the probe's old answer and sends the shards to the
sleeping Mac again.

## For a show, or anything else that wants the GPU

A shard now hands itself back when it finds the app or another harness running (above),
but only at its start: work begun in the middle of a shard still shares the GPU with it.
For a session of hours, stop the runner:

```bash
for d in ~/actions-runner ~/actions-runner-[23]; do [ -d "$d" ] && (cd "$d" && ./svc.sh stop); done
```

and the same with `start` afterwards. A stopped runner is offline to the probe, so deploys
go to GitHub. To go back to one runner, stop just `~/actions-runner-2`. To remove one for
good: in its folder `./svc.sh uninstall`, then `./config.sh remove --token <token>` with
the token from the repository's Settings → Actions → Runners.

## What a job on the Mac can reach

A job runs as the owner's user, so it can read what that user can: signing keys, `gh`'s
sign-in, the home folder. Only `main`'s own workflow runs there (above), and `main` takes
only merged pull requests, so what runs is what was reviewed. A separate macOS user for
the runner would take that away at the cost of a second login session for the GPU (PLAN
19ah-2).

## Measuring it

```bash
GH_TOKEN=$(gh auth token) npm run macqueue -- --hours 168
```

prints, beside the hosted queue, a deploy section: per deploy, where its shards ran
(GitHub's, the owner's, both), the shards' wait and span, and push to finish.
