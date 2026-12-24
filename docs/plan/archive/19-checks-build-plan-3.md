# Archive: 19. The checks, the build and the plan itself (continued)

The closed items of [`docs/plan/19-checks-build-plan-3.md`](../19-checks-build-plan-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **19aa-10. `npm run tiers` raced on Measure · lab (found 2026-10-25, fixed).** The hook keeps what it was asked (`forcedStepDown`); no bar, no governor change. Story in `docs/plan-shipped.md` §19aa-10 (moved 2026-10-29, 19m-2).
- **19aa-7d. Shipped 2026-11-15: the control's compile, when one frame got through.** Main's
  deploys 832 and 839 (both on the owner's second Mac runner) went red on 1b's first two
  lines with the control pricing no compile: "0.00 s compiling ... (0 stops), 8.55 s the
  page's own". The control built its 59 on its first step (0.81 s), its page was held from
  then on (its timer on time for about 0.16 s of the next 1.72 s), one frame got through at
  2.53 s, and the frames then stopped 6.61 s with the page silent: the stop began 1.72 s
  after the builds, outside the second, and the first-use rule rightly will not vouch for a
  stop the page stood still through. A build now also sits in the first stop after it when
  that stop began under two seconds after it, the page never ran (ticks and frames no more
  than a quarter second apart) for half a second at a time between, and its timer was on
  time for half of the second before the build; read from the build: `scripts/compilestop.mjs`
  (`buildsIn`, beside startup.mjs at its ceiling), `npm run compilestop` on thirteen made-up
  openings. Not asked: whether one long task covered the stretch (the log does not print
  the control's long tasks after its first step). 839's control reads 8.33 s of compile and 0.23 s its own. Not #861 (?prepare=0
  returns before the prepare). Judge on the next deploys' `open` shard on both owner runners.
- **19aa-2. `followview`'s timing (shipped 2026-10-18).** Story in `docs/plan-shipped.md`
  §19aa-2 (moved 2026-10-29, 19m).
- **19aa-3. The API scripts never print the token (shipped 2026-10-19).** `scripts/ghapi.mjs`; `npm run ghapi`. Story in `docs/plan-shipped.md`.

## 19ab. A shard's tool fetches are bounded, and the browser is cached

- **19ab-1. A slow download no longer reads as a failing check (shipped 2026-10-24).** Story
  in `docs/plan-shipped.md` §19ab-1 (moved 2026-10-29, 19m).

## 19ac. The phone's double tap on Speed is judged on two taps landing in time

- **19ac-1. The double tap's two taps carry a finger's times (shipped 2026-10-24).** Story
  in `docs/plan-shipped.md` §19ac-1 (moved 2026-10-29, 19m).
- **19ac-4. `mirror`'s "and nowhere else" named the hand's own drop (shipped 2026-10-30).**
  Since #512 the check photographs the Perform tab's preview, a wide window on the dish
  where a cell is 0.055 of the plate tall and 0.154 wide, and a held drop reaches two cells
  up its column (0.11 of the plate, 22 to 25 against a drift of 8 to 9) where the check
  counted "round the hand" as one cell each way. Red on deploys 570, 576 and 580. The cells
  under the drop are now the ones within DROP_REACH (0.14) of the hand on the plate, read
  with `plateAt`; the bar is unchanged. Story in `docs/plan-shipped.md` §19ac-4.

## 19af. The repository's front page: a short README, the guide in docs/, a clean root (shipped 2026-10-25)

**Shipped.** Story in `docs/plan-shipped.md` §19af (moved 2026-10-29, 19m).

## 19ag. The site's security headers, and the dependencies' advisories (2026-10-28)

- **19ag-1. Shipped.** `firebase.json` sends, on every path: an **enforced**
  `Content-Security-Policy` of the four directives that cannot break a page this app serves
  (`frame-ancestors` for the site's own three names only, which the Auth iframe needs;
  `object-src 'none'`; `base-uri 'self'` … Story in `docs/plan-shipped.md` §19ag-1 (moved
  2026-10-29, 19m).

## 19ah. The owner's Mac runs main's deploy shards (2026-10-28)

- **19ah-3. Shipped (with 19ah): a shard queued for a Mac that went to sleep after the
  probe.** `deploy.yml`'s `Watchdog` (`scripts/macwatch.mjs`) starts the deploy again with
  `hosted` and cancels the stalled run after 15 minutes queued with none running. It
  counts the run finished only when the checks' `WebGPU (macOS)` job has (19ah-3a: every
  job made so far is briefly finished after `reach`, before the shards' jobs exist). Still
  open: it holds an ubuntu runner for the length of the shards (free on a public
  repository); a shorter way would be a watchdog that wakes on a schedule.

## 19ai. Smaller sessions: the separation plan (2026-10-28)

- **19ai-1. Shipped: a lighter `CLAUDE.md`.** 18,082 → 12,008 bytes loaded on every step;
  the checks table to `docs/checks-map.md`, CI to `docs/ci.md`, the domain map and the
  splits to `docs/architecture.md` (story in `docs/plan-shipped.md` §19ai-1).
- **19ai-2. Shipped: a `README.md` per folder** (`src/gpu`, `src/gpu/fluid`, `src/gpu/wgsl`,
  `src/gpu/wgsl/fluid`, `src/sim`, `src/lib`, `src/hooks`, `src/components/desk`,
  `src/components/phone`, `server`, `scripts`; `src/app` and `src/components/settings`
  came with their splits). A PR that changes a folder's exports updates its README.
- **19ai-3. Shipped.** `components/LiquidVisualizer.tsx` was 670,805 bytes, and 255 KB of it
  was module code above the component. Story in `docs/plan-shipped.md` §19ai-3 (moved
  2026-10-29, 19m).
- **19ai-4. Shipped.** `src/lib/checkHooks.ts` declares on `Window` every name the checks
  reach the app by: 44 (the plan counted 38), each with its shape, the file that sets it and
  whether it needs `?debug`. Types only; the setters keep their casts, so no setter moved.
- **19ai-4a. Shipped with 19ai-8 for App's setters** (the story in `docs/plan-shipped.md`).
  The plate's setters in `LiquidVisualizer.tsx` still cast, and drop theirs when next edited.
- **19ai-8. Shipped: `App()` into its domains' hooks** (`src/app/`, 34 hooks; `App.tsx` 372,525
  → 215,830 bytes; the story in `docs/plan-shipped.md`). A check that reads App's source as
  text reads `scripts/appSource.mjs`, App and its hooks as one text.
- **19ai-9. Shipped: the settings panel's sections into `src/components/settings/`**
  (`SettingsPanel.tsx` 201,442 → 23,916 bytes; the story in `docs/plan-shipped.md`). A check
  that reads the panel's markup as text reads `scripts/settingsSource.mjs`, the panel and
  its sections as one text.
- **19ai-5. Shipped: `npm run sizes`, a size ratchet.** Story in `docs/plan-shipped.md`
  §19ai-5 (moved 2026-10-29, 19m).
- **19ai-5c. Shipped with 19ai-3: a move carries its ceiling.** Story in
  `docs/plan-shipped.md` §19ai-5c (moved 2026-10-29, 19m).
- **19ai-5d. Shipped: a warning at 40 KB, a failure at 100 KB** (the owner's pick,
  2026-10-29). Story in `docs/plan-shipped.md` §19ai-5d (moved 2026-10-29, 19m).
- **19ai-6. Shipped:** `wgsl/fluid.ts` split into one file a pass under
  `src/gpu/wgsl/fluid/`, every kernel's text byte-identical (docs/plan-shipped.md, 19ai-6).
- **19ai-7. Shipped:** `src/gpu/fluid.ts` split into a class chain under `src/gpu/fluid/`,
  a pure move (docs/plan-shipped.md, 19ai-7).
- **19ak-1. Shipped:** known-flaky lines report and do not block, each with a plan id and
  an end date (docs/plan-shipped.md, 19ak).
- **19ak-2. Shipped:** a PR's site files run only the Mac checks that read them
  (docs/plan-shipped.md, 19ak).
- **19ak-5. Shipped:** a re-run no longer turns the logic shard red; `reach.mjs`'s selftest
  children run as a first attempt (docs/plan-shipped.md, 19ak).
- **19ak-6. Shipped:** the iPhone build fetches Capacitor's two binaries itself (curl
  retries, then the API's asset download) into a SwiftPM cache of its own, so a 504 from
  GitHub's release page no longer fails it (docs/plan-shipped.md, 19ak).
- **19ak-7. Shipped:** the other release-page downloads survive a 504 too: actionlint falls
  back to the API's asset download and CI caches its binary; the Mac app job caches canvas's
  prebuilt, Electron and electron-builder's tools on pull requests and retries `npm ci`
  (docs/plan-shipped.md, 19ak). A cold cache on the Mac app job still needs the pages.
- ~~**19aj-1. Open, found by #603: "keeps it rather than erasing it" reads the runner's frame
  rate.**~~ Dropped 2026-11-22 (19ak-21, the owner's "cut the shit out of things"): the line is deleted from its harness and prints as a note, not fixed. The Blow stroke in `scripts/tools.mjs` steps the plate 272 times on the owner's Mac
  and 83–144 on GitHub's, so the pool it starts from (about 609 against 300–360) and the share
  of straw steps in the stroke move with the machine. On GitHub's Macs it went 301 → 242 on a
  PR that does not touch the bubbles (run 41129450339, green on re-run) and 325 → 284 on #603,
  where the owner's Mac reads 609 → 613 and 612 → 657 for the same code. The check should
  measure over a fixed number of plate steps, not wall time, so its bar means the same on
  every runner.
  Quarantined 2026-11-01 to 2026-11-15, renewed 2026-11-15 to 2026-12-06 (19ak-8).
- ~~**19aj-2. Open, found 2026-11-01: the wall's "a circle leaves the corners of its quad
  dark" goes red on PRs that do not touch the wall.**~~ Dropped 2026-11-22 (19ak-21, the owner's "cut the shit out of things"): the line is deleted from its harness and prints as a note, not fixed. Quarantined 2026-11-01 to 2026-11-15
  and renewed 2026-11-15 to 2026-12-06 (19ak-1, 19ak-8) so it reports without blocking.
  The corner patch it reads (0.26–0.31, 0.11–0.20 of a 64×36 grid) sits close to the
  circle's edge; find whether the red runs read a lit edge
  (the sample too close) or a frame not yet drawn (the read too early), and measure the
  feature, not the moment.
- ~~**19ak-11. Open, found by 19ak-9: the film's "at 0, every film is the rainbow every look
  was made with, to the bit" goes red by one pixel on GitHub's Macs.**~~ Dropped 2026-11-22 (19ak-21, the owner's "cut the shit out of things"): the line is deleted from its harness and prints as a note, not fixed. Four runs in a
  week (11-15 three times, 11-21 once), each a different render one pixel off
  (`closeup00`, `film0`, `plate00`): `scripts/filmlook.mjs` compares two labs, the real
  shader and a control compiled with Film Physics taken out, each running the solver from
  scratch. One pixel is either Metal compiling the two shaders' shared arithmetic
  differently (a fused multiply-add in one and not the other) or the solver not
  repeating itself to the bit between two pages. Find which (print the pixel and both
  values; render the control's shader on the real lab's state), then make the claim the
  one that holds, never a tolerance picked to pass.
- ~~**19ak-13. Open, found by 19ak-9: Pour's "spreads it out from where it lands" reads the
  runner's frame rate.**~~ Dropped 2026-11-22 (19ak-21, the owner's "cut the shit out of things"): the line is deleted from its harness and prints as a note, not fixed. `scripts/tools.mjs` holds each pouring tool for 1200 ms of wall
  time and settles 700 ms, so the plate takes however many solver steps the runner
  manages in that time, and the share of dye from 0.02 to 0.07 moves with it: red once
  on 11-21 (Pour 75% against Drop's 78%, a PR that does not touch the tools). Hold and
  settle over a fixed number of plate steps, as 19aj-1 asks of the Blow stroke.
- **19ak-20. Shipped 2026-11-22: a pull request runs only the fast checks.** The owner,
  2026-11-22, after 52 of 93 PR `Checks` runs from 11-14 to 11-21 went red, every one on a
  browser, lab or Mac line timing a page or a plate on a slow or busy runner (the intro's
  9c, startup's "moving for good", the ear behind the wall, the film's one pixel, AAC):
  "Cut the shit out of things". `scripts/checks.json` names `shards.pr` (`logic`,
  `sound`); `scripts/reach.mjs --diff` on a pull request runs only those Measure parts
  (narrowed further by 19k-4 when the diff is only checks and documents) and no Mac shard,
  and says "partial" to the deploy gate. A new `always` check in `logic`, "The site
  builds" (`vite build`, about eleven seconds), keeps the build on every PR. Gone with it,
  since nothing runs them now: carrying an earlier PR run's Mac result (19i), the per-shard
  and per-check Mac selection (19k, 19ak-2) and a re-run skipping the shards that passed
  (19ak-3a); the reach job no longer installs esbuild. Supersedes the draft rule of #904
  (19ak-16), which only took the Mac off a draft's pushes. *Measured:* `npm run reach` 76
  ok (three new cases on `shards.pr`; every PR case now expects no Mac), `npm run checks`
  all ok, `npm run actionlint` 15 workflows ok.
- **19ak-21. Shipped 2026-11-22: the deploy does not wait for the checks, and five
  only-flaky lines are deleted.** The owner, 2026-11-22: "I would much rather release shit
  that crashes and deal with a couple bugs here and there. Let's get shit live quicker. We
  don't have customers." `deploy.yml`'s `Build and deploy` needs only the gate (`verified`)
  and holds `firebase-hosting-live` on its own; the `checks` job (every Measure part and
  Mac shard) runs beside it on the tree it published as a report, in a group
  (`main-checks-<ref>`) a newer push cancels; the watchdog's `hosted` re-run checks and
  does not publish again. A red there is a bug that is live. Deleted as checks, kept as
  printed notes: startup's "moving for good no later than the old way" (19aa-7), Blow's
  "keeps it rather than erasing it" (19aj-1), the wall's "a circle leaves the corners of
  its quad dark" (19aj-2), the film's "at 0 ... to the bit" (19ak-11) and Pour's "spreads it
  out from where it lands" (19ak-13), each found by its own item to read the runner's speed
  or one pixel of it, none ever a real catch; their quarantine entries went with them.
  Kept: intro 9c and the drawwall control, each red on main from a real change being fixed
  (#897, 8-draw-a-7). Left: `deploygate.sh`'s rule 6 finds the live commit by a run's
  green conclusion, so a deploy whose checks went red reads as not live and the next
  docs-only merge publishes again (the safe way to be wrong; a few minutes).
- **19ak-23. Shipped 2026-11-22: one film at a time on the owner's Mac, in a real queue (`scripts/maclock.mjs`).**
  Several agent sessions driving Chrome or the ChromaGlass app at once overloaded the owner's Mac
  (16 GB MacBook Air). Replaced the manual `~/cg-scratch/film.lock` rule with `scripts/maclock.mjs`
  (atomic `wx` lock, FIFO `~/cg-scratch/film.queue/`, dead-pid and over-timeout stale recovery with
  atomic rename-compare race protection, deploy-shard priority via `macdeploy.mjs`, `CG_FILM_LOCK_HELD`
  nesting, `run`/`status`/`--selftest` CLI and `npm run maclock`), wired it into `chromium.mjs`,
  `desktop.mjs` and the standalone browser launchers (`caption.mjs`, `codecblip.mjs`, `detail.mjs`,
  `webgpu-smoke.mjs`), updated `scripts/macbusy.sh` to treat a live `film.lock` as busy via
  `status --json`, and added the check to `scripts/checks.json`.
- **19aj-3. Shipped: the pouring tools are held for the plate's steps, not the wall's
  milliseconds** (2026-11-21, found when `npm run tools` "and spreads it out from where it
  lands" went red on both of #897's hosted-Mac runs). Story in `docs/plan-shipped.md` §19aj-3.
- ~~**19ak-35a** show `phone` "Play: a finger down drops, held still it presses" (press → press →
  dropper on 48d71d1 and f92d853, green between)~~ **shipped**: a touchstart the page handled
  more than `HOLD_MS` after its own stamp went straight to the Press, so the plate never drew the
  dropper and a tap on a stalled phone pressed. PhonePlay.tsx reads a landing as a landing and
  judges the hold after the plate's next frame. The line now reads the hand the plate drew frame
  by frame (`scripts/phoneSlowDrag.mjs` `fingerDownLines`, out of phone.mjs), and a new line asks
  it on a page blocked 600 ms a frame: red before (press → press → dropper, landing handled
  1200 ms late), green after (cloud 5 of 5; the Air's `PHONE_GPU=1 npm run phone` 395/395).
- ~~**19ak-36a** browser2 "The rig's wires": docs/osc.md lacked the new `rings-fire` action (36 in
  RemoteAction)~~ **shipped**: its row in the Actions table, what it does and that it does
  nothing off the Vortex Rings look.
- ~~**19ak-36b** lab2 `gridnull` 2: a laid checkerboard became 0.0202 of a stray flow ten steps on in
  water (bar 0.01)~~ **shipped**: #1255's every-liquid carry (`phaseMomentum` with a.y) clamped its
  trace a cell in from the wall (1/n, as the ferrofluid's share always had), so every wall cell,
  even at rest, was averaged with its inner neighbour each step; 99% of the stray flow sat within
  three cells of the wall. The trace now stops at the outer cells' centres (0.5/n): 0.0012 (carry
  off 1.6e-4), `gridnull` 4/4, `rings` passes unchanged (0.957 and 0.904 of the law).
- ~~**19ak-36. The reds the Rings work brought**~~ **shipped** (the plan run of 2026-12-06 5:17 AM; deploy
  47635743112 at 375c1e5, after #1255 and #1262).
- ~~**19ak-36c** fifth `ferrohold` 3, the momentum control~~ **shipped**: with every liquid
  carried, `thinMomentum` ignored `phaseMomentum`, so the control's run switched nothing (main on
  the Air: 6.84R on and off, row for row). Now `phaseMomentum: 0` carries every liquid but the
  ferrofluid (a share of 1 − φ, a.z), the step the control means: the Air's Metal, 7.29R off
  against 6.84R on (difference 0.46R, bar 0.16R), 5/5; the other four lines as on main.
- ~~**19ak-37. Main's quarantined lines after 2026-12-06**~~ **shipped** (the plan run of 12-06 05:17).
  `MAIN_QUARANTINE_UNTIL` (19ak-18) was 2026-12-06, so main holds every line to its bar again.
  - ~~19ak-37a flick (22s-1)~~ **shipped**: the check measured water's drag time on a thin gap
    that drags at 22 cSt since 38v-4; it now reads τ off the page (22s-1 above). Air: 10/10
    twice on the branch (water τ 0.333 s, liquid 1.135 against the drag time's 1.132; thin gap
    22.4 cSt, τ 14.9 ms, 0.0285 rad behind the glass against water's 0.379), main 4/8.
  - ~~19ak-37b the Live Show's two frame lines~~ **shipped**: bisected over main's deploy logs to
    88c2c5f (#1177, 14r-7): the photosensitivity card burns an 85% black band top-centre into the
    stream for nine seconds as the show goes on air, over the film's green band those lines read
    (band (58, 148, 49) on e7d6d5d, (44, 57, 43) on every run since). Red from 11-29, hidden first
    behind 19ak-19's quarantine and then the diskfloor exit 2 (19ap-1b). `liveshow --stack` now
    sets `showWarning: false` with the stack's other rows (Air: main band (44, 57, 43) red; the
    branch (58, 148, 49) and (58, 148, 48), green twice); the card has its own lines in
    `npm run showwarning`. Idea: a line that the card *is* in the stream when on (the band the
    old run read is that evidence), PLAN 14r-8's neighbour.
  - ~~19ak-37c sound f2 REAL_SHOW_CARDS on main~~ **shipped (a hold, not the fix)**: the owner
    chose (card, 2026-12-06) that his Dec 20 entry hold on main too, and only that one. An entry
    may now say `"main": true` (`scripts/checks.mjs`): off a PR it holds to its own end past
    `MAIN_QUARANTINE_UNTIL`; `checkguard` makes a PR that adds the flag name it. The fix is still
    reelreader's 47x-16, due before 2026-12-20, when main holds f2 to its bar again.
  - The other entries that ended on 12-06 (ears 19ad-1, drawwall's camera control 19ak-9,
    mirror's Classic calm 19ak-22) were green on 375c1e5 and hold nothing now.

## 19ad. The `open` shard flakes on four unrelated faults

- **19ad-6** — **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-19ad-6-already-shipped.md`). **`scene`'s worst-frame line goes red without a number, and the `open` shard has
  more marginal lines than 19ad-1 lists.** On 2026-10-30 (#550, f3f052e) `Measure · logic` read
  "the costliest frame of each room, the cold first one included, is under 20 ms" red with
  nothing after the dash: the line judges `Math.max(worst)` and prints no value, so a red
  cannot be told from a stall of 21 ms or 200. It should print the worst frame and the room it
  came from. The same day the `open` shard also read `renders`' "no sound, the Perform desk: the
  App renders for its clock and no more" at 1.7 commits/s (five commits in a 3 s window where the
  clock makes three or four, bar 1.5) and `drawwall`'s "the laptop's own frames reach Draw, at
  least 8 a second" at 7.3/s with the display drawing 14.7 frames/s, each once, each green on the
  same diff's other runs. Both belong in 19ad-1's measurement over a run of shards before any bar
  moves.
  - 2026-12-22, #1937: Because `19ad-6` asked for `renders` and `drawwall` to be measured before any bar moves, and `#674` (`19aa-14`) and `#557` (`8-draw-a-4`) already root-caused and fixed both without moving either bar, nothing in `19ad-6` remains open. `19ad-1` stays open for its own lines. No `node_modules/` is installed in this worktree, so `npm run scene`, `npm run renders`, and `npm run drawwall` were not re-run here; `node scripts/maclock.mjs status` also showed `deploy: held by owner-mac` with `1 waiting`.

## 19ai. Smaller sessions: the separation plan (2026-10-28)

- **19ai-8. `npm run wgsl` passes a shader that will not build.** — **Shipped** 2026-12-22, #1995 (`docs/plan/log/2026-12/22-owed-check-lines-h.md`). Found 2026-10-30 (32g): a
  kernel naming a variable `from` (a WGSL reserved word) passed `npm run wgsl`, and only
  `soapgpu` failed, at its first pipeline ("soapTransport failed to build"). The compile gate
  should also create each kernel's pipeline and read `getCompilationInfo()`, so a reserved word
  or a binding over the stage's limit is red there, in seconds. Again 2026-11-01 (38h-2): a
  plate-shader local named `pass` passed `npm run wgsl` and drew a black plate in the lab
  (`npm run microscope` read 0.00 at every zoom).
  - 2026-12-22, #1937: Checked against `origin/main` (`56edee548`) and PR history: `19ai-8` (`npm run wgsl` passing shaders that fail to build a pipeline) has not shipped; earlier PRs referencing `19ai-8` (such as #558) are for the separate shipped `App()` hook split.   - `scripts/wgsl-entry.ts:154-159` calls only `device.createShaderModule({ code, label })` and `await m.getCompilationInfo()`. Only `--time` (`timeStrip`, lines 92-135) calls `device.createRenderPipelineAsync(...)`, and only for three Classic `plate.display` variants.   - `src/gpu/wgsl/` currently has no `var`, `let`, or `const` named `from` or `pass`.   - Tracked in `docs/plan/needs/19ai-8-wgsl-pipelines.md` (coordinate with `52-11b-2`, `docs/plan/52-photoreal-light-3.md:73`, which also asks Claude Code to update `scripts/wgsl-entry.ts`).   - `npm run wgsl` was not run on this Mac because `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 707s ago)` with 2 jobs queued.
  - 2026-12-22, #2006: Checked against `origin/main` (`56edee548`) and PR history: `19ai-8` (`npm run wgsl` passing shaders that fail to build a pipeline) has not shipped; earlier PRs referencing `19ai-8` (such as #558) are for the separate shipped `App()` hook split.   - `scripts/wgsl-entry.ts:154-159` calls only `device.createShaderModule({ code, label })` and `await m.getCompilationInfo()`. Only `--time` (`timeStrip`, lines 92-135) calls `device.createRenderPipelineAsync(...)`, and only for three Classic `plate.display` variants.   - `src/gpu/wgsl/` currently has no `var`, `let`, or `const` named `from` or `pass`.   - Tracked in `docs/plan/needs/19ai-8-wgsl-pipelines.md` (coordinate with `52-11b-2`, `docs/plan/52-photoreal-light-3.md:73`, which also asks Claude Code to update `scripts/wgsl-entry.ts`).   - `npm run wgsl` was not run on this Mac because `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 707s ago)` with 2 jobs queued.
  - 2026-12-22, #1995: closed by the pipeline line; a shader a driver refuses now fails `npm run wgsl`.
- **19aa-14b. `open()` waits up to 30 s for one second of fifteen frames** — **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-owed-check-lines-h.md`). Found 2026-11-07. A page on a Mac drawing under fifteen a second waits the full 30 s
  (it prints "never drew fifteen frames"; not yet counted in the logs). Now that each
  window holds itself open for its 45 frames (19aa-13), it could wait only for the plate
  to draw at all.
  - 2026-12-22, #1937: Checked against `origin/main` (`cbbc516a4`) and PR history: `19aa-14b` has not shipped; the only PR matching it is `#674`, which shipped `19aa-14` and `19aa-15` and recorded `19aa-14b` as found along the way.   - `scripts/renders.mjs:388-400` loops up to 30 times waiting 1000 ms each until `(await drawn()) - a >= 15` (`window.chromaglassDebug?.()?.riding?.frames ?? 0`), logging `"never drew fifteen frames"` when `!up`.   - `scripts/renders.mjs:424-432` already has `heldOpen(page, a, b)` from `19aa-13` (`FRAMES_ASKED = 45`, `WINDOW_CAP_MS = 10_000`), which holds each measurement window open until both frame counters advance by 45 frames or the cap elapses.   - Tracked in `docs/plan/needs/19aa-14b-open-waits.md`. `scripts/renders.mjs` was not run in this worktree because it has no `node_modules/` and `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 1056s ago)`.
  - 2026-12-22, #2006: Checked against `origin/main` (`cbbc516a4`) and PR history: `19aa-14b` has not shipped; the only PR matching it is `#674`, which shipped `19aa-14` and `19aa-15` and recorded `19aa-14b` as found along the way.   - `scripts/renders.mjs:388-400` loops up to 30 times waiting 1000 ms each until `(await drawn()) - a >= 15` (`window.chromaglassDebug?.()?.riding?.frames ?? 0`), logging `"never drew fifteen frames"` when `!up`.   - `scripts/renders.mjs:424-432` already has `heldOpen(page, a, b)` from `19aa-13` (`FRAMES_ASKED = 45`, `WINDOW_CAP_MS = 10_000`), which holds each measurement window open until both frame counters advance by 45 frames or the cap elapses.   - Tracked in `docs/plan/needs/19aa-14b-open-waits.md`. `scripts/renders.mjs` was not run in this worktree because it has no `node_modules/` and `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 1056s ago)`.
