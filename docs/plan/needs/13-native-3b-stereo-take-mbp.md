# 13-native-3b: a take made in the native app plays in stereo
Need: mac
Mac: mbp
Item: 13-native-3b
Run: `swift build` in mac/ (debug), launch it under maclock, Sound source → the Mac's sound, play a track whose left and right differ (a hard-panned test tone is best), Record ten seconds; `ffprobe -show_streams <take>` and `npm run watch -- <take>`
Waits: the take's audio stream has `channels=2`; left and right differ (a panned tone loud in one, near silent in the other); the ear's bands and onsets look as they did before the change (its analyser sums the two back to one)
Added: 2026-12-19

`npm run macshell -- --core` already holds the packing (a known wave in, left and right in turn
out, a mono device to both sides, a 6-channel device even-left odd-right) and the page's side
(`systemTap.ts` builds a two-channel buffer when told `channels: 2`). What it cannot see is
WebKit's recorder taking the two channels through.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs a hand at the Mac (a controller, a click, credentials or an installed signed app).

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): scripted, no hands: System audio picked in Setup (tap 2 ch, 48 kHz, no prompt), a tone on the left channel only, a 10 s recording: 1 take, 9.5 s, vp9 + opus 2 ch; left -22.3 dB mean, right -91 dB, so the channels are kept apart. `watch` ran; "bands and onsets as before" not judged (a steady tone has no onsets and there is no earlier Air take). The MacBook Pro reading is still owed.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): the take carries 2-channel 48 kHz audio (tap 2 channels, 936 buffers, 1 dropped, peak 0.028), 118.4 fps, sRGB bgra8unorm. The panned-tone left/right check was not in this run (the Air's take read L -22.3 dB, R -91 dB).
