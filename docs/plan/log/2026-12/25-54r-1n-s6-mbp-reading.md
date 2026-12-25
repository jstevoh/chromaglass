# 54r-1n-s6: the native app hears its songs, read on the MacBook Pro

Ships: 54r-1n-s6

The fix (#2193) went in without proof that the show server's answers were what silenced the ear.
The MacBook Pro has now read both builds of the native app the same way: a shelf song started, and
the level read on the song's own audio node and at the ear. The same bytes were then played from a
blob, which leaves the server out.

| | before (0830cbd) | after (069176a) |
|---|---|---|
| the ear, loudest | 0 | 79.3 |
| level on the song's own node | 0 | 0.543 |
| length the player learned | none | 386.4 s |
| the song from the server, on a fresh node | 0 | 0.541 |
| the same bytes from a blob | 0.540 | 0.542 |

So the server was the cause. Both audio contexts ran in both builds, and an oscillator read 1.0 before
the fix, so the graph was never at fault and neither was a suspended context. WebKit went on
running the song's clock on a file it could not learn the length of, and gave the graph silence.

Then the show soak for ten minutes at 069176a (`npm run nativesoak -- --show --minutes 10`): PASS.
Sound reached the ear in all 11 rows, loudest 74.3 to 84.6 a minute, moving at 116 of 119 looks or
better. The first song ended and the set went on: the last row is 272 s into the second. The failed
soak ran 10,864 s into one 386 s song. The longest gap in the plate's drawing was 0.512 s.

**Not covered.** Ten minutes is too short for the memory mark. The app's System audio tap opened
and ran (48,000 frames a second, two channels, no problem named), but nothing was playing on the
Mac, so its 0 says nothing about whether it hears. The audio interface was not plugged in. Both are
now steps in `docs/plan/needs/14g-1-interface-mac.md`.

## Found

- **54r-1n-s9** (S, AG) the soak's `songs` list in page.json misses a change the app makes by itself:
  it named one song while the rows show two. The list is written only where the soak starts the next
  song, and the app's own player most likely got there first. Take it from the rows' `song.src`.

## Notes

- **54r-1n-s3**: unchanged, the mark reads the ear and not the Mac's output.
- **54r-1n-s4**: a healthy ten minutes to set the bars by: stall 0.512 s against 2 s, moving looks
  116 to 120 a minute against half, loudest level 74.3 to 84.6 against above zero.
- **54r-1n-s**: the 3 h soak wants a build at or after 6c46e85b. An earlier one fails the sound mark.
- **14s-2**: the second song is heard in WebKit, 80.3 against the first's 84.6. The third is still to be read.
