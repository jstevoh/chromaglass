# 38x-7: prepare readingFade blending, role CordState keying, and exact-aim id fix

Ships: none

Two looks with different Color routes (e.g. `comet`'s `treble` and `jellyfish-bloom`'s `timbre`) cross as two separate Bottle cords during a Go, and `musicCords.ts` holds `timbre` at depth `0.6` (4 of 5 bottles) to stay under `npm run desk`'s `0.03` depth-per-tick bar.

Landed in this PR (keeps `npm run desk` green without editing `scripts/desk.mjs`):
- `src/types.ts`: added optional transient `SceneMapping.readingFade` (`{ from, to, k }`, matching `AudioMappings.rotationFade` from `28j-5`), absent at both ends of a fade.
- `src/lib/lookFade.ts`: `crossfadePatches` now includes `role` and `liquid` in its exact-aim `id` (fixing a pre-existing bug where `turing-print`'s `reagent` `dose` on `kickHit` stole `acid-trip`'s `bloom` on `kickHit`).
- `src/lib/areaCords.ts`: keyed `role` cords by `role|setting|area|liquid` so a cord keeps the same `CordState` (gate, envelope, held bottle, phase, paddle angle, `BandRange`) across a route change; added `N_FADE_K` (`CORD_NUMS` `11 → 12`) and reused `fadeFrom`/`fadeTo` descriptors populated in `keysFor` and blended `(rf ?? 0) * (1 - fadeK) + (rt ?? 0) * fadeK` in `step` with zero per-step allocations.
- `src/lib/sanitizeSettings.ts`: strips transient `readingFade` so it is never persisted or accepted from outside.

Held until `scripts/desk.mjs:385` and `:451` move (`docs/plan/needs/38x-7-desk-role-crossfade.md`):
- `src/lib/lookFade.ts`: the second pass that pairs unmatched same-role hand cords as one cord carrying `readingFade` (switching `wander` at `k >= 0.5`).
- `src/lib/musicCords.ts`: raising `timbre`'s Bottle cord back to depth `1` (5 of 5 bottles).

## Notes
- **38x-7**: `readingFade` blending, `CordState` role keying, `sanitizePatch` stripping, and the `role`/`liquid` exact-aim `id` fix are in place with `npm run desk` green. Enabling the same-role pass in `lookFade.ts` and `timbre` depth `1` in `musicCords.ts` awaits `docs/plan/needs/38x-7-desk-role-crossfade.md`.
