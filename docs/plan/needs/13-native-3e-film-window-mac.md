# 13-native-3e: filming a window in the native app (Gate A row 27)
Need: mac
Mac: mbp
Item: 13-native-3e
Run: build the native app at the merge of the camera and window PR (`cd mac && swift build`), then by hand or computer use: Film → Window, Film → a camera, drop a film on the page, pause a film and swap engines, play a served http film
Waits: the app's own picker and camera on a real Mac (the cloud cannot build or run the Swift)
Added: 2026-12-19

Deferred from the 12-19 Gate A batch (rows 23 and 26 shipped). Nothing in the cloud can answer
the question: it is WebKit's rule on a Mac.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs a hand at the Mac (a controller, a click, credentials or an installed signed app).

Built 2026-12-23 (plan log `docs/plan/log/2026-12/23-film-camera-window-metal.md`): the app no
longer asks WebKit; it shows ScreenCaptureKit's own picker. What to read, each a yes or no with
the report's `follow` counts:
1. Film → Window shows the system's window picker; the picked window plays on the page plate
   (the `cgframe://frame/film-window` JPEG, no CORS error in the web inspector).
2. With View → Plate Drawn by Metal on, the same window plays on the Metal plate
   (`follow.live` = `window`, `follow.source.named` climbing).
3. Film → a camera plays on the Metal plate (`follow.live` = `camera`); the camera light goes
   off when the film kind goes back to none.
4. A film dragged from Finder onto the page plays on the Metal plate (`follow.dropped` 1).
5. Pause a file film, swap engines (13-native-6b-14i): the held frame shows at once
   (`follow.source.resent` 1), not black.
6. A served film at `http://localhost` plays on the Metal plate (ATS local networking).
