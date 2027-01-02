# 63-rev-tour: keep the random pick's memory within a small pool

Ships: 63-rev-tour

`pickLook` in `src/lib/lookPick.ts` excluded all `RECENT` (53) recently picked liquids regardless of pool size. On a pool with no more than `RECENT` distinct liquids, every look quickly became recent, the filter emptied, and the pick fell back to anything other than the look on the plate, letting a 12-look pool return to a look after 2 picks.

`pickLook` now counts the distinct liquids among the pool's playable looks (skipping macro looks and locked packs, while keeping `currentId` in the count if playable). When that count is at most `RECENT`, it only excludes the newest `floor(liquids / 2)` entries from `recent` (plus `currentId`), so the oldest entries give way first while the pick stays random and tours the pool. Pools larger than `RECENT` (the shipped 70-liquid set and the 73-look control) keep the full `RECENT` memory unchanged. Recording a pick moves that liquid to the newest end without duplicating it or shrinking the shared 53-liquid show memory.

The `tour` word is removed from the `--owed=` list in `scripts/checks.json` (line 2933). No other line in `scripts/checks.json` or `scripts/reviewfaults.mjs` changed, and no exports changed.

Measured:
- Before (`main` `56c64fcea`): `node scripts/reviewfaults.mjs` printed `17 passed, 10 failed` with `tour` at `the soonest return over 5 runs of 400 picks is 2 picks (the memory is 53 looks long)` and the control at `73 looks: soonest return 54 picks`; `npm run reviewfaults -- --owed=cmy,haze,bind,matrix,georef,order,past512,oscroot,oscrange,tour` printed `17 passed, 0 failed, 10 owed`.
- After: `node scripts/reviewfaults.mjs` printed `18 passed, 9 failed` with `tour` passing at `the soonest return over 5 runs of 400 picks is 7 picks (the memory is 53 looks long)` and the control at `73 looks: soonest return 54 picks`; `npm run reviewfaults -- --owed=cmy,haze,bind,matrix,georef,order,past512,oscroot,oscrange` printed `18 passed, 0 failed, 9 owed`.
- Edge probes: pool of 1 returns the look with `currentId: null` and `undefined` when it equals `currentId`; pool of 2 sharing one liquid returns the other look; pool of 2 distinct liquids returns `least: 2`; pool of 3 returns `least: 2`; pool of 12 returns `least: 7` across all 5 seeds (seeing all 12); pool of 53 returns `least: 27`; pool of 54 returns `least: 54`; pool of 73 returns `least: 54`; switching from a 70-look pool to a 12-look pool keeps `least: 7`; a 12-look pool plus macro and locked looks keeps `least: 7`; taking one small-pool pick mid-way through a 70-look tour keeps `least: 54` on the large pool.
- `npm run kindlooks` printed `ok  23 passed, 0 failed` before and after; `npm run panel` printed `287/287 checks passed` before and after; `npm run lint` exited 0 before and after; `npm run sizes` printed `all passed` before and after.

## Notes
- **63-rev-tour**: `min(RECENT, floor(n / 2))` literally would lower the shipped 70-liquid set's memory from 53 to 35 and fail the `RECENT + 20` (73-liquid) control (`floor(73 / 2) = 36 <= 53`), so pools larger than `RECENT` keep the full `RECENT` window and only pools with `n <= RECENT` use `floor(n / 2)`.
