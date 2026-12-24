# 13-native-6b-22: the page-driven plate's rate with its own window in front, kept on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-22
Run: `swift build` in mac/, then under the job lock launch the debug app with `--dawn-plate <out.json> --from-page --seconds 20` and once more with `--plate-behind` added (page mode never quits on `--seconds`: stop each after its second report)
Waits: nobody is held: this keeps a fix. The first run's `framesPerSecond` 100 or more on a `refreshHz` near 120, its plate window `level 3` and `occluded false` in `windows`; the `--plate-behind` run's low rate and `occluded true` printed beside it, so the before is read on the same build
Added: 2026-12-24

Why this is a need and not a check. The page-driven plate drew 4.2 to 4.5 frames a second on the
MacBook Pro because its own window sat at the normal level behind the show's window, and a
covered window's display link all but stops. The app now floats that window in page mode as it
always did without the page (`--plate-behind` puts it back). `npm run enginewire` reads that
line of `DawnPlate.swift` on every PR, but it cannot read a rate: no check script launches the
page-driven app on a Mac and reads its report. Until one does, the rate is kept here, read with
the daily batch. A Mac check that launches the app with `--from-page` and reads the report would
answer this need for good and delete it.

Reading 2026-12-24 on the MacBook Pro at `22bf706` (plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`), under the job lock, the screen on, the built-in display at 120 Hz, on AC power. In front: 2366 frames in 20 s, 118.3 a second at 120.0 Hz; 119.0 in the 40 s report; 105.2 on a second launch; the plate's window `level 3`, `occluded false`. With `--plate-behind`: 24 frames in 20 s, 1.2 a second at 2.8 Hz; 0.9 in the 40 s report; 0.9 on a second launch; `level 0`, `occluded true`. No page at all: 118.5 a second. The bar is met. `framesPerSecond` counts what the helper drew: the wall presented 1252 of the 2366 (63 new pictures a second), which is 13-native-6b-22b.
