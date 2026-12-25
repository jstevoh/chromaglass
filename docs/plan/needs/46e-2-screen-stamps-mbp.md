# 46e-2: record a real 120 Hz screen's refreshes and replay the governor on them
Need: mac
Mac: mbp
Item: 46e-2
Run: npm run stutter -- --stamps scratch/stamps.json; npm run rungs -- --stamps=scratch/stamps.json
Waits: nothing
Added: 2026-12-25

The first command needs the real GPU and the 120 Hz screen in front (built-in, awake, unlocked,
the window not covered: it opens a real window, since headless Chromium runs at 60 Hz whatever the
screen). Its own bars may go red, and the replay is wanted all the same. It records a minute of the bare screen's refreshes and then every look's
own while it plays, into the one JSON file. The second is node only and takes seconds, on any
machine that has the file. It replays the governor on the recorded refreshes with one frame on the
GPU at a time, with two (the Mac app's cap) and with no cap (the page in Chromium, which is what is
recorded).

Read three things from its report. The screen: its rate, which must be near 120 Hz (a reading of 60
is not the panel: do not accept it, find what held the window back and record again), the scatter of a refresh in ms and how
many were missed; the made replay assumes a flat grid with a twentieth of a millisecond of scatter
and none missed. How near the no-cap replay comes to what the page did in each look, in frames a
second and frames of two steps; Chromium's own handling of a queue is not in the model, so a gap
there is that and not the governor. And whether any rung moves on the recorded refreshes that does not move on the made
grid: that is a real pacing fault and gets its own item. If nothing moves,
46e-2 is done.
