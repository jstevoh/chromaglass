# 54r-1n-s6: a song in the native app that plays and is not heard

Ships: none

The native app's three-hour show soak at ebcfea63 played its song all night (the clock went from 60 s
to 10,864 s, not paused, no error) while the ear read exactly 0 on every look of every minute. The
soak's rows held only those two ends, so nothing said where between them the sound was lost.

One number in those rows was already wrong: the song is 386 s long, and a clock at 10,864 s that never
ended is not a song being played. Following the song back from the ear, the show server inside the app
was found to answer `/music/*.mp3` as `application/octet-stream`, with no length, and a Range request
with a 200 and the whole file. Chromium plays such a file, so no browser check saw it. WebKit asks for
bytes 0-1 first to learn a file's length. The same code kept the file of a dropped request open.

What changed:

- `server/sendFile.js` sends a file with its type, its length and by part. The assistant's songs had
  this already (44k-2); it is that code, moved, and the static files now use it too.
- `npm run servefiles` asks the real server what a player asks and compares the bytes: 3 of 17 lines
  before, 17 of 17 after. Thirty dropped requests left 29 files open before, none after.
- Under `?debug` the page answers `chromaglassSound()` (`src/app/soundDoor.ts`): the element's clock,
  length, mute, volume and error, its audio context's state and the level on its own node, and the
  ear's stream and context. The native soak writes it in every minute's row, with the loudest level
  the minute's looks found on the song's node (`road`). No mark or bar of the soak changed.
- `npm run secondsong` holds that door to a real page on WebKit's road, 24 of 24. It found a fault in
  the door on its first run: the first answer read 0 on a song that was playing, because the meter had
  only just been hung. That answer is null now.

**Not proven:** that the server's answers are what silenced the ear. That is WebKit's, and only a Mac
can say: `docs/plan/needs/54r-1n-s6-mbp.md`. If the ear is still deaf there, the same row names the
stage that stopped, which is what the last soak could not do.

## Found

- **54r-1n-s6** (S, Claude, code shipped here, open until the MacBook Pro's reading) the native app's
  ear reads 0 while a shelf song plays.
- **54r-1n-s7** (S, AG) the soak's show marks pass on a song that never ends: the silent soak's clock ran
  from 60 s to 10,864 s on songs of a few minutes. The rows now carry the song's length (`d`), so a mark
  can fail a clock past it. Not added here, because it is a new bar and wants a Mac row to set it by.

## Notes

- **54r-1n-s6**: the open pull request 2082 (the stream's resampler making NaN) is a different fault, after the ear's
  source and only with the stream on. A native stream reading silent may have had both.
- **14s-2**: the reading above answers most of its need (a second and third song in WebKit).
- **54r-1n-s3** (the sound mark reads the ear, not the Mac's output) is unchanged.
