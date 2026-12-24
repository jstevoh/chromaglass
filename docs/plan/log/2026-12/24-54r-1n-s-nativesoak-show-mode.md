# 54r-1n-s: the native soak has a show mode, and can run with the stream off

Ships: 54r-1n-g, 54r-1n-s

The shows ahead are live in a room on a projector, not streamed or recorded (the owner, 2026-12-24),
the 12-30 rehearsal included. So the soak that decides a native cut has to measure the app as the
show runs it: what still grows with the stream and recorder off is show-critical, and what grows only
while streaming (13-native-9c-2, the stand-by picture every tick, and PR 2082's sound path) can wait
until after the show. `nativesoak` had no way to leave the stream off: its question always set a key
and started the live stream at the local listener.

The change: `npm run nativesoak -- --no-stream` starts no RTMP listener, and the question it gives the
app (now its own module, `scripts/nativesoakPage.mjs`, so the cloud can run it) never sets a stream key,
never starts, reads or stops the live stream. It still plays the songs, makes each Go, and writes a
row a minute with the plate's pace, its look, the song and the heap. The stream marks (frames, gaps,
sound, picture, reconnects) are not judged with no stream: they print `--` and "not judged: no
stream", and only a mark that is false fails the run. The ran, page plate, plate pace, looks and
memory marks are the same as with the stream; the memory mark is unchanged. With the stream on,
the run is as it was. run.json and report.json say `stream`.

`npm run nativesoakpage` (new, logic shard) runs the question on a stand-in page whose clock moves
only through its own setTimeout: with `--no-stream` the live stream's start, state and stop and the
key calls are never made, rows land each minute with the plate's 30 fps and the look each Go chose,
and songs move on; with the stream on, the same stand-in sees one start at the listener's address,
a read every minute and one stop.

Show mode (54r-1n-s). With the stream gone, so was every mark that would notice a picture that froze
for a few seconds or a room with no sound: both were read off the stream. What was left was the
minute's average frame rate, and a 4 s freeze in a minute still averages 28 fps against a bar of 27.
`npm run nativesoak -- --show` is the stream-off soak with two marks that read the page instead.
The page question keeps a watch that wakes every half second and reads the plate's frame count and
the level its ear reports; each minute's row now carries `stall` (the longest time with no new frame,
in seconds) and `heard` (looks, looks where the level moved, the peak, looks with no level), beside
`gpuN`, `gridMoves` and `rung`, which stay. No minute past the warm-up may hold a stall over 2 s (the
bar the stream's gap mark uses), and every minute's level must be above zero at some look and moving
at half the looks or more. A look that cannot read the page's state counts as no frame and no level.
The recorder is never started by the soak; run.json and report.json say so, with `mode` and `show`.
The two readings print in every mode and are judged only with `--show`, so the leak hunt's
`--no-stream` arms keep the verdict they had. The memory mark is untouched. The Mac lock's label
now says the soak's real length and its mode ("the native app, 180 min, show mode: no stream, no
recorder"), where it said only with or without the stream.

`npm run nativesoakpage` went from 19 lines to 40. Its stand-in page now has a clock with a timer
queue, so the watch and the minute loop interleave as they do in the app. The good page: 119 to 120
looks a minute, longest stall 0.5 s (the watch's own step), the level moving at 120 of 120 looks.
Controls that must fail, and do: a 4 s freeze (that minute still reads 28 fps; stall 4.5 s), a 3 s
freeze across a minute's turn (3.5 s), a page that stops drawing for good, a page whose state cannot
be read for 3 s (3.5 s), a silent page, a page whose level is held at one value, a page that reports
no level, no rows at all. Music with a 10 s gap every minute passes (moved at 101 of 120). `--show`
turns the stream off alone or beside any flag, and the show's verdict made of the watch marks fails
the frozen page, the silent page and no page.

The MacBook Pro's stream-off arm for the patch-bay fix (the leak hunt's 54r-1n-f) can now run:
`docs/plan/needs/54r-1n-g-mbp.md`.

## Found

- **54r-1n-g** (S, Claude, shipped here) the native soak can run with the stream off (`--no-stream`),
  its question to the app in a module the cloud runs.
- **54r-1n-s** (S, Claude, shipped here) show mode for the native soak (`--show`): no stream, no
  recorder, judged on the page's own frames (no stall over 2 s), the level the plate's ear hears,
  and memory. The MacBook Pro's run is in `docs/plan/needs/54r-1n-s-mbp.md`.
- **54r-1n-s2** (M, Claude, open, before the 12-30 show if the show plays the Metal plate) the soak
  plays the page plate (`CG_METAL_PLATE=0`) and a normal launch plays the Metal plate
  (`PlateChoice.onByDefault`), so show mode does not yet soak the plate a show is drawn by. The
  page has no count of the frames the Metal plate showed, and the memory mark does not add the
  helper's memory. A Metal arm needs both from the app: the helper's frame count on the page's
  debug state (or printed by the app each minute), and the helper's footprint in the minute's row.
- **54r-1n-s3** (S, Claude, open) the sound mark reads the level the plate's ear hears, not what
  leaves the Mac's output: a muted output or the wrong output device passes it. The app could
  report its output level each minute. The recorder's state cannot be read from the page either,
  so "no recorder" is what the soak did, not what it measured.
- **54r-1n-s4** (S, Claude, open) the sound mark's bar (the level moving at half the looks) and
  the stall's floor are not calibrated on a Mac: the first MacBook Pro trial should report the real
  moved-to-looks ratio and the usual stall of a healthy minute, and the bars follow from those.
  The watch asks for the page's whole debug state twice a second for the whole soak; if that
  shows in the plate's pace or in memory, it should read a narrower state.

- **54r-1n-s5** (S, Claude, open) the stall mark counts frames the plate submitted, not frames
  with a picture in them: the count in `src/gpu/stage.ts` goes up on a frame its painter declined
  too, so a plate that kept submitting black would pass. With the stream on, the keyframe's lit
  plate mark covers that; in show mode nothing reads a pixel. Wants the painted flag (or a count
  of painted frames) in the page's debug state, and the watch reading that instead. Found by the
  check's review, which also found the stall mark passing a minute the watch never looked in
  (fixed here: such a minute, or a stall that is not a number, now fails).

- **54r-1n-g2** the looks mark and the stand-in's look check miss a look when the Go and the minute's
  row fall in the same 5 s pass (1-minute looks); the stand-in uses 2-minute Gos. Same cause as
  54r-1n-p.
