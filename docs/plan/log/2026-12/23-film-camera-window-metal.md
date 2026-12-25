# Camera and window films on the Metal plate (13-native-3e, 6b-3e..3i)

Ships: 13-native-3e, 13-native-6b-3e, 13-native-6b-3f, 13-native-6b-3g, 13-native-6b-3h, 13-native-6b-3i

Gate A row 27 (filming a window) had no path in the native app: WKWebView refuses
`getDisplayMedia` from a script (`InvalidStateError`, no picker), and the Metal plate could show
only a file film, through the Dawn helper's IOSurface film pictures. Now the app owns both live
sources. `FilmCapture.swift` shows ScreenCaptureKit's own `SCContentSharingPicker`, streams the
picked window, and opens a named camera through `AVCaptureSession`; both land in `LiveFilm`, a
pool of four global BGRA IOSurfaces (longest side 1920) filled by a VTPixelTransferSession. The
Metal plate's follow (`FilmFollow`) treats a `camera:<label>` or `window` source as live frames
and names the newest surface to the helper on the same `picture` line a file film uses, so the
Metal plate shows a camera or a window with no copy through the page (6b-3e, 6b-3g). The page
still needs the window for its own plate and for recording: the app serves the newest frame as
a JPEG at `cgframe://frame/film-window` (FrameDoor's new GET routes, CORS for the page's own
origin only) and `lib/filmAppWindow.ts` paints it into a canvas whose `captureStream` stands in
for the display stream; `captureFilmWindow` prefers it whenever the bridge offers it.

A film dropped on the page carries no path into the app: DawnPlate now reads the drag
pasteboard for a file URL of the same name and size before the follow hears the `filmPlay`
line (6b-3f, counted as `follow.dropped`). ATS refused the served film at `http://localhost`
(docs/plan/needs/13-native-6b-3b-desk-film-mbp.md): Info.plist allows local networking only
(6b-3h). A new engine while the film is paused used to stay black until the film moved; the
first tick after the engine is ready names the held frame again (`resent`, 6b-3i).

Checks: `npm run enginewire` 133/133 (new looks for camera, unlabelled camera, window and off;
a change of camera is a change of source; three new 6b-7 seams pin the live path, the dropped
film look and the resend), `npm run lint`, `npm run sizes`, `npm run quick`. The Swift is
compiled only by the PR's Mac app job; nothing in the cloud runs it.

Phone: none. A camera or a window as the film is the Mac app's capture; the phone's film
controls already pick the film kind and are unchanged.

## Found
- **13-native-3e-b** (S, Claude, open): the MacBook Pro reading list in
  docs/plan/needs/13-native-3e-film-window-mac.md (picker shows, window on page and Metal
  plate, camera on the Metal plate, a dropped film found, a paused film after an engine swap, a
  served http film plays).
- **13-native-6b-3j** (S, Claude, open): the page's window film is a JPEG polled at 10 fps
  while the Metal plate draws (30 otherwise), enough for the page's preview and a recording's
  thumbnail, not for a page-drawn show. If the page plate ever shows a window full time, hand
  it the IOSurface through WebGPU's shared texture instead.
- **13-native-6b-3k** (S, Claude, open): a camera's frames are taken at the device's own rate;
  nothing yet asks a 120 Hz camera to slow down while the plate draws at 60.

## Notes
- **13-native-3e** ships as code; its MacBook Pro reading is owed (13-native-3e-b).
- **13-native-6b-3d** (HDR film surfaces) is not in this PR: the pool is 8-bit BGRA. A 10-bit pool
  wants the helper's film texture format to follow it.
