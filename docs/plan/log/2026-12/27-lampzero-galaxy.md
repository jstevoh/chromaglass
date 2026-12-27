# lampzero draws Galaxy with the clear film that lights it, and reads Embers without its dark
Ships: 62-2e

`npm run lampzero` was red on main in two of its four lines, both for one look: Galaxy (59-60) came out black, on its
own lamp and at Lamp Ground 0. The look is not at fault. Galaxy is lit in Dark Field, where the lamp sits outside the
lens and only what bends its light in can be seen, and what bends it is the edges of the look's own clear film. The
check draws every look on flat pools of dye with no film on them, a plate the app is never in while Galaxy plays.

Mean light a pixel, of 765, in a cloud session:

| what is on the plate | Galaxy |
|---|---|
| the check's pools of dye | 0 |
| the pools, Dark Field off | 512 |
| the pools and Galaxy's own clear film | 83 on its lamp, 20 at Lamp Ground 0 |
| Classic on the pools, Dark Field turned on | 0 |

So a look with both Dark Field and Clear Film up is now drawn last, on the same pools with its own film laid over
them, and the check stops with an error if the film is not there with
its arms, or if the look turns out to be lit without it. Every other look keeps the plate and the picture it
had. The owner chose this on 2026-12-27; no limit moved.

Measured in a cloud session on main at e66921d with this change, 72 looks in 20 min 38 s: none black at Lamp Ground 0 and
none different from the plate before the lamp, where Galaxy failed both that line and the one that asks a look to differ on its
lamp. Galaxy now moves by 9% there, over the 6% asked. Laid on no film, the check stops with an error; a look lit by its dye
(Classic, 523) sent down this path stops it too.

That run was 3 of 4, not 4: Embers (62-2), merged the same morning, was a new red in the last line, 2% against 6%. The ground
does reach it, and the look's own dark hides it: the difference is 1.9% as shipped, 9.3% with Black Water at 0, 16.6% with
Firelight at 0 and 56% with both at 0 (Classic is 52%). The lab has no song, so the fire is at its lowest. The moiré sheets
had the same fault (27f-9h) and are read through. So a look with either dial up is now read with both at 0, and the picture
as shipped must still differ by something, so a ground that never reached it fails. The owner chose this too, the same day.
Embers then reads 56%, and with its shipped difference set to nothing the line fails.

## Found
- **62-2e** (S, shipped here): `lampzero` asked Embers for a difference its black water and low fire hide.

## Notes
- **59-60**: lampzero is green for Galaxy; the look did not change.
- **19ak-98**: still open. The film is the first thing but dye that lampzero draws, for one look.
