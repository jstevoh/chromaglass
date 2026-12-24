# 13-native-3a: what a refused tap on the system's sound delivers, and the page's question on a real Mac
Need: mac
Mac: any
Item: 13-native-3a
Run: npm run macshell
Waits: the host line "the page's own question about the tap is answered with the tap's count: running, frames delivered and the tone's peak in them", and one reading by hand with the app refused (below)
Added: 2026-12-19

Gate A row 11 (PLAN 54n-A). The notice is built and proven in the cloud on a made bridge
(`npm run systemheard`, 50 lines on a laptop and a phone). Two things no cloud session can read.

**The wire.** `ShowHost.swift` gained one case, `system-audio-stats`, that answers with
`SystemSound.stats`, the same dictionary the check's own door (`check-sound`) already hands
across. It has only been compiled, by the pull request's native Mac job when it packs the app.
The new host line in `scripts/macshell-host.mjs` asks through the page's own member while the
script's tone plays and holds the answer against the door's. If it is red with an error in its
detail, the case does not answer: look at how `reply` takes a `[String: Any]` there.

**A refused tap, by hand.** The page's rule (`src/lib/systemHeard.ts`) is written for a tap
that runs, delivers frames, and whose every sample is zero, which is what Apple's notes say a
refused process tap does. That was never read on this app. On a Mac where the app is allowed:
take the permission away (System Settings, Privacy & Security, Screen & System Audio
Recording, "System Audio Recording Only", ChromaGlass off), open the native app, play any
sound on the Mac, choose System audio, and wait ten seconds. Wanted: the notice under the
source that names "System Audio Recording Only". Then write down, from `npm run macshell`'s
"sound:" note or the Web Inspector (`await __CHROMAGLASS_NATIVE__.systemAudioStats()`):

- `frames` and `peak`. Frames rising with a peak of exactly 0 is the case the rule is written
  for. No frames at all (the rule's "starved" branch, judged by the asking time) or a `problem`
  said by the tap are both handled, but which one macOS gives decides the words.
- Whether macOS asked at that moment, and whether allowing it then is heard at once or only
  after the app is reopened. The words say "choose System audio again, or quit and reopen
  ChromaGlass"; if one of the two never works, cut it from `systemHeardWords`.
- Whether a noise floor ever gives a refused tap a peak above zero. The rule takes any sample
  above zero as heard; if a refused tap dithers, the bar is the tap's to raise, with the number.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): the host line is green: 188928 frames, loudest 0.0416, at 48000 Hz, no problem said, and the door read the same 188928. The reading by hand with the app refused was not taken (it needs a person in System Settings); that half stays open.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run macshell` 288 of 293, exit 1; the five FAILs are macshell's standing ones (luma spread 39.0, the take read 0.0 s with 68 frames, the Show menu, Send to wall 640x360, 31.6 to 12.2 frames/s with the copy running). Every tap and refusal line it covers passed. The reading by hand with the app refused is still open.

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): macshell 287 of 293 (12-22: 288 of 293). The host tap line ok ("186368 frames, loudest 0.1361, at 48000 Hz, no problem said; the door then read 186368 frames"). Other FAILs: saved take vp9 1440x900, 108 frames in 0.0 s; MIDI clock 200.00 BPM against 120.00 given; Show menu ndi rows grey; Send to wall asked 1280x720, drawn 640x360; wall 6.1/s with MetalFX, 532 repeats; five sixths of the rate with the copy running: 47.8 before, 6.3 during. The refused-tap half by hand is still owed.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: the host tap line ok (189440 frames, loudest 0.0815, 48000 Hz, the door then read 189440). The reading by hand with the app refused is still owed.
