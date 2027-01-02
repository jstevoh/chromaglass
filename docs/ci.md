# CI

Moved out of `CLAUDE.md` (PLAN 19ai-1) because `CLAUDE.md` is loaded on every step of
every session; read this when a PR's checks or a deploy need explaining.

`.github/workflows/checks.yml`, on every PR, called by `mainchecks.yml` for each batch of
merges to main and by `sweep.yml` every night.

**A pull request runs only the fast, deterministic checks** (PLAN.md 19ak-20, the
owner's call of 2026-11-22, after 52 of 93 PR runs in the week to 11-21 went red on
browser, lab and Mac lines that time a page or a plate on a slow runner): the typecheck,
the site's build, the scripts parsing, the workflows linted and the quick node harnesses,
and no Mac shard. Every other Measure part (Chromium, the lab on SwiftShader) runs on
**main only** (Main checks or the nightly sweep), and every Mac shard in **the nightly sweep
only** (PLAN.md 50h-10, 2026-12-24, below). A GPU regression is found
on main, not on its PR: main's steward fixes it there. Where a bullet
below says what a PR's run does, it is history kept for its numbers.

**A pull request is one job, `Measure`, of about six minutes** (PLAN.md 19ak-20b,
2026-12-26; it was up to nine jobs, and about two thirds of the repository's Linux time). In
order: the install, `checkguard`, `reach.mjs --diff`, ffmpeg if a sound check was picked,
and the checks one after another. Every other job of `checks.yml` is skipped on a pull
request; the branch rule asks for `Measure` and `WebGPU (macOS)`, and GitHub counts a
skipped job as passing. What it runs (`scripts/prchecks.mjs`):
- `logic`, less the checks whose entry in `scripts/checks.json` says `"pr": "own"` (24 slow
  ones, ten seconds or more each on a two-core machine), and none of `sound` and `sound2`. `Main checks` runs all of
  these for each batch of merges, with the same bars and inputs.
- One of those still runs on a pull request that is about it: its entry, npm script or own
  script changed, a changed file is one that at most four checks read, or, for a sound check,
  the app's sound code it reads changed. The run's notices name what waited.
- Past eight minutes of checks the run warns and names the longest unmarked ones. A new slow
  check that is not about every change takes the mark; a new sound check needs none.
- Drafts run it too: a draft here is a pull request waiting for its checks, and one whose
  `Measure` was skipped would read as green.

**Main runs only what a merge reaches; the rest is swept nightly** (PLAN.md 19ak-70, the
owner, 2026-12-21: "are we over testing? question everything"). In the week to 2026-12-20
main's deploys ran every Measure part after every merge: about 255 Linux job-hours a day,
69% of it the 44 lab shards (about 9 CPU-hours a merge), 46% of lab shards cancelled and
102 of 184 runs re-reporting a known lab red. Now:
- **Main checks** (`mainchecks.yml`, below; `reach.mjs` on main, `selectMain` in `scripts/checks.mjs`) runs the node
  parts (`logic`, `sound`, `sound2`) and the `always` checks every time, and the lab and
  browser checks the batch's diff reaches when they are at most a quarter of them (`WIDE`).
  A wider reach, or one it cannot read, defers the lab and browser to the sweep. Replayed
  on 235 merges of that week: 157 deferred, 78 narrow.
- **The nightly sweep** (`sweep.yml`, started by the first merge after 07:00 UTC, else by
  its 11:17 UTC cron, and by hand: the release train starts one at its cut) runs every Measure part on main's head on GitHub's Linux runners, and
  every Mac shard on the MacBook Pro when its probe says the Mac is the checks' tonight (below), never cancelled, and skips a tree it has already swept green. On a red, its
  `Which merge turned it red` job runs `npm run culprit -- --reds <run>`, walking main's
  checks and sweeps as one list to the merge that turned each check red. Its next step prints
  `npm run culprit -- --standing --run <run>`: which reds are new and which were red
  already, each Mac's against its own earlier nights (19ak-77b; a red only one Mac has
  is that Mac's standing red, not a new one each time the shards change Macs).
- **Why a merge starts it:** the cron came six hours forty late (2026-12-22 and 12-23).
  The last step of `deploy.yml`'s first job runs `scripts/sweepdue.mjs --dispatch`, and the
  sweep asks the same question as it starts, so one night is swept once: a run stands down
  if one created since 07:00 UTC is waiting, running or ran its checks, or the head was
  already swept green. A run that itself stood down is no sweep. A hand run always sweeps. On a night with no merge after 07:00 the late cron is what is left
  (one night in the ten counted).
- **No watchdog** (19ak-70c): its `hosted` re-runs were every-part runs (a
  `workflow_dispatch` is not a push), about 108 Linux job-hours that week.
- Estimate: main about 32 Linux job-hours a day (from about 255); PR runs about 35,
  unchanged. For every part by hand, run `sweep.yml`; a hand run of
  `deploy.yml` only publishes.

**Two channels** (PLAN.md 13-train-5, the owner, 2026-12-18: offer the newest build beside a
stable one). One Firebase site carries both: Stable at the root of chromaglass.art, Latest under
chromaglass.art/latest/. `scripts/channelbuild.sh` builds each commit in its own worktree
(Stable with base `/`, Latest with `--base /latest/`), lays them into one `dist` and writes
`version.json` (`sha`, `channel`) at both paths. `Build and deploy` builds main as Latest
beside the Stable commit it reads from the live `/version.json` (the first deploy, finding no
such file, makes its own commit Stable and warns). Only a `workflow_dispatch` run with
`promote=<sha of main>` moves Stable, in the `Promote to Stable` job, which rebuilds that commit
at the root beside the newest main at /latest. The Mac release train runs it at 7 PM Pacific
after its review; a rollback is a promote of an older sha. Both jobs share the
`firebase-hosting-live` group (never two publishes at once, since each uploads the whole site).
Latest is main's newest commit when a job publishes, not the commit whose run it is (since
2026-12-27, when the older of two merges published second and took Latest back;
`npm run latestorder`). So a merge can go live in another merge's run, and its own may read
"cancelled": what is live is what `/latest/version.json` says. To put Latest back on purpose, run
`deploy.yml` by hand with `latest=<older sha of main>`; it stays until the next publish. Re-running
an old deploy publishes main's newest.
GitHub keeps one waiting run per group and cancels the older, so a promote still waiting when
another merge's deploy queues is cancelled: whatever starts a promote checks that it went green
and runs it again if it was cancelled. After the first channel deploy (the merge that added
`channelbuild.sh`), a root with no `version.json` stops the deploy rather than making main Stable;
a promote sets it again. Both jobs
read both `version.json` files back before going green (`channelbuild.sh verify`). The
`deploy` job's name is kept, as scorecard and mainhold read it; "live" in what
follows means Latest. Same origin, so sign-in and the Workers need nothing new; the root
service worker leaves /latest/ alone and the /latest/ one is scoped to it (`npm run latestpath`).

