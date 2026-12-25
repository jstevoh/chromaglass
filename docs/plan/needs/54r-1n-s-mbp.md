# 54r-1n-s: does the native app pass a show-mode soak?
Need: mac
Mac: mbp
Item: 54r-1n-s
Run: at this PR's merge commit or later, under maclock, the trial `npm run nativesoak -- --show --minutes 20`, then the 3 h soak `npm run nativesoak -- --show` (maclock `--timeout 12600`); never `heap` or `vmmap` during either
Waits: the native cut for the 12-30 show. From the trial: each minute's `stall` and `heard` (looks, moved, peak) in page.json, so the bars can be set from a healthy run (54r-1n-s4). From the soak: PASS, with no stall over 2 s, sound every minute, and the memory mark held
Added: 2026-12-24

Show mode is the stream-off soak with two marks read from the page: no stall in the plate's drawing
over 2 s, and the level the plate's ear hears above zero and moving every minute. It plays the page
plate; the Metal plate a normal launch plays is not soaked by it yet (54r-1n-s2).
