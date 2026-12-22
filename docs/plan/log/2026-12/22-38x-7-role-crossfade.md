# 38x-7: cross a hand of the same role as one cord and lay timbre Bottle back at 1

Ships: 38x-7

Two looks with different Color routes (e.g. `comet`'s `treble` and `jellyfish-bloom`'s `timbre`) used to cross as two separate Bottle cords during a Go, fading one out and the other in; `musicCords.ts` held `timbre` at depth `0.6` (4 of 5 bottles) only to stay under `npm run desk`'s `0.03` depth-per-tick bar.

What changed:
- `src/types.ts`: added optional transient `SceneMapping.readingFade` (`{ from, to, k }`, matching `AudioMappings.rotationFade` from `28j-5`), absent at both ends of a fade.
- `src/lib/lookFade.ts`: `crossfadePatches` now includes `role` and `liquid` in its exact-aim `id` (fixing a pre-existing bug where `turing-print`'s `reagent` `dose` on `kickHit` stole `acid-trip`'s `bloom` on `kickHit`), and runs a second pass that pairs unmatched hand cords sharing `role`, `setting`, `layer`, `area`, `mode` and `liquid` as one cord whose `depth` walks linearly and whose reading travels in `readingFade` (switching `wander` at `k >= 0.5`).
- `src/lib/areaCords.ts`: keyed `role` cords by `role|setting|area|liquid` so a cord keeps the same `CordState` (gate, envelope, held bottle, phase, paddle angle, `BandRange`) across a route change; added reused `fadeFrom`/`fadeTo` descriptors populated in `keysFor` and blended `(rf ?? 0) * (1 - fadeK) + (rt ?? 0) * fadeK` in `step` with zero per-step allocations (`eargc` stays `32/32`).
- `src/lib/musicCords.ts`: laid `timbre`'s Bottle cord back at depth `1` (reaches 5 of 5 bottles); non-`timbre` roaming Bottle cords stay at `0.6` (`reading × π`, 3 of 5).
- `src/lib/sanitizeSettings.ts`: strips transient `readingFade` so it is never persisted or accepted from outside.

Check move owed (not edited here): `scripts/desk.mjs:385` and `:451` key by `source|feature|setting|layer` without recognizing `readingFade`, and hold a 1-second smoothstep (`1.5/30 = 0.0499` per tick) to `0.03` per tick even for a `no-bottle → timbre (depth 1)` pair (`classic → cyberpunk`). Filed in `docs/plan/needs/38x-7-desk-role-crossfade.md`.

## Notes
- **38x-7**: `desk.mjs` fails line 451 after this change (`58/59`); `musiccords` `14 passed, 0 failed`, `areacords --node` `22/22`, `sanitize` `14/14`, `deskmemo` `38/38`, `eargc` `32/32`, `rowfade` `60/60`. Non-bottle role-aware pairs > 0.03 across all 2,450 pairs dropped to `0`; all 264 remaining > 0.03 pairs are `no-bottle ↔ timbre (depth 1)` at `0.0499/tick`.