**When the site's storage is full** (2026-12-25: every deploy ended in "You have exceeded the
Hosting storage quota"). Firebase keeps every release ever published, and 62 filled it. Since
PLAN.md 13-train-10 every deploy deletes all but the newest twenty copies before it publishes (its
step `Delete old copies of the site`; a failure there is a warning and the deploy goes on), so
this should not come back. If it does, a hand run of
`deploy.yml` with `free_space=list` says which old copies it would delete, and `free_space=delete`
deletes them (job `Free hosting space`): they do not come back. The
copy being served, Stable and Latest together, always stays. It shares the deploys' group, so
start it when no deploy is waiting (the older waiting run is cancelled), then re-run main's
newest failed deploy.

**And the deploy does not wait for them** (PLAN.md 19ak-21, the owner, 2026-11-22: "I
would much rather release shit that crashes and deal with a couple bugs here and there.
Let's get shit live quicker."). `deploy.yml`'s `Build and deploy` job needs only the
gate (`verified`, a few seconds): a merge is live in minutes, built from the tree its PR
ran the fast checks on. The Measure parts are a report beside it, and a red there is a
live bug to fix.

**Main's checks are a run of their own, one per batch of merges** (`mainchecks.yml`, the dev
audit of 2026-12-24, fix 4). They were a job of `deploy.yml` until 2026-12-25, one suite at a
time with one waiting (50h-9d). In the week to 2026-12-24 that workflow ran 399 times on main
and no run was green as a whole: 293 cancelled (a waiting suite replaced by a newer merge's)
and 104 red. Now `deploy.yml` answers "is it live" and `mainchecks.yml` "is main good":
- **When one starts** (`scripts/mainchecksdue.mjs`, asked by every deploy's first job and by
  each suite's last): 5 merges since the last suite's head, or 30 minutes since it started,
  and never while one is waiting or running. So a started suite always finishes, and none is
  ever cancelled for a newer tree. Replayed on 51 merges 12 minutes apart with a 45-minute
  suite: 13 suites, none overlapping, every merge answered within 103 minutes.
- **What is left at the end of a burst** (under five merges, inside the half hour) waits for
  the next merge or the nightly sweep. To have it now: Actions, "Main checks", Run workflow.
- **Which merge broke it**: a suite covers every merge since the last one that answered, and
  `npm run culprit` ranks them by what the red check reads. `npm run mainhold` (two red in a
  row), `flakes` and `fingerprints` read this workflow's runs, and `deploy.yml`'s older ones.

A broken build still publishes
nothing (the build step fails first).

- **Measure** (ubuntu, eight parts side by side, 6–21 min each; GitHub's runners come in
  speed tiers about 2x apart, so a part sized on a fast one can meet its 25 on a slow one,
  PLAN 19k-11): typecheck, every script
  parsing, the workflows linted (`actionlint`), the shaders compiling on SwiftShader, and
  the node harnesses. A PR whose diff is only check scripts, manifest entries, the npm
  scripts checks run and documents runs only the Measure checks it reaches (PLAN 19k-4;
  `always` entries in `scripts/checks.json` hold the rest), and the deploy never takes
  such a run as proof of a whole tree.
- Which checks each Measure part and Mac shard runs is `scripts/checks.json`; each job's
  one `The checks` step runs its shard's list (`scripts/checks.mjs --ci`), each check in a
  `Run <command>` log group, a red one an error annotation with its name and FAIL lines,
  the job summary a table of every check's time.
- **Check changes named** (`scripts/checkguard.mjs`, a step of the PR's `Measure`): a PR that moves a
  check's bar or input names each change in its body under `Check changes:`, or is red.
  Re-run the failed job after editing the body; no push is needed.
- **What the change reaches** (`scripts/reach.mjs`): before 19ak-20, a PR that changed only Markdown,
  `.claude/`, `ios/`, `desktop/`, a workflow that never runs a Mac shard or the scripts
  that check the workflows (`closedruns`, `macqueue`, `deploygate`) skips the
  Mac shards (Measure still runs), and the deploy gate never trusts such a run. A PR
  whose Mac-reaching change is only check scripts, manifest entries or the npm scripts
  checks run runs only those checks' shards (PLAN 19k).
- **The site's files on the Mac** (PLAN.md 19ak-2, gone with 19ak-20): a PR that changed `src/`,
  `public/` or `index.html` runs the Mac checks that read them, not all 96: the 28 that
  open or build the app always, and of the 68 lab checks those whose bundles import the
  file (`checkReads` in `scripts/checks.mjs`, esbuild's import graph; the reach job
  installs esbuild alone). Measure still runs in full. Such a run is "partial" to the
  deploy gate, so main's deploy runs every shard.
- **Quarantine** (PLAN.md 19ak-1): a check's entry in `scripts/checks.json` can list
  known-flaky FAIL lines under `quarantine`, each with its plan id and an end date at
  most 21 days out. Until then, on a pull request, a check red only on those lines is a
  warning (⚠ in the job summary) and its job stays green; any other FAIL line, a
  timeout, a crash, a check that stopped before its closing count, or the end date
  passing, and it blocks as before. Until 2026-12-06 main's deploys honour the same
  entries (the owner's choice, PLAN.md 19ak-18: four deploys in a row were red only on
  known flakes and the site stopped updating); from that day, set by
  `MAIN_QUARANTINE_UNTIL` in `scripts/checks.mjs`, main's deploy holds every line to its
  bar again, and a run outside CI always does. Since 19ak-21 a deploy publishes without
  waiting for its checks, so on main an entry now only keeps a known flake from turning
  the after-the-fact report red, which is what makes a red report there mean a live bug. Bars never move for it, and adding one or moving its end later is a check change the PR
  names (`checkguard`). A red run on a line the PR cannot move is re-run by its
  **failed jobs** only, never all jobs.
  One exception to "main's deploy holds every line", the owner's choice (PLAN.md
  19ak-10, 2026-11-21): a deploy that trusts a PR's green run (`deploygate.sh` rules 4
  and 5) trusts it even when a quarantine held it green, so it does not run the
  quarantined line itself; a deploy that runs its own checks holds it from 2026-12-06.
- **The Mac waits for the typecheck** (`Compiles, before the Mac`, PLAN.md 19ak-3c):
  `tsc --noEmit` on ubuntu beside `reach`; a sweep of a tree that does not compile takes no Mac.
- **A whole run re-run skipped the shards that passed** (PLAN.md 19ak-3a, gone with 19ak-20): on attempt 2
  or later of a PR run, `reach` drops the Mac shards an earlier attempt of the same run
  passed. "Re-run failed jobs" already starts only the red ones.
- **WebGPU (macOS)**: the lab and app checks on Metal, sharded into parallel
  jobs; the job named exactly `WebGPU (macOS)` is green only when every shard is, or when `reach` skipped them all.
- Since 19ak-20 no PR run is whole, so rules 4 and 5 below never hold and every
  deploy that builds runs its own checks in full. Before it: a deploy skipped the checks when main's new tree is the exact tree its PR's
  `Checks` run passed on (the PR's head contained main when it merged;
  `scripts/deploygate.sh`). Since 2026-10-04 (the owner's choice) it also skips
  just the Mac shards, running Measure, when the PR's green run tested an older
  main and the site files the PR changed (src/, public/, index.html, the build
  config, package.json beyond its scripts) are not ones main changed since, and
  no deploy since went red. Otherwise the deploy runs them in full. And when no
  file the site is built from differs from the commit that is live (a docs, check
  or workflow merge; PLAN.md 19j), the deploy checks and publishes nothing, green in
  seconds. A run started by hand always checks and deploys.
- **The Mac shards run once a night, on the MacBook Pro** (PLAN.md 50h-10, the dev audit of
  2026-12-24). Until then every deploy sent its five `WebGPU (macOS)` shards to whichever
  of the owner's two Macs was idle, and on 2026-12-23 all 65 of those shards failed, 22 Mac
  hours, holding the film queue ahead of the readings the Macs are for; a red also flipped
  between "the Air's" and "the MacBook Pro's" as shards swapped machines. Now a deploy
  calls `checks.yml` with `mac: false`, and `sweep.yml`'s job `Does the MacBook Pro take
  tonight's Mac shards` (`scripts/macrunner.mjs`) hands all five to the runner that carries
  the label `owner-mac-b`, one after another, when that runner is online and
  `scripts/maclanes.json` (the hold calendar: a lane's `held` switch and its `holdDates`,
  Pacific days) does not hold the Mac within the next fourteen hours; each shard asks the
  calendar again as its first step and stops on a held Mac. Otherwise the night
  has no Mac shards and the job says why in a notice: nothing falls back to the Air or to
  GitHub's macOS machines. Never a pull request's run: the runner's job-started hook
  refuses all but main's `sweep.yml` (and main's `deploy.yml`, which no longer asks). A
  hand run of `sweep.yml` takes the Mac only with `mac` ticked. Setup, pausing it for a
  show, the calendar and what a job there can reach: `docs/mac-runner.md` (PLAN.md 19ah).
- **Some Measure parts can run on the owner's Macs, at night, behind a switch** (PLAN.md
  50h-4b). The repository variable `HOME_PARTS` (a runner's own label to a list of parts;
  unset, the default, is off) is read only by main's `sweep.yml`: its job `Which Measure
  parts the owner's Macs take` (`scripts/homeparts.mjs`) gives a part to a Mac when exactly
  one runner carries the label, online, and the calendar does not hold that Mac, and
  `checks.yml`'s `home` input routes it there. `logic`, `sound` and `sound2` qualify
  (no page, no install), and the lab parts, which run in both places until they agree (50h-25,
  below); a pull request's and a deploy's parts are always GitHub's. On the
  Mac the part runs inside `maclock run --priority film`, behind readings and shows.
  `gh variable set HOME_PARTS --body '{}'` turns it off. The rest: `docs/mac-runner.md`,
  "Measure parts on a Mac".
