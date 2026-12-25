---
trigger: model_decision
description: "Rules for PLAN.md and docs/plan/**: reading and updating the plan. Read before changing those files."
---

Generated from .claude/rules/plan.md by npm run rules; edit that file, not this one.

# reading and updating the plan

Before starting anything that is not a bug fix, read `PLAN.md`: it is the plan's index
(about 70 KB, so read its first 330 lines and grep the rest): the **Summary** and the
**Principles**, the **Launch focus** (2026-12-05: until the launch show only its launch set is
worked, the picture first; everything else is after launch), then **Now** (the ranked list, 2026-11-29: what is worked on, in order) and
**The order from here** (the stages, each naming its section file), then a table of the sections. The
ledger is in `docs/plan/ledger.md` (the sprint list of 2026-11-21 and the **Order of work**'s waves: every item and where
it stands) and `docs/plan/ledger-running-order.md` (the running order). The native app's open work has one home,
`docs/plan/60-native-app.md`, which opens with the ranked risks. Then read only the file
your step names: each section is a file under `docs/plan/` (`00-dye-tools.md` to
`60-native-app-2.md`, a big one cut between items into parts of about 30 KB), and
`grep -rn '14ab-4' docs/plan/` finds an item from its id. Never read every section: the open
plan is about 900 KB in all, and see "Keeping a session small" in `CLAUDE.md` for why that
matters. The section files hold only open work. Closed items are in `docs/plan/archive/` under
the same file names, and stories from before 2026-11-21 in `docs/plan-shipped.md`, under the
same numbers: read them only when an open item needs the history behind it. When an item
ships, the PR says so in its own log entry (below); the daily fold marks it shipped where it
stands and `node scripts/planarchive.mjs` moves it to the archive (19m-5). A branch that still edits the old one-file `PLAN.md` carries its
edits across with `node scripts/planmove.mjs` after merging main (19m). The engine's own
order is in `docs/roadmap.md`. `docs/judging.md` lists what needs the owner's eyes on a real
GPU.

Every PR updates the plan, through one new file of its own and nothing else (50s, 2026-12-17):
`docs/plan/log/<yyyy-mm>/<dd>-<slug>.md`, the date the PR opens and its main id, holding

```
# 54r-4: the liquid kept through a lost GPU

Ships: 54r-4

What changed and what it measured, numbers before and after.

## Found
- **54r-4c** (S, open): a new item, written as it will stand in its section.

## Notes
- **54r-4b**: what was learned about an item that stays open.
```

`Ships: none` when it finished nothing. A PR that ships work does not edit `PLAN.md` or the
section files: those are the lines every other PR edits too, and two PRs in one section always
conflicted on its table row. The plan run folds the log in once a day (`npm run planfold`, in
one PR). A PR that changes the plan itself (the launch set, an order, a new section) still edits
it directly. `npm run planlog` checks every entry names ids the plan has.

What a lane is waiting on goes in `docs/plan/needs/<id>-<slug>.md` (50t): a reading only a Mac
can take (`Need: mac`, `Mac: air|mbp|any`, one `Run:` line a command), a check Antigravity
needs written first (`Need: check`), or the owner's call (`Need: owner`), each with `Item:`,
`Waits:` (who is held) and `Added:`. The PR that answers a need deletes its file and writes the
answer in its log entry. Plan runs read `npm run needs` first and take each Mac's readings in one
held session a day (`npm run needs -- batch --mac <air|mbp> --out <dir>`).
