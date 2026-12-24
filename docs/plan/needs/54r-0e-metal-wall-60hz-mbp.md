# 54r-0e: the Metal wall on the 60 Hz link, counted cleanly, on the MacBook Pro
Need: mac
Mac: mbp
Item: 54r-0e
Run: with the projector plugged in at 3840x2160 60 Hz and the laptop untouched for 2 minutes, `node ~/cg-scratch/bin/maclock.mjs run --label "<thread>" -- ~/cg-scratch/projector-reading/run.sh` limited to the arm with `CG_METAL_PLATE=0 CG_METAL_PROJECTOR=1` (about 3 minutes).
Waits: new frames presented a second and the share of the link's refreshes with a new one over a whole 20 s count with nothing over the show window, then the Metal surface's size before and after a display sleep that holds.
Added: 2026-12-24

The first count at 60 Hz stood still under another app's window (13-native-1u), and the display sleep
did not hold because the laptop was in use. A recount was queued at 1:31 PM PT on 2026-12-24; if the
reading's notes carry its numbers, record them in a log entry and delete this file.
