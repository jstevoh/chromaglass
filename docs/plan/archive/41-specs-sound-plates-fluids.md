# Archive: 41. Specs for the thin items, part 2: sound and beat, many plates, the fluids

The closed items of [`docs/plan/41-specs-sound-plates-fluids.md`](../41-specs-sound-plates-fluids.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## The fluids (physics at the core: each a Claude brief, then a build)

- ~~**9j · Spikes that follow the music**~~ (C, S; **shipped** via `9af`: `magnet-garden` & `ferro-paint` `kickHit -> magnetStrength` cords, `magnetFor` no longer pulses outside cords). A real ferrofluid speaker's spikes jump on the kick; the spikes answer the magnet's field now, so the magnet's kick cord drives their height. **Check:** *owed* (mean spike height vs kick envelope correlation ≥ 0.7, Audio Impact 0 range < 2%; `npm run spikes` 7/7, `soundcords` all pass). **Phone:** the cord is a patch on the Sound sheet already.
