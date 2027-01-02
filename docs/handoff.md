# Two tools on one repo: handing work across

> **Latest session handover (2027-01-01):** See [`docs/handoff-2027-01-01.md`](handoff-2027-01-01.md) for current PR/release state (PRs #2715, #2717, #2716), Web/Mac releases, and this week's Claude Code ↔ Antigravity work split ahead of the 2027-01-13 Native Metal go/no-go and 2027-01-19 live show.

Sessions on this repo come from two tools: Claude Code (branches `claude/…`) and
Antigravity (branches `antigravity/…`). Whichever one has credit carries on with the plan,
and when both do, they split it by what each job needs. Everything in `CLAUDE.md` applies to both.
This file covers only what two tools need on top of it: how one claims work, how it hands
work over, and how Claude Code checks what Antigravity shipped, since Antigravity cannot
run the agents and skills in `.claude/`.

GitHub holds all the shared state. Neither tool can see the other's conversation, so a
handoff that is not in a branch, a PR or `PLAN.md` never happened.

## Who takes what

Split by what the job needs, not by lane (the owner, 2026-11-01: use Antigravity to its
fullest; it replaces the 2026-10-06 lanes and the 2026-10-24 rewrite). What three weeks
of Antigravity PRs showed: the work that came back clean on its first review was narrow
and already defined (a UI change with its phone version, a rename, a port, a fix with a
check to turn green); the work that went three to five rounds was open-ended physics and
taste where the PR also wrote or moved its own check; and the one change that reached the
live site broken was sign-in and keys.

**Antigravity builds everything with a number to hit:**

- UI and its phone version, presets, settings plumbing, layout, ports, renames, deleting
  code a plan item already decided to delete.
- GPU and shader tuning, and what needs a real GPU: it runs on the owner's Mac and can
  read the app's frames, which a cloud session cannot (the "What can be verified where"
  table in `CLAUDE.md`): a red only the Mac shards show, `npm run stages` numbers,
  `film.yml` runs (cloud sessions get a 403 on `workflow_dispatch`), and the before and
  after pictures a look change needs.
- Physics and look builds from a brief: once a Claude Code session has written the brief
  and its check, shown red on `main`. The brief names the phenomenon, the number and the
  check, and the PR changes neither the check nor its bar.
- It drives its own red CI and its own conflicts to green.

**Claude Code keeps:**

- The brief and its check, written first and shown failing on `main`. Writing or changing
  any check is Claude Code's alone.
- Root causes: a red that survives one fix, and open-ended physics or look work that has
  no check yet.
- Sign-in, keys, payments, licences, the Workers under `server/`, the deploy and the CI
  workflows.
- Reviews, and merging the PRs it passes ("Ready, review, merge").
- `PLAN.md` restructuring and the docs.

A Claude Code session can reach the Mac's GPU too, through a Remote Control session on
that Mac, but that spends Claude's quota and holds the one GPU, so it is for when
Antigravity is out of credit or the GPU run is part of a root cause Claude Code is
already chasing. Either tool takes the other's kind of work when the other is out of
credit, in the order of `PLAN.md`'s "Now" list. A cloud session that reaches a GPU-only step says so in
its PR and leaves the pixels to the Mac CI or to Antigravity.

**Guards.** Antigravity never writes, loosens or moves a check. **Two rounds, then it
comes back:** an Antigravity PR that gets `CHANGES` twice is labelled `handoff` and a
Claude Code session finishes it on the same branch, rather than a third round (rounds
three to five cost more than one session taking it over, and each round's late fixes were
where the moved bars came from). One escape (a revert, `main` red, a live bug, a loosened
bar found after merge) puts that class of PR back on review before merge for a week.
When the same check is red on two deploys running, only the fix for it merges, from
either tool, until a deploy is green.

