# 59-20: shapes, lasers and tunnels

Ships: 59-20

Three kinds of visual in the collected shows had no look of ours: flat shapes in motion (31 films),
laser lines (5), and tunnels, where we had one thin one (14). Six looks now, two of each, because a
look can only be judged against its own kind:

| Kind | Looks |
|---|---|
| Flat shapes in motion | Cut Paper; Liquid Tiles, whose tiles are windows onto the liquid and turn it with them |
| Laser lines | Laser Loom, one scanned beam; Laser Fans, three heads through haze |
| Tunnels and starbursts | Liquid Tunnel, the liquid running along the walls; Star Gate, streaks on two walls of it |

They are one new setting group, **Drawn Light** (Settings → Look, and the phone's Looks sheet), a
second projector over the liquid: the solver is not touched and nothing in it pretends to be liquid.
It is 0 in every other look. The figures are lists of pieces worked out in `src/lib/drawn.ts` and
drawn each as its own quad inside the post chain, where the dimmer, the flash guard and the logo
come after them and the liquid can be read back for the windows and the walls. Kick, snare and hats
each have their own part, wired by cords; the tunnels run faster with the song's level.

`npm run drawn` (software WebGPU, 45 s):

| Asked | Measured |
|---|---|
| Finite at every dial's ends, wide and upright | 1,620 frames, 12 to 1,920 pieces of 2,048, none not finite |
| Drawn Light at 0 | the same frame to the byte |
| Dimmer at 0 | brightest byte 0 |
| Liquid seen in the figure | Tiles 40% of the frame, Tunnel 98%, Star Gate 88%, Cut Paper and Laser Fans 0 |
| Walls bend by the size the rings do | 100% of points; 89% with the bend 15% larger or smaller, 45% with none |
| Liquid runs along the walls with the clock | 99.9% of points; 55 to 59% if the walls stood still |
| Speed from 1 to 4 | 0.009 of a move on that frame; speed × time would jump 15 |
| Frame flashing over three times a second, five kicks and snares a second | 3% at most; a look put out by its drums reads 100% |
| Light at the moment a look change swaps figures | 0.05 at most; it was 0.50 to 1.00 |

## Found
- **59-20a** (S, open): a projector given one plate alone (`plateSources.ts`) shows no figure. A
  source of its own for Drawn Light would let a rig throw the lasers from one projector and the
  liquid from another.
- **59-20b** (S, open): the tunnels follow the song's level. They could follow the build itself
  (`songShape.ts`'s tension), once a cord can read it.
- **59-20c** (M, open): a figure of the performer's own: an SVG or a word as the cut shape or the
  scanned line.
- **59-20d** (S, open): `npm run drawn` proves the chain, not that the app calls it
  (`engine/frame/draw.ts`). A Mac check that opens Cut Paper in the app, reads the wall at dimmer 1
  and 0 and sees the figure move would.
