# The plan, one file a section

`PLAN.md` at the root is the index: the summary and principles, "Now", the order from here,
the rules, and a table of these files. Each file here is one section of the plan (a big
one cut between items into parts), and holds **only its open work**.

Two files here are not sections: [`ledger.md`](ledger.md) (the sprint list of 2026-11-21 and the order of work's waves) and
[`ledger-running-order.md`](ledger-running-order.md) (the running order), moved out of `PLAN.md` on 2026-12-24. `planarchive`
and `planfold` leave them alone. [`60-native-app.md`](60-native-app.md) is the one home for the native app's open work.

## The log and the needs (50s, 50t, 2026-12-17)

[`log/`](log/) holds one file for each PR that shipped work since 2026-12-17,
`log/<yyyy-mm>/<dd>-<slug>.md`, with a `Ships:` line (the ids it finished, or `none`), its
story and numbers, a `## Found` list of new items written as they will stand, and a `## Notes`
list of what it learned about items that stay open. A PR writes only that file of the plan:
the section files and `PLAN.md`'s rows are where every other PR writes too, and two PRs in one
section always conflicted on them. `npm run planfold` (the plan run, once a day, one PR) carries
the log in: it marks each shipped item `— **Shipped** <date>, #<pr>` after its bold title,
places each found item after its family (the longest id already live that the new one extends,
and that id's lettered and numbered siblings) or at the end of its section's last file, puts
each note under its item as a dated sub-bullet, then runs `planarchive`. The entries stay as the
record; a second fold changes nothing. An id that lives in a table row (§53, §54) is marked by
hand.

[`needs/`](needs/) is the queue of what one lane waits on another for, one file each,
`needs/<id>-<slug>.md`:

```
# 53-2c: the capped carry's lines on the Air
Need: mac
Mac: air
Item: 53-2c
Run: npm run carrycap -- --lines 2,3
Waits: plan run's V2 pick of 53-2d
Added: 2026-12-16

What the reading decides, and its bar.
```

`Need:` is `mac` (a reading only a Mac can take: `Mac:` is `air`, `mbp` or `any`, and each
`Run:` line one command run from the repository), `check` (Claude owes a check before
Antigravity can build) or `owner` (the owner's call). The PR that answers a need deletes its
file and puts the answer in its log entry. `npm run needs` lists them, oldest first, by kind;
`npm run needs -- batch --mac air --out <dir>` writes one script that takes every reading for
that Mac in a row, each to `<dir>/<name>.log`, and `<dir>/DONE` last. `npm run planlog` checks
both folders read.

## The archive

Closed items live in [`archive/`](archive/), one file per section file, with the same name
(`archive/18-physics-2.md` holds what closed in `18-physics-2.md`), each item whole, under
the heading it stood under, with its id unchanged. `grep -rn '<id>' docs/plan/` finds an item
wherever it is. The stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the
same numbers. Sections that shipped whole (§2, §3, §7) moved there as files.

`node scripts/planarchive.mjs` does the moving (`--dry` prints what it would move). It moves
every item whose first line says it is closed, in the ways this plan writes it: struck
through from the start (`- ~~**18c-2**~~`), `(shipped ...)` or `(fixed)` in its title,
`**shipped**` or `*Shipped*` beside it, or `Shipped`, `Done`, `Dropped`, `Retired` or
`Superseded` straight after its bold title. An item that shipped only in part stays. A
closed heading stays as a one-line stub while open items stand under it. It checks that no
line and no id is lost or doubled before it writes, and running it again moves nothing. So
an item is closed the way it always was, where it stands, and the sweep moves it: run it in
the PR or leave it for the next one.

**A branch from before the first sweep (main before 2026-11-21's 19m-5).** Merging main may
conflict in a section file where the branch edited lines next to an item that moved. Take
main's side of the conflict, put the branch's own lines back in the live file (or, for a line
inside an item that has since closed, in `archive/` under the same name), and run the sweep:
an item the branch marked shipped then moves on its own.

## Where the old PLAN.md went

Until 19m (2026-10-29) the plan was one file of about 820 KB. A branch that still edits
the old `PLAN.md` (based on main at or before `5558fd6`) merges main, and on the conflict
runs `node scripts/planmove.mjs`: it finds each of the branch's own hunks in the new files
(the lines moved as they were, only a heading's level changed) and applies it there, takes
main's index as `PLAN.md`, and prints any hunk it could not place (`--dry` to look first).
Such a hunk goes in the file its old line falls in:

| Old lines | Now |
|---|---|
| 1–47 | the old header (Gemini and Claude tracks), retired: `docs/plan-shipped.md`, "The plan's old header" |
| 48–314 | `PLAN.md`, Order of work (and its table, One home for work written twice) |
| 315–537 | `docs/plan/qa.md` |
| 538–577 | `PLAN.md`, Running order |
| 578–865 | `docs/plan/00-dye-tools.md` |
| 866–945 | `docs/plan/01-sharp-liquid.md` |
| 946–949 | `docs/plan/02-lacing.md` |
| 950–953 | `docs/plan/03-drops.md` |
| 954–998 | `docs/plan/04-liquids.md` |
| 999–1117 | `docs/plan/05-playing-it.md` |
| 1118–1136 | `docs/plan/06-render-a-song.md` |
| 1137–1140 | `docs/plan/07-room-camera.md` |
| 1141–1344 | `docs/plan/08-desk.md` |
| 1345–1694 | `docs/plan/09-ferrofluid.md` |
| 1695–2082 | `docs/plan/10-playing-like-a-show.md` |
| 2083–2439 | `docs/plan/11-mixer.md` |
| 2440–2471 | `PLAN.md`: Not doing, What comes next, Operating rules |
| 2472–2592 | `docs/plan/12-app-stores.md` |
| 2593–2912 | `docs/plan/13-vj-software.md` |
| 2913–3973 | `docs/plan/14-show-at-the-gig.md` |
| 3974–4403 | `docs/plan/15-tools-on-liquids.md` |
| 4404–4484 | `docs/plan/16-many-plates.md` |
| 4485–4529 | `docs/plan/17-hear-ahead.md` |
| 4530–5297 | `docs/plan/18-physics.md` |
| 5298–6514 | `docs/plan/19-checks-build-plan.md` |
| 6515–6769 | `docs/plan/20-lace-and-holes.md` |
| 6770–6829 | `docs/plan/21-painters.md` |
| 6830–6900 | `docs/plan/22-spin.md` |
| 6901–7363 | `docs/plan/23-selling.md` |
| 7364–7495 | `docs/plan/24-modular-rigs.md` |
| 7496–7634 | `docs/plan/25-areas.md` |
| 7635–7765 | `docs/plan/26-turing-print.md` |
| 7766–8085 | `docs/plan/27-controls-you-see.md` |
| 8086–8594 | `docs/plan/28-preset-palettes.md` |
| 8595–8829 | `docs/plan/29-ferro-drop.md` |
| 8830–8961 | `docs/plan/30-sound-and-midi.md` |
| 8962–9061 | `docs/plan/31-optics-and-wall.md` |
| 9062–9220 | `docs/plan/32-soap-film.md` |
| 9221–9351 | `docs/plan/33-bubbles-closeup.md` |
| 9352–9458 | `docs/plan/34-photism.md` |
| 9459–9632 | `docs/plan/35-clear-controls.md` |
| 9633–9834 | `docs/plan/36-analog-operators.md` |
| 9835–9839 | `docs/plan/23-selling.md`, at its end |

A hunk inside a shipped item's story goes to `docs/plan-shipped.md` under "Moved in the
third pass"; the stub in the section file names the item.
