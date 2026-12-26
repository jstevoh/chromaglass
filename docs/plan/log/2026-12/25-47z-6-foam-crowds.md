# 47z-6, 47z-7: a crowd of drops packs itself, and its films drain and pop

Ships: 47z-6, 47z-7

Film Hold gave a crowd's drops one force, a push that keeps them apart. So a splodascope's drops stood where they
were poured: they did not gather, and a film between two of them never ended by itself. Two dials now add the rest
of what a real film does. Both are 0 by default and in every look, so nothing changes until one is turned. They sit
under Film Hold on the desks, in the remote, on the phone's look controls, and learn MIDI.

**Sticky Films (47z-6).** The attractive half of the disjoining pressure, as in an adhesive emulsion: a film that
has thinned to its resting width costs less than two free faces, so drops that meet flatten on each other at a
contact angle (Young and Dupré) instead of touching at a point. The item's first try pulled with e^(-h/5) against
the hold's e^(-h/2.5) and merged the drops at every strength, because its pull was strongest where the field cannot
hold a film. This one is a well whose bottom is at the width the hold already keeps (`STICK_REST`, four cells) and
whose reach is outside it, so at the resting width it pulls on nothing. The sharper film the item's audit asked for
(28k-2 (a)) turned out not to be needed for this; it still is for smaller cells.

| two drops, 96², 0.05 m dish, 2 s | centres apart, cells | flat between them, cells |
| --- | --- | --- |
| dial 0 | 41.00 to 41.18 | 10 to 10 |
| 0.5 | to 40.38 | 8 to 14 |
| 1 | to 39.83 | 8 to 16 |

**Film Popping (47z-7).** Films already carried a drainage clock (47z-3), but a crowd's film reached rest and stayed.
With the dial up a film goes on thinning, by the cube law of a thin film's flow, and as it thins a hole opens in it
by chance, at a rate that falls exponentially with what is left of the film. A film that opens lets its two drops
run together; the ones beside it stand. The dial speeds the drainage from a real film's minutes (0) by up to a
thousand times.

The first version went seven drops to one inside a second. A pop leaves an open rim, and the films beside it read
that rim as a film at its end, so each pop set off the next. A real film meets its neighbours at a Plateau border,
a fat channel of liquid that does not thin with the film; the clock now stops there (`BORDER_WIDE`). With that stop
taken out again the crowd goes 7, 5, 1 in half a second, and `foamcrowd`'s "one at a time" is red.

`npm run foamcrowd` lays seven round drops with five cells of water between them and runs three plates side by side,
five minutes on a software adapter beside two other checks, 9/9:

| | at rest | dial up |
| --- | --- | --- |
| Sticky Films 1, 2 s: contacts a drop (3.43 is packed solid) | 1.86 | 3.00 |
| film between two drops, cells thin | 4.43 | 4.02 |
| length of it that stays that thin, cells (rigid discs as close: 6.2) | 10.8 | 12.6 |
| drops left of 7 | 7 | 7 |
| Film Popping 0.5, 4 s: drops left of 7 | 7 | 3 |
| most drops lost in a quarter second | 0 | 1 |

The oil's volume read 3149 in every one of them, so a drop that went ran into its neighbour. With both up the crowd goes on packing as it pops: at 4 s it has 6
of 7 drops and 3.0 contacts each, where popping alone has 3.

The three film dials moved out of `src/types.ts`, which was at its size limit, into `src/lib/filmDials.ts`.

## Found

- **47z-6a** (M, open): the well's place and reach are in grid cells (`STICK_REST` 4, `STICK_WIDTH` 5), because the
  field cannot hold a film thinner than about four; a real adhesive film is tens of nanometres. So how far apart
  drops start to feel each other follows the grid and not the dish. Replace it when a film is carried as its own thin
  field (28k-2 (a)).
- **47z-7a** (S, open): the rate at which holes open (`POP_HOLES`, 3e6 a second before the barrier) was set so that
  a crowd pops one at a time, not taken from a measurement. The shape of the law is the published one; the number
  wants a source for an oil film in water with surfactant, or a clip of one timed.
- **47z-7b** (S, open): no look uses either dial. Splodascope and Foam Cells are the two that would; it is a look
  change, so film them on the Mac first and choose from that.

## Notes

- **47z-8** What a smaller cell costs, worked out and not built. A film is four grid cells wide, so a foam cell must be
  about fifty grid cells across for the films to leave under a sixth of the dish as water. That is about 7 cells across
  the plate at 384² and 9 at 512². The macro film the item is judged against has 20 to 30, which at fifty each is a
  1000² to 1500² grid: four to nine times 512²'s grid cells, before the shorter steps a finer grid needs. Shrinking the
  cells at today's film width gives a wet crowd (fill 0.67 at 384² with cells twenty across), and thinning the film to
  two grid cells collapses the foam (40 cells to 8). So it waits on 28k-2 (a), not on more grid.
