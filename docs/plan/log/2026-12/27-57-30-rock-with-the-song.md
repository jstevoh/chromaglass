# The plate rocks with the song: small in the quiet, winding up in a build, one big tip on the drop
Ships: 57-30

The owner liked the rocking on the TV and asked for it "linked to the music in intelligent ways". Plate Rock
had tipped nearly every look on the one and the three since 57-7, but the same way and to the same height
from a song's first bar to its last: a breakdown with no drums was rocked at 1.39 where the verse is 1.40.
The passages were already heard (`SongShape`), and nothing about the rock read them.

Now the hand is told (`hearRock`, src/lib/plateRock.ts, rockStyles.ts), once a frame, before the kick. It is
told and not patched with a cord, because a cord onto Plate Rock is kept to the few looks whose frame may
move, and because a cord could only make the same rock bigger. On two made club songs (`npm run rockbeat`):

| | before | now |
|---|---|---|
| a steady passage | 1.40 | 1.41 |
| the quiet first bars | 1.26 | 0.45 |
| the breakdown | 1.39 | 0.21 |
| beats of the build's last half the hand swings straight across | half | all |
| the build, its whole bars one after another | 1.43 1.41 | 1.05 1.39 |
| the drop's tip | as any beat | 1.96, then level |

A build winds the hand up by its beats as well as by how loud it gets. The first version went by loudness
alone, which suits a made riser. On six real tracks the builds that ran into a drop only reached 0.23, 0.32,
0.71 and 0.90 of it, so on the quiet two the hand fell to half its lean and stayed there. It now winds all the
way in twelve beats, slow and then fast: 0.50 to 1.10 on the 0.32 one.

Rock Style is new, on the desk, the remote and the phone: Rock as it was, Sway for one slow lean a bar, Swirl
for the lean run round the rim once a bar. Nine looks have a style that suits what is in the dish
(`ROCKING`, src/presetsPace.ts).

A tilt moves only the colour heavier than the rest, so on an even look the hand can hardly be seen. The
liquid's own slosh shows it, and hears the rock only as far as Frame Sway, which was 0 everywhere but Bass
Drop. Five looks were filmed on a real record, before and after, and one was kept. How far the whole picture
slides, % of its width a second, before and after:

| | quiet | build | after the drop | kept |
|---|---|---|---|---|
| Red Cabbage, first try | 4, 7 | 4, 13 | 3, 8 | yes, with the swirl fixed below |
| Crowd Plate | 5, 10 | 6, 10 | 4, 10 | no: the whole picture, all through, and no build or drop in it |
| Soap Film | 4, 3 | 2, 4 | 4, 4 | no: nothing in it could be tied to the song |
| Clock Glass | 1, 3 | 1, 10 | 1, 4 | no: a trial, and its dark beads filled with white specks |
| Oil & Water (no slosh) | 3, 2 | 2, 2 | 2, 2 | the rock alone cannot be seen on it |

Both swirls were busiest in the build and slowed after the drop, because a swirl ran at twice the pace in a
build. It keeps to once a bar now and only its lean grows. Worked out from the hand's path on the same record,
Red Cabbage's cover glass, which takes the whole picture with it, slides through the build at 0.79 of its
speed in the steady passage where it slid at 1.55, and the drop's throw is the fastest at 1.60.

Red Cabbage was filmed again with that. The build's slide fell from 13.4 to 9.8, the half second after the
drop went from 13.5 to 14.9, and both of the drop's throws can be seen on the film, where the first try's
could not be told from the build. Two things are still short of what was wanted. The build slides about as
fast as the steady passage (9.8 against 9.6), so it winds up in the hand's lean and not to the eye. And the
quiet is nearly twice as busy as before the change (3.9 to 7.0).

## Found
- **57-30** (M, new, the owner's ask of 2026-12-26): the rock follows the song's passages, a rock style per look,
  and up to three more looks whose liquid sloshes with it (one, chosen on film). What shipped is above.
- **57-30b** (S, new, idea): the drop's tip comes 1.2 to 2.3 beats after the beat lands, because the ear waits
  about half a second to be sure of a drop. The TV app hears its
  drop 0.17 to 0.38 s after it lands (chromaglass-tv's pulse); do the same here for the rock.
- **57-30c** (S, new): two lines of `npm run rides` have been red on main since 57-7 (20.77× and 1.334, the
  same with and without this change). They hold the rock to the slow cross-over 57-7 replaced. The lines want
  rewriting for the bar-paced rock, not a wider bar.
- **57-30d** (S, new, a judgement): the first beat after a quiet opening is heard as a drop, and so is the kick
  coming back after a breakdown, so each gets the one tip. Kept, because the beat does land there; say so if it
  reads as one tip too many.
- **57-30e** (M, new): on three of those six tracks the ear named no build and no drop in the first 200 s, so the
  rock stays steady all through them. Read what they do have before changing `SongShape`.
- **57-32** (M, new, after 57-31): the rock and the air together. `rock.size` and `rock.tight` are what the air
  can read.

- **57-30f** (M, new): the rock on most looks cannot be seen, only measured. On film Oil & Water looks the same
  with and without it, because a tilt moves only the colour heavier than the rest. Find what a real tilted dish
  shows that ours does not (the pool deepening on the low side, the rim drying on the high one) before turning
  anything up.
- **57-30g** (S, new): Clock Glass's dark beads fill with white specks under a swirl with Frame Sway 0.2. Cause not
  looked for. Not a shipped setting.
- **57-30h** (S, new): Red Cabbage's quiet slides at 7.0% of its width a second where it was 3.9, its build no
  faster than its steady passage, and its second drop is met by ordinary beats nearly as fast three seconds
  later. Try the slosh's share following the passage as the lean does, and film it again.

## Notes
- **57-26** (the tilt on the bar): covered by this. The rock keeps to the bar, and Sway and Swirl take one bar
  each. Close it.
