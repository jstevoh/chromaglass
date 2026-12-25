# 53-12d-4: the opening on Metal after its parts start when built
Need: mac
Mac: air
Item: 53-12d-4
Run: STARTUP_COLD=1 npm run startup
Waits: on Metal with a cold shader cache, on a main that has PR 2262 (51 pipelines): that no look is leaky and nothing is built on a frame (parts 3 and 5), that part 5's line for parts that start when built passes, and from `chromaglassDebug().pipelines().ledger.gated` (open with `?debug&asked`) how long after the first step `fluid/filmDrain`, `fluid/capFace`, `fluid/mixPour`, `fluid/heatPack` and `fluid/dyeDisperse` started. Then a five-second film of Lava Pop's opening at 60 fps, to see whether levelling starting a beat after the first frame shows as a pop in the oil's highlights. And the first two seconds of Splodascope, cold, filmed before and after the merge of `25-53-12d-4-opening-at-51.md`: whether the oil's edge is seen to start pulling, or two drops run together before Film Hold is in.
Added: 2026-12-25

A cloud session counted the pipelines (88 → 76 asked before Classic's first step, software WebGPU), timed the two parts' starts there and ran the labs. It cannot see a Mac's compile seconds or a pop on the plate. Plan log `docs/plan/log/2026-12/25-53-12d-4-levelling-slump-start-built.md`. The parts added the same day (76 → 51) are in `25-53-12d-4-opening-at-51.md`, with what a late pull does to Classic's oil in numbers.

Read in part on the Air 2026-12-25, both on builds before PR 2262 (plan logs `docs/plan/log/2026-12/25-air-launch-readings.md` and `25-air-launch-readings-2.md`): slump starts 0.6 s and levelling 1.2 to 1.4 s after the first step with no dropped frame; parts 2 and 5 red (53-12d-4e).
