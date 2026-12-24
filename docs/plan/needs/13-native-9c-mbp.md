# 13-native-9c: the native app's stream shows the Metal plate's picture
Need: mac
Mac: mbp
Item: 13-native-9c
Run: the native app from this commit (debug `swift build` in mac/, under maclock), the wall on the Metal plate (View → Plate Drawn by Metal on), a preset playing; Live Show → Test with a landscape and a portrait destination to a local listener (`node scripts/macshell-live.mjs` liveInTheApp, 10 s), then 60 s to the YouTube test destination; a song with its caption on, then the stand-by card on and off.
Waits: the listener's H.264 tracks decode at each output's size (1920x1080 and 1080x1920) and their mean luma is not black (above 10 of 255) and moves; the caption shows in the corner and leaves; the stand-by card shows and leaves; `state()` reads `pictureBy: 'app'` with `appVideo` counts rising and `failed` 0; the picture and a clap's sound within ±30 ms (`npm run watch` on the saved stream)
Added: 2026-12-24

The cloud holds the page's half (`npm run liveappvideo`) and the app's core (crop, plan, wire,
overlay body in `scripts/macshell-live.mjs`), but the ChromaGlassNative target, where
`SurfaceStreamer.swift` reads the surfaces and VideoToolbox encodes them, only builds and runs on
a Mac.
