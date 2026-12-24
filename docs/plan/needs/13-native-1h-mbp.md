# 13-native-1h: the projector wall fed by the Metal plate, read on the MacBook Pro and the projector
Need: mac
Mac: mbp
Item: 13-native-1h
Run: with 13-native-6b-27's fix in the tree (the helper opens on this Mac only with it), `swift build` in mac/, then under maclock `CG_DAWN_NODE=$(bash mac/dawn/build.sh | tail -1) npm run macshell` and read the `plate walls, the app:` lines. Then a plain launch on a fresh data folder with the projector plugged in: Send the show to the wall from the palette, let it run two minutes, read the app's `metalProjector.stats` (surfaces, size, presented, dropped, GPU errors) and the plate's report (`busyWaits`, frames a second), take `screencapture -x` of both screens, then change the projector's mode (System Settings, or pull and replug the cable) and read the state again.
Waits: every `plate walls, the app:` line green (fed by the plate, no tap, nothing through the frame door, the wall's surfaces within 2 px of the plate's box, at least 10 presents a second, no GPU error, lit). On the projector: the wall lit and sharp to the eye beside the web view's wall (`CG_METAL_PLATE=0`), frames presented a second and dropped for both, `busyWaits` not climbing (13-native-1h-4), highlights on an SDR projector judged against the laptop (13-native-1h-5), and after a mode change the wall still filling the screen at the new size and rate.
Added: 2026-12-24

Built and checked in the cloud (277 of 277 core lines with Swift; the four Swift files that need AppKit
only parsed there, compiled by the pull request's native job). What the cloud cannot see is all of the
picture: that the app hands the helper's surfaces to the second window, that the wall shows them at the
plate's pixels and not the old 1280 x 720 stage, and that two walls do not starve the helper of surfaces.

The size bar (within 2 px of the largest canvas box on the page times the device pixel ratio) was written
without a Mac to try it on. If the plate's surfaces are rounded another way, say what both read and fix
the bar's reading of the box, not its width.
