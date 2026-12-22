# The phone's Draw screen fits the Stir bar: the layer tile moves to the header

Ships: 47f-7

The Stir bar (47f) made the phone remote's tools eleven, so its tool rail held twelve tiles with
the layer, and browser2's "The remote's Draw screen" (`npm run draw`) went red 2 of 90 on main:
the tool count was still ten, and the layer tile sat 52 under the bottom bar (its foot at 756,
the bar's top at 704, on a 390 × 844 phone). The rail had 564 between the header and the bar;
twelve tiles at the design system's 48 floor with 4 between need 628. Nothing honest finds 64
more: two columns take 68 off the wall's width, and trimming every pad, gap and fade still
leaves the column about 30 short.

The layer is not a tool: it says which plate the strokes go to, as the iPad's layer row does in
its header. So on the phone, upright and on its side, the layer tile (still 64 × 48,
`draw-layer`) sits in the header beside the link banner and its live mark, and the rail holds the
eleven tools. Upright, the bottom bar's top fade went from 24 to 12 (the bar 140 → 128) and the
pad and rails stop 8 above it (`foot` 148 → 136), so the rail is 576, the eleven tools need
exactly 576, and the last tool's foot is at 704 to the bar's 716. `npm run draw`: 88 of 90
before, 91 of 91 after (the one more line checks the last tool and the layer above the bar
apart, since the layer is no longer the rail's last tile).

## Found

- **47f-7** (S, shipped here): the phone's Draw screen held twelve tiles (eleven tools and the
  layer) in a 564 rail that fits eleven; `npm run draw` went red 2 of 90 on main. The layer tile
  moved to the header and the rail fits the eleven tools.
- **47f-8** (S, open): with the layer beside it the upright link banner is 257 wide (329 before),
  and the look's name, already cut to "Lava …" at 329, no longer shows: the desk address keeps
  its 44% and Retry its width first. On a phone the banner should give the look the room before
  the address (a `RemoteLinkBanner` change, shared with Controls and Songs).
- **47f-9** (S, open): Vortex Rings back (`VORTEX_ON_HOLD` false) makes twelve tools, 620 of
  rail where the upright phone has 576: the rail would scroll and `npm run draw`'s "last tool
  tile sits above the bottom bar" goes red. Rings' return needs the rail's next layout.

## Notes

- **47f**: the phone's version of the Stir bar's tile fits now; 47f-7 is its layout fix.
