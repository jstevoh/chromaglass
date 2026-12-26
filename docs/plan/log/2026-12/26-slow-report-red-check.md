# A red check for the crash report with no picture
Ships: none

A report from a plate drawing one frame in three seconds never has a picture (55-20g). `npm run
slowreport` runs the app's own `buildReport` and `makeWorkerPlate` in a blank page on a made clock and
hands the frame over after 3 s, and after 9 s (two frames ahead of it on the GPU). Main: no picture at
2.0 s, all four times. A frame that takes 0.2 s is in the report, so the harness can see one.

A longer wait tried in `crashLog.ts` alone (20 s, taken back) put the picture in the report with the
engine on the page and left the worker's line red at 2.0 s: the worker's ask has a two-second limit of
its own. With both at 20 s all ten lines pass, and a GPU that never answers gives its report at 20.0 s.

## Notes
- **55-20g**: check written, `npm run slowreport -- --owed=page,worker`. It holds the wait to 30 s when
  no frame ever comes, since a person is waiting on Save. Not covered: the real read-back on a real slow
  machine.
