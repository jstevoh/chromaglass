# Read the solver half of the rides check with the rock that follows the song
Need: mac
Mac: mbp
Item: 57-30
Run: npm run rides
Waits: nothing
Added: 2026-12-27

57-30 changed what the Plate Rock hand does through a song and left its reach, its slider and the glass's own
pendulum alone. `npm run rides` prints all of those, then runs the solver, which does not finish on a cloud
machine. The half that does finish has two lines red (20.77× and 1.334), the same on main without the change
(57-30c). Run it on the Mac and list every FAIL line. Any beyond those two wants the same run at the commit
before 57-30 merged, to tell this change's from an older one.
