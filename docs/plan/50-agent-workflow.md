# 50. Better code, a cleaner engine and a smoother plate, built by the agents (asked 2026-11-27)

*Asked 2026-11-27: "some additional research on modern AI driven coding and architecture. Are
there improved ways we can use agents to improve process?" The first answer led with checks
(mutation runs, parity runs); the owner turned it: "I'm less interested in the tests. We don't
have a completely working system to start with ... I actually want to just have better code and
better architecture. And most important beautiful visuals that have as little jitter as
possible." So this section ranks by what makes the plate smoother and the code easier to
change, and the agents' part in each.*

What the agents are good at, from this repo's own record: pure moves that keep a measured
thing identical (19ai-6 split `wgsl/fluid.ts` into 15 files with the KERNELS hash unchanged;
19ai-8 took 156 KB out of `App.tsx`), and work with a number to hit. What goes wrong: one PR
that moves and changes at once, and a seam nobody wrote down first. So every item below is a
target Claude writes once and Antigravity builds in small moves, each PR either a pure move
or one change, never both.

Measured on main at 45af630: `LiquidVisualizer.tsx` 390 KB and 6,898 lines, the frame loop
still one `useEffect` (19ai-10); `App.tsx` 202 KB; `wgsl/plate.ts` 173 KB, the display shader
that is the opening's long compile (6.77 s on the owner's Mac, 11-08). The plate is drawn on
the page's own thread: nothing in `src/gpu/` or the visualizer uses `OffscreenCanvas` or a
worker, so every React render, garbage collection and long task on the page waits in line
with the frame. At 120 Hz a frame has 8.3 ms; the 11-13 audit measured one desk render at
14.3 ms and 636 KB of garbage a frame (§46).

- **50a** *Clear the hitches already found* (rank 1, S to M each, Antigravity; §46's items,
  not new ones). In order of what the eye sees: **46m** Tank and the lamp's boil compile 13
  pipelines on the frame that turns them on, a two to six second stop (46m shipped); ~~**46o**~~ (gone with Song ID, retired
  2026-11-27); **46h** a MIDI fader or a Go
  fade renders every desk panel, ten to thirty times a second; **46p** the remote's whole
  snapshot is serialised every 80 ms with no phone connected; **46j** the frame's own
  garbage (46j first three sites shipped, `eargc` 14/14). Each already names its check or the check Claude writes first. The cheapest
  smoothness there is, because the causes are found and placed.
