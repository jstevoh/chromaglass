# 59-57b, 59-57c: the hand's Press and flick, Plate Rock and Bass Press take the room's share too

Ships: 59-57b, 59-57c

Closest Viewers (59-57, 2026-12-24) scaled what the beat does to the whole picture by the nearest seat's
distance: 1 at Far, a half at Middle, a quarter at Close. Four more things move the whole picture and were left
out: a hand's held Press (its palm is 30 plate cells, the whole glass), a flick of the dish, Plate Rock and Bass
Press. A near seat is given them at full size while the beat beside them is softened. Each now takes the same
share, on the real quantity, with nothing painted over the result:

- **The hand's Press**, held on the plate or sent from a phone or the assistant: the palm's three bowls are the
  share as wide at the same rate, so the same depth (`handPress`'s new last argument, `PALM_RADII`; the sent
  press in `engine/gesture.ts`).
- **A flick**: the spin it adds to the dish is the share of what it added (`engine/inbox.ts`), as the motor
  and Auto Spin already are.
- **Plate Rock**: the dish tips to the share of its slope. It is the sine of the tilt that is scaled, after
  the 70° cap, because the slide of a film down a slope goes as the sine: 28° at Middle and 13.6° at Close when
  the dial is past real (`rockSwing`'s new last argument).
- **Bass Press**: the cord's palm is the share as wide at the same depth (`engine/frame/stepMusic.ts`).

Far, the default, is the show as it was, to the bit: every one of the four is checked against the number it gave
before, with the share left out and with it at 1.

What `npm run viewers` measures (30 lines before, 45 now; forty pools on a 192 plate, the real solver):

| | Far | Middle | Close |
| --- | --- | --- | --- |
| Hand's Press, gap closed (sum over the plate) | 71.43 | 17.86 (0.2500) | 4.46 (0.0625) |
| Hand's Press, deepest cell | 0.023659 | 0.023659 | 0.023659 |
| Hand's Press, picture changed while held | 0.807 | 0.259 | 0.081 |
| Bass Press, gap closed | 19.77 | 4.94 (0.2500) | 1.24 (0.0625) |
| Bass Press, picture changed while held | 0.239 | 0.071 | 0.022 |
| Flick, spin added (rad/s at the default) | 1.885 | 0.942 | 0.471 |
| Plate Rock, sine of the tilt at the cap | 0.940 | 0.470 | 0.235 |
| Plate Rock, picture changed at the far swing | 0.458 | 0.247 | 0.128 |
| Plate Rock, colour's centre slid (cells) | 3.54 | 1.77 (0.499) | 0.89 (0.2505) |

59-57c asked for Plate Rock to be measured before anything was scaled: one rock at the dial's 1 changes 0.458 of
the picture where the whole glass kicked at the default Squeeze changes 0.379 in the same run. It reads like
the press's, and more, so it takes the press's rule. The check compares those two readings of its own run.

59-57b was logged as the owner's call ("the player sees what the hand does and chose it"). The night's brief
asked for it built, so it is built, and the call is still the owner's: Far is the default and changes nothing,
and the room's setting is the only thing that turns it on. What the measurement adds to the call: a held Press
is the largest whole-picture event the plate has (0.807 of the picture at Far against the kick's 0.379), and the
audience did not choose it. Need `docs/plan/needs/59-57b-hand-press-near-seat.md`.

Checks: `npm run viewers` 45 of 45, 30 before (15 new: 7 in node, the app's own functions and the engine's own
lines cut from the source and run, each with a control that fails; 8 in the lab, the hand's palm, the bass's
hand and one rock on the real solver). `npm run rockbeat`'s source pattern follows the new call. `npm run
heldpress`'s bundle exports `viewerShare`, which the two press bodies it runs now call.

`src/lib/areaCords.ts` (the cord's palm) and `src/sim/fluidSimulation.ts` were not edited: open pull requests
change both. Bass Press's share is applied where the frame hands the palm to the plate.

## Found
- **59-57g** (S, open): a hand's tilt of the plate (the phone's tilt and the Tilt knobs, `stepHandTilt` and
  `tipPlate` in `engine/frame/stepDish.ts`) is not softened: its held slope joins Plate Rock's swing in
  `plateSin(hold, swing)` unscaled. It is a slow slide of the whole picture that the player holds. Measure a
  held tilt's slide as `viewers` does the rock's and decide whether it takes the share.
- **59-57h** (S, open): left alone on purpose, each local or the player's own: the Spin tool's hand on the dish
  (the hand turns it at the hand's speed), the "light" act's burst (`engine/acts.ts`), a drop's crater
  (`dropSplash.ts`) and the bubbles' squeeze (`speciesPoll.ts`). If one of them reads as whole-picture motion
  from the near seat at the 12-30 rehearsal, it takes the same rule.
- **59-57i** (S, open): `scripts/lookstills-entry.ts` keeps its own copy of the frame's Bass Press and Plate
  Rock lines with no share. Stills are taken at Far, so they are right today; a still asked for at Middle or
  Close would show Far's. Point it at the frame's own lines or hand it the share.
- **59-57j** (S, open): in the lab a hand's Press laid for nine steps and then not laid leaves 0.771 of the
  picture changed after twenty more steps (0.807 while held) and the gap it closed still mostly closed (67.3 of
  71.4), where the kick's and the bass's hand give the gap wholly back. The lab's replay stops laying; it does
  not run the app's own lift. Whether the app's glass comes back as slowly after a hand lifts is
  `npm run heldpress`'s question; read it there before calling it a fault.

## Notes
- **59-57a**: the film of the three steps should now also show a held Press, a flick, Plate Rock and Bass Press
  at each step; the need file `docs/plan/needs/59-57a-closest-viewers-film.md` is left as it is for the thread
  that films, and `docs/plan/needs/59-57b-hand-press-near-seat.md` carries the four.
- **59-57d**: a share read from the room (any value, not three steps) reaches all of these through
  `viewerShare`, the one place the step becomes a number.
