# 19ak-30e: the effects a look turns on are built before they are drawn

Ships: 19ak-30e

The Mac's `npm run startup` read 17 pipelines built on a frame across the 32 looks on
2027-01-01 (run 53175078089), where it read 1 on 2026-12-29. A pipeline built on a frame
is a frame that waits for a shader to compile: the picture stops. All 17 are found, in
three causes, and a fourth of the same kind that merged the day after.

- **Living Matter (9) and the optics (6).** Each pass compiled every one of its shaders in
  its constructor, and the post chain makes each on the first frame a look wants it, so
  that frame waited for nine or six compiles. Every other pass says what it draws with in
  a `static prepare` that the show builds ahead; these had none. They have one now
  (`WebGPULivingMatterPass.prepare`, `WebGPUOpticsPass.prepare`, both in
  `WebGPUPostChain.prepare`), reading the same list their constructor reads. `Opening`
  gains `living` and `optics`: a look that opens on one waits for it and for the finish
  onto the canvas, every other look builds them behind the show.
- **The oil's wall across the gap (1).** `oilMeniscus` (the Meniscus dial, ten looks) was
  on no prepare list. It is on the solver's now, waited for when the look opens with the
  dial up and oil laid (`Opening.oilMeniscus`), behind the show otherwise.
- **The bead rings (1, in Classic's opening).** A frame is drawn before the first step.
  The bead field is told whether it is rings or drops only in its step, so that frame
  packed a mask of rings and compiled the rings' kernel, which a look of drops builds
  behind the show. The frame now tells the field first (`src/engine/frame/present.ts`).
- **The poured picture (3, PR 2716, merged 2027-01-02).** The same constructor pattern,
  on the frame a Logo Reveal or an HD pour begins. `WebGPUPourMapPass.prepare`, always
  behind the show: nothing opens on a pour.

Measured in the cloud (software WebGPU):

- `npm run fxprep`, new (the lab, half a minute): `0 built on a frame; 18 listed and built
  ahead`, 7 of 7. With the three lines out of `WebGPUPostChain.prepare`: `18 built on a frame`,
  three lines red. With the `oilMeniscus` line out of the solver's list: `1 built on a frame`.
  With the two new fields out of the plate's `chain`: the display is waited for onto the
  canvas (`plate/display rgba8unorm`) for a look that has the chain, 6 of 7.
- `PW_WEBGPU=1 node scripts/openingtime.mjs --bar --runs 1`, new second line "Classic's
  opening builds no pipeline on a frame": main `1 built on a frame: plate/beadRings`,
  here `0 built on a frame in 1 opening`. Its first line is red on main and here
  (19ak-30f below): main 57 asked (1 holding a frame), here 56 (0 holding a frame).

Not measured: the Mac's `npm run startup` with this in (docs/plan/needs/19ak-30e-startup-mac.md).
The whole app cannot hold a software device past its first step, so the cloud cannot read
a look change.

## Found
- **19ak-30e** (S): no pipeline of Living Matter, the optics, the poured picture, the
  oil's wall or the bead rings is built on a frame. Each is on a prepare list the show
  builds ahead; `npm run fxprep` and the second line of `openingtime --bar` hold it in the
  cloud, `startup` on the Mac.
- **19ak-30f** (S, open): Classic's opening asks for 56 pipelines against the owner's 52
  (`OPENING_MOST`, never raised). It was 52 of 52 at 6ba7b6b8 (2026-12-25). By name, added
  since: `plate/beadDrops`, `plate/beadFinish`, `plate/beadHoles` for `plate/beadRings`
  (beads became drops by default, PR 2614: net +2), `plate/filmRing` (PR 2550: +1),
  `fluid/upsampleDelta:r32float` (+1, its merge not found). Each belongs behind the show
  or fused (53-12d-4j), not in a higher number. The check is in `Main checks`' browser4.
- **19ak-30g** (S, open): `src/gpu/fluid.ts` is 23 bytes under the 100 KB ceiling of
  `npm run sizes`. The next line added to it fails the build: split it first, as a pure move.
- **19ak-30h** (S, open): the lens cartridge pass (`src/gpu/cartridgePass.ts`) is made by
  the chain the same way and has no `prepare`. It is in Antigravity's brief on the
  review's fixes; `npm run fxprep` is where its line goes.
- **19ak-30i** (S, open): nothing in the cloud reads a look change for a pipeline built
  on a frame; only the Mac's `startup` does, and only on `main`. A pass written with no
  `prepare` is green in a PR's `Measure`. A node check that reads `src/gpu/*.ts` for a
  `computePipeline(` or `renderPipeline(` call in a constructor whose file exports no
  `prepare` would say so before the merge.

## Notes
- **19ak-30**: `startup`'s "no pipeline built on a frame" named all 17 on the Mac; it is
  the only check that did, and it runs on `main` only.
