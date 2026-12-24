# 13-native-6b-2, 6b-4, 6b-15: the hands' and the ear's hops on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-2, 13-native-6b-4, 13-native-6b-15
Run: `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --seconds 30` on the XDR with the microphone on and music playing; draw on the touch screen with one and then two fingers for the last 20 s
Waits: the report's `lane.fingers` (claimed ≥ 1, sent > 0, dropped > 0; `swiftHop` and `pageHop` median and p95, ms) and its `earHop` (n about 60 a second, median and p95); the stroke seen landing under the finger on the plate; the Swift path's median below the page's
Added: 2026-12-19

Any build error in `Fingers.swift` (`direct`, `epoch`) or `ShowWindow.swift` (`fingers.direct`)
is this PR's: neither builds in the cloud. The cloud check is `npm run enginehop`.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): 454 frames, 0 errors. Mic, music and touch owed.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): 256 frames, 4.3 fps, refresh 7.3 Hz, GPU 8.15 ms, 0 errors (the same slow pace as 6b-7a, 13-native-6b-22). The microphone, the music and the touch-screen strokes need a hand at the Mac and are still owed.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): 0.8 fps, refresh 1.1, 0 errors, no helper error this time (6b-22's slow page plate); no microphone, music or fingers in this run, so `lane.fingers` and `earHop` are still owed. Stopped by the watchdog at 90 s.
