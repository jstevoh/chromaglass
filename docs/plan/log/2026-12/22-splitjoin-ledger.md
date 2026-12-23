# 12-tv-loops-5u-d: splitJoin does not lose blue; dyeprobe's ledger compared pre-carry dye to an overwritten oilDye buffer

Ships: none

`gapd splitJoin#1` reading -400 to -3,200 blue a step in the 5u-c Air ledger
(`docs/plan/log/2026-12/19-air-readings-night.md`) is a ledger tracking bug in
`scripts/dyeprobe.mjs`, not a blue loss in `splitJoin`:

- `splitJoin` (`src/gpu/wgsl/fluid/split.ts:404-413`) only writes
  `textureLoad(water, p, 0) + textureLoad(oil, p, 0)`. Both inputs come from `carried`,
  which floors at `0.0`, so `dst >= oil` (exact in `rgba32float` and monotonic under IEEE
  rounding in `rgba16float`). It cannot open a gap or lose blue.
- `gapd` is `gap_after - gap_before`, where `gap = sum(max(max(oil, 0) - max(dye, 0), 0)) >= 0`,
  so a negative `gapd` means the gap shrank, not that blue was lost.
- In `src/gpu/fluid/passes.ts:1213-1233`, `carrySubsteps` with `name === 'bodyAdvectSplit'`
  dispatches `bodyAdvectSplitSub` and `bodyAdvectSplitOnSub` directly (not through `run`/`runTo`),
  swaps `oilDye`, and overwrites both `oilDye` buffers on `half = 1` / `half = 2` of each pair
  before calling `this.run(pass, 'splitJoin', field.write, [on.read, also!.read], args)`.
- `scripts/dyeprobe.mjs` never updated `latest.od` across `carrySubsteps`, so at `splitJoin`:
  - `was` measured `gap(pre_carry_dye, overwritten_substep_2k+1_oil)` (+400 to +3,200 wherever oil
    moved during the carry);
  - `now` measured `gap(post_carry_dye, overwritten_substep_2k+1_oil)` (small leftover from the
    final substep);
  - `gapd splitJoin#1 = now - was` printed -400 to -3,200, and the next pass (`airShedSplit`,
    via `run2` -> `runTo`) cleared that stale ~1 blue leftover against `gap(new_dye, new_oil) = 0`,
    which is why `airShedSplit` printed about -1.

`scripts/dyeprobe.mjs` now brackets `gp.carrySubsteps` when called with `bodyAdvectSplit` (and
`also`): it records `gap bodyAdvectSplit` before the direct dispatches run, lets `splitJoin` close
that `split` (matching `bodyWater`/`bodyJoin`), updates `latest.od = gp.oilDye.read` at
`splitJoin`, and resets `split` in `finally` if `carrySubsteps` exits early.

## Notes
- **12-tv-loops-5u-d**: Stays open pending the Air's confirmation ledger run
  (`docs/plan/needs/12-tv-loops-5u-d-ledger-air.md`). The water's blue settling at 8-10k (5u-c:
  30.4k -> 10.7k by step 2,800, then flat at 8.5-9.6k through step 28,700) is not a per-step loss
  from `splitJoin`: 5u's own log (`docs/plan/log/2026-12/17-water-spreads-own-colour.md`) had
  already fallen to 9.7k at step 5,576 and 11.9k at step 7,712 (26.1k was at step 16). Under
  `decayBodies` (5u-b), oil's pigment (~269k) no longer fades while `evaporationRate` and
  `regulatorEvap` (comparing total `meanDensity` to `targetMean`) continue to fade only the
  water's colour until it balances the resting feed's drops (`clockGlassInk.ts`, `keepFull.ts`).
