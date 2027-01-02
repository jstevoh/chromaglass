# 57-96b: the off-beat hand comes back after a skip or a silence

Ships: 57-96b

After a DJ's cut, a seek, a beat dropped by a band or a few silent bars, the hand on the off-beat (the reggae chop, the
snare on two and four) stood still, in most songs to the end, and the press on the one could stay a beat out.

**Why.** The grid numbers the beats and adds up what each holds on its number round the bar, fading by half in a
hundred beats. A whole beat cut out leaves every beat where a beat is due, so nothing was noticed: from there on two
counts were added together, and neither stood out for about a minute. A cut of part of a beat was noticed, but the new
count was given beats from before the cut as its own.

**What changed** (`src/lib/barRecount.ts`, told by `barGrid.ts`). The shape of the last eight beats is laid over the
shape of the bar before them, turned by one, two or three beats; where a turn fits and no turn does not, the numbers
move by that much from the beat where the song jumped, and what was known is kept. Where the shape does not say, the last bars alone can outvote the long
count. After a cut of part of a beat the new count starts from the jump, not before it. A song heard to go round in
five or seven is left alone, since its bar line looks like a skip to a count of four; a song whose bar was never known
plays as it did.

**Measured.** `npm run countjump` (new): five made songs, one, two, a half and 1.4 beats cut at two places in the bar,
the same cut made twice, and a silence of 4.5 s. 82 of 224 lines red before, none after. On 626 recordings with marked beats which nothing was
tuned on, one beat cut at 30 s: off-beat hits right / wrong 73 / 190 before and 597 / 196 after in the next sixteen
seconds, 977 / 192 and 2795 / 418 from there to the minute. Nothing cut: 2909 / 456 and 3000 / 455. The one is right on
29.1 % of the songs after 46 s (10.4 % before) and 57.7 % of the drum takes (19.6 %).

**What it costs.** With nothing cut the one is right on 58.8 % of those drum takes, 63.0 % before (37.4 and 37.8 % of
the songs): a drummer's long fill is sometimes taken for a jump.

No control is added, so there is nothing for the phone's layout: every app reads the same grid.

## Found

- **57-96c** (S, open): a drummer alone, with long fills, loses the one a little more often since 57-96b (58.8 % of
  held-back takes, 63.0 % before; no change on the half it was tuned on). Worth asking whether a turn heard inside a
  fill should wait for the bar after it.

## Notes

- **57-96**: its build is in `barGrid.ts`, which now moves its numbers when a song jumps (`mendCount`). A swing told to the grid
  has to reach `BarRecount` too, or the half beats it compares are the straight ones.
