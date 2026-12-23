# 59-20: cut gels, black card and a slit-scan camera

Ships: 59-20

Two kinds of visual in the collected shows had no look of ours, or one thin one: flat shapes in
motion (31 films) and tunnels (14). Five looks now:

| Kind | Looks |
|---|---|
| Flat shapes in motion | Cut Gels, loose pieces slid about; Gel Tiles, a glass of them turning in a wave; Black Card, the liquid through holes |
| Tunnels | Slit Tunnel, a ring-shaped slit; Slit Gate, two walls that meet at a line |

The first version drew its shapes, and had two laser looks and two tunnels of light. The owner
turned that down before it merged (2026-12-23): no lasers, only physical objects, as the moiré
sheets are, and camera effects as analogue as possible. So laser lines, the third kind (5 films),
stay uncovered by choice, and nothing that shipped gives off light. What is lit is the
liquid, or the bare lamp where a look wipes the liquid off (Cut Gels, Gel Tiles):

- **Cut Gels** (Settings → Effects) lays pieces of gel or card on the glass. A gel multiplies the
  light by what it lets through, so two crossed make a third colour. Pieces slide, turn and are
  lifted, which is what a hand can do; a lifted one goes large and soft. Nothing swells.
- **Slit-Scan** (Settings → Effects) is a camera with a slit for a shutter, its film running past
  without stopping. The film is kept, 1,024 places by 2,048 rows, 16 MB, where whole pictures ten
  seconds deep would be 2.2 GB, and shown in perspective.

`npm run cutgels` (software WebGPU, half a minute, 18 checks):

| Asked | Measured |
|---|---|
| Over a plate with no light on it, Cut Liquid at 1 | brightest byte 0 in four looks, 5 through the card; as they ship the bare lamp shows, 205 in Cut Gels and 158 in Gel Tiles |
| Pieces crossed let through the product of both | 100% of 42,976 points; the top piece alone is right at none of the 10,040 that are crossed |
| Black card black, its holes clear | 100% of 13,310 points, 100% of 8,791; the same with the card half laid (the holes were up to a quarter dark there) |
| Pieces on the widest wall, 7,680 × 1,080 | 690 of the 1,024 there is room for (at 512 the last tiles were lost) |
| Off | the same frame to the byte |
| Blue shown for a second reaches down the tunnel | 0.247 of the short side out, 0.244 by the sum; the same at 30 and 120 frames a second |
| Frame flashing over three times a second, five kicks and snares a second | 7% at most (Black Card); card put on and off by the drums reads 69% |
| What there is of a kind at the moment a look change swaps it | 0.05 at most; 0.50 to 1.00 before |

## Found
- **59-20a** (S, open): a projector given one plate alone (`plateSources.ts`) shows neither. A
  source of its own would let a rig throw the gels from one projector and the liquid from another.
- **59-20b** (S, open): the slit-scan film follows the song's level. It could follow the build
  itself (`songShape.ts`'s tension), once a cord can read it.
- **59-20c** (M, open): a piece of the performer's own: an SVG or a word cut from the gel or the card.
- **59-20d** (S, open): `npm run cutgels` proves the chain, not that the app calls it
  (`engine/frame/draw.ts`). A Mac check that opens Cut Gels in the app, reads the wall at dimmer 1
  and 0 and sees the pieces move would.
- **59-20e** (S, open): the gels go on after the Camera setting's lens, so its blur, bloom and grain
  miss the cut edges. No look here sets Camera. Laying them on the plate's own scene, before
  `cam.draw`, would put them under the same glass as the liquid.
