# Archive: 38. Realism audit: what still imitates, after §18 (continued)

The closed items of [`docs/plan/38-realism-audit-3.md`](../38-realism-audit-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Smaller, each worth doing when its area is open

- **38q-1c, check owed.** — **Shipped** 2026-12-25, #2326 (`docs/plan/log/2026-12/25-52-9d-axial-colour.md`). The `lenstypes` check for `38q-1b` glare shape and the two `38q-1` skeptic holes. Extend `scripts/lenstypes.mjs` (Claude Code check ownership) to hold: (1) a single
  bright pixel's halo follows the ISO 9358 power law (`GLARE_POWER = 2.25`, `GLARE_CORE_R =
  0.006`) out toward the corner with no gaps between taps (`min/max` around circles); (2) a
  white square on black via a relief or dye (not a slide, since the lab's film key passes
  nothing under `0.18`) distinguishing linear-light summation from display-value summation; and
  (3) directional / four-side symmetry so a one-sided kernel fails.
  - 2026-12-25, #2332: not built here; the glare-shape lines for `lenstypes` are still owed.
  - 2026-12-25, #2326: the item's white square laid with dye or relief is a slide of grey and white squares read   against each other, with the film key's floor kept under both, which tells the two sums apart as well.
- **38q-1d** — **Shipped** 2026-12-26, #2387 (`docs/plan/log/2026-12/26-38q-1d-glare-edge.md`). (S, open): the glare folds back at the frame's edge. The pyramid's blur holds the edge's
  pixel for every tap past it, so light that should leave the picture is laid down again near the border:
  the veil reads 1.4 to 2.0 times the law past 0.5 of the height from a lamp in the middle. Let the taps
  past the edge read nothing, or draw the camera's picture a little larger than the frame, and widen the
  check's range from 0.4 to the corner.

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

- **38x-2. The plate spin's Driven by reads the sound outside a cord** — **Shipped** 2026-12-25 (`docs/plan/log/2026-12/25-38x-2-spin-cord.md`). (S; Medium).
  `audioMappings.rotation` (Plate Spin's "Driven by", LiquidVisualizer.tsx
  `mappedFeature`) turns the motor on a sound reading with no patch to show. Make it a cord
  on the motor's speed, the select rewiring it as What the sound moves now does.
  Pass: `npm run musichands -- --owed=air,press`: with the cord pulled the motor keeps its own
  speed, half its depth turns it by half the band's share, and the select rewires it.
  - 2026-12-25, #2361: scale only the speed by the cord's depth and take the band's direction whole; scaling both turns   the plate the wrong way at half depth. Halfway through a Go the cord carries `readingFade`.
  - 2026-12-25: updated the three stale pins in the same PR so `Measure · logic` passes: removed `spin` from `--owed` in `scripts/checks.json:431` (as its `why` notes, `spin` now passes all 7 lines), updated `scripts/desk.mjs:579-580` to match `spinCord.readingFade` (`fromSrc === 'sound' && fromFeat !== 'none'`, `toSrc === 'sound' && toFeat !== 'none'`), and updated `scripts/turntable.mjs:467` to anchor on `if (currentAudioData && currentSettings.sceneMappings)`. Each rewritten check fails on the old `origin/main` `house.ts` / `musicCords.ts`.
  - 2026-12-26: Not run here: `rotationfade` and `spin` need a presenting GPU. Their new lines drive the spin cord and read it back.
- **38x-3. One press a plate** — **Shipped** 2026-12-25 (`docs/plan/log/2026-12/25-38x-3.md`). (S; Low). `pressBass` holds one palm per plate, so of
  several Press cords the deepest wins (`AreaHands.pressAt`). A look with two bass areas
  cannot press both; give the solver a short list of presses.
  Pass: `npm run musichands -- --owed=air,spin`: two cords in two places each push the glass as
  deep as they do alone, and letting go gives the gap back in both.
  - 2026-12-24, #2100: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-24, #2332: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-25, #2361: `AreaHands` already keeps every spot and hands on only the deepest; the solver's `pressBass`   holds one palm. Hand the bowl to both `follow` and `letGo`: without it on `letGo` the gap is never given   back, which the trial build itself got wrong and the check caught.
  - 2026-12-25: no new control was added, so no phone UI change is owed. `scripts/lookstills-entry.ts` still reads the single `areaHands.pressAt` (unchanged because `scripts/viewers.mjs` pins its `fluid.pressBass` call pattern). `maclock` was held by `ipad app archive` past the 15-minute wait limit while running `PW_WEBGPU=1 npm run areacords`, so the full lab/browser checks (`areacords` lab half, `heldpress -- --owed=rim`, `kickpump`, `onepress -- --owed=dent,ring`, `presskit`, `phone`, `musicforce`, `viewers`, and `quick` browser/lab checks) could not run in that session and are listed under `Left:` on the PR.
  - 2026-12-26: The lab line in `areacords` passed on the branch as it was (39/39, software WebGPU) and is unchanged by the carry.