**A client's artwork never goes in the repository** (PLAN.md 37x-12k). The repository is
public, and what is built from it is on every visitor's screen. A client's logo, picture,
name or show material is loaded into the app on the show Mac ("Load a mark" keeps it in
that Mac's own storage) and kept in the project's private files, never as a file under
`src/` or `docs/`, a built-in row, a fixture, a film or still in a PR, or a word in a
commit. Either tool that finds one in a diff holds the PR, as under "Ready, review,
merge", before anything else. On 2027-01-01 a client's logo merged as a second built-in
of the Saved Logo shelf and was live for an hour and a half; it is still in the history.

## Mac releases are the native app only

Since 2027-01-01 no new Electron app is built or released, by either tool (the owner, that
day: "yes" to stopping new Electron builds now and planning the removal for after the show;
PLAN.md 13-electron-off). The native app in `mac/` is the Mac app the shows run on and the
only one a release makes.

- **A Mac release** is `desktop.yml` run by hand on `main` with `native_release` ticked, and
  `hold_feed` with it for a held draft. Never tick `release`, and never start the run with
  no box ticked: both used to build the Electron app. A run that does either now builds
  nothing of Electron and says so in a warning (the job "Mac app (Electron, stopped)"); its
  native jobs run as they always did.
- **The switch** is the repository variable `ELECTRON_BUILDS`. It is the owner's: only the
  owner sets it to `on`, for one Electron release the owner asked for, and takes it off after.
- **Nothing of the Electron app is deleted**: not `desktop/`, not its checks, not a release
  or a draft, not the `latest-mac.yml` feed the installed copies read, and not the copies on
  the owner's Macs, which are the spare for the show on 01-19. The deleting waits for the
  owner's own word after that show, in the order written in `docs/plan/60-native-app-2.md`
  ("Taking the Electron app out").
- **The held draft `desktop-v1.3.4026` is never promoted.** It is older than the live
  1.3.4038, and GitHub would mark it the latest release, which is what the site's Download
  for Mac button and the Electron app's updater both follow.
- **The Electron app takes no new work.** A change under `desktop/` is only what the native
  app's own build and checks need: they still read files there (the plan section lists them),
  so a file in `desktop/` is not dead because Electron stopped.
- **What the site's Download for Mac button offers** (today the Electron app, 1.3.4038) is
  the owner's to change, not a session's.

## Claiming

- Before starting, run `gh pr list` and `git log origin/main -10`, then take the first
  open line of `PLAN.md`'s "Now" list (then the next step of its stage in "The order from
  here") that no open PR touches. To see a PR's
  lane, look at its files: `gh pr view <n> --json files`.
- **The draft PR is the claim.** Push the branch and open the draft PR before the work is
  done, with the plan item's number at the start of the title (`0-tap: …`). A step with an
  open PR belongs to that PR's tool until the PR merges, closes, or is labelled `handoff`.
- Lane G (`LiquidVisualizer.tsx`) holds one session at a time, whichever tool it is. If
  a fix seems to need G while G is held, look for a seam outside it first. The 0-tap check
  read the tempo through `App.tsx` for this reason.
- Never push to a branch the other tool owns unless its PR carries `handoff`.

## Small and short-lived

A PR's cost grows with how long it lives, not only with how big it is. On 2026-10-24 all
five open Antigravity PRs had fallen behind `main` and conflicted with it, and one (#355,
opened 13 days earlier) broke when `main` was merged in. Five sat as review-owed at once.
So:

- **One plan item per PR** (`18a-13c`, not `18a-13`). Something else found along the way
  is a new line in the plan, not more commits here.
- **Small.** Aim for under about 400 changed lines outside the plan and the checks. A
  bigger one is split before it asks for review: a review that takes longer than the PR
  took to write is the sign.
- **Short-lived.** Opened, green and reviewed within a day. A PR nobody has pushed to for
  three days is finished, handed over (`handoff`) or closed; one whose files `main` has
  rewritten since is redone from its plan item on a fresh `main` rather than merged
  forward through the conflicts.
- **`main` comes in once, just before review**, not on every new commit to `main`: each
  merge of `main` re-runs the Mac shards and can conflict. Merge it as the last push of
  the work, so the head that turns green (and is reviewed) already contains it. After
  that, `main` moving on is no reason to merge it again (the owner, 2026-09-28): only a
  conflict is.

## The PR body is the handoff note

Every PR from either tool keeps this block up to date in its body. It is what the next
session reads instead of the conversation that wrote it:

```
Plan item: 0-tap (PLAN.md §0, Order of work 0.3)
Done: what changed, in a sentence or two
Measured: each npm script run, where it ran (Mac GPU / cloud / CI), and the line it printed, quoted
Controls: each check-skeptic control run and what it read (red where it should be)
Review owed: before-merge, sampled or none, then why and what was only done by hand
Check changes: "none", or one list line per change to a check's bar or input (below)
Left: the next concrete step, if the work stops here
Failed: each approach tried that did not work, and why, or none
```

`Failed:` records dead ends and why they failed so the next run, or Claude fixing a red
PR, does not spend hours retrying something already ruled out. It is not enforced by any
check (`checkguard` does not require it).

Two of these lines are read by programs, so keep their shape: `Plan item:` starts a
line and is followed by the item's id and a space (`status.yml` copies the id into its
`READY` line), and `Review owed:` starts with one of `before-merge`, `sampled` or `none`
(which PRs owe which is under "Ready, review, merge" below).

