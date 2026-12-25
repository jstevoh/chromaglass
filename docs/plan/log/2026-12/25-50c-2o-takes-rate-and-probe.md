# 50c-2o: a take keeps its rate on an uneven 120 Hz plate, and its checks cover the clip road

Ships: 50c-2i, 50c-2l, 50c-2n, 50c-2o, 12-tv-loops-5u-e

**50c-2o, the rate.** A take kept a frame only when 13.3 ms had passed since the last one it kept,
so on a 120 Hz screen a plate that missed every third refresh (frames 8.3 and 16.7 ms apart, 80 a
second) saved 40 pictures a second where 60 fit. Frames now answer marks a sixtieth of a second
apart (`src/lib/takeFrame.ts`): the first frame at or past 0.8 of the way to a mark is kept for it,
a late frame does not push the marks after it, a stall is not made up afterwards, and the marks
lean a tenth of the way toward the frames so that a screen a hair off 120 Hz never slips a frame.
Five uneven cadences at 120 Hz read 40, 30, 40, 50 and 45 pictures a second before and 60, 60,
53.6, 60 and 60 after; at 119.5 to 120.5 Hz every gap is two refreshes. `npm run rungs` holds them:
279 of 280 lines on the old rule, 280 of 280 on the new. The phone page records through the same
code; WebKit, which cannot be asked for a frame, is unchanged.

**50c-2i and 12-tv-loops-5u-e, the dye probe.** Its "engine never beat steadily" was the bar, not
the worker: the probe waited for nine polls a quarter of a second apart to all rise, and a plate
stepping 1.59 times a second cannot do that however steady it is. `untilRunning`
(`scripts/recorder.mjs`) takes `slowest`, the longest beat that still counts as steady, and the
probe passes it: a plate beating every 0.66 s was never steady in 45 s before and is in 5.3 s now.
On the Air with the engine in its worker it read steady after 11.1 s (a frame every 0.341 s, longest
gap 0.8 s), ran its two minutes and left its contact sheet, where before it lost its page first.
Without `slowest` the wait is as it was for every film harness. The probe also names the
contact sheet that is missing and why, asks only for the sheet of the mode it ran, and no longer
closes its page under its own reading.

**50c-2n, the clip road.** `npm run workertake` makes a third take, a portrait clip with the engine
in its worker, which records from a second canvas the take's ask paints. It is held to every bar
of the landscape take and to two more: the canvas captured is that second one, and the file is 9:16.
On the Air's real GPU all seven lines passed. The portrait clip was 1080 by 1920 from that second
canvas: 771 pictures for 772 asks in a 13 s take (59.5 a second), detail 21.1 where a black film
reads 2.1, sound in 12 of 12 seconds. The landscape take from the worker held 775 pictures for 777
asks, the page's own 772 for 771. The cloud's software GPU drew 0 to 5 frames in 151 s and cannot
judge it. A review closed five holes in these checks before they ran there: among them, one good
picture followed by black passed (the second half of a film is now read by itself), a count that
went back and forth passed for a steady plate, and a take that went quiet for two seconds after a
stall was never tried. Each new line was shown red on the old rule.

**50c-2l, the split.** `scripts/tvloops.mjs` was 41,036 bytes, past the 40 KB line; the judge moved
to `scripts/tvloops-judge.mjs` (33,253 and 9,040 after). `tvloops -- --controls` prints the same 22
lines before and after, byte for byte.

## Found
- **50c-2p** (S, open): `floodprobe`'s in-page reader calls `plateStats()` and
  `fluids[0].gpu.rbDyeView`, which only the engine's thread has, so under `--worker` it loads the
  worker and its read throws; `gridmove`'s later page reads (the pipelines wait, `gridMoveKeys`, the
  move ledger) are the same kind. Read both through `engineSide`. It was filed on 12-21 as 50c-2i,
  an id the dye probe item already had, so the plan never gave it a row.
- **50c-2q** (S, open): in that same reading the probe's worker plate stepped 1.13 to 1.51 times a
  second with a solver step of 0.6 to 1.8 ms, on the Mac where `workertake`'s worker drew 60 frames a
  second. The probe's grid of 768 and its hooks are the likely cost, but which of them was not
  measured. Until it is, a reading of the probe under `--worker` is of a plate moving very slowly.
