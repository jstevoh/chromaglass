# 50c-2f: time a worker-path film's start on a Mac
Need: mac
Mac: any
Item: 50c-2f
Run: npm run framecost -- --query engine=worker
Waits: the `untilRunning` line of a run on a worker page, before (main) and after this change: expect `ok: true` and `waited` of a few seconds, where main waits the whole 45 s with `ok: false`

The known-answer check (`npm run untilrunning`) proves the reading in node; a cloud session
draws about one frame per half minute on software WebGPU, so it cannot show the real start time.
Run any harness that adds `engine=worker` to its own query (framecost, gridmove, toprung) on main
and on this commit and compare the printed `waited`.
