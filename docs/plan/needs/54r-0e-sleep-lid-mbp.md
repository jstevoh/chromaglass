# 54r-0e: a real sleep, a closed lid and the cable on the plate-fed wall, on the MacBook Pro
Need: mac
Mac: mbp
Item: 54r-0e
Run: with the projector plugged in and the owner at the laptop, twice (once for the sleep, once for the lid): `node ~/cg-scratch/bin/maclock.mjs run --label "<thread>" -- node scripts/sleepwake.mjs --arm helper --by-hand --tap 20` from a tree at main, with CG_DAWN_NODE set. It says NOW when to begin and gives 4 minutes.
Waits: after each the script's lines are all ok (the wall back at its size and rate, the Mac's sound still heard), and the wall is seen lit with its look. Then the cable pulled and put back on the same wall.
Added: 2026-12-24

The display's own sleep is read and needs nobody (docs/plan/log/2026-12/24-54r-0e-display-sleep.md).
These three need hands. A real sleep stops every job on the Mac, so the maclock queue has to be empty
and no keep-awake hold standing (`pmset -g assertions` before the run): on 2026-12-24 the display went
dark for 9 s and the Mac never slept. With the lid closed on power and a projector plugged in the Mac
may stay awake; the script tells the two apart, and there the wall has to go on through it.
