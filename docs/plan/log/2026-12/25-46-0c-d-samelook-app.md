# 46-0c-d: a before and after for speed-ups the lab never runs

Ships: 46-0c-d

`npm run samelook` holds a speed-up to the look it had, in the lab. The app has its own frame loop (`src/engine/frame`), and a change there, or in what `src/app` and `src/components` hand it, leaves the lab's program as it was: the guard compared that program with itself and was green whatever had changed.

`npm run samelookapp` asks the same of the two apps. It builds both trees as they ship, opens each on the look to be judged, and has each draw the first ten frames of one song through the app's own song render, which drives the real frame loop by the frame's number. Three verdicts on Classic, Oil and Water and Roy: the pictures, with samelook's own bars (moved, not changed, to `scripts/samelook-bars.mjs`); the numbers each frame is drawn from, within 1 % of how far each travels; and the settings the plate was handed, frame by frame.

Read on a cloud session with no GPU, 13 minutes a run:

- An honest edit (the solver's advection and the dish's turn each passed through 32-bit rounding, two different apps): green, though every one of the ten pictures of each look differs in its bytes, so the edit does reach the plate. No more than 0.01 % of pixels past 2 (Roy; none in Classic or Oil and Water), 62 numbers and 435 settings in step.
- Two faults planted together (the solver stepped with half its advection in `step.ts`, after the frame's settings are written down, so that only the pictures can tell; the dish turned 3 % slow in `house.ts`): red in all three looks. Classic 1.12 % of pixels past 2 by the seventh frame and 0.155 % past 24 by the ninth, Oil and Water 4.49 % past 2 by the sixth, Roy 1.27 % at the first and 7.48 % by the fourth; and Oil and Water's `angle` named, 3.1 % slow.
- The controls: a second browser and the same page again draw the same bytes. The advection a ten-thousandth off reaches the loop and passes. The flow at half speed fails on that one setting and on the pictures (Classic 1.65 % of pixels past 2 at the fifth frame, Roy 1.27 % at the first and 7.25 % at the fourth, bars 0.5 % and 2 %). The picture at half its pixels fails (35 %). The loop at half its pace moves 19 of 19 numbers, and 29 frames a second for 30 moves 15.

When both trees build one app it says that nothing was compared and exits 3, neither green nor red. It is run by hand by whoever builds the speed-up; its `--selftest` (known answers for the three verdicts, seconds, no browser) runs on every pull request. No bar of samelook moved.

## Found

- **46-0c-e** (S, open): a song render asked for before the next live frame draws with the settings from before the last change. `src/engine/frame/fold.ts` takes the page's settings only on a live frame, and a render keeps what the last one left: advection halved and rendered at once drew all its frames at 0.45. On a GPU the gap is a sixtieth of a second and nobody reaches it by hand; a script or a deep link that sets and renders in one breath does. The check waits three live frames. A render could take the settings itself as it starts.
- **46-0c-f** (S, open): in the app too, the whole display (every look's effects in one shader) takes software WebGPU's process down at its first draw (exit 11, four runs in four), as 19ak-49 found in the lab. An app check in a cloud session must open the page on the look it reads (`?look=`), never lay a second one. The header of `scripts/render-app.mjs` still says that the app reads nothing back on software WebGPU; opened this way, with `PW_PRESENT=1`, it does, so that check may run in the cloud.
- **46-0c-g** (S, open): `FrameDigest` leaves out the clocks of the moiré, the cut gels, the lumia, the wander, the shutters, the lamp rack, the beat's phase and the flow rate, so a loop that runs one of them a few percent slow is judged by ten pictures alone.

## Notes

- **46-0c-d**: what the guard cannot see is listed at the top of `scripts/samelook-app.mjs`: the live app's governor and pacing, hands, the desks and the phone, looks it does not draw, and what builds up over minutes. `--looks` takes any look, so a speed-up to the magnet or to a second plate names one that has it.
- **46-0c-d**: `stepLiquid` in `src/engine/frame/step.ts` returns at once on the GPU engine, so an edit to what it is handed changes nothing the plate draws. The first fault was planted there and the guard was rightly silent: plant at the solver's own `step`.
- **46-0c-d**: two renders of one tree are the same to the byte only once every pipeline built behind the show has landed; before that they were 0.11 % of pixels apart. A page left open on software WebGPU queues frames without limit (628 behind after 17 seconds), and the next render waits behind them. A check that renders in the app needs both waits (`built`, and the gate on the page's own frames).
