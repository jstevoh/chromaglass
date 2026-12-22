# 19ak-66i: the recording check and the opening frames on a real GPU
Need: mac
Mac: any
Item: 19ak-66j
Run: npm run stutter
Waits: 19ak-66j (whether the opening frames and the frame after a rung change still stutter on a Mac)
Added: 2026-12-21

The recording check's home is the Mac's plate shard; its reloads should now be well under its
30 s wait. Read the run's reload times and, with `npm run stutter`, whether the first frames of a
show and the frame after a governor move take more than one step.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: the first try, inside the whole batch, was cut off when the batch hit its 7200 s lock limit, so it is not a reading. It printed 7 ok lines and no FAIL before it was stopped. A rerun was queued at 23:58 PT and had not started by 04:01 PT, waiting for the Mac's lock behind CI jobs.

2026-12-22 rerun, the Air at `801eea047`, under maclock: `npm run take` **9 of 9**, exit 0, 04:34:44 to 04:35:22 PT, after about 4.6 h waiting for the lock. The take half is read: T and R start and stop a take, an empty take stores nothing, a painted one is kept (41 gestures), and with no song it keeps its own clock. Per-reload times were not reported. Still owed: `npm run stutter`, for 19ak-66j.
