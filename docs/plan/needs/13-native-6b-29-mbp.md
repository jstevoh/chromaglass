# 13-native-6b-29: a Metal plate that cannot open gives the plate back, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-29
Run: `swift build` in mac/ and `npm run macshell` (its core lines need only Swift) and `npm run enginehelper -- --open-only` (the real `importIOSurface` on Metal: the made-up surface id must fail the same way), then under maclock launch the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`) with the Metal plate chosen and the plate under the page, as the plate-speed runs that first showed it did; and once with the helper made to fail its open on purpose (point the app at a copy of `scripts/dawnplate-host.mjs` whose `openSurfaces` throws on its first call).
Waits: the build compiles `DawnPlate.swift`; on the forced failure the stage leaves "Starting the graphics" within a few seconds and the page draws the plate itself with "The Metal plate stopped…" on top, the report's errors hold "the helper could not open the plate: …" and its ending status is -29, the helper's `node` process is gone after the take-back, show.json's `plateByMetal` carries `refusedBy` for that build, and the next launch of the same build plays the page's plate from the start. With the Design desk's Preview open on a forced failure of the second helper: the Preview's note, the wall still playing, and a new helper at the next open of the Preview.
Added: 2026-12-24

The cloud ran the helper's half for real (software Vulkan: the cloud's Dawn has no
`importIOSurface` at all, so its open fails in the same function the laptop's did) and the
core's rule through the probe; it read the plate's half from its source and cannot compile
AppKit. The reports that showed the fault are on the MacBook Pro under
`~/cg-scratch/plate-speed/run1/` (`under-waiting-1.json`, `-2.json`): a run of the same launch
that hits the missing surface again should now end with the page's plate up, which is the
reading that matters for the show.
