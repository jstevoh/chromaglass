# 34a-22: each rebuilt lens needs its by-hand lines in lensreal
Need: check
Item: 34a-22
Run: npm run lensreal
Waits: the sessions that rebuild lens types 0, 1, 2, 5, 6, 7, 8 and 9 (4, Nematics, has its own: `npm run lensnematics`)
Added: 2027-01-02

`npm run lensreal` already holds every rebuilt lens to reading no clock, sound, last frame or
noise, and to a still picture on a still plate (groups 1 and 2, by the lens's name). What it
cannot hold by name is the physics: each lens needs lines that work its own optics by hand on a
known plate, as group 3 and 4 do for Oobleck. Those lines are written with the brief for each
lens, red on main until the lens is built, and the build takes the lens's name out of `--owed`.
