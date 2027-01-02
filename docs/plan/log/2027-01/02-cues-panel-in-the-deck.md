# The Cues panel in the deck shows its looks again

Ships: 10-go-i

`npm run layout` read 114 of 115 from the merge of 10-go (PR 2759) on: with every panel in the deck, at 1024×700 and 1920×1080, all 97 looks in the Cues panel's list were out of reach.

**The cause.** A panel docked in the deck gives the Cues panel 189px. Its rows that do not shrink came to 187: the set's name and buttons 66, and a footer of Fade, Go on and Go at 121. The list takes what is left, and had 8px, its own bottom padding. Before the Go on row it had 38, half a chip with no name, which the check still counted as reached. So the row finished off something already too tight, and the hand fade (10-go-t) would have added one more.

**The fix.** Everything but Back and Go sits in one box that scrolls when the panel is too short, and the list never goes below 104px, one look with its name and some of the next row. Back and Go stay at the bottom edge. In a panel with the room nothing overflows: in a column at both window sizes, the twenty-odd boxes the panel is made of (the set's name, its buttons, the list, Fade, Go on, Back, Go) measure the same to the pixel as on main.

**Measured.** Looks out of reach in the deck: 97 before, 0 after, at both sizes. `layout` 115 of 115. The check now also asks that a whole look, picture and name, fits in the list with Go on the screen: main's panel reads "shows 8 of a look's 74px" and fails it, this one passes.

## Found

- **10-go-i: the Cues panel's list squeezed to nothing in the deck.** Fixed here.
- **10-go-j: Fade is one scroll away in the deck.** With 189px there is no room for a look, Fade and Go on together. If the owner plays from the deck, a deck panel of two widths, or a taller deck, would show them all at once.
