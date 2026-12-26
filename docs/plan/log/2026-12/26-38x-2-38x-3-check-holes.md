# Checks for the spin cord and the second press, tightened while landing them

Ships: 38x-2, 38x-3

The Antigravity branches for 38x-2 and 38x-3 were carried together. One review pass on each
found faults that left every check green, so the checks were closed before the merge, and the
desk's "Driven by" row now reads the pulled cord through one exported `drivenBy`.

## Notes
- **38x-2** Not run here: `rotationfade` and `spin` need a presenting GPU. Their new lines drive the spin cord and read it back.
- **38x-3** The lab line in `areacords` passed on the branch as it was (39/39, software WebGPU) and is unchanged by the carry.
