# 8e-1 and 28h-5: end-to-end checks for remote wall-test and remote score
Need: check
Item: 8e-1, 28h-5
Waits: check line owed for `wall-test` (remote + MIDI) toggling `wallTest.pattern` on the display and `SongScore` (`song-score` nudges, cue pin, cue remove) on `RemoteSongs`
Added: 2026-12-18

1. Add a check (e.g. in `scripts/remotemix.mjs` or `scripts/controller.mjs`) verifying that tapping `remote-wall-test` on the remote toggles `projector.wall.test` / puts the test pattern up on the display, and that `wall-test` in MIDI (`NOT_ON_A_BEAT` + `runAction`) toggles it without being beat-triggerable.
2. Add a check verifying that `RemoteSongs` renders `song-score` (`remote-score`) from `RemoteState.score` / `scorePosition`, and that nudging, pinning a cue, and removing a cue send `song-score` and update the display's song show and clock.
