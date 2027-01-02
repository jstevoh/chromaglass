# The red check for bare glass after Clear

Ships: none

The owner was asked whether a look's own oil beads should stay off after Clear until the next pour, and said yes (37x-12p, 2027-01-02). `npm run clearoil` is the check for it, on main with its three lines owed, so it can be built by brief. A check only: nothing in `src/` changes.

It runs three of the app's own stages in the frame's order, on the app's own bead field and solver class with no GPU: the clear (`makeDrain`), the bead step (`stepPlateBeads`) and the housekeeping (`makeHouse`), sixty frames a second, for ten seconds after a press with nothing poured. On main, at Acid Trip's dial and at four places in the bead step's half-second count:

- `off`: the beads are back at frame 2, 12, 21 and 22 after the press, and reach 42 to 49 where 40 or 41 stood before it. Wanted: none in ten seconds.
- `stale`: the same when a reading of the old liquid lands for twelve frames after the press, as the GPU's late readback can. A hold that lets go at the first wet frame passes `off` and fails here.
- `bare`: the app pours 5.0 of dye in the middle of the cleared dish by itself, in all four runs. Wanted: none.

Held beside them, true today: a pour brings the beads back within a second and a half (14 frames today), also when it comes two frames after the press; a look laid after a Clear gets its beads and its safety dose; an empty dish nobody has cleared still gets its safety dose; Clear on an upper layer takes nothing off the plate. Three controls of the file's own: a hold that lets go after half a second of wet readings passes every line, one that never lets go fails the pour (never back in ten seconds), one that lets go at once fails `stale`.

A trial build (not in this PR) turns all three lines green, 11 of 11, and brings the beads back 44 frames after a pour. `npm run clearbeads` stays 9 of 9 with it; its stand-in layer gains the field the trial tells at a Clear, so that the build does not crash it the way `dropMoveRef` did.

## Found

- **37x-12p-1** (S, open, check `npm run clearoil` line `bare`): after a Clear the app pours on the dish by itself. The housekeeping (`src/engine/frame/house.ts`, "Emergency seeding") drops a dose of dye in the middle of the lead plate about every five seconds while it is empty, which is there so a show never opens on black. It is to wait until the next pour, as the beads do; an empty dish nobody has cleared keeps it.
- **37x-12p-2** (idea, S): a hold ends when dye is seen on the plate. A pour of ferrofluid alone lays no dye, so it would not end one. No look with beads carries ferrofluid today.

## Notes

- **37x-12p**: decided, yes, and its check is on main. Music and Evolve still pour on a cleared dish when they are running, and that is a pour: the beads come back with it. What a finished Drain does is not changed by this.
