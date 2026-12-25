# 13-native-6a-1: the plate's surfaces by mach port, read on the show Mac
Need: mac
Mac: mbp
Item: 13-native-6a-1
Run: `mac/dawn/build.sh` (dawn.node gains `importIOSurfaceByPort`), `swift build` in mac/, then `CG_SURFACE_PORTS=1 npm run dawnplate -- --app --grid 512 --size 1024 --seconds 20`, and the same line without the word (the control)
Waits: with the word, the helper's stderr line "dawnplate: N surfaces by mach port from art.chromaglass.plate…" and the same frames a second and frame-clock line as the control (which says "by number (global)"); then one plain launch of the app with `CG_SURFACE_PORTS=1` and the plate drawn by Metal, the plate lit under the page and on a wall if one is up
Added: 2026-12-25

The road is built and off (plan log `docs/plan/log/2026-12/25-13-native-6a-1-surface-ports.md`).
What only a Mac can say: that Dawn imports a surface that came by port exactly as it imports
one found by number (same pixels, same pace), and that `bootstrap_check_in` works from the
signed app (the PR's Mac job proves it for the ad hoc packed one). A build error in
`mac/dawn/DawnIOSurface.cpp` is this PR's: the add-on builds only where Dawn is built.

When it reads the same as the control, 13-native-6a-1c makes ports the default.