- **Lab parts on a Mac** (50h-25, `scripts/labhomes.mjs`). A lab part named in `HOME_PARTS`
  (`lab*` is all of them) gets a second job, `Measure · labN on a Mac`, which draws on Metal.
  A check that has not agreed yet runs in both places: on the Mac it is on trial (`△` in the
  log, a warning when red, never a red run) and Linux's answer is the one that counts. Green in
  both places in two sweeps running, `npm run labhomes -- --agree --write` puts it in
  `scripts/labagreed.json` by pull request; from then the Mac's answer counts, and Linux leaves
  the check out on the nights a Mac has its part, only those. A check with `"home": "software"`
  (it opens the software renderer by name), `"home": "speed"` (its bar is a time) or
  `"home": "pull request"` (a sweep never asks it) in `checks.json` never leaves Linux: eight of
  the 149.
- **Readings and show jobs go ahead of shards** (50h-10): `maclock run --priority
  show|reading` (or `CG_FILM_PRIORITY`) puts a job ahead of every waiting film and of the
  shard's next turn, never ahead of whoever holds the lock now. A shard gives a show job
  or a reading that is next in line up to 45 minutes (`CG_MACBUSY_PRIORITY_TURN`), where a
  film gets 15, so its step's bound is 139 minutes and its job's 165
  (`scripts/filmturn.mjs --selftest` holds the sums).
