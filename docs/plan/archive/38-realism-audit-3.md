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
- **38q-1d** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-38q-1d-glare-edge.md`). (S, open): the glare folds back at the frame's edge. The pyramid's blur holds the edge's
  pixel for every tap past it, so light that should leave the picture is laid down again near the border:
  the veil reads 1.4 to 2.0 times the law past 0.5 of the height from a lamp in the middle. Let the taps
  past the edge read nothing, or draw the camera's picture a little larger than the frame, and widen the
  check's range from 0.4 to the corner.

- **38r-2c** — **Shipped** 2026-12-26, #2526 (`docs/plan/log/2026-12/26-38r-2c-dropslist.md`). (S, open): the app's Drops mode still draws its drops from the 1024 × 512 picture
  (`rasterDrops`, `beadArgs.wide`), so `beadEdge()` is a texel there and a ball drop under the real
  gap still reads its dome over 2.5 texels. droplens's lens lines read the list (the rings' path);
  its `drops` pair line is the only one on the picture. Draw the drops from a list too, or read
  the picture's gradient analytically.
  Measured by `npm run dropslist -- --owed=band,round,cake` (red for the fault, lab, no Mac): the
  projected ball's dark ring is found on 12 to 21 of 96 rays in Drops and on all 96 as a ring. The
  list already crosses to the GPU for drops (`BeadMask.list`), but the plate binds it for rings only
  (`BeadMask.rings` is null when wide), so a change to `beadShape.ts` alone does nothing. The walls,
  the carried drops and the merge's oval (`cuts`, `inn`, `q.z`) must stay: the rings' reading loses all three.
  - 2026-12-26, #2526: the MacBook Pro's frame cost, before and after, is asked for in `docs/plan/needs/38r-2c-frame-cost.md`.
  - 2026-12-26, #2467: reproduced, check written, `npm run dropslist -- --owed=band,round,cake`. The first try at a   fix changed the shader alone and nothing moved: the plate is not handed the list for drops.   The partial fix above passes, so a pressed drop's own ring is not measured; whoever builds it   should draw those from the list too.

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

- **38x-1. The kick's bubbles ride Sound Drive outside a cord** — **Shipped** 2026-12-25, #2508 (`docs/plan/log/2026-12/25-38x-1.md`). (S; Medium). The music's
  air (`musicBubblesRef` in LiquidVisualizer.tsx, "Audio Impact 0 drops no bubbles") still
  reads the kick and Sound Drive itself and lets a bubble go. Make it a hand (Blow, or an
  Air act on `AREA_TARGETS`) on a kick cord riding Sound Drive, laid on every look as the
  bloom is. Pass: `npm run musichands -- --owed=spin,press`: with the cord pulled a loud
  band releases none, half its depth blows less, moved to the snare it blows on the snare;
  `kickbubbles` stays green with it in.
  - 2026-12-25, #2361: four looks write their bloom cord by hand (`presetsOwner.ts` three times, `presetsSoap.ts` once),   so a cord laid only by `musicCordsFor` reaches 64 of the 68. A hit can only be read in `stepMusic`, which   has the patch bay, so the air is read there and handed to `stepDish`.
  - 2026-12-25, #2361: `npm run toolrate` reads two lines of `stepDish.ts` and `stepMusic.ts` as text, and moving the air   moves them.
  - 2026-12-25, #2508: `scripts/areacords.mjs:376` pins the exact `AREA_TARGETS` key list and was updated to include `areaAir`; `scripts/checks.json:431` drops `air` from `--owed`.
  - 2026-12-25, #2508: `scripts/toolrate.mjs:311`'s two exact source lines in `stepDish.ts` and `stepMusic.ts` were kept verbatim (`33/33 checks passed`).
  - 2026-12-25, #2508: `scripts/phonePatches.mjs` now asks for 19 rows on Bass Drop and 9 on Classic and counts `areaAir` among the hands with a Size (`npm run phone` 486/486).
  - 2026-12-25, #2508: merging `origin/main` at `4b00a6c36` (`#2414`, 59-57k) met a second `PRESET_VERSION 7`: main's palm stroke keeps 7 and the air cord moves to 8, so a look saved at 7 by a build with the palm fix but no air cord still gains the air cord when opened. Merging main again on 12-26 met version 8 taken by the Bubble Glow and Bubble Tint defaults, so the air cord is 9: a look saved at 8 by a build without the cord would otherwise have opened with no kick bubbles.
  - 2026-12-25, #2508: `scripts/eargc.mjs:720` adds `musicAirRef` to the mock refs (fixing `TypeError: Cannot read properties of undefined (reading 'current')`), and `:780` updates Poster's hand/gate count from `9`/`3` to `10`/`4` (`363 B` a step against `700 B`, 0 collections).
  - 2026-12-25, #2508: `npm run kickbubbles` needs the Mac (a cloud plate hears 1 to 3 kicks a window) and has not been read since `airDrive`; main's Mac run after the merge is its reading.
  - 2026-12-25, #2467: four looks write their bloom cord by hand (`presetsOwner.ts` three times, `presetsSoap.ts` once),   so a cord laid only by `musicCordsFor` reaches 64 of the 68. A hit can only be read in `stepMusic`, which   has the patch bay, so the air is read there and handed to `stepDish`.
  - 2026-12-25, #2467: `npm run toolrate` reads two lines of `stepDish.ts` and `stepMusic.ts` as text, and moving the air   moves them.
  - 2026-12-26, #2467: `npm run musichands` counts a kick's bubbles on a stand-in field that had no glass: no   gap, so the new law found room for none and the count read 0. The stand-in now carries a real   field's grid, gap and dish. No bar moved; 240 bubbles of 800 kicks at Bubbles 0.6 and 32 of 250 at   Sound Drive 0.2, the same as main to the bubble.
  - 2026-12-26, #2497: its bubble hand touches the same lists, so the later of the two to merge resolves them.
