# 38h-16bq: the looks' oil beads are dyed drops, not empty circles

Ships: 38h-16bq

The thin empty circles on Classic, Oil & Water and Clock Glass are the undyed Oil Beads. The same
still at Oil Beads 0 has none of them. A drop of clear oil passes the lamp through its middle as
the plate beside it does and turns it out of the projector's aperture at its edge, so its edge is
the only mark it leaves. That drawing is right for clear oil; what was wrong is that a light
show's oil is not clear. In the real clips the oil is the part that is dyed.

So the default is now dyed oil (Oil Drops 1, was 0), and every look that lays beads lays a little
under half as many (the default 0.18 to 0.08, the others by the same share), because a colored
body is one more thing to look at and the round things on the plate already shouted. Macro Bead
keeps its clear oil: its one drop is meant as a lens. A saved look from before, with no Oil Drops
of its own, keeps the clear beads it was saved with. A saved show whose stages turn Oil Beads up
over a built-in look will have dyed drops there.

`npm run beadstand` (new, lab), three crowds pooled, zoom 1, before to after:

| | lightness moved | color moved | how hard the lines are | color in the middle, over the edge |
|---|---|---|---|---|
| Oil & Water | 1.64 to 0.58 | 1.59 to 1.14 | 0.27 to 0.07 | 0.12 to 1.31 |
| Classic | 1.57 to 0.80 | 1.76 to 0.77 | 0.24 to 0.06 | 0.06 to 0.72 |

Lower is quieter in the first three. The last is the drop having a body: near 0 is an empty circle.
Looks whose beads are empty circles: 56 to 0.

## Found

- **38h-16br** (S, open): Oil Beads sets two things at once. It lays more drops, and it also draws every drop more strongly (`bubblesDrops.ts`, `k` rises with `U.beads` up to 0.5), so a drop at 0.08 is drawn at a sixth of its real strength. An amount should not make oil more or less see-through. Let the dial lay the drops and draw each at its own thickness, then set the looks' amounts again under `beadstand`'s bars.

## Notes

- **38h-16bp**: measured, not fixed here. Our oil body is one flat color to within a tenth of its radius of the edge (Classic 134/2/23 in the middle, 137/2/25 at nine tenths). The rounded edge the Meniscus dial gives is about 3 mm wide and changes the picture little.
