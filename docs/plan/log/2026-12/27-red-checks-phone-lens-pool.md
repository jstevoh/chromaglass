# Red checks for the phone's faders, the clocks, the closeup lens and the pool

Ships: none

Seven items had no check to build against. Each now has one that is red on main for the item's own reason, was green with a
fix tried in a copy and taken back, and goes red again when that fix is spoilt. No app file changes here.

| item | command | today | with the trial fix |
|---|---|---|---|
| 54i-2d-mixed, 54i-2d-batch | `npm run phonepatch -- --owed=mixed,batch` | 7 passed, 6 owed | 13 passed |
| 46-0c-g | `npm run digestclocks -- --owed=moire,cut,motor,wander,shutters,lamps,rack,beat,flow` | 13 passed, 9 owed | 22 passed |
| 38q-2g | `npm run onelens -- --owed=specks` | 13 passed, 6 owed | 19 passed |
| 38q-2e | `npm run closeupdetail -- --owed=grain,lacing,cells` | 18 passed, 6 owed | 24 passed |
| 47g-12 | `npm run filmlevel -- --owed=film,soap` | 12 passed, 8 owed | 20 passed |
| 47g-17 | `npm run pourheap -- --owed=volume,heap` | 3 passed, 6 owed | 9 passed |

What each one saw today. A phone message holding a fader and a button loses the fader's ride, and a batch of faders is one
jump. The render check's record of a frame leaves nine of the picture's clocks out. The dust on the plate is focused by the
old lens numbers whatever camera lens is picked. The closeup's grain, lacing and cells stay sharp on a plate a millimetre out
of focus. A ripple of 12.5 mm on a millimetre of water keeps 0.581 of its height a step under a film, clean water's own
figure, where the lowered tension's is 0.668. Half a second of milk adds 0.000% to a pool it should deepen by 0.625%.

`npm run remotestamp` pinned three lines of the phone's message code by their text, which the fix for 54i-2d has to change;
those three pins are gone and `npm run phonepatch` holds the behaviour instead.
`npm run marangonidrop` line 5 held a bottle at Amount 1, which with 47g-17 built stands as a heap over the hole the line
measures: the rim read 2.06 at the drop's centre. It now holds a stream at 0.1, with every bar as it was, and passes both
ways (rim 1.333 at r 0.164 today, 1.390 at r 0.175 with the trial fix). `scripts/followNumbers.mjs` is moved out of
`scripts/samelook-app.mjs` unchanged, so that two checks can share it.

## Found
- **38q-2n** (S, open, a design question before it is a build): with the camera pass on, Back Depth does nothing to the
  camera's own depth of field. The camera blurs by Focus and Aperture against one height a pixel, never below zero, and a
  pixel that sees the back plate through the front one has no height of its own to give. Measured with a camera lens picked:
  Back Depth 0.05 and 0.5 give the same picture's blur to every digit (0.81 and 2.24 levels). Two ways: the back plate put
  through the closeup's own disc before the camera, at the camera's stop, or a signed height so that below the front plate
  can be said.

## Notes
- **38q-2h**: no check written; the item is not ready to build. The old ring does still draw with the camera pass on and a
  camera lens picked (Depth of Field 0 to 1 moves the outer quarters by 11.83 levels and the middle by 0.00). The item says to
  switch it off there because the camera has its own blur, but that blur is blind to Back Depth (38q-2n), so taking the ring
  away today leaves a deep back plate as sharp as the front one. 38q-2n first.
- **54i-2d-mixed**: the item says to split the tile, its numbers to the ride and the rest to the batch. That lands one tile
  in two halves, 60 ms apart at the default delay. The check wants the whole tile together at its own moment, so the toggle
  waits with its numbers.
- **38q-2e**: judge it with the light averaged over the disc before it is clamped, and by what the grain lets through and
  not by the grain: averaging what is already clamped greys the bright cells, and averaging the grain itself loses the
  lightening it does on the whole (0.35 of it left on the back plate, where averaging what it lets through keeps 1.03).
- **47g-12**: the soap in the water has no film texture. It pulls through `tensionDrive`, so a build that reads only the film
  leaves the soap lines red.
- **47g-17**: the film has to reach past the drop it lies on (47g-19). The hand-laid drop with its film stopping at the
  drop's own edge makes no thinning ahead and no rim: 1.00 and 1.00, against 0.44 and 1.40 with the film 15% further out. The liquid is not held to one pool's
  depth as the film's share is: a narrow stream on a tenth of a millimetre adds four times what is under it.
