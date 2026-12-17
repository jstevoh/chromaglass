# 13-native-6b-5: the helper's step takes the look as the app does

Ships: 13-native-6b-5

The Mac Dawn helper's engine lane opened a lab plate and stepped it with the eleven liquid
settings `classicdish` steps a look with (`stepOver`). Since this PR the lane's plate
(`openLook` in `scripts/dawnplate-entry.ts`) is stepped by the app's own `FluidSimulation`
on the lab's solver, the way `step.ts` does each frame: `stepLiquid` with the same advection,
then `FluidSimulation.step`, which derives dt, the stir and the pace from the settings as the
app does (`deriveStep`). The desk now reaches it: `isActive: false` holds the plate's clock
where it stood, and `command applyPreset <id>` is served: the look's own liquids, contracts
and inject style laid as a fresh dish (`seedPreset`), its lag kept like a patch's. Any other
`command` op is counted under `unserved` as before.

`npm run enginehelper` (cloud, Mesa's software Vulkan, 256², 10 runs, about 110 s), all ok:
- control: 0.00 levels from the bare run, pixel-identical (was 0.00).
- Lamp Warmth 0 to 3.75: 36.24 levels, red over blue 122.6 to 222.2 (was 36.0).
- Turbulence 0 to 1: 7.24 levels against a bare run of the same length (was 4.7 after six
  frames). The app's Classic steps dt 0.00059 against the lab's fixed 0.004, so six frames
  of the app's step held only 0.72 levels; the run now reads it after 40 frames, the 0.024
  of solver time the 1-level bar was set on (an input change put to the owner), against a
  second 40-frame bare run (0.00 levels) as its control.
- Speed ×5 (new): dt 0.00059 to 0.01215, 20.58× against deriveStep's 20.58× (bar within 10%),
  1.51 levels.
- Show held (new): the clock stayed at 0.0833 s while the bare run's went to 0.1833 s.
- Look Classic to galaxy (new): seedPreset laid galaxy's dyes 7 17 18 21 20 8; 126.55 levels
  from the bare run and 130.27 from Classic laid again by command (the control, which lays
  Classic's 20 1 17 0 7), 221 colours.
- Lags 0.3 to 29 ms over the pipe for all eight stamps, the new runs' included (were 0.7 to
  1.5 for four). Lane half: 14 lines ok, three new
  (a look before open is a fault, applyPreset queued and handed over once, `handoff` counted).

## Found
- **13-native-6b-6** (M, open, with 13-native-6b): run the engine's frame loop
  (`src/engine/frame/loop.ts`, `makeLoop`) in the helper in place of 6b-5's step. What the
  helper's step still skips, each a shortcut until then: the cords (the page sends settings
  already folded), the magnet and the hands, the bubbles, the music, the dish's turning, the
  rings, evolve, the back layer, the phrase and the pace (`paceMul` stays at neutral); a look
  lands as a fresh dish with no phase or glide.

## Notes
- **13-native-6b**: the Metal reading of the new lines waits on the MacBook Pro
  (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- **13-native-6b-1**: the lab's fixed dt 0.004 against the app's Classic 0.00059 means
  6a's and 6b-1's helper ran Classic about seven times as fast as the app; their numbers
  read a faster plate than the one the owner sees.
