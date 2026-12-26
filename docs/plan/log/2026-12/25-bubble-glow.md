# 38h-16ap: the light a bubble bends lands where it goes

Ships: 38h-16ap

The owner's word on the bubbles after the ring work was that they are fine and still not exciting. Racking Projector Focus was the first thing measured, because on a real overhead projector that is where a bubble comes alive: on main it changed nothing at a bubble, neither its rim nor the plate beside it (0.0 of 255 at 0.45 and 0.55). The plate shader draws each bubble as if the lens were always focused on the middle of the liquid. In that one plane a bent ray has turned but has not moved yet, so a bubble can only lose light, and all it can show is a dark ring.

Now every bubble's wall is drawn as rings of rays, each ring moved by the angle Snell's law gives it over the distance the lens is focused past the liquid, and lit by the area it left over the area it lands on. Inside a bubble that landed light takes the place of the bulb's; outside it is added in linear light through the dye there. A new dial, **Bubble Glow** (0 to 1, 0 by default, the phone's Looks sheet too), says how far past, up to 4 mm. To its middle the lens is a real projector's (aperture 0.25), which loses every ray bent past about 14 degrees; past the middle the aperture opens to 0.95, a lens no projector has. Projector Focus moves the bubbles as well now.

`npm run bubblecaustic` holds the drawn light to a separate ray trace, in 43 lines:

- The worst circle of light differs from the trace by 0.001 at half the dial (0.002 in oil; bar 0.01; any other focus 0.022 to 0.075) and by 0.001 to 0.006 at the end (bar 0.02; 0.088 to 0.404).
- The light in all, drawn and traced: 0.065 and 0.065, 0.547 and 0.548, 0.791 and 0.791 for bubbles of 0.8, 3 and 8 cells at half; 0.418 and 0.422, 0.761 and 0.763, 0.883 and 0.883 at the end.
- On the plate at close range: 0 bytes differ from before at 0. The darkest ring goes from 3.3 to 65.4 of 255 at half. The dye just outside goes from 72.6 to 99.2 at the end.
- On an even grey dish the drawn gain beside a bubble is 1.120 where the trace has 1.123 (3 cells) and 1.175 where it has 1.180 (8 cells).

Nine versions broken on purpose (too bright, the rack backward, the dye's share of the ring lost, the oil ignored, the outline mirrored, the lens on the wrong side, the light shifted, the light turned half round, even ring steps) each fail it. The last is a fault the check found in the pass itself: with evenly spaced rings, a 0.8 cell bubble at the end of the dial kept 0.403 of its light within 14 mm where the trace has 0.420, and its neighbors' far haze moved its center 0.100 mm. The rings now bunch toward the wall, where the bend changes fastest: 0.418 and 0.005 mm.

At zoom 1 the whole plate's mean goes from 172.7 to 175.8 at the end of the dial: the bubbles change and the look does not. What it looks like by eye: at a quarter the black ring softens to grey, at half it is a grey shade (which is what the real dishes in 38h-16al wear), and past half each bubble wears a glow in the color of its dye.

**What it does not do.** A bubble wider than the gap is pressed flat against both glasses, so its middle is a window and shows the lamp. It does not flip the picture beneath it, in a real dish or here; only a ball smaller than the gap does. A crescent needs light from one side, which a projector's lamp does not give.

The shortcuts, each an item below: the wall bends a ray once, at the middle of the gap, along the outline's radius; one index stands for three colors; bubbles that touch each throw a whole rim; the lamp's disc is blurred along the radius only; the throw levels off at 8 mm; and the halo takes the dye where it lands.

## Found

- **38h-16ap** (M, done): a bubble's bent light lands where the lens is focused, with the Bubble Glow dial for how far past, and Projector Focus reaches the bubbles.
- **38h-16aq** (S, open): Projector Focus is close to a switch for bubbles. One 0.05 step racks the lens by more than the 8 mm a bubble's throw levels off at, so every step past the first looks alike. Its middle needs a finer scale, or the bubbles their own share of it.
- **38h-16ar** (S, open): the lamp has two sizes. The caustics blur by a half angle of 0.02 (`LAMP_HALF_ANGLE`), while the ring's own light takes the bulb as filling 0.9 of the lens's 0.25 aperture (`BUBBLE_BULB_FILL`), eleven times wider. The new pass follows each where it was already used. One measured lamp should feed both.
- **38h-16as** (M, open): the bubble's landed light in full. The wall's true normal and both its bends, the three colors' own indices (a real rim has a colored edge), the lamp's disc blurred both ways, and light off a neighbor's wall in a packed raft.
- **38h-16at** (S, open): the halo is tinted by the dye it lands on. A ray that crossed the layer at a slant took its color along the way, which matters where two dyes meet at a bubble's edge.
- **38h-16au** (S, open): only bubbles get the wider lens past the dial's middle; oil drops keep the real aperture, so a drop beside a glowing bubble keeps its black edge.

## Notes

- **38h-16i**: half the dial greys the ring without a thinner layer; the thinner layer still makes it narrower.
- **38h-16t**: the projector's glare would lift the ring too, by less and everywhere; the dial does not stand in for it.
- **38h-16al**: a rim that is a shade and not a black band, second on that list, is what half the dial draws.
