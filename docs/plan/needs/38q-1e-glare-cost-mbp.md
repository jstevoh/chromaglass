# 38q-1e: what the glare's new far layers cost a frame at 4K
Need: mac
Mac: mbp
Item: 38q-1e
Run: `npm run framecost -- --looks classic,chemical-clock --display native --query "set=camera=1;lightModel=1;bloom=0.4"` and the same with `bloom=0`, under maclock, on a build of main that carries 38q-1d
Waits: the GPU's milliseconds a frame for the glare alone (the first less the second). At 4K it is 24 small passes for 22 before, the added ones about a hundred texels across, so under a tenth of a millisecond more is expected. Over 0.5 ms for the whole glare, draw the far layers at half the guard
Added: 2026-12-26

The cloud's software GPU draws the right picture (`npm run lenstypes`) but its milliseconds say nothing about a Mac's.
