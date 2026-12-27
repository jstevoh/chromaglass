# 59-57b: Closest Viewers filmed at its three steps, and what the kick's one-frame jump is (2026-12-26, 12:45 AM Pacific)

Ships: 59-57b

Closest Viewers (Far, Middle, Close) had its rule proved in the lab and nobody had seen it on a real
picture. It was filmed in the Mac app on the show Mac at b894d80: fifteen takes of 20 s at 1920x1080 and
60 fps, one seed, the same song at every step. How much of the picture's brightness changes in a typical
tenth of a second, in percent:

| Take | Far | Middle | Close |
| --- | --- | --- | --- |
| Lava Pop | 4.74 | 1.52 | 0.77 |
| Bass Drop | 6.92 | 4.27 | 2.50 |
| Lava Pop, Plate Rock at 1 | 4.08 | 1.53 | 0.83 |
| Lava Pop, a Tilt held at its end | 6.43 | 1.46 | 0.80 |
| Bass Press | 0.19 | 0.15 | 0.17 |

The Bass Press take is nearly still between notes, so its typical number says little; its biggest change
does fall with the step, 8.0, 3.7 and 1.5.

The owner saw the page and left the choice to us. The choice: Close stays as it is, and the hand's own
Press and flick stay softened at Middle and Close, which was the open question of 59-57b. Nothing is tuned.
What the page could not show is said plainly: a held Press and a flick are hand gestures and were not
filmed, so for those two the choice rests on the lab's numbers (`npm run viewers`), and the rock at Close
cannot be seen by eye (59-57o below: it is barely there at Far either, so the setting is not what hides it).

No code changes here. The same films were used to find what makes the picture jump on the frame after each
kick, because a jump of one frame is what a near seat notices most.

The films also showed a white disc and torn colour in Lava Pop at Far, and a soft straight edge in Bass Drop.
Those are PR 2399's, with their own items and log entry.

## Found

- **59-57k** The frame after each kick in Lava Pop jumps, at every step of Closest Viewers. Median change
  from the frame before, in percent, over 31 kicks, from one frame before the kick to three after:
  Far 2.48, 3.35, **6.15**, 3.79, 3.18; Middle 0.59, 0.92, **2.04**, 1.23, 0.95; Close 0.23, 0.40, **0.93**,
  0.62, 0.40. So Close makes it 6.6 times smaller but does not remove it: it still stands 1.5 to 2.3 times
  above the frames beside it. The pools are pushed outward whole by 2 to 3 pixels. Nine more takes, each
  with one thing off, found the cause: the kick's own press cord (`kickHit > areaPress`, `kickSqueeze` in
  `src/lib/musicCords.ts`). With Beat Squeeze at 0 the jump is 2.82; with the kick's pours pulled as well it
  is still 2.47; with the kick's press pulled instead it is 0.45, level with its neighbours. The cord's palm
  comes down in 0.02 s, which at 60 frames a second puts 83% of the whole stroke in the first frame, and a
  squeezed film flows out as fast as its gap closes, so the flow lands in that frame too. Suggested fix, not
  made here: `PRESS_ATTACK_S` 0.02 to 0.05, which spreads the stroke over three equal frames (0.33 each, read
  on the real gate) and is still inside what `npm run musiccords` pins. It moves seven looks, at Far as well,
  and those looks were given this cord because it reads as more on the beat, so it wants a check that is red
  first, a film before and after, and the beat lock of the seven looks read again. Start it after PR 2399,
  which is in the same files. Not filmed: the kick's press pulled with Beat Squeeze left at its normal 1.
- **59-57o** Plate Rock can hardly be seen in Lava Pop, at any step. At 1 instead of the look's own 0.3 the
  picture's slide is the same within the reading (Far 11.3 against 11.8 pixels RMS at 1920 wide, Middle 5.5
  against 5.4, Close 1.7 against 1.6), and at Far with Plate Rock at 0 it is 11.8 too, so nearly all of that
  slide is something else. By eye on stills it cannot be found at Close and is faint at best at Far. Likely
  reason, from reading the code and not tested: the drag of the cover glass in `src/lib/plateRock.ts` is
  multiplied by Frame Sway, which is 0 by default, so what is left is the tilt alone. To do: read the rock
  with Frame Sway up, then decide whether Plate Rock should move the glass by itself.

## Notes

- **59-57a** The film half is answered above. What is left is the nearest seat at the 12-30 rehearsal, and
  its need file now says only that.
- **57-19** Classic's churn between beats comes partly through the same cord as 59-57k, so read both before
  changing either.
