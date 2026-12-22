# 13-native-3e: filming a window in the native app (Gate A row 27)
Need: mac
Mac: mbp
Item: 13-native-3e
Run: in the debug native app, a real click on Film → a window (`lib/filmCapture.ts`) sent to the window by computer use, not by script; note what WebKit answers
Waits: whether WKWebView's getDisplayMedia answers a request with a performer's click behind it (the macshell app part's scripted request is refused with `InvalidStateError`, no picker); if it is refused too, the row needs the app's own picker (ScreenCaptureKit's SCContentSharingPicker) feeding frames through a `cgframe://` door, an M, not the S the row carries
Added: 2026-12-19

Deferred from the 12-19 Gate A batch (rows 23 and 26 shipped). Nothing in the cloud can answer
the question: it is WebKit's rule on a Mac.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs a hand at the Mac (a controller, a click, credentials or an installed signed app).
