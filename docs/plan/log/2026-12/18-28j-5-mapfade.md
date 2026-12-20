# 28j-5: crossfade audioMappings.rotation across a look fade

Ships: 28j-5

Three of the four `audioMappings` routes (`velocity`, `density`, `color`) already moved into
`sceneMappings` cords in 38v-1 (`src/lib/musicCords.ts`), so `crossfadePatches` (`28j-1`,
`src/lib/lookFade.ts`) already crossfades their depths across every look pair (`npm run desk`
holds every patch's one-tick depth step across all 2256 pairs of the 48 presets to at most
`0.030`, measured `0.02996` on `classic → comet`, and `npm run musiccords` passes `14/14`).

The remaining route, `audioMappings.rotation`, is still read directly by the frame loop in
`src/engine/frame/house.ts`, and `blendLooks` (`src/lib/lookFade.ts`) still switched
`audioMappings` wholesale at the midpoint `k >= 0.5`. Whenever two looks differed on `rotation`
(such as a `luckyLook` roll or a user preset using Plate Spin's `Driven by`), switching at the
midpoint changed the rotation route's weight by `1.000` in one tick (`rotationMod` by `0.07000`,
and `musicSpeed` by up to `1.841 rad/s` at full `spinAudioDepth`).

`AudioMappings` (`src/types.ts`) now carries an optional transient `rotationFade?: { from, to, k }`
during `(0, 1)` of a fade (`crossfadeAudioMappings` in `src/lib/lookFade.ts`), absent at both ends
(`k <= 0`, `k >= 1`) and stripped by `sanitizeSettings` (`src/lib/sanitizeSettings.ts`).
`src/engine/frame/house.ts` blends the departing weight `1 - k` and arriving weight `k` across
`(0, 1)`, bringing the one-tick `rotationMod` step on a one-second Go from `0.07000` down to
`0.00349` (route weight step `1.000 → 0.050`).

## Found

none

## Notes

- **28j-5**: `npm run desk` (`48/48 checks passed`), `npm run soundcords` (`all lines pass`),
  `npm run musiccords` (`14 passed, 0 failed`), `npm run turntable` (`all passed`), `npm run
  sanitize` (`14/14 checks passed`), `npm run panel` (`275/275 checks passed`), `npm run panelkinds`
  (`21/21 panel-kind checks passed`), `npm run lint`, and `npm run sizes` all pass. A check line
  for `audioMappings.rotation` crossfading in `scripts/desk.mjs` is queued in
  `docs/plan/needs/28j-5-audio-mappings-desk-check.md`.
