# 38r-11: sheet §6 sprung row, earlier-dent relaxation check, and rides falloff bar
Need: check
Item: 38r-11
Waits: Claude check work in `scripts/sheet.mjs` and `scripts/rides.mjs` (plus a line in `scripts/sheet.mjs` for an earlier dent 20+ cells from a live press)
Added: 2026-12-19

From `docs/plan/38-realism-audit.md:835` (word for word):

- add a sprung row to `npm run sheet` §6 (nine steps at the app's spring, the volume within reach the stamp's to 2%), which §6 asks only unsprung and so let 38l-2's drift through.
- Also there: `rides`' "is local" falloff half reads the glass at 36 cells, its inner disc's kink, where the glass does not fall off (4.5 against 4.2): its 0.6 now asks under 0.64, and a sheet with no lip (about 0.57) would pass it; the 25% half catches that sheet (1.0 against 0.71). Ask the falloff against the stamp instead (the lip keeps some back).

Also owed in `scripts/sheet.mjs`:

- During a live press, an earlier dent 20+ cells from the press keeps relaxing toward rest at the same suction rate as with no press (main: suction-only drop freezes at `0.00%`; branch: `14.00%` vs `14.01%` no-press at 25 cells on default oil).

Note on the §6 sprung 2% bar: with the `38r-11` shortcut scaling the keep by `1 − weight` for the `FINGER_SIGMA` (5 mm) fingertip Gaussian (`src/lib/sheetHold.ts`), `the default oil def` after 9 steps at `APP_SPRING` (`0.00048`) reads `97.00%` of `want` in `heldNow()` and `97.48%` in `volumeWithin()` (2.52%–3.00% below `want`) because the suction still pulls outside the 5 mm finger load across the 25 mm dent; `38r-11b` tracks replacing the shortcut with the press's load spread through the sheet's stiffness.
