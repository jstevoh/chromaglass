# 54r-1n-n: the native app holds its memory through a show with Lava Lamp on hold
Need: mac
Mac: mbp
Item: 54r-1n-n, 54r-1n
Run: npm run nativesoak -- --minutes 60 (the default cycle: classic, soap-film, oil-and-water, chemical-clock, ferro-paint, six-minute looks), then 180 minutes with the stream and the recorder off once nativesoak has its show mode (54r-1n-g, PR 2102)
Waits: WebContent's footprint and WebKit Malloc grow under 50 MB an hour over the run (footprint every minute), with no heap, vmmap or leaks probes during it
Added: 2026-12-25

The show's looks without Lava Lamp, the switch the leak hunt found growing (54r-1n). The first
60-minute reading was queued on the MacBook Pro for 2026-12-24 5:25 PM PT at ba8e22293 (this PR's
fixes without the hide; the looks were passed by hand), output in ~/cg-scratch/leak-looks/nolava-60/.
The 3 h run is the native cut's own gate: at this PR's merge or later, with the projector either
plugged in for the whole run or not at all.
