# The owner's Mac as a runner for main's Mac checks (PLAN.md 19ah, 50h-10)

**Since 2026-12-24 the Mac shards run once a night, on the MacBook Pro, from the nightly
sweep (`sweep.yml`), and no deploy runs them.** What was measured, in the dev audit of that
day: on 2026-12-23 every one of the 65 Mac shards that deploys sent to the owner's two Macs
failed, 22 Mac hours of them; they waited a median 16 minutes for a runner, 229 jobs asked
of GitHub's Macs never got one; the shards held the Air's film lock for 2 h 40 min ahead of
readings a session had queued; and a check went red on one Mac and green on the other as
the shards swapped between them, so no red could be read. One Mac, once a night, gives a
red that means the same thing two nights running, and gives the Macs back to the show and
the readings by day. A deploy still publishes within minutes and still runs Measure; what
it lost is the Mac's verdict on the same hour, which nobody could read.

How it got here, kept because the rules below were each paid for: a deploy whose change
reached the GPU ran five Mac shards (`scripts/checks.json` `.shards.mac`). On GitHub's
macOS machines they waited a mean 50 minutes per shard in a queue (the 14 days to
2026-10-28), so from 2026-10-29 the owner's Mac took them, with no queue, one after
another; from 2026-12-10 a second Mac shared the label.

## What runs where

- **Only `main`'s nightly sweep.** `checks.yml` sends a shard to a self-hosted runner only
  when the run is not a pull request's and its caller listed that shard (`local`) and named
  the runner's label (`mac_label`). `sweep.yml` is the one caller that does, and it names
  the MacBook Pro's own label, `owner-mac-b` (below); `deploy.yml` passes `mac: false`, so
  a deploy has no Mac job at all. A pull request's run, a fork's included, always asks for
  `macos-15`.
- **The runner refuses everything else itself.** Which runner a job asks for is up to the
  workflow, and any branch pushed here can carry a workflow of its own that asks for
  `owner-mac`. So before every job the runner runs a job-started hook
  (`scripts/macrunner-hook.sh`, installed by the setup script as
  `~/.chromaglass-runner/job-started.sh` and named in `~/actions-runner/.env`), which fails
  the job before its first step unless it is `sweep.yml` on `main`, started by its schedule
  or by hand, `deploy.yml` on `main`, started by a push or by hand (it sends nothing to the
  Mac now; kept so a hand run of an older commit's workflow is not a surprise), or `desktop.yml` on `main` started by hand (the native app's release, which
  builds with the owner's macOS 27 SDK; the owner's choice, 2026-12-11). A `pull_request_target` or `workflow_run` run also has `main` as its
  ref, and so does a schedule in any other workflow, hence the event and the workflow's
  file as well. `bash scripts/macrunner-hook.sh --selftest` runs it
  against each of those. The hook lives outside the runner's folder so neither a job nor a
  runner update can rewrite it. As well, pull requests from every outside contributor wait
  for the owner's approval before anything runs (Settings → Actions → General; the setup
  script sets it): a fork's pull request brings its own workflow too.
