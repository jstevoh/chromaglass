---
name: ship
description: Merge a green ChromaGlass PR, confirm the Firebase deploy, report it in Pacific time, and restart the working branch from main. Use when the user asks to merge, deploy or ship, or when a PR the session owns is green and the user has authorised merging.
---

# Ship: from a green PR to the live site

## Before merging

- CI green on the PR's **current head**: `Measure` (a PR's one job: the quick
  `logic` checks and any slow one that is about its files, PLAN.md 19ak-20b; `WebGPU (macOS)`
  reads as skipped, which is right), no merge conflict, no
  open review thread waiting on us. Main moving during the run is fine; merge
  main in only to resolve a conflict.
- The main hold is **news, not a gate** (PLAN.md 19am-2). Held means the same check is
  red on main's last two deploys (`npm run mainhold`); it says nothing about this PR, so
  a PR whose own checks are green merges anyway. Since 19ak-77 it is not a status on
  pull requests: a green `Main not held red` on an older PR is the answer to its old red
  mark, and there is no `fixes-main` label. The
  owner declined making it a required check (2026-11-13), gave a standing yes to merging
  past the hold (2026-11-22), and chose to ship fast and fix what breaks on main
  (19ak-21). If main is held, say in the report which check holds it.
- The user has said to merge (in this conversation, or a standing instruction).
- The PR body describes what is in it, in plain words, including anything added
  since it was opened.
- **A re-carry has one PR, not two** (PLAN.md 50p). If this PR carries another PR's
  work onto main ("lands #N", "re-carry of #N"), that older PR was closed when this one
  opened, citing it; if it is still open, close it now, before merging, with a comment
  naming this PR. Better still, push the re-carry onto the old PR's own branch and merge
  that PR. Two open PRs for one piece of work is how work was lost before: the new one
  stalled, the old one was closed as stale, and neither landed.

## Merge and deploy

1. Squash-merge. The title is the PR's; the body is a short summary, and it
   ends with the repo's attribution lines.
2. The merge starts `Deploy to Firebase Hosting` on `main`. Since PLAN.md
   19ak-21 its `Build and deploy` job runs as soon as the gate answers (a few
   minutes). The deploy run answers only "is it live". The browser and lab
   checks are the `Main checks` run (`mainchecks.yml`, one per batch of merges),
   and the wide ones and the Mac's are the full sweep's, before a release. It publishes
   to Latest (chromaglass.art/latest); the root of chromaglass.art is Stable and moves
   only when the release train runs `promote` (PLAN.md 13-train-5), so the
   report says "live on Latest".
3. If `Main checks` or a full sweep goes red, the site has already changed: the
   bug is live. Fix it on a fresh branch from `main` (the `steward` skill), starting from
   `npm run culprit`, since one suite covers several merges. A suite starts after five
   merges or half an hour and is never cancelled, so your merge may be read by the next one.
4. When `Build and deploy` is green, report: what shipped, the commit, and the
   time **in Pacific time** (PDT is UTC−7, PST UTC−8).

## After

- Restart the branch the work was on from `main`:
  `git fetch origin main && git checkout -B <branch> origin/main`, then
  `git push --force-with-lease -u origin <branch>`. Never stack new work on a merged PR's history.
- Unsubscribe from the merged PR; open a new draft PR for the next batch when
  there is one.
- A PR this thread cannot finish (context budget, a bar the owner must set, Antigravity
  out of credits) is never left as an idle draft: hand it whole to one named thread, or
  write what is left into its plan item with the branch and close it citing the item
  (`docs/handoff.md`, "When a PR stops moving").
- If `docs/roadmap.md` or `PLAN.md` tracks what shipped, update its state line.
