# 57-33: the plate hears the time signature and where a song's weight falls

Ships: 57-33

The owner asked whether the plate listens to time signature or style of music (reggae, say), so that what it does falls on the beats that matter. It did neither. The bar grid (`src/lib/barGrid.ts`) folded every song by four, and Accent the One pressed hardest on the one in every song.

What it does now, all from the sound, with no style to pick:

- **Three beats or four.** Each beat's strikes are compared with the twelve before it; a song in three is most like itself three, six and nine beats back.
- **Which is the one.** The change of the twelve notes at the bar line is read as well as four broad bands. It is the strongest evidence there is on recordings.
- **Where the weight falls.** The low end's rise is measured on each half beat of the bar. Where one place outweighs the one, the full press goes there: three in a one-drop, the "and" of two under a salsa bass. `BarGrid.weighAt` is that place, and Accent the One and Plate Rock's lean both go by it. `BarNow` carries `beats`, `heavy` and `weighed`.
- **Sway and Swirl** (57-30) take one bar each; a bar of three is three beats to them now, where they turned once in four (`npm run rockbeat`: 1.00 turns a bar in three, 0.67 without it).
- **The tempo** is scored at the beat, two beats and four together, so a pattern of threes against the beat is no longer taken for the beat.
- The phone's Sound sheet says it: "Counting the one, the weight on three".

With Ableton Link or a DAW counting, their bar is used and the song's own weight kept in it; a DAW in three is counted in three.

Until it is sure, every kick is alike, as before, and at 0 nothing changes.

Measured on recordings kept out of the repository (a thousand half minutes of ten styles with marked bars, 350 takes of drummers with no click), of beats whose tempo is right, before and after:

| | before | after |
|---|---|---|
| songs in four, the one right / wrong | 15 / 12 % | 33 / 3 % |
| songs in three | 1 / 3 % | 27 / 1 % |
| reggae | 27 / 14 % | 37 / 7 % |
| drummers, in four | 27 / 9 % | 58 / 2 % |
| full presses on the weight, 153 songs whose weight is off the one | 50 % | 90 % |
| the same, the 31 of them that are reggae | 43 % | 82 % |
| the wrong tempo that is no octave, of all beats: recordings, drummers | 21, 38 % | 14, 15 % |

`npm run barweight` (new, 131 lines): nine styles on a click and wandering 3 %, every half beat of each asked and only the heavy one answering; its control weighs the same kicks from the one, as it was, and presses none of them in the two styles that leave the one empty. `npm run downbeat` 90 of 90, an estimate 0.33 ms.

Found on the way and fixed here: a kick after a gap was called the end of a fill, which pressed a one-drop, a waltz or a salsa bass at 1.5 in every bar; a gap that comes every bar is not a fill now.

## Found

- **57-33** (M): the plate knows neither the time signature nor where a style's weight falls (the owner, 2026-12-26). Bars of three are counted in four, and the biggest press goes to the one in a reggae song that leaves it empty.
- **57-34** (M, open): **the looks do not use it yet.** Accent the One is 0 in all but one built-in look, so most of them still press on every kick alike. Give the looks that press on the kick some of it, film before and after, and let a hand play the "and" (a reggae guitar's chop is as much the style as its kick).
- **57-35** (S, open): sound learn's "Each bar" (`src/lib/soundLearn.ts`, the `bar` source) still fires on every fourth beat of the clock, whichever beat that is. The grid's place and its three or four are there to use.
- **57-36** (M, open): a song in three played by a drummer alone is mostly counted from the wrong beat (five takes, 65 % of their beats, two beats off), and bars of five and seven are not counted at all. `scripts/rhythmstyles.mjs` has room for more styles: 5/4, 7/8, samba, dembow, drum and bass, and a six-eight slower than 70 a dotted beat.
- **57-40** (S, open): when a band goes from one song into the next at the same tempo with no gap, the last song's weight fades over about a hundred beats and the new one's is slow to be heard. The song's shape knows when a song ends.
