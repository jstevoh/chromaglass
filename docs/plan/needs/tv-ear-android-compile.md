# tv-ear: the Android side compiles, and links to the pretend TV
Need: owner
Item: 12-tv-2
Run: npm run build && npx cap sync android && ./android/gradlew -p android assembleDebug
Waits: tv-ear (no plan item id yet; filed under 12-tv-2) Android TvNearPlugin.java compilation and pretend-TV link check (no Android SDK on the development Mac)
Added: 2026-12-27

The Android plugin (`android/app/src/main/java/app/chromaglass/TvNearPlugin.java`)
and its registration in `MainActivity.java` were written with no Android SDK,
Gradle, ADB, or emulator installed on the machine that built this PR. It was
never compiled or run here.

On a machine with the Android SDK (API 36) and an emulator or phone on the same
Wi-Fi:

1. Run `npm run build && npx cap sync android` and confirm `./android/gradlew -p android assembleDebug` compiles with no errors.
2. Start `node tools/near.mjs 47800` (from the TV ear kit) and announce `_chromaglass-tv._tcp` on the local network.
3. Open **More → Listen for a TV**, tap the pretend TV, verify the looks and settings update and snap back on refusal, and confirm **Listen** delivers measures and drums over UDP.
