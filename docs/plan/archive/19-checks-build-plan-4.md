# Archive: 19. The checks, the build and the plan itself (continued)

The closed items of [`docs/plan/19-checks-build-plan-4.md`](../19-checks-build-plan-4.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 19al. The handoff between the two tools waits on whoever notices (2026-11-07)

- **19al-1. Shipped:** a green head says so on the PR, and every hop names its commit
  (`ready.yml`; docs/plan-shipped.md, 19al).
- **19al-2. Shipped:** a `PASS` merges without waiting for Antigravity: the reviewer
  merges on its own `PASS`, pinned to the head it passed (the owner, 2026-10-24;
  docs/plan-shipped.md, 19al).
- **19al-3. Shipped:** "Who takes what" by what the job needs, the owner's 2026-11-01
  split; two `CHANGES` hand a PR to Claude Code (docs/plan-shipped.md, 19al).
- **19al-6. Shipped:** the first live labels. `ready.yml` labelled five Antigravity PRs
  on their own green heads on 2026-11-09 between 05:35Z and 09:16Z, each with its
  `READY #N <item> head <sha>` line (docs/plan-shipped.md, 19al).
- **19al-8. Shipped (docs):** the written rule matches the owner's of 2026-11-15: a
  green Antigravity PR merges with no Claude Code review, before or after, except
  sign-in, keys, payments, licences, the Workers and security (`docs/handoff.md`,
  "Ready, review, merge"; `CLAUDE.md`; `AGENTS.md`). The sampled pass after merge is
  gone; `sampled` on an older PR reads as `none`. `ready.yml` and 19al-7's auto-merge
  are unchanged by this.

## 19am. A check red on two deploys running holds every merge but the fix (2026-11-09)

- **19am-1. Shipped:** `hold.yml` posts `Main not held red` on every open PR, red while
  the same job is red at its newest two results on main's deploys, green on a PR labelled
  `fixes-main` (`scripts/mainhold.mjs`, `npm run mainhold`; docs/plan-shipped.md, 19am).
- **19am-6. Shipped (2026-11-12): a 5xx from GitHub no longer leaves every PR without a
  status.** `hold.yml` got HTTP 502 from `GET actions/runs/<id>/jobs?filter=latest`
  twice on one PR's run, `call()` threw on the first, and no PR was posted. `call()`
  now tries a 5xx or a fetch that threw four times (2, 6 and 18 s apart; a 4xx and a
  403/429 rate limit are not retried), and `deploys()` leaves out, with a line naming
  the deploy, one whose jobs still cannot be read, as a cancelled deploy is left out.
  `holdFrom` is untouched, so no deploy is counted green that did not run. Whether a
  hold survives depends on the unread deploy not being the red one; the next run reads
  it again. `-- --self-test` plays both through a stub (`fetchRetrying`, `deploys` with
  an injected `get`), which also covers part of 19am-5 (the jobs and re-run reads fail
  over; paging and the GraphQL read are still unplayed).

## 19al. The handoff between the two tools waits on whoever notices (2026-11-07)

- **19al-9. Shipped (2026-11-22): per-area rules split out of `CLAUDE.md` and synced to `.agents/rules/`, plus `Failed:` in the handoff block.** Moved area rules out of `CLAUDE.md` (13,387 → 7,949 bytes) into seven files under `.claude/rules/` (`gpu`, `checks`, `ci`, `plan`, `phone`, `desks-settings`, `server`), added `scripts/syncrules.mjs` (`npm run rules` and `--check` in `scripts/checks.json`'s `logic` shard) to generate `.agents/rules/` with `model_decision` frontmatter under the 24,000-byte per-file cap, updated `AGENTS.md`, `docs/README.md` and `scripts/README.md`, and added `Failed:` to `docs/handoff.md`'s PR handoff block.

## 19ap. The owner's Mac ran out of disk, and nothing cleared scratch (2026-12-04)

- **19ap-1. Shipped: a free-space floor and a prune around every film.**
  `scripts/diskfloor.mjs`, called from `acquireFilmLock` in `scripts/maclock.mjs`, so every
  film, harness and `maclock run` gets it. Before a run it reads the free space; under the
  floor (`CG_DISK_FLOOR_GB`, 60 by default) it prunes and, if still under, warns (never
  stops the run). After an explicit release it prunes at most every 30 minutes. A prune
  removes, in top-level folders of `~/cg-scratch` no running process has open (one `lsof`;
  if it fails nothing goes), a checkout idle 3+ days whose work is all on the remote, and
  rebuildable output (`node_modules`, and git-ignored `dist`, `.vite`, `.build`, test
  reports) from any folder idle a day. Films, uncommitted work, stashes, local branches
  ahead, the upkeep folders and a folder with a `.keep` stay. `npm run diskfloor -- status`
  shows the space and what a prune would take; `npm run diskfloor -- --selftest` (logic
  shard) proves each rule on a temporary root.
- **19ap-1b. *Shipped* (2026-12-05): the floor's module ran as a command inside every bundled
  harness.** `diskfloor.mjs` decided it was the program being run by comparing node's first
  argument with its own URL. maclock imports it, and most harnesses that take the film lock
  are bundled by esbuild into one file, where every module's URL is the bundle's, so the
  test passed, the module found no subcommand, printed its usage and exited 2 nine seconds in.
  Main's browser shards and the Mac's `tools` shard read red on twelve harnesses from #1188
  on (the Live Show panel, the iPhone app's remote, the phone controller apps, the 9:16 share
  clip, the looks browser, the Macro Zoom landing, the music shelf, clicks, follow view and
  the webpage's films). The test now also asks for its own file name, as maclock's does.
- ~~**19ak-28d. `lavacycle`'s no-cool-glass control, rewritten.**~~ **shipped** (the owner's choice
  on 19ak-28c's card, 2026-12-06): line 1 keeps the no-cold peak (≥ 0.6) and its 40 s gap (≥ 0.3
  over the lit lamp's lowest) and drops "over 0.55 at 40 s"; line 2 drops "never under 0.55" and
  prints the no-cold lowest unbarred; line 5 (no turn in the second minute without the cool glass)
  is unchanged. The floors held only on 128²'s haze; 256² and 384² turn over without the cool glass
  (lowest 0.16, 0.23). Air, Metal: 5/7 → 7/7; no-cold 0.52 at 40 s (lit lamp's lowest 0.13), lowest
  0.40; line 5 no-cold largest fall 0.27, rise 0.06, against the lit lamp's 0.55 and 0.55.
- ~~**19ak-41. The weekly PR salvage of 2026-12-07**~~ **shipped.** Nine PRs open, twelve
  closed unmerged in the week. The closed twelve are all on main (#1258 `47c7b77`, #1261
  `940e1a0`; #1281's probing landed as #1280, #1288 and #1301). #1291 (52-13a-2b), #1277 (53-4)
  and #1270 (53-12d-3) were green and held only by main's red gate; joined on main their
  `derive` lab reads 9/9 (19ak-33f's gap: a PR runs no lab check), so they merge past the gate.
  #1181 (38e-2d) went back to its item as a week-idle draft, naming its branch. #1203 and #1205
  (§46, launch V1, 19ak-33d) went whole to one landing thread each: carry onto main, fix the
  three problems each `CHANGES` verdict names, merge on green (#1205's head is still the
  reviewed one; #1203's later push only merged main, and its Mac app red was the hosted VM's
  NDI out).
- ~~**19ak-53.**~~ shipped (plan run 12-12 10:17 PM; briefed as 19ak-52, renumbered: the Measured
  guard's PR #1526 holds that id). **Physical looks drew black after #1533** (52-4d). lab2's
  `npm run lampzero` went red on 1087773 and efd0c24 (green at 02a202c): "black: cyberpunk,
  crowd-plate, milk-marble, soapy-mess", in both labs, so not a lamp line but the plate. #1533
  clears the caustic header at the tail of the surface buffer (`encoder.clearBuffer`) on a
  Physical frame that traces no light, but `PlateSurface` made that buffer STORAGE | COPY_SRC
  only; the clear is a validation error and WebGPU throws away the whole frame's command buffer,
  so every Physical frame with no trace (Focus on the liquid, a camera up, or the trace's pipelines
  still building) drew nothing. The lab
  printed it plainly: "usage doesn't include BufferUsage::CopyDst ... ClearBuffer([Buffer "plate
  surface"], 524304, 16)". Fix: the buffer is made with COPY_DST (src/gpu/surface.ts). Lab
  (scratch probe, the four looks at Lamp Ground 0 on lampzero's pools plate, mean level of 765):
  0.00, 0.00, 0.00, 0.00 before; 319, 199, 196, 252 after (Classic 194 and Lava Lamp 427 the same
  on both). Not the engine moves or the oil carries in the window.

## 19am. A check red on two deploys running holds every merge but the fix (2026-11-09)

- **19am-6. Fixed: the hold never started on a PR event (2026-12-13).** Every
  `pull_request_target` run of `hold.yml` ended `startup_failure` with no job and no log
  (all 1,000 the API lists, back to 2026-12-04; the last successes are 2026-12-01 17:15Z,
  with the file unchanged since #772), while `workflow_run` and `workflow_dispatch` runs of
  the same file succeeded, so a `fixes-main` label never cleared a red hold without a run by
  hand. Four probe workflows (#1559: bare, permissions, concurrency, the two actions) all
  ended `startup_failure` on a label, so the event is refused for the repository whatever
  the file holds: a setting a cloud session cannot read. `hold.yml` now runs on
  `pull_request`, which every PR here (a branch of this repository) can use and which
  `ready.yml` and `closed.yml` already do. **Open (the owner, only if wanted back):** what
  changed in the repository's Actions settings between 2026-12-01 and 2026-12-04 for
  `pull_request_target`; nothing else in the repository uses it.

## 19ap. The owner's Mac ran out of disk, and nothing cleared scratch (2026-12-04)

- ~~**19ak-56.**~~ shipped (2026-12-13, with 46v; answers 19ak-55 b's open question): eargc's 50c-7d-4d line read the render's
  branches at 1,352 B a frame in about half the runs on 7f15533 (bar 800; 615 when green).
  Not #1562's: V8's --trace-deopt shows the frame's optimised code thrown away ("code
  dependencies") as the line moves from one path to the next, so the first window after a
  switch read the frame cold (branches 1,546 to 1,563 B on its first try in every run, live
  1,441), and when all three tries stayed cold the line went red. Each path is warmed eight
  passes right before its own window now: 15 runs of 15 green (branches 600 to 668 B). A
  stand-in clock made once (no shape change of `performance`) did not help (5 of 8 red).
- **19ak-64c** — **Shipped** 2026-12-17, #1648 (`docs/plan/log/2026-12/17-19ak-64c-gridfilter-tie.md`). (S, Claude, shipped here) 19ak-64's c as its own row: splitcarry's old plate on the
  MacBook Pro, the dye grid filter's alternation test made a weight so the two carry orders' last
  bits no longer tip its clamp.
  - 2026-12-17, #1668: The MacBook Pro's reading of `npm run splitcarry` after #1648's fix: 22/22 ok.   "old: the whole dye the same both ways" 2.15e-6 on a largest cell of 7.09, 3.03e-7 of it (bar   1e-6; 5.8e-5 at `f05739c`); old oil's share 6.73e-8; thin: whole dye 3.69e-7, oil share 3.70e-7,   one pass 0.258 against 0.404 ms (0.64, bar 0.95); air: whole dye 4.64e-7, oil share 3.10e-7. No   GPU errors. The fix holds on Metal, so 19ak-64c-2 (the filter's other two gates) is not needed   for this check.

- **19ak-64e** — **Shipped** 2026-12-17, #1656 (`docs/plan/log/2026-12/17-lab33-drawwall-reds.md`). drawwall --app drew its water drop on Classic, which since #1619 lands in the water's own
  colour; it passed or failed on the Air's idle drift. Shipped: it draws on Milk Marble, bar unchanged.
  The MacBook Pro's shard has not run it yet; the next deploy's tools shard on either Mac reads it.
- **19ak-62i** — **Shipped** 2026-12-17, #1651 (`docs/plan/log/2026-12/17-19ak-62i-smear-split.md`). (S, Claude, shipped here) 19ak-62's i as its own row: the smear check cut at its
  24-minute timeout, now `--part=leveque` in lab36 and `--part=zalesak` in lab33.
