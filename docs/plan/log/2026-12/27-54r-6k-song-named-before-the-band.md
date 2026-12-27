# A song named before the band starts waits for it

Ships: 54r-6k

Naming the first song while the room was still quiet lost it: it was gone at the next half-second tick, with its
score and its lanes. Five seconds of silence end a song, the silence was counted from the last sound the room
made, and naming a song did not enter into it.

What changed:
- A silence ends a song that has been heard (`src/lib/songSilence.ts`, `songHearing`). One that has not been
  heard yet waits, however long the band takes. Starting the count again at the name would only have given the
  band five seconds.
- The first sound is where that song begins. Its clock runs through the wait, as it does for a show with a dead
  microphone, then goes back to nought: the score, the lanes, the lyric cues and the song's show all start there,
  and its first listen is recorded from there. Without that its map, which is made once and kept, opened with the
  wait (76.1 s of map for 64.0 s of song after a 12 s wait; 63.8 s now).
- A name taken back before the band played counts no listen. A take being replayed with the song starts again with it.
- Two more ways to lose a named song, found reading round the first. The next song, named while the last one's map
  was still being made (a few seconds after its last note), was taken away when that map was done, and could be
  given the last one's listen: a listen is finished once now, on its own song's record. And a song named again in
  its middle, while the show was sure of its place, ran every cue before that place at once: it goes straight back
  to its start now.
- Nothing to add for the phone: its Songs tile, Sound sheet and score read the same song.

Measured by the new `npm run songwait`, 13 of 13: named after 6.5 s of a room the page reads at 0%, the song is
still there 12 s later; the band begins and it goes from 12.2 s to 0.0 s; the band stops and it ends 5.5 s after,
as before. Put back to the old rule, or to counting again from the name, 8 of its lines fail. With the show's restart,
the recorder's restart and the unheard-listen rule taken out, their three lines fail and the others pass; with the late finish put back,
the next song is gone. `npm run followview` has a line for the song named again, 14 of 14: put back, it reads 5
folds (the cue) where it should read 0.

## Found
Nothing new.

## Notes
- **54r-6k**: the first sound over the silence floor starts the song, so a cough or a line check does too, and five
  seconds of silence after it end the song. That is how a song already playing ended before; naming it again, or a
  nudge on the score, puts it right.
