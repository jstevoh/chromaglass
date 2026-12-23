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
- **13-native-film-1b** (S, Claude, open): the MacBook Pro run of `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md). First run 12-23 on 633b99b: the stepping held (kept 430, held 0; take appended 430, dropped 0, stepped; ffprobe 430 frames at 60/1, HEVC Main 10, `arib-std-b67`, `bt2020`, 1024x1024), but the page-mode wall drew at 8.4 Hz (3.7 frames a second, 9 ms GPU and 3.6 ms encode a frame) and the old stall cap, ten times the show time, ended the film at 430 of 600 though it would have been whole in 196 s. This PR's second commit makes the stall watch wait on progress (no frame for 15 s) and the harness's backstop allow one frame a second. Second run 12-23 on c094853: whole, kept 600 of 600 after 120 warm, held 0; take appended 600, dropped 0; ffprobe 600 frames at 60/1, HEVC, `arib-std-b67`, `bt2020`, 1024x1024; the app quit 0 after 218 s with the wall at 7.93 Hz; `npm run watch` exit 0, no hitches, jitter 0 ms. The harness failed one line, the take's `stepped` compared against the rate though the recorder writes a flag; the third commit reads it as a flag and takes the rate from `steppedFilm.fps`. Left open only for one green harness run on the fixed line.
- **13-native-film-1f** (M, Claude, open): a stepped film from the native app runs at the page-mode wall's rate, 8.4 Hz on the MacBook Pro (the same slow page plate as 13-native-6b-22; `--app` holds about 119 fps there). A 10 s take costs about 3 min; a 60 s YouTube film would cost about 16. Films want either that fix or a stepped path that asks frames as fast as the helper draws them instead of on the wall's refresh.
- **13-native-film-1c** (S, Claude, open): a page's automations (tours, timed looks, `?look=` journeys) still run on the wall's clock, so a stepped film of one is not stepped. Put them on `showNow()`.
- **13-native-film-1d** (M, Claude, open): a stepped take has no sound. Sound for a film would be the track rendered at the film's clock, not the Mac's live sound.
- **13-native-film-1e** (S, Claude, open): `--film` pictures (the page's own film frames) are still timed by the app, not stepped.
- **13-native-film-1** The helper's frames-ahead hold reads the wall while the engine reads the fixed clock: harmless for one frame in flight (a stepped film forces one), wrong if a stepped film ever allows more.

## Notes
- **13-native-film-2** HDR, P3 YouTube films can start from `npm run nativefilm` takes.
- **13-native-film-1** No phone version: this is a Mac filming tool; the phone has no native take.
