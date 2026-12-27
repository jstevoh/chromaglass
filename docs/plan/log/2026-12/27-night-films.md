# 62-1, 62-2: Glow Ink and Embers filmed on the show Mac

Ships: none

Both night looks were measured only on short takes in the lab. They are now filmed in the native app on the
show Mac, from main at 0a6a1d53, 2560x1440 at 60 frames a second, seed 7, each to a song that goes from quiet
to loud (`npm run appfilm`). Every frame was read. No code changed.

| | wanted | Glow Ink, 40 s | Embers, 60 s |
|---|---|---|---|
| mean level, quiet part (of white) | 3 to 10% | 9.8% | 7.9% |
| mean level, loud part | 3 to 10% | 8.6% | 9.1% |
| mean level, whole film | 3 to 10% | 8.9% | 8.7% |
| brightest frame | | 12.9% | 14.4% |
| frames outside 3 to 10% | | 29% | 37% |
| most the whole picture moves in one frame | under 2% | 0.73% | 0.88% |
| most it moves in a thirtieth of a second | under 2% | 1.33% | 1.09% |
| near black (under 5% of white), quiet and loud | | 49%, 50% | 47%, 45% |

Embers rises two thirds of the way in about 2.3 s (1.9 s by its law) and sinks two thirds of the way in 3.3 to
4.3 s (4.8 s by its law). The sinking is from a separate 30 s film whose song drops 13 dB, and it is rough: the
light was already falling before the song did.

**What they look like.** Glow Ink is vivid blue, green and orange dye in black water, alive in the quiet part.
Each drum's thread can be told from the last in the first seconds, and mostly cannot once the song is loud.
Embers reads as glowing coals, more than as a candle, for about 40 s, and then stops reading as a fire.

The songs: "Cut and Run" from 1:21 and "Space Fighter Loop" from 0:00 (Kevin MacLeod, CC BY 4.0), and for the
sinking "Rescue Me" (oldDog) from 2:08. This answers the two film needs; the owner's verdict has its own.

## Found

- **62-1f** (S, open): Glow Ink's film fails `appfilm`'s flicker line at 20.0 s (a pixel changes by 15.8 to the
  next frame and by 22.9 at the least to one two on; worst block 53.7 and 40.0). Looked at frame by frame it is a
  bright green stream running through one spot, not the picture coming back. Find out whether the line can tell a
  narrow fast stream from two pictures shown by turns, without loosening it for either.
- **62-1g** (M, open): once the song is loud, Glow Ink's threads cannot be told apart. A new hit is a small bright
  dot with a short tail, and the older dye is swept into whirls before the next one lands. The look is one thread a
  drum, so the water has to be calmer under the needle, or the threads fewer.
- **62-2f** (M, open, bug): at about 42 s of a loud passage Embers' liquid starts to race and the mean level falls
  from about 12% of white to 5%, with the song as loud as before. The cause is not known. From 24 to 42 s, before
  it, the orange fills most of the dish.
- **62-2g** (S, open, bug): marks of the grid show in Embers: speckled patches at about 40 s, and teeth like a comb's
  along a red edge at about 45 s.

## Notes

- **62-1**: filmed on the show Mac; the mean and the steadiness are inside their limits, the threads are not (62-1g).
- **62-2**: filmed on the show Mac; the mean and the steadiness are inside their limits, and the chorus does not hold
  its light (62-2f).