- **A probe decides, before the shards queue.** A job that asks for a self-hosted label
  waits up to a day for it, and the queue counts toward no timeout, so the sweep cannot
  simply try the Mac and see. `sweep.yml`'s job `Does the MacBook Pro take tonight's Mac
  shards` (`scripts/macrunner.mjs`) reads the hold calendar (below) and asks GitHub's API
  for the runner that carries the MacBook Pro's own label. Held, offline, without the
  label, with no token or on any error it lists no shards, says why in a notice or a
  warning on the run's page, and the sweep runs its other checks without the Mac: nothing
  goes to GitHub's Macs in its place, and nothing to the Air. A runner busy with another
  job is not a reason to stand down; the shards wait for it.
- **Its own label.** Both Macs carry `owner-mac` (the native app's hand release asks for
  it), so that label cannot say which Mac. Each runner also carries a label that is its
  own name, and `scripts/maclanes.json` says which runner is which Mac
  (`lanes.mbp.githubRunner`). The setup script adds it (`bash scripts/macrunner-setup.sh
  owner-mac-b` on the MacBook Pro; a cloud session cannot, the Actions API is closed to it).
- **The hold calendar** (`scripts/maclanes.json`, read by `scripts/maclanes.mjs`). A lane
  with `held: true`, or with a date in `holdDates` (Pacific days) that falls today or within
  the next fourteen hours (five shards, each bounded at 165 minutes), takes no shard: the
  night before a rehearsal is held too, since a shard begun at night would still be on the
  Mac in the morning. Each shard asks again as its first step (`node scripts/maclanes.mjs
  --runner <the runner's name>`, with main's copy of the calendar, for the three hours it
  can last) and stops there, red, on a held Mac: the probe looked hours before, and a Mac
  that slept through the night takes its queued shards when it wakes. The calendar is a file in
  the repository because a workflow cannot read the owner's project files, where the
  planning run keeps its own copy (`workflow/feeder/mac-lanes.json`); whoever changes a hold
  date there changes it here in a pull request, and
  `node scripts/maclanes.mjs --lanes <that file>` says where the two differ.
  `node scripts/maclanes.mjs` prints each lane's state now.
