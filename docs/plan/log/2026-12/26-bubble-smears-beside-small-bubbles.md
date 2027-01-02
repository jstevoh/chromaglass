# 38h-16cj: a small bubble no longer paints a patch of its neighbour beside itself (2026-12-26)

Ships: 38h-16cj

Films of Fizz on a real GPU showed small bright white, pink or orange blocky smears beside some
bubbles, mostly where one touches a colour edge. The cause is the band outside the rim. A bubble's
hole in the grid runs a texel or two past its rim, so the plate shader reads the liquid from further
out there (`pastHole`, mirrored, up to six texels past the rim). A bubble of a few cells needs that.
One under a cell makes almost no hole, and still copied six cells' worth of whatever stood near it:
by an edge, the next drop's colour and shading.

The band now grows with the hole the bubble really makes (`holeShare` in
`src/gpu/wgsl/bubbleShape.ts`): none at 0.7 cells and under, whole from 1.2 cells.

`npm run bubblebeside` (new, lab52) lays 18 bubbles along an oil body's edge and measures the area
smeared beside each, in bubble areas, on the shipping shader and on two controls:

| radius, cells | whole band (before) | ships | no band |
|---|---|---|---|
| 0.5, mean of six | 13.95 | 0.61 | 0.61 |
| 0.7, mean of six | 8.03 | 0.23 | 0.23 |
| 1.0, mean of six | 5.23 | 2.31 | 0.52 |

A ring round a bubble in plain oil stays at most 4.8 levels from 0.7 to 2.5 cells (no band: 20 to 60).

Filmed on a real GPU, the share of bubbles with a bright smear beside them, before and after:
19% to 5% at 0.7 to 1.0 cells, 18% to 9% at 1.0 to 1.2 cells, and 17% to 17% from 1.2 cells up. So
this is a cure for the smallest bubbles only. Over all sizes at Fizz 1 it was 37 of 215 before and 22
of 207 after, and at Fizz 0.5, 13 of 83 and 5 of 93. The Fizz 1 count flatters the fix, since the
app had dropped from a 384 grid to 256 in part of the after take: in the two stills where both were
at 384 it was 11 of 79 and 10 of 70.

## Found
- **38h-16cj** (S, shipped here): bright blocky smears beside small bubbles by a colour edge, copied
  from up to six cells away by the band outside the rim.
- **38h-16ck** (M, open): bubbles from 1.2 cells up still smear beside a colour edge, 17% of them on
  film. They need the band, since without it they wear the grid's ring. Seven versions were tried in
  the lab, below. Reading the liquid's relief in place takes the smear off the water side but shows
  a dark ring in oil, and that ring is already in the slope the solver hands over, not made by the
  plate's smooth read. Not tried, and the first thing to try: hold the slope pass's wall
  harder (`AIR_WALL` in `src/gpu/wgsl/fluid/plateSlope.ts`, 12 now), then read in place.
- **38h-16cl** (S, open): right at a colour edge a bubble under a cell still changes up to 1.8 times
  its own area beside itself, with no band drawn at all. What draws it was not looked into.
- **38h-16cm** (S, open): the rim's own colour (`holeB` in `src/gpu/wgsl/plate/bubblesDrops.ts`)
  still reads a fixed three texels past the rim whatever the bubble's size, so a small bubble's rim
  can take a neighbouring drop's colour. Seen in the code, not measured.

What was tried for 38h-16ck. Smear in square cells, bubble in water / in oil, one cell from the edge;
the ring in levels, bar 12:

| version | 1.2 cells | 2.5 cells | worst ring |
|---|---|---|---|
| ships | 15.4 / 16.8 | 22.7 / 29.0 | 4.8 |
| colour read in place, depth given back | 13.4 / 14.8 | 20.2 / 27.2 | 13.1 |
| that, and the relief in place | 1.3 / 9.7 | 7.7 / 36.9 | 36.4 |
| the relief in place alone | 7.3 / 13.7 | 15.4 / 39.5 | 36.0 |
| relief faded where there is air | 2.5 / 8.4 | 8.8 / 31.9 | 30.0 |
| no relief in the band | 22.0 / 23.9 | 27.6 / 34.1 | 12.2 |
| relief eased in across the band | 8.0 / 12.7 | 14.9 / 25.2 | 12.2 |
| relief from air-free texels only | 0.0 / 8.3 | 4.0 / 35.7 | 55.6 |

## Notes
- **38h-16aw**: the same films, before and after this change alike, show pale hard-edged patches with
  no bubble near them: a cream body about five cells by four with grey and yellow streaks, beige
  squares two cells wide, a pink square inside an orange drop. They are in the dye itself and not in
  the bubble's optics, so this change does not touch them. They look like this item's torn patches;
  that is not proven. First tests: the same run with Fizz at 0, and a readback of each liquid's share
  and dye at one patch.
- **38h-16bv**: not this fault. Those dots come for one frame after a kick; these smears are there in a lab
  dish with no kick at all.
