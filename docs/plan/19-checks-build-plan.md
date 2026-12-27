# 19. The checks, the build and the plan itself

This section is in 4 files, cut between items: `19-checks-build-plan.md`, `19-checks-build-plan-2.md`, `19-checks-build-plan-3.md`, `19-checks-build-plan-4.md`.

Found 2026-09-28 by reading `.github/workflows/`, `scripts/` and the build, and by
reading 14 recent `Checks` runs and 96 `gallery.yml` runs through the Actions API.
19a, 19b and 19h have shipped since (#234, #239). The first two cost the most: they are much of why a deploy took 37 to
77 minutes on 2026-09-27. (Numbered 19 because 16 and 18 are in flight, in #204 and
#207.)

## 19a. `gallery.yml` holds the Mac runners
**Partly shipped**: `gallery.yml` now runs only by hand or on a PR labelled `gallery`, and `closed.yml` cancels a merged PR's queued runs. The measure after a day's PRs, and more Mac runners (19g), are below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Measure after:* `npm run macqueue` over a like window once a day's PRs have run: the
gallery's share should be its labelled runs only, and the shards' mean wait below 19
minutes for the same number of open PRs. Left for the owner, since only a setting or a
bill changes it: more Mac runners at once (19g).

## 19b. Measure is near its timeout, and its first red hides the rest
**Shipped**: Measure runs as three parts side by side, each step with `!cancelled()`, with `npm run wgsl` and the script syntax check in it. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

## 19c. Checks that can pass without measuring, and checks nothing runs
**Partly shipped**: the `wall`, `startup` and book-pairing reds listed as fixed are mended. The checks that can still pass without measuring, and the open lines, are below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

- `crash.mjs` waits 20 s for the GPU to draw, with `.catch(() => false)`; if it does
  not, the screenshot, loss, recovery, stall and fatal checks print `skip`, and the exit
  counts only FAILs. On a Mac runner that comes up with no adapter (§0 records one, on
  #189's deploy) the tools shard is green having tested none of them. `PHONE_GPU`,
  `SQUEEZE_GPU` and the `bands` rule under `CI` turn such a skip into a FAIL;
  `CRASH_GPU=1` on the shard would (`docs/crash-plan.md`).
- Thirty scripts in `package.json` run in no workflow. Most are hunts, benchmarks or
  tools for a hand, which is right. Four are not: `shelf` (CLAUDE.md asks for it on
  every sound change, and it is the only check on `plateDrone` and on the music's
  CORS), `sw` (the service worker's black-screen guard, and 14h's measure), `bubbles`,
  and `songs` (pure node, 15 checks in 0.05 s). `README.md` says every push to main runs
  its ten harnesses; `detail` is in no workflow.
- `scripts/check.mjs` finds the Measure steps by their `npm run` lines, so it leaves out
  `remotemix`, which Measure runs as `node … scripts/remotemix.mjs`.
- No harness reaches `songMap` and its worker, `plateDrone`, `controllerSurface`,
  `evolution`, `fingerprint`, `lyrics`, `musicDb`, `castProtocol` or `videoSense`
  (followed through every harness's imports with esbuild's metafile), and none opens
  `?cast`, so `CastDisplay` has no check (S15 in `docs/stability-plan.md` needs one).
  **Partly done:** `npm run rewall` (S15's wall half) opens the projector window from the
  show and asks its mirror; a receiver (`?cast` with no opener) is still unchecked, and
  rewall's "frames reach the wall again" line runs in Measure, where no frames are drawn,
  so it prints rather than asks until a Mac shard runs it.

- ~~`wall`'s busy phase half a refresh behind cannot see the gate turning down the show's own next frame on a runner whose two windows are handed different refreshes~~ **Done.** Story in `docs/plan-shipped.md` §19c (moved 2026-10-29, 19m-2).
- `render-app`'s "the live loop draws again after every render" wants more than 5
  frames in the half second after each render, and read 5 after render M (music
  playing, a blackout near the end) on #236's show shard (2026-10-03), where the last
  dozen runs read M 10 to 26 and once A 11. A starved runner can stall the loop for
  a moment after a render, so the line judges the runner as well as the loop. What it
  means to ask is whether the loop resumes at all: count frames until a fixed number
  have been drawn, with a long limit, rather than frames in a fixed half second.
  **After L, done (#549, 2026-10-28):** L (the GPU lost mid-render) counted the frames
  in the half second 4 s after the render, so it timed the runner's new device: 33 to
  47 on quick runners, 0, 2, 5, 6 and 11 on slow ones across eleven show jobs on seven
  branches that day. It now takes the half second again and again for up to 20 s until
  one draws more than 5 frames the live show heard (`hearing.frames`, which a loop
  spinning on a lost device does not move), the same bar, and prints how long the loop
  took to come back; the 20 s limit is unmeasured until those prints are read. The other renders keep the one half second; M's 5 of 2026-10-03 is still
  open under the same reading.
- ~~`startup`'s "no stop in the opening" charges Chromium's hold at the GPU's start to the page~~ **Fixed 2026-10-04** (`scripts/pagehold.mjs`). Story in `docs/plan-shipped.md` §19c (moved 2026-10-29, 19m-2). *Still open:* the
  page's code after a GPU promise that ends exactly where Chromium's hold begins, with
  nothing between, still goes to check 4; which promise settled at 1.0 s on that run
  is not known (the opening line now names it); and the rule's cases could run in
  Measure, being pure Node, if #239's owner of the workflows adds them.
- ~~`startup`'s reds on PRs that never touched the opening, after #242~~ **Fixed 2026-10-04.** Story in `docs/plan-shipped.md` §19c (moved 2026-10-29, 19m-2). *Still open:* 4b's hold, since
  #249 asked for the display first, is the GPU process compiling it while Chromium
  readies the page (2.92 to 4.00 s on the four runs since #254, against a 4.5 s cap
  and 1.54 to 3.50 s before #249): the page's own compile inside the window 4b excuses
  as Chromium's. A compute kernel first would put it back; it costs the opening the
  display's seconds at the end.

*Fix:* `CRASH_GPU=1`; `songs` into Measure; `shelf`, `sw` and `bubbles` on a Mac shard,
or written into CLAUDE.md as by hand; `check.mjs` reading `scripts/*.mjs` paths as well
as `npm run` names. Each new check held red by the `check-skeptic`.

## 19d. The build and what it ships

- ~~`startup` 1b, "nothing to compare", after #283~~ **Fixed 2026-10-05.** Story in `docs/plan-shipped.md` §19d (moved 2026-10-29, 19m-2). *Still open:* read the first Mac runs' prints to
  see the follow stop (#283's run: 11.27 s from 5.20 s) carries first uses too; if it
  does, the one-second window is that same compile and could go.
- The main route loads about 527 KB of script gzipped (1.68 MB raw): the App's chunk
  236 KB, the engine's 186, React's 66. Only the routes are lazy (`main.tsx`: the App,
  the remote, the cast). `motion` is 42 KB of it, for 53 simple uses in six components;
  the phone's stage, the guide, the recorder, the MIDI panel and controller surface, the
  designer and Settings could each load when first opened. Do it after 14h's precache,
  since every lazy chunk is one more file that can be missing at a venue with no
  internet.
- No source maps are built, and the engine's chunk is named after its first module,
  `castProtocol-*.js`: a crash report's `App-*.js:1:NNNNN` cannot be read back to the
  code, and a GPU crash reads as a fault in "castProtocol" (`docs/crash-plan.md`).
- No workflow sets `permissions:`, so every job runs with the repository's default token
  scope, which `actions/checkout` leaves in `.git/config` while a PR's own scripts run;
  `FirebaseExtended/action-hosting-deploy@v0` is a movable tag handed the Hosting
  service account. Pull requests from forks get no secrets (`pull_request`, not
  `pull_request_target`), which is right.
- `package.json` has no `engines` where the harnesses need Node 22.6 or later (type
  stripping), and `README.md` says 18. `autoprefixer` is unused (no PostCSS config, and
  Tailwind 4 prefixes for itself); `vite`, `@vitejs/plugin-react` and
  `@tailwindcss/vite` are build tools listed as dependencies; several are a major
  version behind (vite, TypeScript, the React plugin, lucide).
- The Geist font's `@import` is dropped by the build; that is in #207, with 14h's fonts.

*Fix:* `sourcemap: 'hidden'`, the maps kept as a deploy artifact and not served, and
`manualChunks` naming the engine `engine`; `permissions: contents: read` at the top of
every workflow, and the Firebase action pinned to a commit; `engines` and the README;
the dependencies moved or dropped. *Measure:* the built chunks' names, and a report's
frame read back through its map by the `crash-triage` skill.

## 19e. The harnesses as code

Shared helpers exist and are used (`chromium.mjs` by 54 scripts, and `lab`, `frame`,
`judge`, `layoutProbe`, `media-read`), but 80 scripts define their own `check()`, 46
start their own `vite preview`, 40 wait a fixed two to four seconds for a server rather
than asking it, and 12 copy the same port probe. Default ports collide: 4351 is four
scripts' default (`bottles`, `moving`, `render-app` and `mirror.mjs`), 4331 three
(`crash`, `ears`, `stages`) and 4326 three (`fx`, `shots`, `sw`), which matters when a
session runs two at once. On the Mac shards seven checks called through `npm run`
(`webgpu`, `qa`, `fx`, `magnet`, `depth`, `wall`, `startup`) build again after the
shard's own build, about 6 s each; in Measure `layout`, `phone` and `applink` each build,
while `remotemix` depends without saying so on an earlier step having built `dist/`.
`dc.mjs` at the root and `scripts/_diag.mjs` were wired to nothing, and `dc.mjs`
hard-coded `/opt/pw-browsers/chromium`, which `chromium.mjs` exists to avoid. **Both
are deleted** (#589: `git grep` found them only in this sentence, the archive and one
line of `scripts/checks.json`, the parse loop, which no longer names `dc.mjs`).
`actionlint`, which CLAUDE.md asks for on a workflow change, is in no image and no job.

*Fix:* a `scripts/harness.mjs` with `serve()` (port 0, polled until it answers) and
`check()`/`summary()`, taken up by new scripts first; the shards calling scripts
directly, as `checks.yml` already does for some; the strays deleted or wired;
`actionlint` in Measure.

## 19f. The plan and the docs, out of step with the code
**Partly shipped** (#245): the first three notes of docs out of step with the code are fixed. What is left is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (#245, #230): the order of work replaces "What comes next", the openings say what is built, `docs/judging.md`'s numbers are unique, the "one home" table is written. Story in `docs/plan-shipped.md` §19f (moved 2026-10-29, 19m-2).

- The Mac checks that went red once on trees that did not touch them are written in
  both §0 and §11 (the Finger's "adds none", the mirror's "nowhere else", `startup`'s
  3.52 s): one list would say which are still open.
- `docs/roadmap.md` is headed "Updated 2026-09-20", lists §3's drops as in flight
  (shipped, #163), the rig as not begun with R7 to come (R7 is §11, shipped), and Stage
  1's "the press and the lift" as open (§10 step 4, #185).
- `docs/judging.md` has two §10s and two §16s; §12 and CLAUDE.md cite §16 for the
  iPhone, and 9i cites §16 for the Magnet's fingers.
- `docs/webgpu-plan.md` counts about 101 dispatches a step and `docs/evaluation-2026-09.md`
  24 Jacobi iterations; the multigrid's step is 440 to 530 (`docs/webgpu-plan.md` H2c).
- `README.md` still asks for the laptop window to be kept visible "since the browser
  stops drawing a hidden window"; the projector window drives the frames now, and the
  ear hears behind it (14a).

*Fix:* one pass over each in a docs-only PR, at a moment when no other session has these
lines open (#209 has "What comes next" and the operating rules open today).

## 19g. More Mac runners than the account's hosted ones

Even without the gallery, ten open PRs ask for forty Mac shards of about eleven minutes
each, about 440 runner-minutes, against a cap of five to eight Mac jobs at a time: an
hour and a half of queue for the last PR in line. Three ways to add runners, each the
owner's call: a self-hosted runner on the owner's own Mac (a real GPU and free; but on a
public repository a fork's pull request could run code on that machine unless
"Require approval for all outside collaborators" is set under Settings → Actions, and
`runs-on` would need a label that only same-repository PRs use); GitHub's larger macOS
runners (paid by the minute, on a Team or Enterprise plan); or fewer, longer shards,
which costs each PR more wall time to save the setup overhead, under a minute a shard
today, so not worth it. Also worth having: the deploy gate skipping more often, which
the owner's "merge behind main" rule (2026-09-28) trades away; 191 deploy minutes in the
window above.

## 19h. What a red PR costs, and which reds were the PR's own
**Partly shipped**: Measure in three parts, the reach filter for docs-only PRs, the evened shards and the deploy's skip of a second Mac run are in. What is left is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Measure after:* the shards' medians and maxima, and the PR runs' red rate by line, over a
like day (`npm run macqueue -- --hours 24` for the time).

*Left:*

- **19h-1. The drop map's "nowhere else" after #225.** Red on #237 (closed.yml, its
  check and PLAN.md) with #225 in it: drops 1 and 2 clean, then the far plate drifts from drop 3 (drift 1.0 → 28).
  Another source moving the whole plate, as the held press was. Handoff:
  `handoff/ci-overhaul/mirror-nowhere-else-after-225.md` in the project's files.
- **19h-2. The phone's second finger lays a third as much as the first, or nothing.** "A 23
  steps, B 11 steps" with both down; the same pixels land on different cells run to run.
  Reads as a multi-touch Drop bug. Handoff: `handoff/ci-overhaul/phone-two-finger-drop.md`.
  **Found (#240): not a multi-touch bug.** The one-finger-at-a-third reds were the fingering
  push #222 took out, which threw away up to 60 % of a held pool by where and when it was
  laid; `grating`'s §6 holds two Drops at ten moments and reads the old push 0.40 apart,
  today's 1.00. The rarer case of both fingers low at once is still open (batch 11's
  two-finger entry), and `phone` now prints what the plate gained of what it was handed.
  *Shipped so far:* the 2026-10-05 reading of the two both-low reds (not the touch path; two leads). Story in `docs/plan-shipped.md` §19h-2 (moved 2026-10-29, 19m-2).
  **Cause found 2026-10-25 (4 reds of 169 Mac runs, 10-18 to 10-24): the check read the
  plate in the frames after a rebuild, the dye was not lost.** All four print the same
  states: 384² solvers #1 and #2 through the hold, 256² solvers #3 and #4 after it (the
  governor stepped the grid down in the 700 ms after the lift), "the plate gained −6 to −8
  of 411 to 570 handed it" from the snap, and in the same line each plate's own sums, read
  a moment later, at 435 to 595. A rebuilt solver opens on the plate its predecessor handed
  over on the GPU (`handOver`), but the CPU copy every reader sees (`readDensity`) is fresh
  until the new solver's first readback lands, and the snap read that. The check now waits
  for the same solvers on two looks and three readbacks since the first (up to 3 s) before
  it snaps; no bar, cell or hold moved. Named, not done: for those few frames after a
  resolution change every reader of `readDensity` sees an empty plate (bubbles, the
  regulator's reading); the app could keep the old reading until the new one lands.
  *Shipped so far* (2026-10-10): the red line prints, before, held and after, the engine, grid, plate, clears, drains and each solver's steps and readbacks. Story in `docs/plan-shipped.md` §19h-2 (moved 2026-10-29, 19m-2).

## 19i. A green Mac result carries across a merge of main

**Shipped** (#429; carrying fixed in 19k, #502, since until then it asked for four shards
where there were five and so never carried) Story in `docs/plan-shipped.md` §19i (moved
2026-10-29, 19m).

## 19j. A merge with no site change deploys nothing
**Shipped** (#253): a merge that changes no site file deploys nothing, checking and publishing nothing and green in seconds (`npm run deploygate`). How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

## 19k. One manifest of checks
**Shipped** (#502): `scripts/checks.json` holds every check CI runs (180 steps, in order, with their comments), `checks.yml` runs each Measure part and Mac shard from it (`node scripts/checks.mjs --ci <shard>`), a PR whose Mac-reaching change is only check scripts, manifest entries or their npm scripts runs only those checks' shards, and `npm run quick` runs the checks a diff reaches, side by side. The story is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

Found with it: **19k-1** (the guard reads the manifest), **19k-3** (`actionlint` runs in Measure
from a pinned release), **19k-4** (Measure runs only the checks a diff reaches) and **19k-5** (the
side-by-side reds) **shipped**, with the two reviewer nits on #504 (the stories are in
[`docs/plan-shipped.md`](docs/plan-shipped.md), under the same numbers). Open:

- **19k-7** (S): **shipped**, `npm run scene`'s cost bars time the main thread
  (`process.threadCpuUsage()` after a `process.cpuUsage()` call), not the whole process, and the
  worst-frame bar is 12 ms, not 20 (`--slow k` shows it red at 2 to 3x). Story in
  `docs/plan-shipped.md` §19k-7 (closed draft #551, rebuilt on main 2026-11-07). Open:
  - **19k-7a** (S): the worst frame is nearly always the still room's first optimised one, the
    optimiser's main-thread work, and that is where what is left of the noise lives: in a cloud
    session 1 run of about 120 read past 12 ms at 1x (14.6, with the VM's steal time climbing)
    and 1 in 50 read a still-room median of 2.28 against 2. Measure's runner read 3.6 ms and
    0.48. If either goes red on CI on a tree that did not change the sensor, time the first
    room's cold frame as its own line and hold the warm rooms (0.5 to 2 ms peaks) to a bar of
    their own, which would catch a stall in a warm room the 12 ms bar lets through.
- **19k-2** (E, S): measure what 19k claimed, over the next 25 merged PRs after #502: Mac minutes
  on check-only PRs (the replay over #433 to #497 said 1,325 then, 275 under the rule), Measure
  wall time on the check-only and document-only ones (19k-4: before it, every PR waited for the
  slowest part, 12 to 19 minutes), and merge conflicts in `checks.json`, `checks.yml` and
  `package.json` (60 adjacent merges replayed with `git merge-tree` before it: 9 conflicted,
  none in those files). `npm run macqueue -- --hours 24` and `npm run flakes` read the first two.
  **Interim, 2026-10-27, three PRs merged since #502 (#504, #506, #508): too few to say.** None was
  a check-only PR that the rule could narrow: #504 changed `checks.yml` and `reach.mjs`, so it
  rightly ran every shard (5 Mac jobs, 85 runner-minutes, slowest Measure part 23.3 min, the run
  37 min wall with the queue); #506 changed the plate and ran every shard (80 runner-minutes,
  slowest Measure part 22.1 min); #508 was one Markdown file and skipped the Mac (0 minutes, as
  before 19k) but its run started at 02:24Z, seven minutes before #504 merged, so it ran all
  four Measure parts (slowest 23.7 min) and says nothing yet of 19k-4. `macqueue` over the last 24
  hours: 3,124 Mac runner-minutes, 175 PR shards waiting 7 minutes on average, 77% of the minutes
  in green PR runs. No merge since #502 touched `checks.json`, `checks.yml` or `package.json`
  except #504's own; no conflict in them has been reported. Leave this open until 25 PRs have merged;
  the first check-only PR after #504 (the one that put these numbers here) is the first real
  sample of the rule. The per-PR numbers above were read by hand over the API (a PR's head
  commit's `Checks` run and its jobs' times); a `--prs` mode in `macqueue` would make the next
  reading one command, if 19k-2 stays tedious. `npm run flakes` (2026-10-20 to now, 320 runs)
  still has the startup check's first line red 22 of 203 attempts (11%), unchanged by 19k.
- **19k-6** (E, S): **shipped**, Measure's lab part split in two (`lab` about 12 min, `lab2` about 10; the required names unchanged). Story in `docs/plan-shipped.md` §19k-6 (moved 2026-10-29, 19m-2). Open: the browser part
  is now the slowest of the five at 19:14, and holeline alone is 9.3 min; read both in `npm run flakes`
  / the job summary over the next merges and split the browser part next if it passes 21.
- **19k-11** (E, S): **shipped** in part, `holeline` in an eighth Measure part `lab4` (#690),
  since `lab` was cancelled in it at 25 minutes on main's deploys 667 and 670 and on both of
  #688's attempts, all on the slow runner tier. Story in `docs/plan-shipped.md` §19k-11. Open:
  19k-11b.
- **19k-11b, open** (E, S). **Print the runner's tier and hold every part to 21 minutes on the
  slow one.** The ubuntu runners come in speed tiers about 2x apart (videoflow's CPU loop reads
  0.70, 1.05 or 1.40 ms a frame), so a part's time on one run says little about the next. Print
  the tier in each part's job summary (from videoflow's line, or a few milliseconds of the same
  loop in `checks.mjs` for the parts that do not run videoflow), and read every part's time at
  1.40 ms over the next merges: split any that would pass 21 there. Each part draws its own
  runner, so only `lab`, which runs videoflow, knows its tier today: on deploy 670 `lab2` and
  `lab3` ran 11:38 and 11:49 as jobs on runners whose tier nothing printed.
- **19k-13** (E, S): **shipped**, the Mac jobs' bound 20 → 25 minutes, and a shard's checks past
  18 minutes (a Measure part's past 21) a warning on the run's page, the room line `ROOM` in
  `scripts/checks.mjs`. Story in `docs/plan-shipped.md` §19k-13. Open: read the warnings over
  the next deploys, and rebalance (or add a sixth shard) when one shard keeps warning. The
  same day 18m-5a moved `npm run slump` (now about 2:00) from plate to tools; read both shards'
  warnings before moving anything else.
  - 2026-12-26, #2467: the room warning fired on the slow runs ("warning past 21") and   the part still reached the limit, because a warning on a green run's page   goes unread and most new checks are written into `logic`.
- **19k-14, open** (E, S). **`draftwall --frames` hangs on a Mac.** On #690's second run the
  Mac's open shard ran `node scripts/draftwall.mjs --frames`, printed every line up to "and
  the copy stays up for the next look" (17 s in), then nothing for 12:07, until the job was
  cancelled at its bound with the five checks after it never run; green on the re-run, and
  25 to 37 s on the other nine attempts of 2026-11-07. Since 19k-13 the entry has a 3-minute
  timeout, so a hang is this check red by name and the shard goes on. What hung is not known:
  the next calls are a `page.evaluate` of the settings and a `clear`, a 300 ms wait, another
  `page.evaluate`, and a click on Live (`scripts/draftwall.mjs` after that line), and an
  evaluate has no timeout of its own, so a page whose main thread stops would hold it. Next:
  print a line before each of those calls under `CI`, so the next hang names its call, then
  find why that call can stop (D671's same-check red, "the dimmer still reaches the wall", is
  19aa's and may share the cause).
- **19k-16a, open** (E, S). **A projector opened during a cold start is asked for frames the show cannot draw.** Found
  with 19k-16: until the wall engine's renderer starts (`startWith`), the projector's rAF asks
  `askFrame` (`src/components/LiquidVisualizer.tsx`, grep `const askFrame`) for a frame sixty times a
  second; each one counts a frame and throws on the governor (`governorRef.current!` null) before the
  mirror, and the canvas has already taken the projector's size before the governor's scale. A real
  projector opened while a Mac opening builds its pipelines (13.5 to 14.8 s cold) gets that throw
  storm and a false frame count. The fix is `if (!renderer) return;` at the top of `askFrame` (tried in
  a scratch copy: 0 frames and 0 throws before the start, then a clean start at 672x378), but
  LiquidVisualizer.tsx may not grow by a byte (`npm run sizes`), so the ask moves to a module of its
  own first (19ai-10). Since 19k-16 no line opens a projector before the show's first step, so the
  fix comes with a check of its own: open the wall while `stepIndex` is 0, then expect no throw from
  `askFrame` and frames painted once the show starts.
- **19k-20, open** (E, S): **the phone's held Drop reads its dye against a baseline its own drop displaces.** `scripts/phone.mjs`, "a finger holding Drop with Drop Height up lets go of a drop as it lands and one every ten steps after": red once on the Mac's `show` shard on 2026-11-13 (the closeup pull request, 38u), green on the head before with the same source and green on its one re-run. The count it is named for was right (3 drops over 27 steps, 3 wanted); its second half read `-206 dye under it against 0/0/0/-0`. The line before it leaves a pool under the same finger ("A 206 under it"), `dropBefore` is snapped with that pool there, and a drop from Drop Height 0.9 lands with a push: minus 206 is the whole pool out of one disk and none of the three drops' dye inside it 700 ms after the finger lifts, on a plate that stepped 29 times in 1063 ms. The feature is "the drops reach the plate", not "the disk under the finger gained". *Do:* clear the plate before `dropBefore` (or hold a cell no earlier line has used), and read the dye nearest the finger as the two-finger line above it does (within three disks), keeping the mirrors as the control. *Measure:* the line's printed dye over twenty Mac runs has no negative reading and its least is several times the bar of 5; a build that counts drops and hands the solver none is still red. **A second read of the same kind, same file** (2026-11-14, the same pull request's next head, green on its one re-run and red on none of seventeen other runs): "and spreading them zooms in by as much as they spread" printed `4.00× → 12.00× (3.00 times, 3.40 wanted) for fingers 50 → 170 px apart`. 12.00 is 4 × 150/50: the setting was read after `settle(300)` with the sixth touch move not yet in it, on a `show` shard that ran 18:45 of its 18 minutes. The feature is "the zoom follows the spread", not "it has arrived 300 ms on". *Do:* wait on the setting itself (poll `macroZoom` until it stops changing, bounded), then read. *Measure:* twenty Mac runs print the wanted ratio; a build whose pinch stops one move short is still red.
- **19k-21b** (S, Claude, open) Both parts' minutes are estimates from a contended cloud run scaled
  to main's runner: set them from the first deploy.
- **19k-19, open** (E, S): **the Mac's five parts have no room.** `show`, `tools`, `plate`, `open` and `fifth` run 16 to 23 of their 25 minutes on a GitHub Mac (read off #820's run, 2026-11-12), and a GPU check too long for SwiftShader has nowhere else to go: Lava Lamp's cycle (`lavacycle`, six minutes of the lamp, two hours on SwiftShader, a couple of minutes on Metal) went on `show`, the lightest. The next one will not fit. Wanted: a sixth Mac part, or the five rebalanced by measured minutes (`npm run checks` could print each part's last times), weighed against the Mac queue a sixth part lengthens (docs/ci.md).
- **19k-10** (E, S): a check-only PR can run a `dist/`-leaning check with no `dist/`. Under
  `CHECKS_ONLY` (19k-4) a part runs only the checks the diff reaches, so a PR that changes
  only `scripts/followview.mjs` runs `followview` alone, and it (like `inputpick`,
  `opensource`, `clicks -- --app`, `csp`, `intro`, the remote's Mixer, the phone link and
  every `vite preview` harness run as `node scripts/….mjs`) skips its build under `CI` and
  serves a `dist/` nobody built. Found while cutting 19k-9; not yet seen red. Fix in
  `runShard`: when a part's selection leaves out every builder before a selected leaner,
  run `npm run build` first (or mark builders `always` within their part), with a
  `npm run checks` self-test line that a lone leaner gets a build.
  And a nit in the same file: `fmtSecs` rounds the seconds after flooring the minutes, so
  119.6 s prints "1 min 60 s" (seen on the renders, 2026-11-01).

- **19ak-65a** (S, open): `npm run wall` 7b "and inside it the picture is still there" compares
  the mean of one small square (0.43–0.57) of two different frames of a moving plate: the bare
  plate, then the plate a few frames later with one surface on. The 0.3 ratio holds while the
  middle of the plate is lit both times; at edde3b3 the middle went from 0.294 to 0.080 with no
  code changed since its green, 8% under the bar. The mask lines beside it test the
  dark side with room (0.000 against 0.01). If it reds again on the Air, the measure is the thing to fix: both grabs on
  one held plate (the paused solver), or the bare region read again right after the masked one
  and the smaller of the two taken. Either changes the check's input, so the owner's call.

- **19ak-65d** (M, new): tools loop seam on the MacBook Pro and Lava Lamp's wax roundness on the
  Air, both first red at fc62e5b; needs a Mac bisect over #1673, #1697, #1698 and #1699.

- **19ak-65e** (idea): watch-only first reds at 6bc42b9 to date on the next run: the album 0.554
  vs 0.6, grid move gap 3.01 vs 2.5, depth switching off.

- **19ak-67b**: "A show night" went red at deploy 1854 (280eb37, 06:13Z) on the owner's Mac; culprit names #1767 (Guide, PerformerGuide, TrackPanel). Not fixed here.
  - 2026-12-23, #2006: "A show night" red on all 59 reads back to 1869, readout 2.0×.
  - 2026-12-23, #2097: "A show night" red on all 59 reads back to 1869, readout 2.0×.
  - 2026-12-23, #2332: "A show night" red on all 59 reads back to 1869, readout 2.0×.
  - 2026-12-23, #2467: "A show night" red on all 59 reads back to 1869, readout 2.0×.

- **19ak-67c**: "The press and its lift" and heldpress are red on owner-mac-b only from deploy 1843 (03:24Z); suspects #1754, #1755, #1753, #1747, #1752 need a Mac bisect (bars are per Mac).
  - 2026-12-23, #2006: "The press and its lift" now red on the Air too, every read back to 1869 ("0   fingers let go").
  - 2026-12-23, #2097: "The press and its lift" now red on the Air too, every read back to 1869 ("0   fingers let go").
  - 2026-12-23, #2332: "The press and its lift" now red on the Air too, every read back to 1869 ("0   fingers let go").
  - 2026-12-23, #2467: "The press and its lift" now red on the Air too, every read back to 1869 ("0   fingers let go").

- **19ak-67d**: "The show opens without stopping" has been red on owner-mac-b on every deploy read since 1836 (02:06Z), before today's window; "The sound's renders, with a plate" flips (suspects #1748, #1783, #1785).
  - 2026-12-23, #2006: "The show opens without stopping" is 19ak-73a.
  - 2026-12-23, #2097: "The show opens without stopping" is 19ak-73a.
  - 2026-12-23, #2332: "The show opens without stopping" is 19ak-73a.
  - 2026-12-23, #2467: "The show opens without stopping" is 19ak-73a.

- **19ak-68b**: DeskHeader's fold comment still says a 1280-wide desk keeps every dot in sight; since 55-15's pills it folds there. Comment only, left out of this PR so its checks reach only `oscout`.

- **19ak-66d** (M, Claude, physics lane, open) plate shard: airblow (ferrofluid +27.49% against colour
  +12.79% under wind), airlens (close-up 1.07 through the small bubble's wall), forces (Hold
  Apart aspect 2.500 → 2.493), surface ((f) disc moved −0.264 against 0.288), all red on every
  read back to deploy 1650 (12-14) on both Macs. Each needs its own look at whether the bar or
  the Mac's arithmetic moved; none is a regression from the 12-17 merges.
  - 2026-12-22, #1980: `airlens`'s closeup line (the camera sees the liquid through the small bubble's wall, 0.85 to 1.05) is red on main before 47b-5 too (1.07 at 996e8b0 and at 7208699); with 38h-12's linear light it reads 1.10. Same direction, as expected: a 2% reflection of the bright bounce adds about 43 levels in linear light where it added 5 before. Whether the bar or the wall's light should move is still 19ak-66d's look; no bar moved here.
  - 2026-12-22, #2006: `airlens`'s closeup line (the camera sees the liquid through the small bubble's wall, 0.85 to 1.05) is red on main before 47b-5 too (1.07 at 996e8b0 and at 7208699); with 38h-12's linear light it reads 1.10. Same direction, as expected: a 2% reflection of the bright bounce adds about 43 levels in linear light where it added 5 before. Whether the bar or the wall's light should move is still 19ak-66d's look; no bar moved here.
  - 2026-12-23, #2006: forces (Hold Apart aspect 2.500 → 2.493), air lens (camera 1.10, bar 0.85 to   1.05), every layer's surface ((f) −0.264 against 0.288) and wind (ferrofluid +27.49%, oil   +4.50% against colour +12.79%) are still red on every deploy read back to 1869 on both Macs.
  - 2026-12-22, #2097: `airlens`'s closeup line (the camera sees the liquid through the small bubble's wall, 0.85 to 1.05) is red on main before 47b-5 too (1.07 at 996e8b0 and at 7208699); with 38h-12's linear light it reads 1.10. Same direction, as expected: a 2% reflection of the bright bounce adds about 43 levels in linear light where it added 5 before. Whether the bar or the wall's light should move is still 19ak-66d's look; no bar moved here.
  - 2026-12-23, #2097: forces (Hold Apart aspect 2.500 → 2.493), air lens (camera 1.10, bar 0.85 to   1.05), every layer's surface ((f) −0.264 against 0.288) and wind (ferrofluid +27.49%, oil   +4.50% against colour +12.79%) are still red on every deploy read back to 1869 on both Macs.
  - 2026-12-22, #2332: `airlens`'s closeup line (the camera sees the liquid through the small bubble's wall, 0.85 to 1.05) is red on main before 47b-5 too (1.07 at 996e8b0 and at 7208699); with 38h-12's linear light it reads 1.10. Same direction, as expected: a 2% reflection of the bright bounce adds about 43 levels in linear light where it added 5 before. Whether the bar or the wall's light should move is still 19ak-66d's look; no bar moved here.
  - 2026-12-23, #2332: forces (Hold Apart aspect 2.500 → 2.493), air lens (camera 1.10, bar 0.85 to   1.05), every layer's surface ((f) −0.264 against 0.288) and wind (ferrofluid +27.49%, oil   +4.50% against colour +12.79%) are still red on every deploy read back to 1869 on both Macs.
  - 2026-12-25, #2353: its `airlens` closeup line is answered here (restated on the owner's word, and green); the   item's other lines are untouched.
  - 2026-12-22, #2467: `airlens`'s closeup line (the camera sees the liquid through the small bubble's wall, 0.85 to 1.05) is red on main before 47b-5 too (1.07 at 996e8b0 and at 7208699); with 38h-12's linear light it reads 1.10. Same direction, as expected: a 2% reflection of the bright bounce adds about 43 levels in linear light where it added 5 before. Whether the bar or the wall's light should move is still 19ak-66d's look; no bar moved here.
  - 2026-12-23, #2467: forces (Hold Apart aspect 2.500 → 2.493), air lens (camera 1.10, bar 0.85 to   1.05), every layer's surface ((f) −0.264 against 0.288) and wind (ferrofluid +27.49%, oil   +4.50% against colour +12.79%) are still red on every deploy read back to 1869 on both Macs.
  - 2026-12-25, #2467: its `airlens` closeup line is answered here (restated on the owner's word, and green); the   item's other lines are untouched.

- **19ak-66e** (S, Claude, open) fifth grating: worst channel 88.9% against < 75%, every read back to 1650.
  - 2026-12-23, #2006: the grating reads 80.7% (bar under 75%) on the MacBook Pro at deploy 2066.
  - 2026-12-23, #2097: the grating reads 80.7% (bar under 75%) on the MacBook Pro at deploy 2066.
  - 2026-12-23, #2332: the grating reads 80.7% (bar under 75%) on the MacBook Pro at deploy 2066.
  - 2026-12-23, #2467: the grating reads 80.7% (bar under 75%) on the MacBook Pro at deploy 2066.

- **19ak-66f** (S, Claude, with AG's #1612 lens/camera, open) fifth filmhold: "hold makes and loses no
  oil" 9377.2 → 9042.4, red since 1682 (12-15); culprit ranks #1611 (capFace) and #1612.

- **19ak-66h** (S, AG lane, open) open classicdish: "water away from rims flat dyed water (38w-17)",
  seed 1 spread 28.25; flips (red 2 of 15 before 1718), first red run of reds at 1718
  (acb119b), suspects #1633 and #1632 (AG's lighting and oil files).

- **19ak-66j** (S, Claude, open): on a Mac the same three frames were a stutter of up to four
  steps (the opening of every show, after every rung change); a first-frames and after-move read
  on a real GPU would say how large it was and confirm it is gone (needs/19ak-66i-mac-take.md).
  - 2026-12-24, #2097: on the MacBook Pro the opening no longer stutters for poster-1969 (10840 frames in   181 s, no two-step) or neon-coral-reef (none; the Air had 47 and 40, all in the opening). The frame   after a rung change still does: classic had 9 late two-steps (4 at 11.0 s, 5 at 104.3 s), failing   "come singly", and a new FAIL, "no climb undone within 10 s", showed on classic at 10.1 s and   103.5 s and on neon-coral-reef at 10.1 s.
  - 2026-12-24, #2332: on the MacBook Pro the opening no longer stutters for poster-1969 (10840 frames in   181 s, no two-step) or neon-coral-reef (none; the Air had 47 and 40, all in the opening). The frame   after a rung change still does: classic had 9 late two-steps (4 at 11.0 s, 5 at 104.3 s), failing   "come singly", and a new FAIL, "no climb undone within 10 s", showed on classic at 10.1 s and   103.5 s and on neon-coral-reef at 10.1 s.
  - 2026-12-24, #2467: on the MacBook Pro the opening no longer stutters for poster-1969 (10840 frames in   181 s, no two-step) or neon-coral-reef (none; the Air had 47 and 40, all in the opening). The frame   after a rung change still does: classic had 9 late two-steps (4 at 11.0 s, 5 at 104.3 s), failing   "come singly", and a new FAIL, "no climb undone within 10 s", showed on classic at 10.1 s and   103.5 s and on neon-coral-reef at 10.1 s.

- **19ak-66k** (XS, Claude, open): `npm run lint`'s linthypot says src/lib/lens.ts now has 0
  `Math.hypot` calls against 6 allowed; lower ALLOWED in scripts/linthypot.mjs.

- **19ak-69a** (S, Claude, open): four Mac lines first red on deploy 1929 (5a4c720), where #1841 (38w-19c, open plate's squeeze sweeps dropped) is the only merge that changed what they read: The wall ("a keystone keeps the middle of the frame", mean 0.011, owner-mac), The jitter run finds a dropped frame ("the clean take has nothing at 6.02 s", owner-mac), Keep Full refills an emptied dish in the app (owner-mac-b) and The album's plate carries from song to song (owner-mac). One deploy only, and the first three changed Mac from their last green (per-Mac bars); only albumplate is a same-Mac flip. Read the next deploy's Mac shards before bisecting #1841.

- **19ak-69b** (S, Claude, open): Mac reds on 1929 that neither #1728 nor 19ak-67 owns, each dated with `npm run culprit -- --check '<name>' --back 40`: tools "blows no straw where it was pressed" (Air, red on all 17 reads since 1890; #1728's log has tools only as an MBP flip), rimhold "the rim holds the oil" (all 17 since 1890), kickbubbles "Audio Impact 0 drops no bubbles" (all 17 since 1890), decks "The A/B deck dissolve" (MBP, first red 1896, suspects #1813 and #1815), squeeze "The rhythm plate presses on the kick" (Air, first red 1926, suspect #1835, AG's wet.ts). Not briefed: the next plan run decides owners.
  - 2026-12-23, #2006: "The A/B deck dissolve" first red 1896 (suspects #1813, #1815) reads "photo looks   1, the Go wired false" on the Air at 2066; "Each projector's focus" first red 1944 on the   MacBook Pro (last green 1937; #1851 and #1846 changed the check) reads "worst 1 level at the   default" on the Air.
  - 2026-12-23, #2097: "The A/B deck dissolve" first red 1896 (suspects #1813, #1815) reads "photo looks   1, the Go wired false" on the Air at 2066; "Each projector's focus" first red 1944 on the   MacBook Pro (last green 1937; #1851 and #1846 changed the check) reads "worst 1 level at the   default" on the Air.
  - 2026-12-23, #2332: "The A/B deck dissolve" first red 1896 (suspects #1813, #1815) reads "photo looks   1, the Go wired false" on the Air at 2066; "Each projector's focus" first red 1944 on the   MacBook Pro (last green 1937; #1851 and #1846 changed the check) reads "worst 1 level at the   default" on the Air.
  - 2026-12-23, #2467: "The A/B deck dissolve" first red 1896 (suspects #1813, #1815) reads "photo looks   1, the Go wired false" on the Air at 2066; "Each projector's focus" first red 1944 on the   MacBook Pro (last green 1937; #1851 and #1846 changed the check) reads "worst 1 level at the   default" on the Air.

- **19ak-70** (M, open): the CI diet of 2026-12-21: main's deploys measure what a merge reaches,
  a nightly sweep measures every part, no watchdog re-runs. 70a, 70b, 70c shipped; 70d, 70e open.
  - 2026-12-24, #2332: a hand run of `sweep.yml` takes the Mac only with `mac` ticked. With the Mac   shards red the sweep is not green, so `--fresh` does not stand the next night down. The   repository variable `OWNER_MAC_SHARDS` is no longer read; the owner can delete it.
  - 2026-12-25, #2332: with GitHub Pro's forty jobs at once the Macs are extra capacity until the repository   is private, and the whole capacity after.
  - 2026-12-24, #2467: a hand run of `sweep.yml` takes the Mac only with `mac` ticked. With the Mac   shards red the sweep is not green, so `--fresh` does not stand the next night down. The   repository variable `OWNER_MAC_SHARDS` is no longer read; the owner can delete it.
  - 2026-12-25, #2467: with GitHub Pro's forty jobs at once the Macs are extra capacity until the repository   is private, and the whole capacity after.

- **19ak-70d** (S, open): main re-runs `logic`, `sound` and `sound2` that the merge's PR already ran
  on the same tree, about 15 Linux job-hours a day. `deploygate.sh` could trust a PR's green node
  parts when the merged tree equals the PR's head merged onto main's, as it once trusted whole runs.
  - 2026-12-25, #2332: the node parts now run once per batch, not once per merge, so most of the hours it   counts are already saved; re-measure before building it.
  - 2026-12-25, #2467: the node parts now run once per batch, not once per merge, so most of the hours it   counts are already saved; re-measure before building it.

- **19ak-70f** (S, open): `mainhold.mjs` reads only `deploy.yml` runs, so since 19ak-70a a lab or
  browser check red on two narrow deploys stays held until a later deploy happens to run it green;
  the nightly sweep's green does not lift it. Read `sweep.yml` runs as results too (the hold is
  advisory, 19am-2, so it only colours open PRs meanwhile).

- **19ak-67f** (S, open): `npm run heldpress` on the MacBook Pro at main `394b352`, 19 of 20: "FAIL on
  every plate … squeeze film slows as it thins (Stefan) … (0.95 of it)". The flat-at-0.4 line #1754
  added (red at #1754 and #1755) passes on main. Bisect the Stefan line from #1755 to `394b352`.

- **19ak-71** (S, shipped): the 12-21 PR salvage. #1849 (53-20a and 32f-2, Antigravity, `owed-claude`)
  goes to a Claude landing thread: it is a day old, green but for `npm run soapfilm` C8 (three
  lines that pin the old one-cell hydrostatic Frankel ring, which the new border flux replaces)
  and `watchcard` (the 47x-16 quarantine, since extended), 16 commits behind main with a
  conflict, its GPU checks unrun. #1804 (52-4b) and #1802 (38w-19e) stay open: both green and
  ready, each held on a check bar only the owner may move. #1850 and #1853 are two live drafts
  for 53-16a from two threads, not a re-carry pair; whichever lands closes the other.

- **19ak-72a** (S, open): confirm on the next not-acquired cancel after merge that a re-run made with
  `GITHUB_TOKEN` completes into a new `workflow_run` event, so a second shortage is met too; if it
  does not chain, the one re-run still stands and the cap is simply never reached.
  - 2026-12-24, #2105: answered. Runs 51544220025, 51534034657 and 51461049491 each reached a third or fourth attempt by `macretry.yml`'s own asking, so a re-run made with the job's token does start the workflow again, and the cap of three is what ends it. The iPhone app loses its Mac the same way and is covered here.
  - 2026-12-24, #2332: answered. Runs 51544220025, 51534034657 and 51461049491 each reached a third or fourth attempt by `macretry.yml`'s own asking, so a re-run made with the job's token does start the workflow again, and the cap of three is what ends it. The iPhone app loses its Mac the same way and is covered here.
  - 2026-12-24, #2467: answered. Runs 51544220025, 51534034657 and 51461049491 each reached a third or fourth attempt by `macretry.yml`'s own asking, so a re-run made with the job's token does start the workflow again, and the cap of three is what ends it. The iPhone app loses its Mac the same way and is covered here.

- **19ak-72b** (S, idea): Antigravity's foreman also re-runs red PR runs by hand up to attempt 3;
  with this in place it can leave a not-acquired cancel to `macretry.yml`.

- **19ak-72c** (S, idea): `npm run planlog` passed with two log entries naming the same new id
  (`21-19ak-71-pr-salvage.md` shipped 19ak-71 and this entry first named itself 19ak-71 too,
  both merged 12-22 within a minute). It could fail when two entries each add the same id
  under `## Found`, so the 10:17 PM fold never merges two items into one.
  - 2026-12-23, #2006: (2026-12-23, no code changed): blocked on editing a check (`scripts/planlog.mjs` is in `scripts/checks.json`, shard `logic`, `always: true`, and Antigravity never writes or edits checks; `npm run planlog` passes with no duplicate-id check) and deciding the rule over 24 existing duplicate `## Found` ids across 304 log entries on `origin/main` (14 cross-file: `46j-3`, `19ak-65b`, `19ak-65c`, `19ak-65d`, `8g-1`, `55-4`, `50j-3c`, `38w-3e`, `19ak-67e`, `38c-1a`, `50c-2i`, `50c-2j`, `19ak-70d`, `13-native-film-1`; 10 same-file). A Claude Code PR adding the duplicate-id check to `scripts/planlog.mjs` (choosing cross-file vs. same-file rules and how to grandfather or clean up the 24 existing duplicates) clears it.
  - 2026-12-23, #2097: (2026-12-23, no code changed): blocked on editing a check (`scripts/planlog.mjs` is in `scripts/checks.json`, shard `logic`, `always: true`, and Antigravity never writes or edits checks; `npm run planlog` passes with no duplicate-id check) and deciding the rule over 24 existing duplicate `## Found` ids across 304 log entries on `origin/main` (14 cross-file: `46j-3`, `19ak-65b`, `19ak-65c`, `19ak-65d`, `8g-1`, `55-4`, `50j-3c`, `38w-3e`, `19ak-67e`, `38c-1a`, `50c-2i`, `50c-2j`, `19ak-70d`, `13-native-film-1`; 10 same-file). A Claude Code PR adding the duplicate-id check to `scripts/planlog.mjs` (choosing cross-file vs. same-file rules and how to grandfather or clean up the 24 existing duplicates) clears it.
  - 2026-12-23, #2332: (2026-12-23, no code changed): blocked on editing a check (`scripts/planlog.mjs` is in `scripts/checks.json`, shard `logic`, `always: true`, and Antigravity never writes or edits checks; `npm run planlog` passes with no duplicate-id check) and deciding the rule over 24 existing duplicate `## Found` ids across 304 log entries on `origin/main` (14 cross-file: `46j-3`, `19ak-65b`, `19ak-65c`, `19ak-65d`, `8g-1`, `55-4`, `50j-3c`, `38w-3e`, `19ak-67e`, `38c-1a`, `50c-2i`, `50c-2j`, `19ak-70d`, `13-native-film-1`; 10 same-file). A Claude Code PR adding the duplicate-id check to `scripts/planlog.mjs` (choosing cross-file vs. same-file rules and how to grandfather or clean up the 24 existing duplicates) clears it.
  - 2026-12-23, #2467: (2026-12-23, no code changed): blocked on editing a check (`scripts/planlog.mjs` is in `scripts/checks.json`, shard `logic`, `always: true`, and Antigravity never writes or edits checks; `npm run planlog` passes with no duplicate-id check) and deciding the rule over 24 existing duplicate `## Found` ids across 304 log entries on `origin/main` (14 cross-file: `46j-3`, `19ak-65b`, `19ak-65c`, `19ak-65d`, `8g-1`, `55-4`, `50j-3c`, `38w-3e`, `19ak-67e`, `38c-1a`, `50c-2i`, `50c-2j`, `19ak-70d`, `13-native-film-1`; 10 same-file). A Claude Code PR adding the duplicate-id check to `scripts/planlog.mjs` (choosing cross-file vs. same-file rules and how to grandfather or clean up the 24 existing duplicates) clears it.

- **19ak-67g** (S, open): a harness checked out from before the maclock bypass (`a92ee7ac`, #1677, 60
  merges back) waits on maclock while a deploy shard on the same Mac waits on ours: the startup bisect's
  60-back step held two deploys about 19 minutes until it was stopped. Bisect that far back only with no
  deploy queued, or with the old tree's checks run outside maclock.

- **19am-ci-logic-room** (S, open, CI): the `Measure · logic` part of a pull request's CI sits
  at its 25-minute limit (`checks.yml`, `timeout-minutes: 25`) on every branch: a green run on
  another branch the same afternoon took 24 min 59 s. This branch's runs were cancelled at the
  limit twice (1494 s and 1508 s, 153 of 160 steps, nothing failed), both on eastus machines,
  where the same steps ran 20 to 30% slower than on westus2 (slosh 265 s against 206 s, desk 205 s
  against 150 s). The change itself does not slow them: `npm run desk` took 209 s on this branch
  and 367 s on main in one cloud session. The part needs splitting or room, by whoever owns CI;
  the checks themselves stay as they are.

- **19ak-73a** (S, Claude, open): `npm run startup`'s two lines, red on every read for longer
  than 30 merges (19ak-67d), are the opening's wait list, not a regression: `mixBeadLay` is
  prewarmed but not waited for (src/gpu/fluid.ts, the `['mixBeadLay', [RGBA32], false]` entry)
  and is built on the opening's frame; the lift and stir kernels' `:thin` variants are waited for
  only with `open.oilLift`, so Comet, Galaxy, Cyberpunk and more ask for them unwaited; the
  plate's `plate blit bgra8unorm` and `plate/surfaceWrite` are not prewarmed (src/gpu/plate.ts).
  Fix in those two files once the open "58-2b" dish PR, which edits both, has landed.
  - 2026-12-25, #2332: still red in all seven open-shard runs read (deploys 2139 to 2183): "every look   opens on only what the show waited for" on the same unwaited parts (`plate/plate blit   bgra8unorm`, `plate/surfaceWrite`, the lift and stir kernels' `:thin` variants), and on the Air   (2162, 2183) "no pipeline was built on a frame" for `fluid/mixBeadLay:rgba32float`. Deploy 2183's   open shard on the Air also had oillaid (Lava Lamp 15.06% against 18.09%), filmrate (2.79x   against 2.4x) and two domes lines red; read off the log, not looked into here.
  - 2026-12-25, #2467: still red in all seven open-shard runs read (deploys 2139 to 2183): "every look   opens on only what the show waited for" on the same unwaited parts (`plate/plate blit   bgra8unorm`, `plate/surfaceWrite`, the lift and stir kernels' `:thin` variants), and on the Air   (2162, 2183) "no pipeline was built on a frame" for `fluid/mixBeadLay:rgba32float`. Deploy 2183's   open shard on the Air also had oillaid (Lava Lamp 15.06% against 18.09%), filmrate (2.79x   against 2.4x) and two domes lines red; read off the log, not looked into here.

- **19ak-73e** (S, Claude, open): the Mac lines no merge can be blamed for yet, because the
  runner changed between their last green and first red (the shards alternate the Air and the
  MacBook Pro, and the bars are per Mac): "Go eases the rotation route" (first red 1982, 21 of 35
  windows, on the Air every read since), "The frame on its own thread" (first red 1922 on the
  MacBook Pro, ratios 0.72, 0.60, 0.89 against at most 0.25: the 19ak-64h bar), "The phone's
  fingers" (first red 1959 on the Air, 66% against 67%), "Every tool does what it says" (first
  red 2022 on the MacBook Pro, 309 → 188) and the three Dawn plate lines (desk, film, hands and
  ear; first red 2066 on the MacBook Pro, the merge between is #1998, read on the Air first:
  "half-float again after 1 wall frame", film 25 of 30, hands 18.51 against 18.29). Each wants
  one read on the other Mac before a bisect.
  - 2026-12-23, #2050: "Go eases the rotation route" is the 28j-5 line; on the Air today it is 21 of 35   windows again. The Air's maclock queue waited 2 h 40 min behind deploy shards on the first try; a 6 h queue wait got in.
  - 2026-12-23, #2097: "Go eases the rotation route" is the 28j-5 line; on the Air today it is 21 of 35   windows again. The Air's maclock queue waited 2 h 40 min behind deploy shards on the first try; a 6 h queue wait got in.
  - 2026-12-23, #2332: "Go eases the rotation route" is the 28j-5 line; on the Air today it is 21 of 35   windows again. The Air's maclock queue waited 2 h 40 min behind deploy shards on the first try; a 6 h queue wait got in.
  - 2026-12-23, #2467: "Go eases the rotation route" is the 28j-5 line; on the Air today it is 21 of 35   windows again. The Air's maclock queue waited 2 h 40 min behind deploy shards on the first try; a 6 h queue wait got in.

- **19ak-73f** (S): albumplate 37x-3 needs `window.chromaglassAlbum` declared in
  src/lib/checkHooks.ts and set by the album page; red since before #1990.
  - 2026-12-24, #2097: (2026-12-24, no code changed): blocked on 37x-3 not being built yet (no `src/lib/albumSheet.ts` or album page exists on `origin/main`; `scripts/checks.json:7647` runs `npm run albumplate -- --owed=carry` where `carry` is explicitly owed until 37x-3 ships, and #2050 ran `npm run albumplate` without `--owed=carry`). Declaring and setting `window.chromaglassAlbum` without a stub requires building 37x-3 (`docs/plan/37-marketing.md`, M–L, cross-domain across `src/lib`, `src/app`, `src/components/desk`, `src/components/phone`, and `remoteProtocol.ts`; an earlier 831-line attempt sits on `origin/backup/scratch-2026-11-29/agy-c34` at `825b2b7f6`). A dedicated 37x-3 PR (or passing `--owed=carry` in `docs/plan/needs/19ak-73-air-reads.md:6`) clears it.
  - 2026-12-24, #2332: (2026-12-24, no code changed): blocked on 37x-3 not being built yet (no `src/lib/albumSheet.ts` or album page exists on `origin/main`; `scripts/checks.json:7647` runs `npm run albumplate -- --owed=carry` where `carry` is explicitly owed until 37x-3 ships, and #2050 ran `npm run albumplate` without `--owed=carry`). Declaring and setting `window.chromaglassAlbum` without a stub requires building 37x-3 (`docs/plan/37-marketing.md`, M–L, cross-domain across `src/lib`, `src/app`, `src/components/desk`, `src/components/phone`, and `remoteProtocol.ts`; an earlier 831-line attempt sits on `origin/backup/scratch-2026-11-29/agy-c34` at `825b2b7f6`). A dedicated 37x-3 PR (or passing `--owed=carry` in `docs/plan/needs/19ak-73-air-reads.md:6`) clears it.
  - 2026-12-24, #2467: (2026-12-24, no code changed): blocked on 37x-3 not being built yet (no `src/lib/albumSheet.ts` or album page exists on `origin/main`; `scripts/checks.json:7647` runs `npm run albumplate -- --owed=carry` where `carry` is explicitly owed until 37x-3 ships, and #2050 ran `npm run albumplate` without `--owed=carry`). Declaring and setting `window.chromaglassAlbum` without a stub requires building 37x-3 (`docs/plan/37-marketing.md`, M–L, cross-domain across `src/lib`, `src/app`, `src/components/desk`, `src/components/phone`, and `remoteProtocol.ts`; an earlier 831-line attempt sits on `origin/backup/scratch-2026-11-29/agy-c34` at `825b2b7f6`). A dedicated 37x-3 PR (or passing `--owed=carry` in `docs/plan/needs/19ak-73-air-reads.md:6`) clears it.

- **19ak-74a** (S, owner, open): `npm run ouzo` line 12, a drop at the middle dose reads 186
  against 90 to 185 on Louche (140 on #1872's parent): the dish's 3 mm middle holds more white.
  Physical; the owner chooses a flat lay for this line or a band for the dish.

- **19ak-74b** (S, owner, open): `npm run joinpace` line 1, at 60 steps a second the discs join
  in 0.360 s against 0.5 to 1 s, first red at #1872 (the deeper middle joins faster). The owner
  chooses: read it flat, or a band for the dish. Its rate line reads 1.046 to 1.068 on the dish,
  under its 1.3 guard; the real fix is still 53-3k-1.
  - 2026-12-24, #2097: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/19ak-74-owner-dish-reds.md`, `docs/plan/19-checks-build-plan.md:456`): since #1872 made dishes a clock glass, `scripts/joinpace.mjs` runs curved and line 1 reads 0.360 s at 60 steps a second against `JOIN_LEAST = 0.5` to `JOIN_MOST = 1.0`. The owner chooses whether to read this check flat (`plateCurve: 0`) or set a band for the curved dish; clearing that choice (and moving the check if chosen) unblocks it.
  - 2026-12-24, #2332: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/19ak-74-owner-dish-reds.md`, `docs/plan/19-checks-build-plan.md:456`): since #1872 made dishes a clock glass, `scripts/joinpace.mjs` runs curved and line 1 reads 0.360 s at 60 steps a second against `JOIN_LEAST = 0.5` to `JOIN_MOST = 1.0`. The owner chooses whether to read this check flat (`plateCurve: 0`) or set a band for the curved dish; clearing that choice (and moving the check if chosen) unblocks it.
  - 2026-12-24, #2467: (2026-12-24, no code changed): blocked on an owner decision (`docs/plan/needs/19ak-74-owner-dish-reds.md`, `docs/plan/19-checks-build-plan.md:456`): since #1872 made dishes a clock glass, `scripts/joinpace.mjs` runs curved and line 1 reads 0.360 s at 60 steps a second against `JOIN_LEAST = 0.5` to `JOIN_MOST = 1.0`. The owner chooses whether to read this check flat (`plateCurve: 0`) or set a band for the curved dish; clearing that choice (and moving the check if chosen) unblocks it.

- **19ak-74c** (S, owner, open): rimdye line 4 on the dish, Oil Bodies lose 6.60 of the colour
  against 2.98 with them off (flat: 2.61 against 2.90, green). The rim's oil on a 1 mm rim.
  - 2026-12-25, #2332: `npm run rimdye` line 4 is red on `main` and stays red here, unmoved by this   change: 7.35 gone with Oil Bodies on against 2.98 off at `main` (525d21a), 7.34 with this   partition (2026-12-25, SwiftShader). The other four lines pass on both.
  - 2026-12-25, #2467: `npm run rimdye` line 4 is red on `main` and stays red here, unmoved by this   change: 7.35 gone with Oil Bodies on against 2.98 off at `main` (525d21a), 7.34 with this   partition (2026-12-25, SwiftShader). The other four lines pass on both.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on an owner decision (`docs/plan/needs/19ak-74-owner-dish-reds.md`, `Need: owner`, `docs/plan/19-checks-build-plan.md:489`): since every dish became a shallow clock glass (`42a-1`, #1872: 3 mm middle, 1 mm rim), `npm run rimdye` line 4 passes flat (2.61 on against 2.90 off) but reads red on the curved dish (6.60 on against 2.98 off on 12-23, and 7.35 on against 2.98 off at `525d21a` on 12-25 SwiftShader in #2242, cited as #2332 in `19-checks-build-plan.md`; the other four lines pass). A throwaway probe to check whether an actual rim leak drives the jump (as `19ak-74d` did in #2308) waited 3m1s under `maclock` at #3 of 3 behind deploy shard `reelreader-mac-2` and exited `75` before running. Cleared by the owner choosing whether `rimdye` reads flat (`plateCurve: 0`), gets a dish bar in `scripts/rimdye.mjs`, or changes the plate — or, once the Mac queue clears, running a stage-by-stage `rimdye` probe (note `oilDyeCarry.ts`'s `homeward` guards the grid edge rather than `pastOpenRim`, unverified).

- **19ak-74f** (S, Claude, open): four timeouts, soapbreak (4:24 → 8 min), alcohol (7:22 → 14),
  soapheap (11:16 → 12) and driftrate (12). driftrate was stopped in its FINE control on
  Classic, now on the dish; the soap ones may be #1977's Marangoni front. Time each at #1872 and
  its parent before raising a timeout.

- **19ak-74g** (S, Claude, open): the browser reds: the layout's zoom chip (likely #1979, 58-1),
  "The Source opens on Off" (a click timeout), and "Readable in a dark room" (Back 0.50 and
  "Nothing cued" 0.45 opacity, maybe #2001 or #2007). Not read here.

- **19ak-74h** (S, Claude, open): foamoptics line 1 on the dish, Light 0, the plate's own bubble
  centre 3.2 px from the optics' against 3 (Light 1 2.6, flat 1.2). The optics draw it where
  they did flat; the plate's Dark Field picture moves 2.5 px out from the frame's middle. Likely
  the condenser's own term inside the bubble, where the air leaves the dish's correction with
  nothing to cancel (an air pocket on a projector focused for a full dish is a weak negative
  lens). Probe which lit pixels move the centroid before changing either side; the full check
  takes over 25 minutes with a second browser beside it, so run it alone.

- **19ak-77e** (S, open, Claude): once no open pull request carries a red `Main not held red`, take the answering out of `mainhold.mjs --post` and the `statuses: write` permission out of `hold.yml`.

- **19ak-80** (S, idea): the room-keys comparison needs no browser, but it lives in a check that a
  PR's CI does not run, so the PR that adds a room key stays green. A node harness with that one
  line would turn it red on the PR.

- **19ap-8** (S, open): `scripts/harnessreap.mjs` leaves its tiny test servers running. About 70
  `node -e … createServer` processes with no parent were on the Mac on 12-24. Stop each one when the
  self-test ends, including when it fails.

- **19ak-77f** (S, open, Claude): the five checks red on the Air only (filmrate, the grid move, the light press, thickness timing, jitter) have no reading on the MacBook Pro since the shards moved there. Read the first nightly sweep that runs the MacBook Pro's shards: its report lists them as red with no earlier reading on its Mac if they are red there. Green there, they were the Air's load and close; red there, each gets its own item.

- **19ak-77g** (S, open, Claude): on the MacBook Pro "The WebGPU smoke" was new at deploy 2143 (green on deploy 2126); not read.

- **19ak-77h** (S, open, Claude): `npm run quick` runs `npm run macshell -- --core` for a change to `scripts/dawnplate-app.ts` and it is red at once in a cloud session, "Swift is installed": it should say the check needs Swift and name the pull request's own job, not count a red.

- **19ak-87** (S, Claude, open) `PW_WEBGPU=1 npm run phone` does not reach its end on a cloud machine. Three full
  runs on 2026-12-25, with no line red in any of them: two stopped at the reload before the score panel
  (`scripts/phoneTabs.mjs`, 8 s for a page load) and one at a tap in Play, landscape (60 s). The plate drawn in
  software starves the page: a reload with two plates up took 17.9 s, then over 60 s, against 50 ms with
  no plate drawn. Longer waits would not settle it. The likely fix is to close or pause the first page's
  plate while the second is read, and to stop the plate before a reload.

- **19ak-88** (S, Claude, done here) the text edges above. The launch option changes how the check's
  browser draws, and the owner agreed to it on 2026-12-25.

- **19l-4a** (S, open): "it lets the lamp through rather than painting light on top" flips on a Mac:
  same commit, a minute apart, thick over thin 1.09 (FAIL, bar over 1.15) then 1.28 (ok). Until
  now it was recorded red only on software (§19l-4). Find what differs between takes (which pixels
  are lit, how developed the plate is) before trusting either answer; the bar stays.

- **19ak-83b** (S, open): `scripts/deploygate.sh` still works out whether a merge's checks may be
  skipped, and nothing asks it that any more. Retire that half once a week of batched runs is read.

- **19ak-83c** (S, open): the last merges of a burst, fewer than five and inside 30 minutes of a
  suite's start, wait for the next merge or the nightly sweep. If a week's record shows a red found
  only at night because of it, ask again on a schedule.

- **19ak-84** (S, Claude, done here) `src/lib/README.md` carried its Fluid physics paragraph twice
  since #2091 (two copies of one 17 KB line, each with additions the other lacked), and #2208
  took the file to 102,440 bytes, 40 over the 100 KB limit with no ceiling, so `npm run sizes`
  was red on every pull request that touched it. The two copies are folded into one that keeps
  every word of both (`beadFlow`, `sheetHold` and the `sampleBeadFlow` re-export from the older
  copy; the Faraday cubic and streaming names and the thermal viscosity ratios from the newer):
  102,536 bytes on this branch before, 85,660 after; `npm run readmes` 0 exports unmatched.
  Open: a line in `readmes` that fails on a paragraph heading that appears twice in one README.

- **19ak-85** (S, Claude, landed by #2181) Three merges within the hour each put a check in lab part `lab48`
  (#2222 `bubbleraft` 0.7 min, #2234 `bubblelevel` 3, #2233 `caustics` 2.2); each was under the 18 minute
  line by itself, together they read 18.4, so `npm run checks` went red on main and on every PR's `Measure · logic`.
  `caustics` moves to `lab6` (13 to 15.2 min; `lab48` 18.4 to 16.2). Before: `1 FAIL`; after: `all ok`,
  fullest `lab36` 18. The first try moved both `bubbleraft` and `caustics` to `lab47` (12 min then); twenty
  minutes later #2183 put `guestpad -- --glass` (6 min) in `lab47` on main, and the merge read `lab47 20.9`.
  `lab6` is the part two other open PRs (#2181, #2194) already moved `caustics` to, so the line was the same
  in all three; #2181 landed first, the merge of main took its line with no conflict, and this PR now changes
  no part at all. Open: the line is only read against one PR's
  own manifest, so two PRs that pick the same part still meet on main (it happened twice in one hour here);
  a part's room could be read against open PRs too.

- **19ak-95b** (S, open): the full sweep (`sweep.yml`) starts itself every night, about thirteen
  job-hours on GitHub's Linux machines. Its nightly start goes on the day the drawing checks can run
  at night on the owner's Macs or the repository goes private, whichever is first; the release
  train's own start stays. The change is written and held (guard: `npm run sweepdue`).

- **19ak-77j** (S, open): two bare lockstep runs of the helper in `npm run enginehop` do not always end on
  the same picture. On software Vulkan in the cloud they end on one of two, 2.389 levels apart, with the
  same 18 frames, 17 steps, plate time and camera: 2 of 4 repeats differed from the first with 19ak-77i's
  file and 1 of 4 with the one before it, so that change is not the cause. "the finger stirred the plate"
  reads its floor from two such runs and fails when they differ. 13-native-6b-15 had read that floor as 0,
  and five runs on a Mac for 19ak-77i were all 49 ok, so whether it happens there is not known. Find what
  is not in step; the bar stays.

- **19ak-96f** (S, open, before the first new film or loop once private): the road carries the apps
  and nothing else. A new TV loop or film is put on a release here, and the site's `/loops/` and
  `/films/` read the downloads repository, so once this one is private a new one would be a 404 for
  everybody. The ones already there are safe. Either `scripts/downloads.mjs` carries those releases
  too, or whatever uploads them writes there directly.

- **19ak-90** (S, open): a lab check should fail on a GPU validation error in the console. The lab prints `[gpu error]` lines and carries on, so any harness built on it can pass on a plate that refused a command buffer. Make the lab's runner count them and each check's exit code carry them, with the harnesses that provoke one on purpose named.

- **19ak-91** (S, open): `bindcount` follows only `this.run`. The pressed, two-target, booked and slump dispatches (`runPressed`, `run2`, `runBooked`, `runSlump`, about 20 calls) and the plate's own bind groups are not counted yet.

- **19ak-99** (M, idea): the four app builds left on GitHub's machines could come home with Xcode and the
  Android SDK on the MacBook Pro. Worth it only if their minutes pass what the plan includes.

- **19k-22** (E, S, open): a Measure part's room is only a warning. Lab entries
  carry `minutes` and fail `npm run checks` when a part overfills; give the other
  Measure parts the same, or pack them as `scripts/labparts.mjs` packs the lab,
  so the next full part is red on the pull request that fills it.

- **19ak-92** (S, open, bug in a check): `npm run decks` is red on `main` since #2341. Its "leave a two-projector wall as it is" line looks for the Go's own words, `keepWall(targetLook(...))`, and the Go now reads `keepWall(keepStack(targetLook(...)))` (`src/app/useLookFades.ts:306`). The behavior it measures is right on all 68 looks; only the wording it searches for is old. Teach that line to run the Go's target instead of matching its text.

- **19ak-20c** (S, open): `npm run liquids` holds a step to 4.0 ms by the clock, on the mean of 240
  steps. On two cores it read 4.10 once and 2.85, 2.07 and 2.02 alone, so a stall on a shared machine
  reads as a slow step. Nothing was changed here; read the step so that a stall cannot fail it, and the
  bar stays.
