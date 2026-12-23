# 59-9: channels in the glass, and the liquid runs through them

Ships: 59-9

Of a macro paint film in round two the owner wrote "the detailed flow of fluids through channels is
awesome. Can we build that?" Settings → Chemistry → Squish Plate has a new dial, **Grooved Glass**
(0 in every look, so nothing on the shelf changes): thirteen winding channels pressed into the
glass, each from rim to rim.

No new force. The thin gap already moves liquid by its depth squared and carries what the depth
cubed lets through; the groove is a rest gap that differs from place to place (`grooved()`,
`wgsl/fluid/shared.ts`), laid in the four places the rest gap was written. `npm run grooves`,
192², software WebGPU:

| Asked | Measured |
|---|---|
| Plain glass, dial at 0 or left out | same gap, same velocities bit for bit |
| Depth in a channel, on the land, on average | 1.65, 0.35, 1.0003 of the cover's gap |
| Speed in the channels over the land, even push | 4.06 times (plain glass, same cells: 1.000) |
| A drop's spread along the push | 1.73 times plain glass's, dye kept 1.0000 |
| Oil's volume over the channels | 0.994 |

## Found
- **59-10** (S, open): no look wears Grooved Glass yet. Film a close-up look on it and put it
  through a duel against macro films before one ships.
- **59-11** (S, open): the pattern is one size and one way up. A width and a turn for the channels,
  if the first look on it asks for them.
- **59-12** (S, open): with oil on a grooved plate a faint one-cell crosshatch shows in the dye at
  256² in the lab (not seen without oil). See whether the app shows it at its own size before a
  look with oil wears the grooves; the meniscus's pull at the channels' edges is the suspect.