- **Short jobs take turns between long ones** (50h-21, `scripts/macturns.mjs`): `maclock run
  --short` is stopped after five minutes and goes ahead of long jobs that were there first,
  one at a time, for up to ten minutes before the next long one. A job that has waited four
  hours goes ahead of readings and films. A long job may offer a turn between two of its
  pieces (`maclock offer`). How to use them is in `docs/mac-runner.md`; `npm run macturns`
  holds the rules, with older copies of the script in the same line.
- **One film at a time on the owner's Mac (the film queue)** (`scripts/maclock.mjs`, PLAN.md
  19ak-23): `launchChromium` (`scripts/chromium.mjs`), `npm run desktop`, and the standalone
  browser scripts (`caption.mjs`, `codecblip.mjs`, `detail.mjs`, `webgpu-smoke.mjs`) all
  acquire `~/cg-scratch/film.lock` in a queue (`~/cg-scratch/film.queue/`: show jobs, then readings, then films, first come first served within each) before
  launching Chromium or Electron, after waiting on any deploy mark (`macdeploy.mjs`), and
  release on exit. For an ad-hoc Playwright script outside the repo, wrap it with
  `npm run maclock -- run -- <cmd>` (or copy `scripts/maclock.mjs` and `scripts/macturns.mjs` to
  `~/cg-scratch/bin`); check which Mac and who holds or waits for it with `npm run maclock -- status`
  (`--json` includes `mac: { id, label, brand, model }` for scripts). Stale recovery: a lock whose `pid:` has exited is freed at once,
  and any lock older than its `timeout:` plus 60 s (or mtime for a hand-written one-line lock)
  is freed and logged to `~/cg-scratch/film-lock.log`, using an atomic rename-and-compare so
  two waiters never delete a fresh third-party lock. Inside CI (`GITHUB_ACTIONS`) and off
  macOS it is a no-op unless `CG_FILM_LOCK` is set; `scripts/macbusy.sh` still checks
  `node scripts/maclock.mjs status --json` so a shard waits for a live film that holds it
  (up to ninety minutes, then it is red naming the holder). Variables: `CG_FILM_LOCK` (override lock path),
  `CG_FILM_LOCK_TIMEOUT_SEC` (default `5400`), `CG_FILM_LOCK_HELD` (set to the holder pid
  so nested child launches do not self-deadlock).
