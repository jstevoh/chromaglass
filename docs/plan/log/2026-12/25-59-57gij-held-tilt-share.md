# 59-57g, 59-57i, 59-57j: a held tilt takes the room's share too, and so do the stills

Ships: 59-57g, 59-57i, 59-57j

Closest Viewers (59-57) scales whatever moves the whole picture together by the nearest seat's distance: 1 at
Far, a half at Middle, a quarter at Close. Three things were left open when the hand's Press, the flick, Plate
Rock and Bass Press took it (59-57b, 59-57c).

- **59-57g, a tilt the player holds.** The Tilt knobs and the phone's own tilt lean the dish, and the film runs
  down the slope. The question was whether that is the picture moving as one or something slower and local.
  Measured on the lab's forty pools, one knob held at its end at Far: the colour slides 1.16 cells
  in half a second and 2.91 in one, and 0.154 then 0.362 of the picture has changed. The whole glass kicked changes
  0.379. So it is a slide of the whole picture and takes the rule: `tipPlate` (`src/lib/handTilt.ts`) has a last
  argument, the share, on the tilt itself after the corner limit, and `stepDish.ts` hands it `viewerShare`. The
  flow in a thin film goes as the slope, so the colour runs the share as far: 0.58 cells at Middle and 0.29 at Close in half a second (0.501 and
  0.251 of Far's), 0.192 and 0.098 of the picture changed at one second. Plate Rock's own
  swing arrives already scaled (`rockSwing`) and is not scaled twice. Far is the same numbers to the bit.
- **59-57i, the stills.** `scripts/lookstills-entry.ts` has its own copy of the frame's lines and gave none of
  them the share, so a still asked for at Middle or Close showed Far's picture. Its Bass Press, Plate Rock, held
  tilt and lamp sway now take it from the look being photographed. Every shipped still is at Far and unchanged.
- **59-57j, is the glass slow to come back after a hand's Press?** Not a fault. The lab's replay stops laying
  the palm and leaves only the glass's own spring, which works against the film's suction and takes about 24 s
  to come half way at the default look (38l, by design). In the app with Fingering up, `PressLift`
  (`src/lib/squish.ts`) opens the film again over 1.2 s after a 0.15 s pause, and `npm run lift` holds that
  (over 0.9 of rest where the spring alone is under 0.5). With Fingering at 0, the default, the app too has only
  the spring.

`npm run viewers` gains the held tilt in node and on the lab's plate and the stills' four lines; each new line
failed on the code as it was. One more line pins that the share is taken once: six made ways to soften a tilt or a
swing twice, or not at all, each fail it. The held tilt's picture bar is two thirds of the seat before (it reads
0.53 and 0.51). The phone's slider is already there and the softening is in the shared engine, so
no phone file changes.

The film of Far, Middle and Close still to be made (the two 59-57 files in `docs/plan/needs/`) now includes a held
tilt.

`npm run oillift`'s last line was red on `main` since #2272, on a spelling: the step's call to `hsBody` ends
`closedB, closedK)` where the pin read `...closed]`. The tilt still arrives. The pin reads the line as it is now,
and still fails when the room's share is dropped from the call or the swing's two parts are swapped.

## Notes

- **59-57h** stays open: the Spin tool's hand, the light act's burst, a drop's crater and the bubbles' squeeze are
  local or the player's own. The 12-30 rehearsal says whether one of them reads as whole-picture motion.
