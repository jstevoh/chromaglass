# 53-22f: the gear drop's turning ratios on a real GPU
Need: mac
Mac: any
Item: 53-22f
Run: npm run geardrop
Waits: nothing; the build is on main and the check is green on software WebGPU
Added: 2026-12-25

`npm run geardrop` reads 6 of 6 in a cloud session, but two of line 4's ratios pass with little room there: the
reversed wire turns at −0.80 of the forward one's speed (the bar is 0.75 to 1.33) and the drop with no wire at 0.10
of it (the bar is under 0.15). Wanted: the check's whole printout on a Mac's GPU, so those two margins are known on
the hardware the shows run on. If either reads outside its bar there, the item is a bug in the build, not a bar to move.
