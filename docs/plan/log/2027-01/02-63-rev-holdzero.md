# 63-rev-holdzero: the hazers the app patches by itself, as a red line and a brief

Ships: none

The review of the first fix from the week's briefs (63-rev-haze: an imported hazer and the two
on the built-in shelf start at 0) found the same 30% in four places that fix's line does not
read, because they never pass through the importer. Nothing here is fixed. The fault is now an
owed line, `holdzero`, in `npm run reviewfaults`, and a brief for Antigravity.

What the line reads on main (77 is 0.3 of 255), with the show up and at a blackout alike:

| Where the hazer comes from | File | On main | Pass mark |
|---|---|---|---|
| A held group that gives no level, or a word for one, in the engine | `server/lightsEngine.js:215` (`unit(raw.hold, 0.3)`) | 77 77 | 0 0 |
| The same group through the page's rig cleaner | `src/lib/lightsRig.ts:267` (`clampUnit(o.hold, 0.3)`) | files `hold: 0.3`, 77 77 | files `hold: 0`, 0 0 |
| One press on the Hazer template in the rig editor | `src/lib/lightsRig.ts:162-165` | label "Hazer Hold (30%)", places `hold: 0.3`, 77 77 | a label with no level in it, places `hold: 0`, 0 0 |
| The club rig on the page | `src/lib/lightsRig.ts:194` | 77 77 on channels 119 and 120 | 0 0 |
| The engine's own rig | `server/lightsEngine.js:122-132` | 77 77 on channels 119 and 120 | 0 0 |

`npm run reviewfaults` printed `17 passed, 10 failed` before and prints `21 passed, 11 failed`
now; with the owed list in `scripts/checks.json` it prints `21 passed, 0 failed, 11 owed`.
Since the random pick's fix (63-rev-tour) merged and took its own word out, the same two runs
print `22 passed, 10 failed` and `22 passed, 0 failed, 10 owed`.

Four controls hold on main and have to go on holding: the three hazers are still there, one
held fixture of two channels, at channel 119 in both rigs; a held channel raised to a half
sends 128 with the show up and through a blackout; a rig saved with its hazer at 0.3 loads at
0.3; a held group with a byte of its own for each channel (`holdValues`) sends those. The line
was tried against a right fix (passes, with a label that says no level and with one that says
0%) and ten wrong ones (each fails, on the line or on a control): the fallback alone, the
written levels alone, a template with no level, the label left at 30%, the held level made to
follow the master, every held level forced to 0, the hazers deleted, and three that one skeptic
pass got through the first draft: a level that is a word still read as 0.3, the held level
dimmed by the group's own ceiling, and a second held template added at 0.3.

One line of `npm run lights` changed with it. "CAPTURE_REFERENCE_RIG populates Ch 1–120 with
hazer hold at Ch 119" read the hazer at the level the rig ships with (77), so a right fix
turned it red (`ch119=0`), and at 0 it could no longer tell a hazer on 119 from no hazer. It
now raises the hazer to a half for the reading and asks for 128 on 119 and 120 and 0 on 121:
`70/70` before and after on main, and `70/70` with a right fix in place where the old line
gave `69/70`.

## Found

- **63-rev-holdzero** (S, open, Antigravity): **no hazer the app patches by itself fires unasked.** A `hold` group with no level is sent at 0.3 by the engine (`server/lightsEngine.js:215`) and filed at 0.3 by the page's rig cleaner (`src/lib/lightsRig.ts:267`); the rig editor's Hazer template (`src/lib/lightsRig.ts:162-165`, labelled "Hazer Hold (30%)"), the club rig's `hold-1` (`src/lib/lightsRig.ts:194`) and the engine's own rig's `hold-1` (`server/lightsEngine.js:122-132`) each say 0.3 as well. So one press on Hazer in the rig editor, or loading the club rig, starts a real machine at 30% and holds it there through a blackout. All five start at 0, the placed group carries its 0 as a number, the label says no level, and the rig editor's own fallback (`src/components/ui/LightsRigEditor.tsx:258,263`, `group.hold ?? 0.3`) follows. A level somebody set is kept: a saved rig's 0.3 loads as 0.3. Say in `docs/guide.md`, where the rig editor is described, that a hazer starts at 0 and is raised by hand. Line `holdzero`. Waits for the stage lights pull request (63-7) to merge: the same two files.

## Notes

- **63-rev-haze**: its pull request covers the importer and the built-in shelf only; the four places above were out of its reach by design (another file, and the engine was another thread's).
- **63-rev-holdzero**: two things the line does not read. The rig editor's own `group.hold ?? 0.3` is in a component, out of plain node's reach; every group the editor shows has been through the cleaner, so it is not reached today, and the brief asks for it to follow. And the page's rig cleaner drops `holdValues`, so a rig file that gives a held group its own bytes loses them on the page (on main today; not this item).
- **63-6**: built-in hazers starting at 0 is the coordinator's pick of 2027-01-02, the owner's to change back; `holdzero` and `haze` are the two lines that would change with it.
- **63-rev-tour**: two things its review left open, neither reached by a show today (both callers pick from the shipped looks, 70 liquids). The memory steps from 26 to 53 between a pool of 53 liquids and one of 54 (soonest return 27 picks against 54), and a pool just over 53 leaves one or two looks to pick from, so its order is nearly fixed. And the window is the newest entries of the show's shared memory whether or not they are in the pool being picked from: two pickers on different pools taking turns (70 looks and 12 of them) let the small pool come back to a look after 4 of its own picks, not 7.
