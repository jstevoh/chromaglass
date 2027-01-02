# 34a-22: the last rebuilt lens needs its by-hand lines
Need: check
Item: 34a-22
Run: npm run lensreal
Waits: the session that rebuilds lens type 6
Added: 2027-01-02

`npm run lensreal` holds every rebuilt lens to reading no clock, sound, last frame or noise, and
to a still picture on a still plate (groups 1 and 2, by the lens's name). What it cannot hold by
name is the physics: each lens needs lines that work its own optics by hand on a known plate.
Group 3 and 4 do that for Oobleck (type 3) and group 9 for mica, schlieren, opal, odd viscosity
and pearls (0, 1, 5, 7 and 8: 34a-22l), owed by name until each is built.

Nematics (4), polymer (2) and sonoluminescence (9) have their own: `npm run lensnematics`,
`npm run polymerstress` and `npm run sonofield`. Still without: pilot wave (6). It needs a field the
solver does not have yet, so its lines come with that field, from the session that builds it, in a
check of its own or in a group here.
