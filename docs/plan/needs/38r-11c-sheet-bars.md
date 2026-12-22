# 38r-11c: tighten scripts/sheet.mjs 6b and 8b once 38r-11b ships
Need: check
Item: 38r-11c
Run: `SHEET_NODE=1 npm run sheet`
Waits: `38r-11b` to replace the `FINGER_SIGMA` load-weight shortcut in `src/lib/sheetHold.ts`, then Claude Code to tighten `scripts/sheet.mjs` 6b (3% to 2%) and 8b (above 0.5)
Added: 2026-12-22

1. **Prerequisite not shipped:** `38r-11b` is still `(S, open)` in `docs/plan/38-realism-audit.md` with no open or merged PR on `origin/main` (`001a9376e`). `src/lib/sheetHold.ts` still uses the `FINGER_SIGMA` Gaussian shortcut, so `SHEET_NODE=1 npm run sheet` reads `the default oil def 97.48%` in 6b (2.52% short of `stampedVolume`, which fails a 2% bar) and `water 25 cells 1.25% against 1.97%` (63%) in 8b.
2. **Check-only item (Claude Code lane):** `38r-11c` changes only assertion bars in `scripts/sheet.mjs` (6b and 8b), which Antigravity does not modify. Once `38r-11b` lands, Claude Code should put 6b back to 2% and tighten 8b's half in `scripts/sheet.mjs`.
