# 38r-11c: Tighten sheet 6b and 8b bars (audit, no code changed)

Ships: none

**38r-11c audit (2026-12-22, no code changed)**: blocked on `38r-11b` still being open on `origin/main` (`001a9376e`) and on the repo rule that Antigravity never edits check bars (`scripts/sheet.mjs`). On `origin/main`, `SHEET_NODE=1 npm run sheet` prints `the default oil def 97.48%` in 6b (2.52% short of `stampedVolume`, so tightening 6b from 3% to 2% fails today) and `water 25 cells 1.25% against 1.97%` (63%) in 8b. Shipping `38r-11b` and having Claude Code tighten 6b and 8b in `scripts/sheet.mjs` clears `38r-11c`.

## Found
(none)

## Notes
- **38r-11c**: Checked against `origin/main` (`001a9376e`) and PRs #1775 (`38r-11`) and #1833 (owed check lines); no open or merged PR touches `38r-11b` or `38r-11c`.
  - Tracked in `docs/plan/needs/38r-11c-sheet-bars.md`.
