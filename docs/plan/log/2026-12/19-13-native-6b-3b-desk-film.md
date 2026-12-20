# 13-native-6b-3b: the desk's own film drives the Metal plate

Ships: 13-native-6b-3b

**13-native-6b-3b.** After 6b-3 (PR 1792) the Dawn helper could draw film frames named as
IOSurfaces, but only the harness's `--film <path>` flag fed it: a film loaded on the desk never
reached the Metal plate. Now the page's film is the clock and the Swift app follows it. On the Mac
(`macFingers`), `makePagePictures` stops posting film bitmaps and instead posts a small transport
line, `filmPlay {src, paused, time, rate}`, from `makeFilmFollow` (`src/engine/macFilm.ts`): on the
first frame, on a change of source, pause or rate, on a seek (the film's time moved more than half a
second from where the last line said it would be), and once a second while a film is shown, paused
too. The desk itself has no pause, seek or rate for its film (it autoplays muted and loops), so in
practice the lines are the first, a new film, the loop's wrap (read as a seek) and the beats; the
rest are ready for a transport. `src` names a picked file by name and size, or a served film by its
http(s) URL; a camera, a window or a blob with no name gives null.

`filmPlay` is the first of `MAC_APP_WORDS` in `macWire.ts`: words the Swift app keeps and never
forwards to the helper. `DawnPlate.swift` hands it to `FilmFollow.swift`, which finds the file
(`PickedFiles`, filled by ShowWindow's open panel, keyed by name and size), opens a `FilmFrames` on
it, follows play, pause and rate, and seeks only when its own clock drifts more than 0.25 s from
the page's (wrapped by the film's length, so a loop is not a seek). A file found only after its
first line (picked later) is opened on the next line. The display link's tick names the follower's
frame to the helper exactly as the harness's film did. Whenever the follower gains or loses a film,
DawnPlate tells the helper `film` `file` or `none` (`filmShown`): the helper drops its held frame only
on `none`, and the page says `none` only when its own film stops, so without this a film the app
cannot open (an unnamed blob, a file it never saw, a camera) would leave the last film's frame on the
plate. The report gains `follow`: lines, opened, unfound, driftSeeks, source.

Checks (`npm run enginewire`, 114 of 114): the new word is crossing and never reaches the worker or
the helper; the Swift `filmPlay` case calls `follow.heard(m); filmShown()` and sends nothing, and
`filmShown` tells the helper `file` or `none` on a change only (ten file-level mutants, each caught:
the line sent on, queued, fallen through, only in a comment, no case, no `filmShown`, only `file`,
told on every line, a tick that never sends, a tick with no follower); tick draws the follower's
frame; a scripted transport sequence gives exactly 10 lines with the right reasons (first 1, src 3,
pause 2, rate 1, seek 1, beat 2, one of them paused) and the seek line carries time 30 and rate 2; a
follower with jump and beat at infinity misses the seek and the beat (control); a reset sends a look
dropped just before it; `lookOf` gives null for a camera, no video and an unnamed blob, the file src
for a picked file and the url src for a served film; `makePagePictures` on the Mac posts no film
frames and two transport lines over a still film, and off the Mac posts frames and no lines. Swift cannot be built in the cloud: the
reading on the MacBook Pro is in `docs/plan/needs/13-native-6b-3b-desk-film-mbp.md`.

## Found

- **13-native-6b-3f.** A film dropped on the page (drag and drop into the WKWebView) carries no
  path, so `PickedFiles` cannot find it and the Metal plate shows no film (counted as `unfound`;
  the helper is told the film is off, so no stale frame stays).
  Fix: catch the drop in Swift (the web view's drag destination) and register its URL like the open
  panel does.
- **13-native-6b-3g.** A camera or a shared window as the film has no file: the Metal plate shows
  no film for them (the helper is told the film is off). They need a capture path in Swift (AVCaptureSession / ScreenCaptureKit) that
  names IOSurfaces the same way.
- **13-native-6b-3h.** AVPlayer opening a served film at `http://localhost` may be refused by App
  Transport Security: `mac/` declares no `NSAppTransportSecurity` today. If the MacBook Pro reading
  shows `unfound 0` but no frames for a served film, add `NSAllowsLocalNetworking`.
- **13-native-6b-3i.** After the helper's engine reopens while the film is paused, the decoder has
  no new pixel buffer to hand over, so the new engine shows no film frame until play resumes. Fix:
  have `FilmFrames` re-send its last frame's surface to a new engine (or copy the current item's
  frame on ready).

## Notes

- **13-native-6b-3** The harness's `--film` flag still wins over the follower when both are given.
  Phone: none; this is the Mac app's own path and the phone never sees `macFingers`.
- **13-native-7** Since DawnPlate's tick runs on its `frames` queue (PR 1789), the follower is that
  queue's: `filmPlay` hears through `frames.sync`, and `PickedFiles` takes a lock because the open
  panel fills it on main while tick reads it on `frames`.
- **13-native-6c** The switch is 6c's `bitmaps()` (false for the Mac app's helper): such a thread gets
  the film's transport, and `without('the film's frames')` is said only for a film the app cannot open
  (a camera, a blob with no name, as `metalpage`'s fixture is).
