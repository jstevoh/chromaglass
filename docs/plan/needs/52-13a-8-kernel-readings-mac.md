# 52-13a-8: the kernel timer's reading on the MacBook Pro
Need: mac
Mac: mbp
Item: 52-13a-8
Run: npm run stages -- --kernels --grid 768 --seconds 14 --looks classic,oil-and-water,milk-marble
Waits: 53-59 and 53-60 are to be closed on it; 52-13a-9, 52-13a-11, 52-13a-12 and 52-13a-15 are sized on the Air alone
Added: 2026-12-27

The Air's readings at 384², 512² and 768² are in `docs/plan/log/2026-12/27-52-13a-8-kernel-timer.md`. The MacBook Pro's are not taken: the same command at 768², and again with `--grid 1024` (it needs `npm run build` first and takes about a minute a grid). For each look write down the substeps line, the whole step, the pace, the drawing, and the kernels over 2% of the step.

One repeat to take in the same session (asked 2026-12-27). Another reading on the MacBook Pro saw Lava Pop, held at 768², fall from about 110 to about 14 frames a second and stay there: once, at `0a6a1d5`, beginning with Rock Depth off, and with the app's own detail control (the governor) off for that test. Its numbers and how it was run are in that reading's own log entry and its report on the MacBook Pro. Repeat it the same way but with the governor on, as a show runs, and say whether the pace falls again. If it does, run the timer on the same look for as long as the fall took to arrive (`npm run stages -- --kernels --grid 768 --seconds <that long> --looks classic`, Lava Pop being the look whose id is `classic`, and once more with a short `--seconds` for the pace before the fall) and write down which grows between the two: the carries' substeps line, or one kernel's milliseconds. On the Air every slow step read so far was the substeps climbing, not a kernel getting dearer, and the same look at 768² asked a median of 49 substeps there. 768² is also where the oil tension step sits at its own limit (2w-d-3g: S about 102 against a bound near 100), so a plate that tips over it and stays is the first thing to look for.
