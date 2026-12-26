# 13-native-6b-29: a Metal plate that cannot open gives the plate back, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-29
Run: `swift build` in mac/ and `npm run macshell` (its core lines need only Swift) and `npm run enginehelper -- --open-only` (the real `importIOSurface` on Metal: the made-up surface id must fail the same way), then under maclock launch the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`) with the Metal plate chosen and the plate under the page, as the plate-speed runs that first showed it did; and once with the helper made to fail its open on purpose (point the app at a copy of `scripts/dawnplate-host.mjs` whose `openSurfaces` throws on its first call).
Waits: the build compiles `DawnPlate.swift`; on the forced failure the stage leaves "Starting the graphics" within a few seconds and the page draws the plate itself, the desk's strip names "Metal plate" under Lost and a linked phone says "The Metal plate could not open…" (over the picture only if the page had to reload), the report's errors hold "the helper could not open the plate: …" and its ending status is -29, the helper's `node` process is gone after the take-back, show.json's `plateByMetal` carries `refusedBy` for that build, and the next launch of the same build plays the page's plate from the start. The wall recovers too, not only the page's plate: with a projector window open (a second screen, or the wall as a window) in each of its two kinds, the web view's and `CG_METAL_PROJECTOR=1`'s, the wall's paints a second after the take-back are within a tenth of the same launch with `CG_METAL_PLATE=0`, and a capture of the wall is lit. With the Design desk's Preview open on a forced failure of the second helper: the Preview's note, the wall still playing, and a new helper at the next open of the Preview.
Added: 2026-12-24

The cloud ran the helper's half for real (software Vulkan: the cloud's Dawn has no
`importIOSurface` at all, so its open fails in the same function the laptop's did) and the
core's rule through the probe; it read the plate's half from its source and cannot compile
AppKit. The reports that showed the fault are on the MacBook Pro under
`~/cg-scratch/plate-speed/run1/` (`under-waiting-1.json`, `-2.json`): a run of the same launch
that hits the missing surface again should now end with the page's plate up, which is the
reading that matters for the show.

The before, read 2026-12-24 by the projector reading's dry run at `c58f94e` with default
settings (`~/cg-scratch/projector-reading/runs/20261224-184150-dry/arm-A/summary.json` on the
laptop): the helper's open failed with "importIOSurface: no IOSurface 163", the app printed
nothing, the helper idled at 0% of a core, the plate drew 0 frames and the wall painted 0
times, black on both, and nothing was handed back in 110 s. The same launch with
`CG_METAL_PLATE=0` drew 62.5 frames a second and its wall painted 62.6 times a second (arm B),
which is what a default launch should now reach by itself a few seconds in. So the first
reading is that same default launch, no forced failure needed while 29c stands: arm A again,
with this change in the build.

Why the wall should follow, read from the source and not yet seen: both kinds of wall take
their picture from the page's own present step (`src/engine/frame/present.ts` hands each drawn
canvas to `__chromaglassMirror`), which does not run while the helper draws the plate and runs
again once the page has mounted its plate back. Nothing in the app feeds the wall from the
helper's surfaces (13-native-1h), so a wall beside a helper's plate that *did* open is black
too; that is 1h's, not this reading's.
