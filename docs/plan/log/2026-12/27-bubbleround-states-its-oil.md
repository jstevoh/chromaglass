# The bubble roundness check states the oil it was set on

Ships:

`npm run bubbleround` was red on main at 6cd1eaf and at 59bfa50, 10 of 11: "the control draws beads on the pocket's window"
read 30 levels where it asks for more than 30. The line drew at the app's default Oil Beads, and 38r-2c (PR 2526) lowered
that default from 0.08 to 0.07, which the owner chose. PR 2526 also redrew the drops, so both were measured, the control's
reading inside the pocket:

| | Oil Beads 0.08 | Oil Beads 0.07 |
|---|---|---|
| before PR 2526 (d827585) | 35 | 30 |
| at PR 2526 (c51a1e7) | 35 | 30 |
| main (59bfa50) | 35 | 30 |

The default is the whole cause; the new drawing moves nothing here. PR 2526's "11/11" was Antigravity's run from before the
default was lowered. The line now states 0.08, the amount its bars were set on (2026-12-07), as it already states both bubble
dials. No bar moved, and the app keeps 0.07. The line above it, the bead across the rim, was close as well: 13 against 12, 15 now.

## Notes

- **38h-19** A check that draws oil beads and asks about something other than the default states its own Oil Beads, as it states Bubble
  Glow and Bubble Tint: the next change of the default would move it otherwise.
