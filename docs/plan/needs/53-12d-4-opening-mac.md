# 53-12d-4: the opening on Metal after levelling and slump start when built
Need: mac
Mac: any
Item: 53-12d-4
Run: STARTUP_COLD=1 npm run startup
Waits: on Metal with a cold shader cache: that no look is leaky and nothing is built on a frame (parts 3 and 5), that part 5's line for parts that start when built passes (every look's levelling and slump started before its twenty seconds ran out, none back on the opening's list), Classic's first step in seconds against the 13.5 to 15.5 s before, and from `chromaglassDebug().pipelines().ledger.gated` (open with `?debug&asked`) how long after the first step the `surfaceHeight/` and `fluid/slump` kernels started (about a second is the estimate, 12 kernels at about 70 ms; software WebGPU took 28 s for the slump and 190 s for the levelling). Then the longest gap between two frames in the second after levelling starts, and a five-second film of Lava Pop's opening at 60 fps, to see whether levelling starting a beat after the first frame shows as a pop in the oil's highlights or a dropped frame.
Added: 2026-12-25

A cloud session counted the pipelines (88 → 76 asked before Classic's first step, software WebGPU), timed the two parts' starts there and ran the labs. It cannot see a Mac's compile seconds or a pop on the plate. Plan log `docs/plan/log/2026-12/25-53-12d-4-levelling-slump-start-built.md`.

Read in part on the Air 2026-12-25 (plan log `docs/plan/log/2026-12/25-air-launch-readings.md`): first step 9.50 s, part 3 green, parts 2 and 5 red. Still owed: the `ledger.gated` start times, the frame gap after levelling starts, and the Lava Pop film.