- **38x-2. The plate spin's Driven by reads the sound outside a cord** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38x-2-spin-cord.md`). (S; Medium).
  `audioMappings.rotation` (Plate Spin's "Driven by", LiquidVisualizer.tsx
  `mappedFeature`) turns the motor on a sound reading with no patch to show. Make it a cord
  on the motor's speed, the select rewiring it as What the sound moves now does.
  Pass: `npm run musichands -- --owed=air,press`: with the cord pulled the motor keeps its own
  speed, half its depth turns it by half the band's share, and the select rewires it.
  - 2026-12-25, #2361: scale only the speed by the cord's depth and take the band's direction whole; scaling both turns   the plate the wrong way at half depth. Halfway through a Go the cord carries `readingFade`.
  - 2026-12-25, #2467: updated the three stale pins in the same PR so `Measure · logic` passes: removed `spin` from `--owed` in `scripts/checks.json:431` (as its `why` notes, `spin` now passes all 7 lines), updated `scripts/desk.mjs:579-580` to match `spinCord.readingFade` (`fromSrc === 'sound' && fromFeat !== 'none'`, `toSrc === 'sound' && toFeat !== 'none'`), and updated `scripts/turntable.mjs:467` to anchor on `if (currentAudioData && currentSettings.sceneMappings)`. Each rewritten check fails on the old `origin/main` `house.ts` / `musicCords.ts`.
  - 2026-12-25, #2467: scale only the speed by the cord's depth and take the band's direction whole; scaling both turns   the plate the wrong way at half depth. Halfway through a Go the cord carries `readingFade`.
  - 2026-12-26, #2467: Not run here: `rotationfade` and `spin` need a presenting GPU. Their new lines drive the spin cord and read it back.
- **38x-3. One press a plate** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38x-3.md`). (S; Low). `pressBass` holds one palm per plate, so of
  several Press cords the deepest wins (`AreaHands.pressAt`). A look with two bass areas
  cannot press both; give the solver a short list of presses.
  Pass: `npm run musichands -- --owed=air,spin`: two cords in two places each push the glass as
  deep as they do alone, and letting go gives the gap back in both.
  - 2026-12-24, #2100: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-24, #2332: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-25, #2361: `AreaHands` already keeps every spot and hands on only the deepest; the solver's `pressBass`   holds one palm. Hand the bowl to both `follow` and `letGo`: without it on `letGo` the gap is never given   back, which the trial build itself got wrong and the check caught.
  - 2026-12-24, #2467: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-25, #2467: no new control was added, so no phone UI change is owed. `scripts/lookstills-entry.ts` still reads the single `areaHands.pressAt` (unchanged because `scripts/viewers.mjs` pins its `fluid.pressBass` call pattern). `maclock` was held by `ipad app archive` past the 15-minute wait limit while running `PW_WEBGPU=1 npm run areacords`, so the full lab/browser checks (`areacords` lab half, `heldpress -- --owed=rim`, `kickpump`, `onepress -- --owed=dent,ring`, `presskit`, `phone`, `musicforce`, `viewers`, and `quick` browser/lab checks) could not run in that session and are listed under `Left:` on the PR.
  - 2026-12-25, #2467: `AreaHands` already keeps every spot and hands on only the deepest; the solver's `pressBass`   holds one palm. Hand the bowl to both `follow` and `letGo`: without it on `letGo` the gap is never given   back, which the trial build itself got wrong and the check caught.
  - 2026-12-26, #2467: The lab line in `areacords` passed on the branch as it was (39/39, software WebGPU) and is unchanged by the carry.
