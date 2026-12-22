# 38x-7: desk.mjs patch crossfade check needs role/readingFade awareness and 1s depth-1 bar
Need: check
Item: 38x-7
Waits: enabling `lookFade.ts`'s same-role `readingFade` pass and laying `timbre`'s Bottle cord back at `1` in `musicCords.ts` (both held back on PR #1902 so `npm run desk` stays green)
Added: 2026-12-22

Once `scripts/desk.mjs` moves, the follow-up turns on the second pass in `src/lib/lookFade.ts` and sets `timbre`'s Bottle cord back to `1` in `src/lib/musicCords.ts` (the `SceneMapping.readingFade` type, `AreaHands` blending and role keying, `sanitizePatch` stripping, and `role`/`liquid` exact-aim `id` fix are already landed on PR #1902):
1. `scripts/desk.mjs:385` defines `patchId = (m) => \`${m.source ?? 'room'}|${m.feature}|${m.setting}|${m.layer ?? 'all'}\``, which ignores `role` and `readingFade`. A `comet → cyberpunk` Go crossing `treble` (`0.6`) and `timbre` (`1`) as one `role: 'bottle'` cord moves depth `0.0200/tick`, but `desk.mjs` sees `sound|timbre|areaHue|all` jump `1.000` at `t = 1`.
2. `scripts/desk.mjs:451` holds every patch to `0.03` per tick on a 1-second smoothstep (`N = 30`, steepest tick `1.5/30 = 0.0499`). The 22 looks with `color: 'none'` have no departing Bottle cord to pair with a `timbre` look at depth `1` (6 looks), so those 264 ordered pairs move `0.0499/tick` (matching `rotationFade`'s `W_BAR = 1.5 / N` bar at `scripts/desk.mjs:559`).
3. Add a check line asserting that same-role cords cross as one cord with `readingFade` present inside `(0, 1)` and absent at both ends, that `AreaHands` blends `from` (`1 - k`) and `to` (`k`) into one act keeping the same `CordState`, that `timbre` reaches 5/5 bottles, and that `sanitizePatch` drops `readingFade`.
