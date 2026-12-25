# 54r-0e: the display sleep once more on the plate-fed wall, with a control
Need: mac
Mac: mbp
Item: 54r-0e
Run: with the projector plugged in and lit and nobody at the laptop, `node ~/cg-scratch/bin/maclock.mjs run --label "<thread>" -- <script>` from a tree at main with CG_DAWN_NODE set, where the script runs three in a row, about 11 minutes: `node scripts/sleepwake.mjs --arm helper --asleep 60 --no-sleep --name control`, the same without `--no-sleep`, and that one again with `--tap 20`.
Waits: whether the 55 new frames a second after the wake (59.8 before it) belong to the sleep or to the wall's ordinary drift, which the control says; the grid and the governor's moves, blank in the first reading; and the Mac's sound still heard after the wake.
Added: 2026-12-24

A projector switched off can still be listed as a display, so look that it is lit, not only that the
Mac names it.
