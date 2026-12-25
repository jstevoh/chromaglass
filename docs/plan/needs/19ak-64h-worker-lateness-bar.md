# 19ak-64 h (and 19ak-27c): what the worker-lateness lines should hold the Mac to
Need: owner
Item: 19ak-64
Waits: the show shard's offthread and engineworker lines, red on every real-Mac run since 12-15
Added: 2026-12-17

`npm run offthread` asks the worker's frames to be at most a quarter as late as the page's at the
95th (the Air read ratios 0.72, 0.49, 0.66 at edde3b3); `npm run engineworker` the same under
the page's load (page 6.7 ms, worker 5.9). Both are green only on GitHub's hosted Mac. Whether
the quarter is the right bar for a real Mac, or the worker has more to win first (19ak-64 h), is
the owner's call; nothing here moved either bar.

2026-12-25: the real app now has the same reading (`npm run offthread -- --app`, 53-13-4). On the
MacBook Air at 256² the worker's frames are 0.61 (band), 0.74 (band and fader) and 0.59 (Go fade) as
late as the page's at the 95th, so the probe's ratios were fair and a quarter has not been reached on
a real Mac. What the worker does cut is the share of frames that run past their refresh: 15% to 4%,
33% to 7% and 90% to 52%. A line on that share would hold what the worker is for. The table is in
`docs/plan/log/2026-12/25-53-13-4-offthread-real-app.md`.
