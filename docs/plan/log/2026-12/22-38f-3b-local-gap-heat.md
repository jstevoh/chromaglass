# 38f-3b: sandwich heat capacity at the local gap and air share

Ships: 38f-3b

Bound `squeeze.read` (`@binding(4)`) and the air field (`@binding(5)`, blank when no bubbles are live) to `decay` and `decayBodies` in `src/gpu/wgsl/fluid/dye.ts` and `src/gpu/fluid.ts`. Because `heatSlots` pre-divides `S.heatAir`, `S.lampHeat`, and `S.heatRad` by the sandwich heat capacity at the cover's mean gap (`S.cover * GAP_METRES`), the decay kernel computes `cMean / cLocal` with `hWater = hGap * (1 - air)` (where `air` is `airTex.r * clamp(A.a.y, 0, 1)`, read only when `A.a.y > 0`, and `A.a.y` carries `bubbleClear` when `this.air?.any` is true) and scales all three heat terms onto the cell's own sandwich heat capacity. `SIM_STRUCT` and `heatSlots`'s signature are unchanged.

GPU measurements (`npm run heat`, `npm run bodydecay`, and `scratch/heat-local-gap.mjs`) were queued behind deploy run `51060603458` on `owner-mac` (22 min on its `tools` shard, then `open` shard 0 min) past the 15-minute wait limit and stopped per feed rules; they remain to run once the Mac is free.

## Notes
- **38f-3b**: `scripts/bodydecay.mjs:140-141` invokes `decay` and `decayBodies` directly with the old 2-read / 3-read bindings (without `sq` and `airTex`), and `scripts/heat.mjs` lines 8 and 10 still need the dye-amount-0.5, pressed-gap, alternate-cover-gap, and air-pocket assertions. Filed as `docs/plan/needs/38f-3b-heat-checks.md`.
