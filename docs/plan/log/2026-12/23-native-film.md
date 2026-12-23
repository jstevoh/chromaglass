# The native app films frame-stepped (13-native-film-1)

Ships: 13-native-film-1

The filming rule (docs/filming.md) sends colour, light, HDR and smoothness films to the native app
on the MacBook Pro, but nothing could film there except a hand pressing Record, which films the
show in real time and drops whatever the encoder cannot keep up with. Now the app has
`--film-step <fps>` and `--film-warm <s>` beside `--record`: the Dawn helper's show clock is fixed
(`{"stepped": fps}`), each wall frame ticks it exactly 1/fps, the app draws one frame at a time and
hands each to `SurfaceRecorder` as it is drawn (time `appended/fps`, not real time). The take is the
engine's surface, HEVC Main 10 HLG BT.2020 (or `--sdr`). `npm run nativefilm` builds and runs it on
a Mac and checks the frames, rate and tags; `npm run helperstep` proves the helper's side in the
cloud on software WebGPU.

Three engine changes make a fixed clock mean a fixed step: the loop takes a fixed-clock stamp
instead of turning it down as stale (run.ts), the governor does not read frames while the clock is
fixed (loop.ts), and the catch-up is not capped by the live pace from before the film (tick.ts).
helperstep at 30 fps begun mid-show: 20 steps over 20 frames before the tick.ts change, 40 after.
With run.ts reverted the engine stamped all 20 frames with the wall (20 turned down as stale); the
step counts still came out right through tick.ts's wall fallback, so the stamps are the measure.

## Found
- **13-native-film-1b** (S, Claude, open): the MacBook Pro run of `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md); the Swift side is unbuilt in the cloud.
- **13-native-film-1c** (S, Claude, open): a page's automations (tours, timed looks, `?look=` journeys) still run on the wall's clock, so a stepped film of one is not stepped. Put them on `showNow()`.
- **13-native-film-1d** (M, Claude, open): a stepped take has no sound. Sound for a film would be the track rendered at the film's clock, not the Mac's live sound.
- **13-native-film-1e** (S, Claude, open): `--film` pictures (the page's own film frames) are still timed by the app, not stepped.
- **13-native-film-1** The helper's frames-ahead hold reads the wall while the engine reads the fixed clock: harmless for one frame in flight (a stepped film forces one), wrong if a stepped film ever allows more.

## Notes
- **13-native-film-2** HDR, P3 YouTube films can start from `npm run nativefilm` takes.
- **13-native-film-1** No phone version: this is a Mac filming tool; the phone has no native take.
