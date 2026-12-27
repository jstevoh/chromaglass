# Every dial on the desk's Macro panel shows again
Ships: none

`npm run deskreach` was red on main: at 1440×900 on Perform, one click on Macro's name showed 12 of its 13
dials. Fine Edges (47a-3) was the thirteenth, and at six to a row it fell to a third row under "All of Macro
Closeup". The Macro panel now sets seven to a row, in the same 400 px.

| | before | after |
|---|---|---|
| `npm run deskreach`, Macro's dials after one click | 12 of 13 | 13 of 13 |
| `npm run deskreach` | 32 of 33 | 33 of 33 |
| a dial's cell on Macro | 59 px | 50 px |
| the widest word in Macro's names (Length, Across) | 39 px | 39 px, none broken |

- **Only Macro takes seven.** Other panels carry words like Iridescence that 50 px would break in the middle.
- **Tried and taken back:** a panel 464 px wide, which kept the 59 px cell. `npm run desklayout` holds every
  deck panel to 400 px.
- **The phone** needed no change: its Macro Closeup is a list that scrolls. With Scale on Macro, every slider
  scrolls onto the screen and is what a finger lands on, at 390×844 and 844×390; Shot Length is there
  when Camera is Auto and the two Macro Aim sliders when it is not, as before.
- **Room left:** fourteen dials fit on the desk's panel. A fifteenth needs another answer than a narrower cell.