- Where each job runs is worked out in its own `runs-on:` line from whether the repository
  is private: GitHub's machines while it is public, the owner's Macs once it is not
  (`docs/mac-runner.md`, "When the repository is private"; `npm run homeruns`, 19ak-98).
- `status.yml` labels an Antigravity PR (a branch under `antigravity/`)
  `ready-for-review` and comments `READY #<n> <item> head <sha>` when `Checks` goes
  green on its current head, and takes the label off on the next push or a red run
  (`docs/handoff.md`, "Ready, review, merge"; PLAN.md 19al).
- **Main held red** (`status.yml`'s hold job, `scripts/mainhold.mjs`, PLAN.md 19am): while the same
  job (a Mac shard, a Measure part, the build; not the two summary jobs) is red at its
  newest two results on main, counting only the deploys that ran it (cancelled ones, a
  docs-only deploy and one with no Mac shards are left out for the jobs they did not
  run), main is held. The first deploy that runs that job green, or whose PR passed
  its exact tree, lifts it. `npm run mainhold` says whether main is held;
  `-- --history 40` replays the rule over the last 40 deploys.
  The hold is news, not a gate (19am-2): a PR green on its own checks merges while main
  is held (the owner's standing yes, 2026-11-22), and the fix for the held check goes first.
  Until 2026-12-24 the hold was also a commit status on every open PR, `Main not held red`,
  red while main was held and green on a PR labelled `fixes-main`. With the Mac shards red
  on every full deploy from 2026-12-19 it marked every open PR red for five days, whatever
  the PR changed, and the owner had it taken off (19ak-77): nothing posts a red status now,
  the job no longer runs on pull requests, and there is no `fixes-main` label. Run by hand
  (`PR status` → Run workflow), it answers any red mark still on an open PR's head with a
  green one of the same name (a status cannot be deleted) and prints the hold in its log.
  A 5xx from GitHub is retried four times; a deploy whose jobs still cannot be read is
  left out with a log line.
- Superseded PR runs are cancelled, and so are a PR's runs still queued or going
  when it merges or closes (`status.yml`). `gallery.yml` (every preset
  photographed), `controls.yml` (every control measured), `pixels.yml` (every
  look at a laptop's size, one to one, with the cell's lattice measured) and
  `film.yml` (every look filmed and measured against real shows: swells, calm,
  black, sync by section) run by hand; the first three also on a PR labelled
  `gallery`, `controls`, `pixels` or `showreel`, which a session can add; `labels.yml` is the
  one workflow that listens for those labels and calls the one asked for.
- A pull request's Mac app job (`desktop.yml`, the native app) or iPhone app job
  (`ios.yml`) that GitHub cancels because it never got a Mac ("The job was not acquired by Runner of type hosted even after multiple
  attempts", GitHub's macOS arm64 capacity, 64 of 68 such cancels on 2026-12-22) is
  asked for again by `macretry.yml` (`scripts/macretry.mjs`, 19ak-72; the iPhone app
  since 19ak-77, five such cancels in the 24 hours to 2026-12-24), up to three
  attempts of the run, only while the pull request is open at that commit. A job that
  ran and failed, or was replaced by a newer push, keeps its result.
- **Which pull requests build an app** (19ak-95, 2026-12-26): only one that changes that
  app's own code (`paths:` in `desktop.yml`, `ios.yml`, `android.yml`). Until then any
  change under `src/` packed the Mac app: 139 of the last 200 pull requests, 18 with the
  list as it is now. A `src/` change that breaks an app is caught when the release train
  builds it, as a held release that no installed copy receives before it is checked; to know sooner, run
  the workflow by hand on the branch. A pull request's Mac build uploads nothing, and its
  Android and iPhone files are kept a day.
- The Electron app (`desktop.yml`'s `build` job) is not built on a pull request since
  19ak-77: the shows run on the native app and Electron is kept as a spare, so its
  build spent a GitHub Mac per push and was one more job to lose to capacity. Since
  2027-01-01 (13-electron-off, the owner's word) a run by hand does not build it either:
  `build` and `release` run only while the repository variable `ELECTRON_BUILDS` is `on`,
  which only the owner sets, and a run that would have built it (the `release` box, or no
  box at all) runs `electron-stopped` instead, which builds nothing and says so in a
  warning. `npm run macguard` holds the three lines (`scripts/macretry.mjs --selftest`). The native jobs, the
  promote and the public downloads do not read the switch. `npm run desktop` still checks
  the Electron app from a checkout, and nothing of it is deleted before the owner says so
  (`docs/plan/60-native-app-2.md`, "Taking the Electron app out").

When CI is red, use the `steward` skill.
