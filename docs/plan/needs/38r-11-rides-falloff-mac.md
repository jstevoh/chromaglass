# 38r-11: rides' "is local" falloff asked against the stamp's
Need: mac
Mac: any
Item: 38r-11
Run: `npm run rides`
Waits: the falloff half of rides' "and is local" line, which still asks the sheet's falloff under 0.6 of the glass's at 36 cells
Added: 2026-12-20

The glass at 36 cells is its inner disc's kink, where it does not fall off (4.5 against 4.2), so
the 0.6 there asks under 0.64 and a sheet with no lip (about 0.57) would pass it. The line now
also kicks the sheet's own bowl stamped as a press on the near ring and prints the stamp's
falloff (`the stamp's <near> → <far>` in its detail). Read that and the sheet's
`<ring> → <far>` from the same line, then ask the sheet's falloff under k times the stamp's (a
lip sheet should read about 0.71 of the stamp, a sheet with no lip about 1.0; k near 0.85), and
show it failing with the lip clamped in `src/lib/sheet.ts`. A cloud session cannot take it: the
lab part ran past 17 minutes on SwiftShader (2026-12-20) against the check's 6 on the Mac.

2026-12-21, the Air at `5a4c720df`: `npm run rides` exit 0, every line ok. The "and is local" line's detail: 18 → 36 cells out the sheet's ring goes 1.51 → 0.55 cells (0.36), the glass's 4.2 → 4.4 (3.9 at 70), the stamp's 1.69 → 0.88 (0.52); far off 0.621 of the same bowl stamped. The sheet's falloff is 0.70 of the stamp's, as a lip sheet was expected to read (about 0.71), so k = 0.85 has room on both sides. The bar change and its failing read with the lip clamped in `src/lib/sheet.ts` are still to do.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run rides` PASS, 36 of 36. The sheet's falloff at 36 cells is 1.51 to 0.55, as on 12-21, so the bar change is still the thing left to do.
