# 38r-11c: 8b's bar goes up once 38r-11b ships (6b's 2% is written, owed as hold2)
Need: check
Item: 38r-11c
Run: `SHEET_NODE=1 npm run sheet`
Waits: `38r-11b` to replace the `FINGER_SIGMA` load-weight shortcut in `src/lib/sheetHold.ts`, then Claude Code to tighten `scripts/sheet.mjs` 8b (above 0.5)
Added: 2026-12-22

1. **6b's 2% is written.** `scripts/sheet.mjs` 6c reads the held dent's volume against its own volume after the same nine steps with no spring, to 2%, and `npm run sheet` runs it as `--owed=hold2` (the default oil's default kick reads 97.18% of its own, glycerine's 97.95%). The build, 38r-11b, takes `hold2` out of `--owed` in `scripts/checks.json`; 6b's own 3% stays as it is.
2. **8b's bar is not written.** No target number is given for it (`water 25 cells 1.25% against 1.97%`, 63% of the spring's share, passes today at the half it asks), so Claude Code names the number once 38r-11b has moved it.