**Measured quotes what the command printed.** Every line under `Measured:` in an
Antigravity PR (a branch `antigravity/…`) gives the command and, in backticks beside it,
the line that command printed, not a verdict (the owner's rule, 2026-10-26: overclaims
were in 6 of the 8 first reviews sent back since that tool returned):

```
Measured:
- Mac GPU: `npm run grating` → `ok 24/24 pressed plate 4.15e-3 against 6.28e-3`
- `npm run lint` → `exit 0`
```

CI fails the PR when a command has no printed line after it on its line (`npm run lint`
clean, `npm run panel` 197/197, "CI green"), when a group names no command, when the
script is not in `package.json`, or when there is no `Measured:` at all; the guard is the
same job as `Check changes:` (`npm run checkguard`), so after editing the body, re-run the
failed jobs; no push is needed. A printed line is two words or more and a number or the
word a check puts first (`ok …`, `FAIL …`, `PASS …`, `all ok`, `✓ …`, a `36/36 checks
passed` count, npm's own `> node scripts/x.mjs` for that command's script), or words the command's own script prints
(`all lines pass`, `adapter: apple`: the guard looks for them in the script's string literals, not its comments, and a label such as `name:` does not carry a verdict after it);
"passed", "green" and "clean" are not, anywhere in the span unless it begins as a check's
line does. The CI job a command ran in may stand between it and its line
(`` (`npm run grating`, job `121955921102`) → `ok …` ``). A command that prints nothing when it
passes (`npm run lint` is `tsc --noEmit`) is quoted by its exit status, `exit 0`. Write
the lines inline in backticks, not in a code block. A list item may have the numbers the
check printed nested under it as detail, and a header item may hold several commands, each
quoted on its own line. A PR that changes only Markdown may say `Measured: none`. Claude
Code PRs are not held to it, though the block is the same. The guard reads the form and
cannot know the quoted line is the one printed, so the reviewer still runs one of the
scripts (step 4 below) and compares. A claim PR opened as a draft before it has run
anything is red on this until its first command is quoted.

**Check changes.** CI fails a PR that moves what a check measures against or with and does
not say so (`npm run checkguard`, the "Check changes named" step of the required
`Measure`; PLAN.md 19x). That is any number a check compares against (`>= 0.05` to
`>= 0.04`), a comparison turned round, a check or its bar deleted or rewritten, any other
number on a code line under `scripts/` (a stir strength, a seed, a duration, a run count,
where a drop is poured, a `?stir=0.3` in a URL), and a SHOUTING_CASE number constant under
`src/gpu/` (WGSL too), or anywhere in `src/` that a script names, that changes value, is
renamed or goes (`ROCK_FALL`, which a check reads through the app). Comments, check names, log text and
`toFixed` digits never count. So does a check turned to assert the opposite (a `>` that
becomes `<`, a name that gains "does not" or "negligible" as its condition changes), and
that one is read in every commit of the PR, not only against main: #357 turned two of its
own new checks of dye streaking into checks that nothing streaks, which would pass with the
feature deleted. Name a flip with the word "turned", "inverted" or "opposite" and why the
feature now predicts no effect. Each change gets one list line under `Check changes:` with
the file (or the constant), the old and the new number, and the reason, which is the
measurement that says why it moves:

```
Check changes:
- scripts/rides.mjs:518 heavyTilt.moved >= 0.05 → 0.04: the corners outside the dish no longer count; heavy red measured 0.0474 in the dish
- ROCK_FALL 12 → 13 (src/gpu/fluid.ts): Δρ/ρ re-derived for the dye's real density, 0.0012 not 0.0011
```

A red guard prints these lines with the reason left for you; paste them into the body, write
the reasons, and re-run the failed jobs (no push needed). A named change passes; it is the
reviewer who judges the reason, and the owner's rule still holds: a bar is never loosened to
get green. If the check is red, find why the plate fails it. Changing a test's input needs
the physics that justifies it, checked against the old input.

## Leaving a record

Claude Code sessions cannot see your terminal, the owner's consoles or the repo's
settings; they only see GitHub. Anything done outside a PR that a Claude session might
otherwise list as still owed has to be written down, or it gets done twice or chased for
weeks (the Firebase secrets and the privacy-page details on #390 were finished this way
and Claude still listed them as open).

Within the same day, for each of these, leave a comment on the related PR or issue, or,
when there is no PR, a line in `PLAN.md`'s status table:

- a repo secret, variable or setting you set or changed (name it, never its value);
- another PR's body, labels or files you edited, and why;
- a Firebase, Cloudflare, Apple or other console step the owner did with you;
- a claim, handoff or stop you did not already put in a PR body.

One or two lines is enough: what, where, when, and what is now no longer owed.

## The owner's corrections become checks

When the owner corrects the work (a look that is broken, a fix that did not take, a tool
that does the wrong thing, a check that was green on the fault they saw), the correction
is the best test this repository will ever get: a real fault, seen on a real GPU, by the
person the app is for. So it is never fixed only once (PLAN.md 50o):

1. The fix's PR adds or changes a check that fails on what the owner saw, run red before
   the fix and green after, both numbers in the commit message (CLAUDE.md "Every claim has
   a check").
2. The same PR adds the fault to `scripts/mutants.json`: the one line the fix changed,
   written back the old way (`find` is today's text, `replace` the fault), `plan` the
   item and the date of the owner's words, `fault` what they saw in plain words, and
   `expect` the check from step 1. The weekly mutation run (`npm run mutate`, PLAN.md 50l)
   then proves every week that the check still catches it; a check that went blind shows
   as MISSED in `~/cg-scratch/mutate/latest.md` on the owner's Mac.
3. Where no check can see it (a picture only the owner's eyes judge), the PR says so, adds
   the line to `docs/judging.md`, and still adds the fault with `expect: []`: the run lists
   it as a hole until a check exists.

Claude writes the check and the fault: Antigravity never writes or loosens a check. An
Antigravity PR that fixes an owner's correction puts `Check owed: <the owner's words,
date>` under `Left:`, and the next Claude session writes both.

## Stopping halfway

When a session runs out of credit mid-task: push what it has, even if it is red, fill in
`Left:` with the very next step and `Failed:` with anything already tried that did not work,
and add the `handoff` label. The other tool picks it up
with `gh pr checkout <n>`, reads the PR body and the one plan section (`docs/plan/`), then removes
the label and carries on in the same PR.

## When a PR stops moving

A pull request is never closed unsorted, and the owner is never asked to drop one: finished
work left in a stale PR is work lost (PLAN.md 50p; the 2026-11-29 sweep found 34 open, 19
worth landing). Sort it one of three ways:

- **(a) On main or superseded:** close it, citing the commit or PR that did the work.
- **(b) Still wanted:** carry it onto main (a branch restarted from `main`, the PR's
  commits brought across), and merge on green.
- **(c) Still wanted but too big to land now:** write its plan item in the section it
  belongs to, naming the PR number and the branch to start from, then close it.

The foreman's `owed-claude` label marks the PRs that need this; the thread that takes one
removes the label. Only a genuine product choice goes to the owner, and those are batched
into one question, not asked PR by PR.

Three rules keep a PR from getting here (PLAN.md 50p; a sweep of the last thousand closed
PRs on 2026-11-29 found work closed with nothing in its place, mostly this way):

- **One PR per piece of work, also across a re-carry.** Carrying a PR onto main pushes onto
  that PR's own branch when the branch can take it (merge `main` into it, fix, push). When
  it cannot (another tool's branch, a history past saving), the new PR is opened and the
  old one closed **in the same step**, with a comment naming the new one; the new PR's
  title says "lands #N". Never two open PRs for the same work, and never a close without
  the number of what carries it.
- **Antigravity lands its own PRs, or hands one whole to one Claude thread.** A PR on an
  `antigravity/…` branch is merged by Antigravity (or the foreman) when green. When it
  cannot be, the foreman labels it `owed-claude` and one Claude thread takes it, writes
  its own name and thread into the PR body's handoff block, and sees it to merged or to
  (c). No PR is worked by two tools at once.
- **A draft idle a week goes back to its plan item.** Seven days with no push on a draft
  is (c): what is left goes into its plan item with the branch, and the PR is closed citing
  the item. The plan, not a PR list, is where unfinished work waits; an item names its
  branch, so a later thread starts from the code, not from nothing.

## What Antigravity does in place of `.claude/`

Antigravity reads `CLAUDE.md` (through `AGENTS.md`) and follows each agent's and skill's
instructions by hand:

- **check-skeptic**: runs the controls itself. It writes the mutants in its own scratch
  space, runs each one, restores the tree and pastes the results under `Controls:`. A
  check is not changed without this.
- **prepush-reviewer**: reads its own diff against the list in that file and runs
  `npm run lint` plus whatever the "Which checks for which files" table (`docs/checks-map*.md`) asks
  for.
- **steward, ship**: followed step by step. Merging is under "Ready, review, merge"
  below: a PR that owes no review before merge is merged by Antigravity as soon as CI
  is green on the head, without asking; one that owes a review is merged by the
  reviewer on its `PASS`. The PR is marked ready, it is squash-merged, the deploy is
  watched to green and reported in Pacific time, and the branch is restarted from
  `main`. The squash body ends with `Co-Authored-By: Antigravity <noreply@google.com>`.

Doing these by hand is close to the real thing but not the same. So every Antigravity PR
that changes a check, or anything under `src/`, carries the `review-owed` label and names
under `Review owed:` what was only done by hand.

## Ready, review, merge

Each hop between the tools used to wait on someone noticing: the Mac watcher seeing a run
go green and telling the coordinator, the coordinator starting a review, the review's
verdict reaching Antigravity. On 2026-10-24 the watcher's wait died and two green PRs sat
unnoticed for two hours. Every hop is now a label or a comment on the PR, which anything
subscribed to it wakes on, and every hop names the commit it is about, so nothing is
reviewed or merged on a head that has moved since (PLAN.md 19al).

**Which PRs owe a review before merge** (`Review owed: before-merge`, label
`review-owed` from the moment the PR opens). Since 2026-11-15 (the owner's rule: "just
get them live") only these:

- sign-in, keys, payments, licences and the Workers under `server/` (the licence Worker
  among them);
- security: anything that changes who may reach what, a secret's handling, or a
  permission;
- any class the owner has put back on review before merge after an escape (the guards
  under "Who takes what").

Everything else, physics and taste, `src/gpu/` and WGSL, a changed check or a moved bar
included, is `Review owed: none`: it merges as soon as its checks are green, with no
Claude Code review before or after. The `Check changes:` lines and the `Measure` guard
still hold a moved bar to its stated reason; what changed is only that no one waits on a
reading of the diff. (Until 2026-11-15 physics, taste and check changes owed a review
before merge and the rest a sampled one after; an older PR's `sampled` reads as `none`.)

**1. Green.** When `Checks` finishes green on an Antigravity PR's head (a
branch under `antigravity/`), `.github/workflows/status.yml` adds `ready-for-review` and posts
one comment whose first line is

```
READY #355 18e head 5e68d109ba9b...
```

with the head's full 40-character commit. A push takes the label off again, and so does a
red run of the head. Do not post a `READY` line by hand: one that a program writes from
the run itself cannot claim a head that was never green. A `READY` line reading `none`
for the item means the body has no `Plan item:` line; fix the body.

Antigravity's own summary comment at the end of each run (the record `AGENTS.md` asks for)
starts with `Pushed #<n> <item> head <sha>`, so a session reading the PR knows which
commit the run left behind before CI has finished with it.

**2. Review.** A Claude Code session takes the ready PRs that owe a review before merge
in one pass, oldest first, three at most per session:
`gh pr list --label ready-for-review --label review-owed`. It reviews the head the
`READY` line names, as under "Claude Code's review pass" below, and posts one comment
whose first line is the verdict:

```
PASS #355 head 5e68d109ba9b...
CHANGES #355 head 5e68d109ba9b...
```

then the numbered list for `CHANGES` (most important first; each with `file:line`). On a
`PASS` it removes `review-owed`. If the head moved while it read, it says which head it
reviewed and does not pass the new one. A second `CHANGES` on the same PR also adds
`handoff` (the guards under "Who takes what").

**3. Fix.** Antigravity fixes the numbered list and pushes; the next green brings a new
`READY` line, and the re-review reads only what changed since the head it sent back,
leaving out merges of `main`: `git log -p --no-merges <reviewed>..<new head>`. A whole
second review happens only when that diff goes beyond the list.

**4. Merge.** A before-merge PR is merged by the Claude Code session that passed it,
straight after its `PASS` (the owner, 2026-10-24): a `PASS` used to wait for
Antigravity's next run, and Antigravity can be out of credit for a day or more. The merge
is pinned to the head the `PASS` names, so a push in between refuses it:

```
gh pr merge <n> --squash --match-head-commit <the head the PASS names>
```

(`merge_pull_request` with `expectedHeadSha` from a cloud session.) The squash body keeps
`Co-Authored-By: Antigravity <noreply@google.com>` and names no model. The reviewer then
watches the deploy to green and reports it in Pacific time on the PR; Antigravity's next
run restarts its branch from `main`. If `Checks` is not green on that head when the
`PASS` is written, the `PASS` says so and the merge waits for the `READY` line.

**Main held red** (PLAN.md 19am): while the same check is red on two of main's check runs in a row,
main is held, and `npm run mainhold` says which check and which deploys. Since 19ak-77
it is no longer a status on pull requests (it marked every open PR red for five days from
2026-12-19), and there is no `fixes-main` label. It is **news, not a gate**
(19am-2): the owner kept it out of the required checks (2026-11-13), gave a standing yes to
merging past it (2026-11-22), and since 19ak-21 a merge ships fast and a red on main is a
live bug to fix, not a stop. So a PR whose own checks are green merges, Antigravity or
Claude Code, whatever the hold says. The PR that fixes the red check says so in its body.

A PR that owes no review before merge (`none`, or `sampled` on an older PR) is merged
the same way, pinned to its green head, by Antigravity or by any Claude Code session that
finds it green; no `PASS` is written for it. A clean merge of `main` after a `PASS` (no
conflict to resolve) needs no new review, only the green; a merge that resolved a
conflict does, of the resolution alone.

**Holding a PR.** A comment does not hold a merge. PR 2716 was `Review owed: none`; the
owner was asked about a file in it and answered that it comes out, both on the PR, and
it merged on its green head a few minutes later with the file in, because a pinned merge
reads the head and the checks and nothing else. So a hold is a label (PLAN.md 37x-12k):
whoever needs a PR to wait, a session of either tool or the owner, adds `review-owed` and
posts one comment whose first line is

```
HOLD #2716 head 5e68d109ba9b...
```

then the reason and what lifts it. From that moment the PR owes a review before merge
whatever its body says: nobody merges it but a Claude Code session, on a `PASS` that
names the hold and how it was met, and the `PASS` takes the label off. A hold is for
what a merge cannot take back (something private or a client's in a public repository, a
key, a deploy the owner has said no to), not for a doubt about the physics: that is a
review comment and the PR merges. And whoever merges a PR that owes none reads its
labels in the same step as the merge, not from memory of an earlier look:

```
gh pr view <n> --json labels,headRefOid
```

## Claude Code's review pass

The `PASS`/`CHANGES` verdict above, for the PRs that still owe one before merge (sign-in,
keys, payments, licences, the Workers, security). There is no sampled pass after merge
since 2026-11-15.

**When.** At the start of a Claude Code session, before taking new work, run
`gh pr list --label ready-for-review --label review-owed`: those are waiting on a review
before they can merge (three at most per session). Then merge the green Antigravity PRs
that owe nothing, each pinned to the head its `READY` line names:
`gh pr list --label ready-for-review --search "head:antigravity/ -label:review-owed"`.

**What, in this order, stopping at the first real problem:**

1. Read the PR's `Check changes:` lines first (the guard makes every moved bar and input
   list itself there). A loosened bar, or an input changed without the physics behind it,
   is the first problem to name.
2. `check-skeptic` on every check the PR added or changed. Run its controls again
   rather than trusting the ones pasted in the PR body; if they cannot run here (they need
   a GPU), check that the pasted ones mutate what they claim to.
3. `prepush-reviewer` on the PR's diff (`git diff <base>...<head>`, or the squash
   commit's parent for a merged PR).
4. The one or two `npm run` scripts named under `Measured:` that can run where the session
   is (the table in `CLAUDE.md`).

**Then.** Leave one comment on the PR whose first line is the verdict (`PASS #<n> head
<sha>` or `CHANGES #<n> head <sha>`, as above), then one line per step: what was run,
what it read, and "holds" or the problem with `file:line`. On a `PASS`, remove
`review-owed`.
If a problem is found and the PR is still open, describe it in the comment; fix it on the
branch only if the PR carries `handoff` or Antigravity has gone quiet on it for a day. If
the PR has already merged, the fix is a new PR in the usual way, naming the reviewed PR.

**Budget.** Up to three before-merge reviews and one sampled pass per session, and none
on a session the owner started for something urgent. A review that would take longer than the PR took to write is a sign the PR was too
big; say so in the comment rather than finishing it.
