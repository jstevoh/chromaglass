# 54i-2: the real jitter on the Mac, and the Input Delay the owner wants by default
Need: owner
Item: 54i-2
Waits: 54i-1's latency filming on the Mac, then the owner's choice of default (0 today)
Added: 2026-12-17

`npm run inputstamp` models the main thread's lateness (a guess): stamped, the 5–95% spread of
pad-to-plate lag narrows from 25 ms to 15 ms at both 25 and 40 ms (the frame's own
quantisation is what is left). 54i-1's filming of pad hit to light on the Mac measures the real spread; with it, the owner picks whether a steady 40 ms beats
a shorter 25 ± 10 ms and the default moves from 0 in its own PR.
