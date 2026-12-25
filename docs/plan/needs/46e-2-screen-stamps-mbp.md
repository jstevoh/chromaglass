# 46e-2: record a real 120 Hz screen's refreshes and replay the governor on them
Need: mac
Mac: mbp
Item: 46e-2
Run: npm run stutter -- --stamps scratch/stamps.json && npm run rungs -- --stamps=scratch/stamps.json
Waits: nothing
Added: 2026-12-25

The first command needs the real GPU and the 120 Hz screen in front (built-in, awake, unlocked,
the window not covered). It records a minute of the bare screen's refreshes and then every look's
own while it plays, into the one JSON file. The second is node only and takes seconds, on any
machine that has the file. It replays the governor on the recorded refreshes with one frame on the
GPU at a time and with two.

Read three things from its report. The screen: its rate, the scatter of a refresh in ms and how
many were missed; the made replay assumes a flat grid with a twentieth of a millisecond of scatter
and none missed. Which depth lies nearer to what the app did in each look, in ticks a second and in
rung moves. And whether any rung moves on the recorded refreshes that does not move on the made
grid: that is a real pacing fault and gets its own item. If the depths agree and nothing moves,
46e-2 is done.