- **Its token** is `MAC_RUNNER_PROBE`, a fine-grained token for this repository with
  Administration: Read-only (listing runners needs it; the workflow's own token cannot),
  kept in the `mac-runner` environment, which only `main` may use.
- **How many shards.** All five, one after another on the one runner. The repository
  variable `OWNER_MAC_SHARDS` that used to cap a deploy's share is no longer read.
- **More than one at a time** (PLAN.md 19ah-6). Each runner takes one job, so the Mac
  runs as many shards at once as it has runners: `--runners 2` below puts `owner-mac-2`
  beside `owner-mac`, on the same label. The nightly shards ask for one runner's own label,
  so they do not spread over a second runner; that is the point (two GPU shards on one Mac
  read each other's load, PLAN.md 19ak-27).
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
  now a stalled shard waits for the Mac, and whoever minds main cancels the run (the
  `hosted` input that sent every shard to GitHub's Macs went with the deploy's Mac job on
  2026-12-24). What it did, kept for history: the shards would wait for
  it, and every deploy behind them. `deploy.yml`'s `Watchdog` job (`scripts/macwatch.mjs`)
  reads the run's jobs; when a shard has been queued for the owner's Mac for 15 minutes with
  none running, it starts `deploy.yml` again with `hosted` set (every shard on GitHub's
  Macs) and cancels the stalled run, which the new one replaces in the queue.
- **Busy with an older deploy is free** (PLAN.md 50h-9, 50h-9d; history since 2026-12-24: the nightly probe does not ask whether the runner is busy, its shards wait for it). Until 2026-12-17 a
  deploy's checks cancelled the older deploy's, but only once the probe had answered, so on
  two merges close together the probe used to find both runners busy with shards it was
  about to end, and sent the newest tree to GitHub's Macs (three times on the evening of
  2026-12-07). When every runner is busy, the probe reads the jobs of older deploys still
  running on main with the run's own token; a runner busy with one of those counts as free.
- **Main's checks finish; they are not cancelled** (PLAN.md 50h-9d; since 2026-12-25 they are
  `mainchecks.yml`'s, one run per batch of merges, `docs/ci.md`; what follows is history). Merges land every 8 to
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
  `maclock` waits longer, up to ninety minutes (`CG_MACBUSY_FILM_WAIT`), since it ends by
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

## Measure parts on a Mac

The nightly sweep can send some of `Measure`'s parts (the Linux ones) to the owner's Macs
instead of GitHub's machines (PLAN.md 50h-4b). It is off unless the repository variable
`HOME_PARTS` says otherwise, and one line turns it off again:

```bash
gh variable set HOME_PARTS --body '{}'
```

(A sweep already running read the switch when it started: cancel that run to take its
queued parts off the Macs.)

- **The switch** is a JSON object, a runner's own label to the parts it takes:
  `{"owner-mac-a":["sound2"],"owner-mac-b":["sound2"]}`. Only main's `sweep.yml`
  reads it (`scripts/homeparts.mjs`, job `Which Measure parts the owner's Macs take`), so a
  pull request's parts and a deploy's are GitHub's whatever it says. While the repository
  is public that is the rule: nothing a pull request wrote runs on the owner's machines.
  A part runs once a night. Named under two labels, it goes to the first of them whose Mac
  can take it, so the line above means the Air, and the MacBook Pro on a night the Air is
  offline or held. To send it to the MacBook Pro whatever the Air is doing, name it under
  `owner-mac-b` alone.
- **Which parts.** The ones that open no page, `logic`, `sound` and `sound2`, and the lab's
  (next section). The node parts run natively on macOS with the runner's own Node 22, and install nothing; `sound` and
  `sound2` use the Mac's own `ffmpeg` and `ffprobe` and stop with an error if they are
  missing. Of the three only `sound2` has been green on a Mac (the Air, 2026-12-25: 14 of
  14 in 6 min 17 s, against 11.1 minutes on GitHub's). `sound` is red there by one check
  (`npm run earfixtures`, a last-digit difference on Apple silicon, PLAN.md 50h-4d) and
  `logic` has not finished a run there (50h-4f), so name neither in the switch until its
  item is closed. The browser parts (`browser…`) stay on GitHub's: the probe leaves them there
  and the part's first step refuses one on a Mac. They wait for a Linux container on the Macs
  (`docs/plan/needs/50h-4c-linux-container-on-the-macs.md`).
- **One runner's own label, never the shared one.** A part asks for the label of one
  machine, so a red is that machine's. The MacBook Pro's is `owner-mac-b`. The Air's
  runner is named `owner-mac`, the same as the label both Macs share, so it carries no
  label of its own until it is given one (once; labels are GitHub's record, the runner
  does not restart):

  ```bash
  gh api repos/{owner}/{repo}/actions/runners --jq '.runners[] | "\(.id) \(.name) \([.labels[].name] | join(","))"'
  gh api -X POST repos/{owner}/{repo}/actions/runners/ID/labels -f 'labels[]=owner-mac-a'
  ```

- **The probe keeps a part on GitHub's** when its label is carried by no runner or by
  two, when that runner is offline, or when the hold calendar holds that Mac within the
  next three hours (`SHARD_H`; a part can wait 90 minutes for its turn and run for 45), and
  says which on the run. The part asks the calendar again as its job starts, because the
  job may have sat in GitHub's queue since the probe. A probe that fails sends
  everything to GitHub's. So a Mac that is asleep, at a show, or not set up costs the
  night nothing.
- **A turn in the Mac's lock.** The part's checks run inside `maclock run --priority
  film`: one job on that Mac at a time, behind every waiting show job and reading, never
  beside a film or a timed reading. It waits up to 90 minutes for its turn and then
  fails with "The owner's Mac stayed busy", having measured nothing. It writes no deploy
  mark (`scripts/macbusy.sh`), so it never holds the queue's head the way a GPU shard
  does. That, and one job per runner, is the whole cap on the Mac's cores: the part is
  not reniced or paused. The busy gate does not count the turn the part itself holds as
  another film (PLAN.md 50h-4g): the first real run, the sweep of 2026-12-25, waited 38
  minutes for its turn on the Air and then gave up on its own lock with nothing measured.
- **A third Mac, when it is there.** Its lane is `third` and its runner's name and only label
  is `owner-mac-c` (PLAN.md 50h-19). It never carries the shared `owner-mac`: jobs that sign
  the app ask for that one. It is a small machine that people use, so its own rules start and
  stop the runner: on the charger, nobody using it, memory and disk to spare, and never while
  the repository is public. Between times it is offline, which the probe already treats as
  "send the part elsewhere". Name it first and an always-on Mac second,
  `{"owner-mac-c":["sound2"],"owner-mac-a":["sound2"]}`: the part goes to it when it is
  online, to the Air when it is not, to GitHub's when neither is. Its hook is narrower than
  the script here: main's `sweep.yml`, by its schedule or by hand, and nothing else. No GPU
  shard goes to it: `scripts/macrunner.mjs` asks for the MacBook Pro's lane by name. One gap
  stays: a Mac that goes offline after the probe leaves that part in GitHub's queue, and the
  night's sweep waits on it (up to a day) until the run is cancelled or the Mac is back. No
  pull request and no deploy waits on the sweep.
- **The hook must be main's.** A Mac whose job-started hook is older than the nightly
  sweep refuses `sweep.yml`: run `bash scripts/macrunner-setup.sh --dry`, then without
  `--dry`, from main before the first night.

## Lab parts on a Mac

The lab's checks draw, and Linux draws them in software: about 900 minutes of GitHub's machines for
the whole lab. On a Mac they draw on Metal, about thirty times faster on the eight timed so far
(PLAN.md 50h-25). `lab*` in `HOME_PARTS` sends every lab part; a single part's name sends one:

```bash
gh variable set HOME_PARTS --body '{"owner-mac-b":["lab*"]}'
```

The value replaces the whole switch, so keep what is already there (`gh variable get HOME_PARTS`).

- **Both places first.** The bars were set on the software renderer and Metal rounds differently, so
  no check leaves Linux on trust. Until a check has agreed it runs on both, Linux's answer counts, and
  the Mac's is a line marked `△` and, when red, a warning.
- **Reading the agreement.** After a night, `npm run labhomes -- --agree` reads the last fourteen
  sweeps and prints which checks agree now, which differ, and where. A check agrees when its last two
  sweeps with an answer from both places are green in both, with no red in either place since.
  `--write` adds those to
  `scripts/labagreed.json`, which lands by pull request like any other change.
- **After it has agreed**, Linux leaves the check out on a night a Mac has its part. A night the Mac
  is offline, held or not in the switch, Linux runs everything again, so turning the switch off
  loses no check.
- **What never moves** is marked in `checks.json`: `"home": "software"`, a check that asks for the
  software renderer by name (five), `"home": "speed"`, one whose bar is a time that was set on
  GitHub's machine (two), and `"home": "pull request"`, one that passes unasked in a sweep (one). `npm run checks` holds the first mark to the harness's own text both ways.
  The other two are a person's word.
- **What it costs the Mac.** The parts run one after another, each in the lock at a film's priority,
  so a reading or a show still goes first. The first runs of a part install the packages and Chromium.
  A Mac that goes away after the probe leaves its jobs in GitHub's queue, up to a day, and the sweep
  open with them: cancel that run.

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
skipped when already done. The last line is what the nightly probe would say now.

On the MacBook Pro the runner has a name of its own, and the script gives it the label of
that name beside `owner-mac`, which is what the nightly sweep asks for:

```bash
bash scripts/macrunner-setup.sh owner-mac-b
```

```bash
bash scripts/macrunner-setup.sh --runners 2
```

does the same for a second runner in `~/actions-runner-2` (and gives the first its block of
ports, which restarts it: run it when no deploy is on the Mac). Up to three. The second
keeps its own npm cache, so two jobs never restore one into the same folder at once.

Keep the Mac awake on power (System Settings → Energy: "Prevent automatic sleeping when
the display is off"). A Mac that sleeps after the probe said free holds that run's shards
until it wakes, for up to a day (no watchdog since PLAN.md 19ak-70c); if it wakes on a hold
day, each shard's first step reads the calendar and stops. To move a stalled sweep by hand:
Cancel workflow, then run `sweep.yml` by hand with `mac` ticked when the Mac is back: a new
run asks the probe again, with main's calendar as it is now. Not **Re-run all jobs**, which
runs the probe of the old commit and so its calendar, and never **Re-run failed jobs**,
which keeps the probe's old answer and sends the shards to the sleeping Mac again.

## When the repository is private

GitHub's machines are free to a public repository and billed by the minute to a private
one, each job rounded up. So every job names two homes in its `runs-on:` line and picks by
the repository's own state: GitHub's machines while it is public, these Macs once it is
private. Closing the repository moves them all, opening it moves them back, and neither
takes a commit. `npm run homeruns` works every line out as GitHub does and is red if one
would be billed, or would bring a pull request here while the repository is public.

- **Two kinds of runner.** A job that draws or signs goes to `owner-mac`, the runner above,
  and takes its turn in the Mac's lock behind the films and readings: the Mac shards by
  `macbusy.sh`, the Measure parts that draw (`lab…`, `browser…`), the gallery, the pixels,
  the controls, a film and the showreel by `maclock.mjs` (`scripts/homelock.sh` where a
  workflow has only the one step). Everything else, a pull request's checks and the deploy
  among them, goes to a **light runner**, labelled `home`, which draws nothing, never waits
  for the lock, and gives way to a film for the processor and the disk.
- **Setting up the light runners** (at the Mac, once; from an up-to-date `main`):

  ```bash
  bash scripts/macrunner-setup.sh owner-mac-b --light 2
  ```

  They live in `~/actions-runner-home1` and `-home2`, and sit idle while the repository is
  public. Three runners a Mac is the most, light ones included (`scripts/ports.mjs`); an
  older second runner has to go first, and the script says so.
  The same command puts the newest job-started hook on every runner of that Mac, and **that
  has to be done on each Mac before the switch**: an older hook refuses a pull request
  whatever the repository is.
- **The hook** reads whether the repository is private from the event GitHub sends with the
  job, which no branch can write. Private, it takes this repository's own pushes, pull
  requests, schedules and runs by hand; a fork's pull request is refused either way.
- **The way back.** `gh variable set HOME_OFF --body yes` sends every job after it to
  GitHub's machines, which bills (or, at a budget of $0, stops once the plan's minutes are
  used); `gh variable delete HOME_OFF` brings them home. For a Mac that is away or broken.
  It is a way back for one job or an hour, not for a day: this repository's ordinary load
  empties a plan's monthly minutes in well under a day. Those minutes are one pool for every
  private repository of the account, so another one can have emptied it first, and then this
  sends the jobs to a machine that never starts: they end red within seconds and with no
  log ("recent account payments have failed or your spending limit needs to be increased").
  The pool fills again on the first of the month at 00:00 UTC. A Mac away for longer than
  that means waiting for it, or opening the repository again.
- **For a show**, stop the light runners too. The loop below stops only the others:

  ```bash
  for d in ~/actions-runner-home[12]; do [ -d "$d" ] && (cd "$d" && ./svc.sh stop); done
  ```

  Jobs then wait in line, up to a day, and nothing merges or deploys until `start`.
- **What stays on GitHub's machines:** the phone and TV apps' builds (`android.yml`,
  `androidtv.yml`, `ios.yml`, `tvos.yml`), which need Xcode or the Android SDK, and neither
  is on these Macs. They run only when those apps' own files change. The iPhone and Apple TV
  builds use GitHub's Mac, which costs about ten times its Linux by the minute, so once private
  a pull request skips them: run `ios.yml` or `tvos.yml` by hand on the branch, and always
  before an app build that matters (PLAN.md 19ak-96g; `npm run homeruns` holds it).
- **`HOME_PARTS`** still sends a Measure part to a Mac by name, the third Mac's included.
  The lab's parts on trial there are then drawn here as well: GitHub's half of the
  comparison becomes the drawing runner's.
- **Seeing a publish work from a Mac before the switch:** run `deploy.yml` by hand on `main`
  with `machine` set to `owner-mac-b`, or `home`. It waits for that Mac before it joins the
  line of publishes, so a Mac that never answers holds nobody up: cancel the run.

What was measured on the MacBook Pro on 2026-12-26, beside its other work and at the light
runners' priority: `npm ci` 2.4 s, the site built for both channels in 12.9 s, and a
documents-only pull request's checks in 1 min 33 s with 3.0 GB at the most. A publish by a
light runner there, the same afternoon: 4 min 17 s, 2 min 54 s of it a first upload of
npm's files that later runs skip; both channels verified, the key's file gone after.

How many a Mac needs (50h-28), from a pull request's 179 checks run side by side there:

| copies at once | each takes | cores used, of 18 | memory |
|---|---|---|---|
| 1 | 4 min 55 s | 0.7 | 2.9 GB |
| 2 | 5 min 47 s | 1.2 | 5.0 GB |
| 4 | 7 min 11 s | 2.1 | 10.6 GB |

Two light runners do about twenty of these an hour, beside that Mac's drawing runner. A
third would be the Mac's fourth runner, and needs `scripts/ports.mjs`'s blocks made
narrower first (50h-29). The other Macs need none.

## For a show, or anything else that wants the GPU

A shard now hands itself back when it finds the app or another harness running (above),
but only at its start: work begun in the middle of a shard still shares the GPU with it.
For a session of hours, stop the runner:

```bash
for d in ~/actions-runner ~/actions-runner-[23]; do [ -d "$d" ] && (cd "$d" && ./svc.sh stop); done
```

and the same with `start` afterwards. A stopped runner is offline to the probe, so that
night's sweep runs without the Mac shards. For a day known ahead, put it in the hold
calendar (`scripts/maclanes.json`) and nothing needs stopping.

A reading or a show job that has to go ahead of the checks says so when it queues:

```bash
node ~/cg-scratch/bin/maclock.mjs run --label "<what>" --priority reading -- <command>
```

(`show`, `reading` or `film`, the default; `CG_FILM_PRIORITY` says it for a whole shell.)
It stands at the front of the film line, show jobs before readings before films, first
come first served within a class, and a shard about to take the Mac lets it in first, for
up to 45 minutes and whatever its length (`scripts/filmturn.mjs`). Nothing running is
ever interrupted: a job that arrives while a shard runs goes first when that shard ends.

A job of five minutes or less says that instead, and need not wait behind the films:

```bash
node ~/cg-scratch/bin/maclock.mjs run --label "<what>" --short -- <command>
```

It goes ahead of the long jobs in line, and is stopped at five minutes, which is what makes
that fair. Short jobs may use ten minutes between two long ones; then the next long one goes,
and the turn begins again after it. A job that has waited four hours, long or short, goes
ahead of the readings too, so nothing waits for ever; only a show job goes before it.

A long job that is made of pieces can let others in where it does no harm, between two films
and never inside a reading of speed. From a script it runs `node
~/cg-scratch/bin/maclock.mjs offer`; a harness calls `offerTurn()`. With nobody to let in it
returns at once: a short job is let in only when ten minutes have passed since the long one
began or last gave a turn, a show job at any time. Otherwise it returns when the Mac is this
job's again, ahead of every other long one, and the time given away is not counted against
its `--timeout`. If it exits with an error the Mac was not given back: stop there.

`~/cg-scratch/film-holds.log` has one line for every hold and every wait: when it ended, how
long it waited and held, its class, how it ended, and its label. `maclock.mjs` needs
`macturns.mjs` in the same folder for all of this; alone it keeps the older order. Old and new
copies can stand in one line.

To go back to one runner, stop just `~/actions-runner-2`. To remove one for
good: in its folder `./svc.sh uninstall`, then `./config.sh remove --token <token>` with
the token from the repository's Settings → Actions → Runners.

## What a job on the Mac can reach

A job runs as the owner's user, so it can read what that user can: signing keys, `gh`'s
sign-in, the home folder. While the repository is public only `main`'s own workflow runs
there (above), and `main` takes only merged pull requests, so what runs is what was reviewed.
**Once it is private a pull request's code runs there before anyone has read it**, so whoever
can push a branch can read what the owner's user can. That is the owner and the sessions
working for the owner; giving anyone else write access gives them the Mac. A separate macOS user for
the runner would take that away at the cost of a second login session for the GPU (PLAN
19ah-2).

## Measuring it

```bash
GH_TOKEN=$(gh auth token) npm run macqueue -- --hours 168
```

prints, beside the hosted queue, a deploy section: per deploy, where its shards ran
(GitHub's, the owner's, both), the shards' wait and span, and push to finish.
