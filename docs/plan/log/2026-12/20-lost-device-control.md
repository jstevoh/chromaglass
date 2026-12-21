# 13-native-6b-17b: a reachable control for the lost-device line

Ships: 13-native-6b-17b

`npm run enginehelper`'s lost-device line bars "0 frame-threw episodes" (6b-17), but since #1769
the helper's canvas stand-in never answers null after its first configure, so the line read 0
with the stage's guard taken out too: it had no control. `scripts/dawnplate-app.ts` now takes
`CG_HELPER_CANVAS=null`, an opt-in switch that restores the old answer (null whenever no helper
frame is open), and reports `nulls` (how many it answered) and `skipped` (the live stage's
frames skipped for want of a texture, now in the engine's debug report). enginehelper runs a
second `lose` life with the switch on and a new line on it: the stand-in answered null at least
once, the stage skipped at least one frame, 0 episodes, and the same recovery as the plain line.
`-- --lose-only` runs just the two (about a minute on the cloud's software Vulkan).

Measured on the cloud's Dawn plate (Mesa lavapipe), 2026-12-20:
- the stage's guard taken out (the stage before 6b-17): plain line ok (0 episodes, the
  unreachable case), control FAIL: nulls 1, skipped 0, **1 episode**;
- this stage: both ok, control nulls 1, skipped 1, **0 episodes**, 8 frames drawn after the
  loss on device 2.

## Notes
- **13-native-6b-17**: where the null lands was measured, and it is not where the stage's
  comment said: not the dead engine's loop but the new engine's first frame, which `startWith`
  draws at once from the stage's promise, outside any helper frame. The comment in
  `src/gpu/stage.ts` now says so. Before the loss the switch answers no null (first mount reads 0).