- **50c** *The frame loop out of React, a piece at a time* (rank 3, M ongoing; Claude writes
  the seam, Antigravity moves the pieces). 19ai-10 done as a programme, not when a PR happens
  to touch it: the loop becomes `src/engine/`, a plain module that owns the plate's per-frame
  state and takes settings and gestures as typed messages, and the component only mounts it.
  Each PR moves one piece (the input writers, the readbacks, the post chain, the governor's
  feed) as a pure move, held against the 26 checks that read the file as text (19ai-3a) and
  `samelook`. Done when `LiquidVisualizer.tsx` is under 40 KB.
  - **50c-2a. Found along the way: the report writes the loop's state, it does not only
    read it.** Its fault hooks (`throwFrames(n)`, `stepDownFrames(n)`, `forceStepDown()`,
    `errorStorm(n)`) set four of the effect's own `let`s that the guard and the frame read.
    The brief allowed getters only and said a piece that writes waits. Decided 2026-11-27:
    the `let`s stay in the effect and each write goes through a setter passed beside the
    getter, the mirror of the getter rule, for a hook's plain assignment off the frame's
    path (the README's "How a piece moves" says where that stops). Open: those four are the
    guards' state (the frame's guard and the frame count them down). 50c-3 moved the guards'
    functions and left these four where they were: the block 50c-3 moved never reads them
    (the frame does, around `renderFrame`'s catch and the storm count), so their home is
    the frame's own move (50c-7), and the setters go then.
  - **50c-3a. Found along the way: `scopeSoon` was armed from outside the block.** Five
    places in the effect wrote `scopeSoon = 2` after building something at the canvas's size
    (the resize, the camera, the post chain, the projector pass, a new picture source), and
    `scopedFrame` counts it down every frame. A getter and setter every frame would be
    ceremony in the frame, so the guards own it and return `scopeNext(frames)`; those five
    lines read `scopeNext(2)`. When the frame moves (50c-7), they call it as they do now.
  - **50c-6b. Found along the way: the self-test's `gpuFailure` is the effect's first
    look.** The hooks `gpuRenderer` hands the checks return `gpuFailure`, the component's
    state as the effect saw it when it ran; a failure set later does not rerun the effect
    (its keys are the noise and the epoch), so the hook keeps answering null. Moved as it
    was; read it from a box when the debug report's answers go by message (50c-2b).
  - **50c-7c-1. Found along the way: `stepRate` reaches the steps and nothing reads it.**
    The third of the fifteen values the frame hands `makeStep`'s arrow, unread since the
    loop moved (and before: `tsc --noUnusedParameters` names it on main). 46e-7 owes
    amounts per second, not per step, and is its likely reader; if 46e-7 takes the rate
    from the step's length instead, drop the argument from the call and the arrow. (S)
  - **50c-7c-2. Found along the way: the music's hands make a closure every step.**
    `stepMusic.ts` hands `stepMelodyAndVoices` an arrow written in the call
    (`(mf, d, gain, room, liq, tool) => layMelodyDrop(…)`), so one function object a solver
    step, sixty to a hundred and twenty a second, on a path whose rule is no ceremony in
    the frame. It reads only refs, so it can be made once in `makeStepMusic`. Moved as it
    was; fix beside 46j's garbage, with `eargc` as its check. (S)
  - **50c-7d onward. The rest of `renderFrame` by stage, one a PR.** The sound's cords and
    the fold before the steps, the look and the readbacks after; 50c-2a's four fault `let`s
    and their setters go with the stage that counts them.
  - **50c-2b. Found along the way: the report is the page's.** It writes `window`,
    `markTest` makes a canvas from `document`, and it hands out live objects (`fluids`,
    `governor`, `settings`) that checks then read and call. In a worker (50d) none of that
    crosses a message as it is: the report needs a part that is asked for across the seam
    and a part that stays on the page. Name it in 50d's message shape, beside 50c-1a.
  - **50c-1a. Found along the way: the pointer reads the frame's box, not its own.** The
    moved handlers read `stageRef`, `frameRef` and `macroShotRef` as the loop writes them,
    so in a worker (50d) the page side needs a copy of the camera's shot each frame to map a
    finger to the plate; today they share one object. Name it in 50d's message shape.
- **50d** *The plate on its own thread* (rank 4, L, after 50c; Claude designs, the owner OKs
  the message shape since it is an export between domains). Once the engine is a module, it
  runs in a worker on an `OffscreenCanvas`, so React, the desk, the remote and the page's
  garbage can no longer take a frame. Chrome and Electron run WebGPU in workers; Safari's
  support must be measured first, so the main-thread path stays as the fallback. The one
  change most likely to remove the jitter nobody has placed.
  - **50d-1. The message shape** (agreed 2026-11-28, `src/engine/README.md` "In a worker";
    taken under the owner's standing rule of 2026-11-28 that design and permission calls are
    ours to make, and each 50c move now lands in a form the worker can use). Page to engine: `init` (the
    transferred canvas, its pixel size and ratio), `settings` (a patch of what changed, at
    most one a page frame), `hands` (the pointer's fingers, mapped on the page with the last
    shot the engine posted: 50c-1a), `command` (pour, drop, clear, a look's load), `resize`,
    `ask` (a debug report's key, answered by id: 50c-2b). The ear's reading goes from the ear's
    worker to the engine's by a `MessageChannel`, never through the page. Engine to page:
    `shot` each frame (the drawn rect, the plate point, the macro camera), `status` and the
    look's phase, the governor's rung and step rate ten times a second, `digest` for the
    checks, `answer`, `crash`. No `SharedArrayBuffer` at first: it needs cross-origin
    isolation headers the hosting, the Mac app and the phone's relay would all have to carry.
    Where a worker has no WebGPU the same engine runs on the page and the messages are calls.
  - **50d-2. Found (52-12): the move waits on 50c-3 to 50c-7.** The frame is still one effect
    in a 358 KB component (19ai-10) and 50c stopped after its second move (11-27); 50c-3, the
    guards, has no open PR. The worker is the last move, not the next one.
- **50e** *The display shader cut into passes, compiled for what a look uses* (rank 5, M,
  Antigravity, a pure move first as 19ai-6 was). `wgsl/plate.ts` into pass files with shared
  includes; then each look builds only the variants it draws, behind the show like glint's.
  A faster opening and fewer compile stops when a look turns something on.
- **50f** *Spend the freed time on the picture* (rank 6, owner's eyes). As 50a–50d free frame
  time, the governor's default rung and the closeup's detail rise, not the frame rate's
  headroom alone: finer dye, more of the macro look on the plate. Judged by the owner on the
  plate, one look at a time (judging skipped 2026-11-29, 54h-2).
- **50g** *A weekly tidy, one small PR* (rank 7, S, Antigravity; **shipped**, `npm run unused`).
  `scripts/unused.mjs` and `scripts/unused-fields.mjs` report files nothing imports, exports
  nobody imports (`dead` vs `internal`), and fields or React states set and never read across
  `src/` in ~20–33 s, counting `src/lib/checkHooks.ts` window hooks and `scripts/` imports as
  used and exiting 0 so it never gates CI (`--selftest` holds the rules). First tidy shipped:
  deleted 46n's `FluidCore.activeMat` (`2 × N² × 4` B, never read or written by any pass) and
  allocated `FluidCore.chem` (`2 × N² × 16` B) lazily on first chemistry/reagent use (saving
  10 MB per solver layer at 512² and 40 MB at 1024² with chemistry off, carried across regrids
  and undo snapshots); removed 46i's unread `useFilmSense` 150 ms React state (`FilmSenseState`)
  and `ControllerSurface`'s unconditional 120 ms `force` interval (replaced by a `[lit]` expiry
  timeout that idles when nothing is lit); and deleted unread `useMusicIntelligence.presetPick`
  and `FluidSimulation.visc` (829 B trimmed across `src/`, fields set and never read 42 → 33).
  Open: **50g-2** weekly follow-up tidies on the remaining 37 dead exports and 33 unread fields
  once their in-flight callers settle (`hearAheadWorker.ts` waits on 17g).
- **50h** *The new MacBook Pro as the agents' box* (rank 8, S, Claude over Remote Control once
  it arrives, 2026-12-04 to 12-11). Two Antigravity lanes in separate worktrees, 50b's table
  nightly on the machine that is not deploying; the Air keeps the deploy runner. No cloud cost.

- **50i** *A nightly parity run: main against a branch, numbers only* (the owner,
  2026-11-27: "Let's get all of these going"; taken off the parked list below). ~~Shipped:
  `npm run sameapp` sweeps every look and the bug bash's desk and phone (QA-33) on both
  sides with one ruler (this tree's `bugbash.mjs` pointed at each side's build), and
  compares what the sweep reads as numbers: frame rate, the plate's brightness, colour,
  flatness, detail, cast and motion, each control's settings moved, page changed and plate
  moved, and the findings. Claude set the tolerances (the floors and their reasons are in
  the script's head), and each run sweeps four control looks twice on the base first and
  raises a floor to twice the same tree's spread on a noisy night; a look counts as changed
  only when both of its moments moved the same way, a control only across a 3×-to-1× gap
  of its drift. Nightly on the owner's Mac at 11:30 PM from its own clone
  (`npm run sameapp -- install-agent`, `scripts/sameapp-nightly.sh`): last night's main
  against tonight's, every look every night and a quarter of the desk and phone (all of
  it every four nights), each piece one `maclock.mjs run` so a deploy waits at most one
  piece; skipped on battery; off switch `rm ~/cg-scratch/sameapp/LIVE`. Never films, never a
  gate; the report is `~/cg-scratch/sameapp/latest.md`. `npm run sameapp -- --selftest` (logic
  shard) holds the comparison.~~
  - **50i-2** *Tighten the floors from the first week* (S, Claude). The floors are reasoned,
    not measured: no same-tree spread from the Mac existed when they were set. After seven
    nights, read the `tolerances.spread` of each `parity.json` and set each floor to about
    twice the week's largest, in a Claude PR with the numbers.
  - **50i-3** *Open branches too* (S, Claude). The nightly compares the day's merges; a
    branch is compared by hand (`npm run sameapp -- --head <branch>`). An open PR labelled
    `parity` could be swept the same night once the run's length on the Air is known.
  - **50i-4** *The report where the owner reads it* (S). `latest.md` lives on the Mac; copy
    it to the NAS's ChromaGlass folder, or let the foreman post its high and medium lines.

- **50j** *One fix job per failure, not per red PR* (the owner, 2026-11-27; S, foreman). The
  foreman briefed one fix job per red Antigravity PR, up to twice. When main broke a check
  every open PR went red on the same line and each got a job, so several runs chased one
  cause in several clones; and a fix that did not work was briefed again from the same log,
  which never once worked.
  - **50j-1** *The foreman groups failures by fingerprint* (shipped 2026-11-27, the foreman on
    the owner's Mac, not in this repo). A red PR's failing logs become fingerprints (each
    failure line with its times, shas, temp paths and numbers taken out, hashed). A
    fingerprint holds one job: another open PR with it waits, labelled with the PR whose job
    has it, for a day at most; the same fingerprint after a pushed fix escalates to a Claude
    thread instead of a second brief; a PR that inherits a failure an earlier PR had is told
    to merge main first. The foreman's `node --test` suite covers it (46 tests). The first
    live pass found GitHub's echo of a step's script (`fail-on-cache-miss: false`, an `echo
    "... failed"`) fingerprinted as failures, which would have made every red Mac app job one
    failure; the stub skips those lines now, and 50j-2 must too.
  - **50j-2** *`scripts/fingerprints.mjs` on main* (S, Antigravity; **shipped** 2026-11-27,
    `npm run fingerprints`). The foreman runs a stub
    until main has this file, then runs main's copy (read hourly) and falls back to the stub
    if it is missing or prints the wrong shape. The interface it must keep:
    `failureShape(line)` returns the line with everything that changes between runs taken
    out, or `null` when the line is not a failure (step-script echo, inputs, comments and
    the generic `Process completed with exit code` lines are not failures);
    `fingerprint(shape)` returns 12 hex characters of its sha1; `groupFailures(log, { check })`
    returns `[{ fp, shape, check, count, sample }]`; the CLI is
    `node scripts/fingerprints.mjs [--json] [file ...]`, reading stdin when given no file,
    `--json` printing the `groupFailures` array, plus `--run <id>` (pulls every failed
    job's log for a run and groups by check script, stripped line, named look/liquid, and
    job) and `--since <sha>` (first main commit whose deploy each group went red on). Its
    check in `logic` **shipped** 2026-11-29: `npm run fingerprints -- --selftest`, fed
    `gh run view --log-failed` lines, one group from two runs of one failure, two from two
    failures, none from a quarantined check, the shape asserted word for word and one pair of
    lines per normaliser, each with a control (the raw lines differ; the quarantined log
    without its notes is one group); each normaliser, both quarantine filters and a constant
    `failureShape` taken out in turn turns a line red. Open: the foreman's wiring to main's copy (on the owner's Mac).
- **50k** *The foreman checks `Measured:` receipts before it merges* (shipped 2026-11-27, the
  foreman on the owner's Mac). A green Antigravity PR used to merge on CI alone, which checks
  that the `Measured:` section is well formed (`scripts/measured.mjs`), not that the command
  prints the quoted line on that head. The foreman now runs each quoted command itself, on
  the PR's exact head in its own clone, and merges only when every quote matches (words and
  verdicts exact, counts exact, other numbers within 10%). Only logic and sound shard checks
  run; an env prefix, node flags, shell, the build and the whole suite are skipped, never run.
  A mismatch escalates `RECEIPT #n head sha`; a push starts it over. Proved on #990: lint and
  sizes matched, `npm run rig` skipped as not a check, about a minute. Off on its own with
  `FOREMAN_RECEIPTS=0` in the foreman's launchd environment.

The last three from the parked list, taken up the same day (the owner, 2026-11-27 14:45Z:
"Let's get all of these going. You can leave the MacBook Pro one until I get that
computer"). They came from the write-up of an agent-built service port (mismatches grouped
by shape, human corrections written down as tests); here they serve the agents' speed, not
more gates: a check that can no longer fail is worse than none, because it reads as safety.

- **50l** *A weekly mutation run: proof the checks can still fail* (S, Claude; **shipped**,
  `npm run mutate`). `scripts/mutants.json` holds faults this repository has really had,
  each the one line a merged fix changed, written back the old way in today's code;
  `scripts/mutate.mjs` puts each back alone in a worktree of its own, runs the checks that
  read its file (as `npm run quick` selects them), re-runs a red one on the clean tree so a
  check already red is no catch, and reports CAUGHT (by which), MISSED, NO CHECK, STALE (the
  code moved: rewrite the fault) or BROKEN (it only broke the typecheck). Weekly on the
  owner's Mac, Sundays 03:30, through the film queue (`scripts/mutate-weekly.sh`, installed
  by `scripts/mutate-install.sh`; report `~/cg-scratch/mutate/latest.md`, off switch `rm ~/cg-scratch/mutate/LIVE`, skipped on battery); never a gate.
  Its own test, `--self`, is a check in `logic`. Open: **50l-1** every MISSED or NO CHECK
  line of the first run becomes a check (Claude), one PR per area; **50l-2** a fault per
  area the list does not yet reach (the desks, the phone, the server) as their fixes land;
  **50l-3** the app's checks (`--app`) in the weekly run once a run's length is known.
- **50m** *The scorecard as a script* (S, Antigravity under brief `50k`; **shipped** 2026-11-27,
  `npm run scorecard -- --since <date>`). `scripts/scorecard.mjs` reads git and the GitHub
  API only, and prints per day (Pacific time, at most five lines a day, plus `--json`)
  merged PRs by side (`antigravity/` or `claude/`), escapes (revert commits on `main`, or
  merged PRs whose title or body says they fix something an earlier merged PR broke, naming
  that PR), and the gap in hours between green `"Build and deploy"` jobs of `deploy.yml`,
  printing no names, emails or account figures. Open: **50m-1** weekly run beside the
  mutation report writing `scorecard.md` if still wanted.
- **50q** *A second reviewer from another model* (S, Claude; parked, built once). #202
  (branch `claude/project-thread-wij041`, closed unmerged 2026-09-27; found by the
  closed-PR sweep of 2026-11-29) added `.claude/agents/gemini-reviewer.md` and
  `npm run gemini-review`: the diff, its commit messages and `CLAUDE.md` sent to Gemini's
  API, and every finding checked against the code before it is reported. Parked because it
  is a paid API and the owner's rule is no cloud costs; Antigravity already runs a Gemini
  model on the owner's Mac, so the same agent through Antigravity's queue would cost
  nothing. *Measure:* on the last ten PRs that a red check or the owner sent back, what it
  finds that `prepush-reviewer` did not.
- **50p** *No PR rots* (rule, the foreman and a weekly task, Claude; open). The owner does
  not want finished work left unused. A sweep of every unmerged PR on 2026-11-29 found 34
  open, 19 of them worth landing, some three weeks old. Why they stood: the foreman (on the
  owner's Mac, `~/cg-scratch/foreman`) stopped on a PR idle 3 days, red and opened over 7
  days ago, failed twice, or blocked by a receipt mismatch (50k), and only listed it;
  Antigravity's credits ran out on 2026-11-28 with its PRs part-way; Claude threads end at
  their context budget, or on a bar card, with the PR still a draft; and every merge
  re-conflicts the others on `PLAN.md`. In place the same day: the foreman labels each such
  PR, and any other PR idle 5 days, `owed-claude`, and lists it in
  `~/cg-scratch/foreman/OWED.md`; a weekly salvage task sorts every labelled PR the way
  `docs/handoff.md` ("When a PR stops moving") says: land it, close it citing what replaced
  it, or write its plan item naming the branch and then close it. The sweep itself was
  sorted that way, and the PRs too big to land now became plan items (13.2-1, 19ak-24c,
  19ak-3 (b), 36a-2, 33i). A second sweep the same day read the last thousand *closed*
  PRs: 107 closed unmerged, about 70 landed under another number, and the rest were closed
  with nothing in their place. Each of those now lands or is a plan item naming its branch
  (30a-3, 38h-13, 18a-13f, 23.17k, 19m-3, 50q; #888 stays closed for the reason in 46s; #898
  and #874 were answered on main another way, in `src/gpu/prepare.ts`'s comments). Why
  they were lost: a re-carry opened a new PR and left the old one open, to be closed later
  by hand, and when the new one stalled the old one was closed as stale with the work in
  neither; Antigravity's PRs passed between it, the foreman and several Claude threads
  with no one holding them; and a draft left idle had nowhere to go but closed. Three rules
  since (the ship skill, `docs/handoff.md` "When a PR stops moving", the foreman, and the
  Monday salvage task): **a re-carry** pushes onto the old PR's branch when it can, and
  otherwise closes the old PR in the same step that opens the new one, naming it, so there
  is one PR for the work at any time; **Antigravity's PRs** are landed by Antigravity, or
  handed whole to one Claude thread named in the PR, never shared; **a draft idle a week**
  goes back to its plan item, the item naming the branch and what is left, and the PR is
  closed citing that item, so closing never loses the work. **Open:** the `PLAN.md` hot spot. Each PR's edits to its rows in
  `PLAN.md` make every other open PR conflict there on the next merge; how to take those
  edits out of the one shared file is not yet chosen, and whatever is chosen is measured
  as the conflicts one merge leaves on the open PRs, before and after.
