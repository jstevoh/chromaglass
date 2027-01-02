# tv-ear-screen-off: owed native, simulator, emulator, battery and App Review proofs
Need: owner
Item: 12-tv-2
Run: compile and test Android TvEar/TvEarService, iOS simulator locked-screen run, 1-hour real-phone battery, and App Review check
Waits: tv-ear-screen-off native listening verification across Android, iOS simulator, physical phones, and App Review
Added: 2026-12-27

The Swift ear was verified standalone against the kit's exported signals and
both Swift files typechecked against the iPhone Simulator SDK. The review also
verified `android/app/src/main/java/app/chromaglass/TvEar.java` and its
`Sender` standalone via `javac` against `src/lib/tvEar.mjs` and
`src/lib/tvMeasures.mjs` on the kit's made signals (`loud`, `quiet`, through a
TV speaker, silence, hiss, a held note, and loud at 44.1 kHz): 6,739 measures,
worst difference `3.3e-16`, every drum on the same measure (42, 42, 44, 0, 0,
0, 42), 3,369 packets equal byte for byte. The items below remain owed.

## Owed proofs

1. **Android emulator proof (Android SDK API 36 + emulator required):**
   CI's Android debug build compiles the app. Against the pretend TV
   (`node tools/near.mjs 47800`) announced on the local network, verify:
   - `POST_NOTIFICATIONS` is asked on the first Listen, and the ongoing
     notification reads `ChromaGlass is listening for <TV name>` with a **Stop**
     button.
   - `AudioRecord` uses `UNPROCESSED` when supported, else `VOICE_RECOGNITION`.
   - Listening continues for 5 minutes with the screen locked (>= 95 of 100
     measures received by the pretend TV).
   - Stops within 1 s from both the page's **Stop** button and the
     notification's **Stop** button, and after Stop the OS microphone indicator
     is off.
   - Stops immediately and releases the mic on `replaced` and after 15 s of TV
     silence, and on return after an interruption reports it without resuming
     without a tap.
   - `FLAG_KEEP_SCREEN_ON` is cleared only while native listening runs and is
     restored when listening ends for any reason or when leaving `/?tvear=1`.
2. **Real iPhone proofs:**
   - Listening with the screen locked on a physical iPhone (5 minutes, >= 95 in
     100 measures received from the real `AVAudioEngine` hardware tap — the
     simulator probe kept the link, session and `still` heartbeat alive for
     301.68 s in `.background` and passed Stop/replaced/15 s silence and
     `isIdleTimerDisabled` restoration, but iOS coalesced its timer-based made
     signal feeder to ~3.3 ticks/s and `simctl` cannot lock the screen).
   - **Music playing from the same iPhone:** the audio session category is
     `.record`, which does not mix with other audio, so starting to listen will
     most likely pause music playing from that same phone (e.g. a phone also
     feeding a speaker). Not tried yet; if it does pause playback, a mixing
     category is the thing to try.
   - Screen keep-awake (`isIdleTimerDisabled`) is cleared only while native
     listening runs and restored afterwards to whatever `ShowShell` had set
     (verified on the simulator probe; confirm on a real iPhone alongside
     `ShowShell`).
   - Call/other-app interruption reported on return without taking the session
     back without a tap.
3. **Battery for 1 hour of screen-off listening on real phones:**
   Measure battery percentage drain over 60 minutes of screen-off listening on
   a physical iPhone and a physical Android phone.
4. **Apple App Review assessment of `UIBackgroundModes: audio`:**
   Confirm how App Review evaluates declaring `UIBackgroundModes: audio` for
   room audio analysis that sends eight numbers per measure to a TV on the home
   network (without playing audio back or saving recordings).
5. **Room calibration on the apps' own listeners (real iPhone and Android phone, added 2027-01-02):**
   The rule is proven equal to the page's offline and the page's side by
   `npm run tvear`, but the two bridges (`setCalibration`, the profile given
   with `listen`, `raw` in the `level` event) were compiled only by CI and
   never run. On each phone, linked to a TV or the pretend TV:
   - Press **Calibrate** with the room quiet, then music: the run ends with a
     saved profile that is not "Floor 2% · Neutral EQ", gathered from about
     35 quiet and 65 music readings (ten a second for ten seconds).
   - With that profile saved, the pretend TV's measures in a quiet room read
     lower than with **Reset** pressed (the floor is taken off), and the
     page's meter and the TV agree.
   - Stop, Listen again, lock the screen: the profile still shapes what the TV
     gets.
   - Press **Calibrate** with listening interrupted (a call, or the microphone
     refused): the page says nothing was saved and the profile from before
     stays.
6. **Android ends the listening service by itself (emulator, added 2027-01-02):**
   `TvEarService.onDestroy()` stops its session without telling the plugin.
   Force the service to end (`adb shell am stopservice`, or take the
   microphone permission away in Settings while listening) and read whether
   the page learns that listening ended and whether `FLAG_KEEP_SCREEN_ON` is
   put back before the page is next opened. If not, `onDestroy` should report
   an ending the way Stop does.
