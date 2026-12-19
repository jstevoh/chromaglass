# 13-native-6b-16, 6b-17, 6b-18: the Metal helper's cloud check stops flaking, and the stage skips a frame with no canvas

Ships: 13-native-6b-16, 13-native-6b-17, 13-native-6b-18

**13-native-6b-16 and 13-native-6b-18 (one cause).** `npm run enginehelper` ran the helper's page
as `?lockstep=1&debug&seed=5`, with no `steps=`. Without it the engine's step rate is the
governor's (`PINNED_STEP_RATE ?? governorRef.current?.stepRate ?? 60`, `src/engine/frame/loop.ts`),
and on llvmpipe's slow frames the governor lowers it, so one run's solver step is not the next
run's: the bare run read dt 0.00059 at 60 steps a second and 0.00118 at 30, the Speed ×5 run read
0.0243, and the ratio came out 41.15× or 10.29× against the wanted 20.58×. The control's 2.01- and
1.86-level differences are probably the same cause (two runs whose steps had different lengths); I
read that off the passing runs and did not prove it separately. The check's query now carries
`steps=60` (`src/lib/pinnedSteps.ts`: 5 to 240, else the governor's). No bar moved.
Before: 3 of 3 runs alone failed (control 2.01 levels; Speed ×5 10.29×, 41.15×, 41.15×).
After: 10 of 10 runs alone, 0 FAIL lines each.

**13-native-6b-17.** The reported throw ("Cannot read properties of null (reading 'createView')", logged
by the engine as "a frame threw") came from a canvas that answers null: the helper's stand-in
returned its `current` texture, null outside a frame. Since #1769 the stand-in hands back its own
grab texture whenever `current` is null, and that is null only before the first `configure`, so the
helper no longer reaches the throw (the lost-device line read 0 episodes on the old stage and the new
one, in the cloud). The stage was still unguarded, so `Stage.frame()` now returns null, counts
`skipped`, and leaves `painted` false when the canvas has no texture, running no painter or rider on
it; `draw.ts` already tolerated a missing frame, `grabFrame` throws a plain error and `probeSelfTest`
returns null. `npm run devicecalls` has a new case on the stage's real `frame` with a canvas that
answers null: it fails on the old stage with exactly that createView message and passes on this one,
with a control that the next frame with a texture draws again and is not counted skipped (29/30
before, 30/30 after). `npm run enginehelper`'s lost-device line also counts the engine's "a frame
threw" log episodes (it logs the first and then one every five seconds) and fails on any, as a guard
for the whole loss and remount; it cannot catch the old createView throw on today's helper.

## Found
- **13-native-6b-17b** (S, open): the lost-device line has no reachable control for "a frame threw",
  because the helper's canvas stand-in no longer answers null. A control would be an opt-in switch in
  `dawnplate-app.ts` that restores the old null-outside-a-frame answer, run once against the old stage
  (expect an episode) and once against this one (expect none, `skipped` at least 1), with `stage.skipped`
  in the app report.

## Notes
- **13-native-6b-12**: its SPIR-V line is still its own thread's; this PR does not touch it.
