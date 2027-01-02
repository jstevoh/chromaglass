# The logo's dye alone is read where it lies, and held to its own limit

Ships: none

`npm run showlogo -- --part=pour` has a control: the same logo with the sharp pass left out of the frame, whose dye must carry almost none of the picture's fine stripes (under 30 levels). It read 10.0 on main and goes red at -48.5 with PR 2822, which lays the logo's dye in the sharp mark's own box (37x-12e-l).

The dye did not change, the place it is read did. On main a square logo's dye lies 0.56 of the plate wide and the control reads it at the sharp mark's 0.54, so the places it reads slide across the stripes and the two colours cancel. Main's own picture read at 0.56 gives -54.9. With the fix both boxes are 0.54 and the dye reads -48.5. A stripe is 1.1 cells of the grid and a logo is poured twelve deep, so the dye can just hold it.

The logo's dye now has its own limit, 80. The still's stays at 30 (it reads -1.5), and a crisp picture must still pass 120 (it reads -206 on main and -211 with the fix). All lines pass on main's code and on PR 2822's.

## Notes

- **37x-12e**: what stands in the way of the Logo Reveal half of 37x-12e-l (the control's limit in `npm run showlogo`) is moved here.
- **37x-12**: `npm run logoreveal` has one red line on main, "a MIDI pad can be taught Reveal Logo, and a fader Logo Hold". It looks for `logoRevealBeats` in `src/lib/midi.ts`, and PR 2805 moved that list to `src/lib/midiLearnable.ts`. The pad and the fader are both there; the check reads the old file.
