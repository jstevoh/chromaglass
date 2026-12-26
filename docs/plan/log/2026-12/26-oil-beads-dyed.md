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
| Oil & Water | 1.31 to 0.57 | 1.28 to 0.77 | 0.18 to 0.05 | 0.11 to 1.67 |
| Classic | 2.03 to 0.75 | 2.12 to 0.85 | 0.29 to 0.06 | 0.09 to 0.56 |
| Acid Trip | 2.79 to 2.09 | 3.96 to 3.85 | 0.50 to 0.21 | 0.14 to 1.58 |

Lower is quieter in the first three. The last is the drop having a body: near 0 is an empty circle.
Looks whose beads are empty circles: 56 to 0. The amounts had to come down: the same dyed drops at
the old amounts moved the color 3.35 (Oil & Water), 2.99 (Classic) and 11.19 (Acid Trip).

Evolve does not wander Oil Drops. While its default was 0, the rule that a look's zero is off kept
it out; at 1 it joined the pool, where a wander down would bleach the drops back into empty circles,
and one more dial in the pool moved every later draw (`npm run slowevolve`: first move after Slow is
turned up 4.0 s, then 30.5 s and red, 4.0 s again with the dial held). How many drops there are still
wanders.

## Found

- **38h-16bw** (S, open): Oil Beads sets two things at once. It lays more drops, and it also draws every drop more strongly (`bubblesDrops.ts`, `k` rises with `U.beads` up to 0.5), so a drop at 0.08 is drawn at a sixth of its real strength. An amount should not make oil more or less see-through. Let the dial lay the drops and draw each at its own thickness, then set the looks' amounts again under `beadstand`'s bars.
- **19ak-92** (S, open, bug in a check): `npm run decks` is red on `main` since #2341. Its "leave a two-projector wall as it is" line looks for the Go's own words, `keepWall(targetLook(...))`, and the Go now reads `keepWall(keepStack(targetLook(...)))` (`src/app/useLookFades.ts:306`). The behavior it measures is right on all 68 looks; only the wording it searches for is old. Teach that line to run the Go's target instead of matching its text.

## Notes

- **38h-16bp**: measured, not fixed here. Our oil body is one flat color to within a tenth of its radius of the edge (Classic 134/2/23 in the middle, 137/2/25 at nine tenths). The rounded edge the Meniscus dial gives is about 3 mm wide and changes the picture little.
- **8d-3**: the check's other line has the same fault. "Turned up to full, Evolve answers within half a minute" reads one draw (seed 5: 4.0 s). Over seeds 1 to 60 on an untouched `main` the first move comes after 13 s in the middle case, but later than 30 s on 22 of the 60 and as late as 259.5 s. So half a minute is not a promise the planner keeps, and any dial added to its pool can turn the line red by reshuffling. Not loosened here: the planner should move its next change up when the dial is turned up, and the check should ask over many seeds.
