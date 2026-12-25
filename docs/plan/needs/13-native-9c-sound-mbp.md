# 13-native-9c-sound: the native app's stream is heard, in step with the picture
Need: mac
Mac: mbp
Item: 13-native-9c-sound
Run: the native app from this commit (debug `swift build` in mac/, under maclock), the wall on the Metal plate, Sound source → the Mac's sound, a song playing; Live Show → Test to a local listener (`node scripts/macshell-live.mjs` liveInTheApp, 10 s), then 60 s to the YouTube test destination. Read the encoder's state in the web inspector: `audioReader`, `audioError`.
Waits: `audioReader` reads worklet and `audioError` null; the listener's AAC track decodes with the song's level above -30 dBFS and moving; a clap on camera lands within ±30 ms of its sound in the take (`npm run watch` on the saved stream); no Live panel "sound is silent" line
Added: 2026-12-23

The cloud proves the worklet road in Chromium with the processor taken away (`npm run live --
--no-processor`); only the Mac's WebKit says whether its AudioWorklet and `getOutputTimestamp`
behave the same.

2026-12-24: the native soak at 4a9e799 still read -200 dBFS with the worklet reader in: the
stream's resampler made a NaN about one chunk in 130 (13-native-9c-sound-d). Read this from a
build that carries 13-native-9c-sound-d; `npm run nativesoak`'s minute rows now say `audioReader`
and `audioError` too.
