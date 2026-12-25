# 13-native-6b-27d: a second open before the first `ready`, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-27d
Run: `swift build` in mac/ and `npm run macshell` whole (the cloud ran only its core lines), then under maclock launch the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`) with `--dawn-plate <out> --under-page --sdr`, twice: once plain, and once with the page made to open the plate a second time before the helper's first `ready` (reload the page, or change something that mounts its plate again, within the helper's first second; the take's lines show whether two `open`s went out before a `ready`).
Waits: the build compiles `DawnPlate.swift`; the plain launch reads as it did before (ready, about 118 frames a second at 1326 x 684, no errors in the report); on the double open the report holds no "no IOSurface" line and no failed resize, the plate is fitted to its box after the second `ready` (one resize, the report's size is the box's), frames are asked only after the second `ready`, and the picture is lit.
Added: 2026-12-25

The cloud ran the core's rule through the probe and read the app's guard from its source; it
cannot compile AppKit or run the helper on Metal. Both harms of the old guard were found by
reading, so the reading that matters is the double open: before this change it should show resize
errors (the second open already sent) or a plate never fitted to its box (the second open still
kept back for the canvas's box); after it, neither. If a second open before the first `ready`
cannot be made to happen on a real launch, say so here: then the fault was only ever a reading of
the code, and the item's size was right.
