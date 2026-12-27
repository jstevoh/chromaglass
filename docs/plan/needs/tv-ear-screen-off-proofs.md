# tv-ear-screen-off: owed native, simulator, emulator, battery and App Review proofs
Need: owner
Item: 12-tv-2
Run: compile and test Android TvEar/TvEarService, iOS simulator locked-screen run, 1-hour real-phone battery, and App Review check
Waits: tv-ear-screen-off native listening verification across Android, iOS simulator, physical phones, and App Review
Added: 2026-12-27

The Swift ear was verified standalone against the kit's exported signals and both
Swift files typechecked against the iPhone Simulator SDK using a stub Capacitor
module. The items below could not be run on this machine (no JDK/Android SDK,
15 GB free disk under the 17 GB simulator build floor, no real phones).

## Owed proofs

1. **Java ear against the kit's exported signals (JDK required):**
   Compile `android/app/src/main/java/app/chromaglass/TvEar.java` and compare
   every measure (to `1e-6`), every drum (exact same measure), and every 8-byte
   `Sender` packet against the kit's made signals (`loud`, `quietly`, `speaker`,
   `silence`, `hiss`, `held`, `shaped`, and 44.1 kHz).
2. **Android build and emulator proof (Android SDK API 36 + emulator required):**
   Run `npm run build && npx cap sync android && ./android/gradlew -p android assembleDebug`.
   Against the pretend TV (`node tools/near.mjs 47800`) announced on the local
   network, verify:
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
   - Leaving TV Ear back to the pocket plate inside the same Activity: confirm
     whether `MainActivity.java` should restore `FLAG_KEEP_SCREEN_ON` when
     returning from `/?tvear=1`.
3. **iOS simulator and physical iPhone locked-screen proof (> 17 GB free disk / real phone):**
   Build `ios/App`, run against the pretend TV announced with `dns-sd -R`, and
   verify:
   - Listening continues for 5 minutes with the screen locked (>= 95 of 100
     measures received by the pretend TV; note whether a simulator needs a
     virtual/loopback audio source rather than a real room mic).
   - Stops within 1 s from the page's **Stop** button and releases the
     microphone indicator.
   - Stops immediately on `replaced`, after 15 s of TV silence, and on a call
     or other app taking `AVAudioSession`, reporting the interruption on return
     without taking the session back without a tap.
   - Screen is no longer held awake while listening.
4. **Battery for 1 hour of screen-off listening on real phones:**
   Measure battery percentage drain over 60 minutes of screen-off listening on
   a physical iPhone and a physical Android phone.
5. **Apple App Review assessment of `UIBackgroundModes: audio`:**
   Confirm how App Review evaluates declaring `UIBackgroundModes: audio` for
   room audio analysis that sends eight numbers per measure to a TV on the home
   network (without playing audio back or saving recordings).
