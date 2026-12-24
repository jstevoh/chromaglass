# 54r-1n-g: the native soak can run with the stream off

Ships: 54r-1n-g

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

## Found

- **54r-1n-g2** the looks mark and the stand-in's look check miss a look when the Go and the minute's
  row fall in the same 5 s pass (1-minute looks); the stand-in uses 2-minute Gos. Same cause as
  54r-1n-p.

## Notes

- **54r-1n-f** the MBP's stream-off arm for the patch-bay fix can now run (needs file below).
