# The remote on a 13-inch iPad

Ships: none

The owner wants to run the 12-30 rehearsal from a large iPad instead of a phone. The remote had never been laid
out for one: from 768 px up it was the 11-inch layout with a bigger wall.

**Draw.** At 1366 × 1024 a finger could reach 10 of 11 tools, none of the 18 bottles and 13 of 24 dyes without
scrolling a strip, and the last bottle could not be tapped at all at any of the four sizes tried. From 880 px on the
short side it now has a layout of its own: every tool on the left, every dye in two columns on the right, every
bottle in a grid under the wall, all in reach with nothing cut. The wall gives up 58 px of width for it (1150 to
1092 px on its side, 808 to 750 upright). Smaller tablets keep the layout they had.

**Controls.** The left column (pad, tools, bottles, dyes) was pinned and taller than the screen, so its lower part
sat behind the transport bar until the right column, some 10,000 px, had run out: every bottle and dye at
1366 × 1024, the tools too at 1180 × 820. This was so on every iPad, not only the large one. The column now scrolls
by itself, and the pad on a tablet's side is the wall's 16 : 9 rather than 4 : 3, because at 1180 × 820 the pad
alone filled the column and a finger looking for the tools painted instead.

`npm run draw`: 121 of 135 before with the new Draw lines, 147 of 147 after, with twelve more for Controls. Touch in
Chromium at the iPad's sizes, not a real iPad: that reading is the owner's, before 12-30.

## Found

- **54n-4b-2** (S, next PR) the controller has no watchdog on a dead link: a pulled cable leaves its socket "open"
  until TCP gives up, minutes later, with the remote still saying "Linked".

## Notes

- **54n-4b**: it matters more for an iPad on a cable, whose own address is a 169.254 one and may change at every
  replug. Next PR.
