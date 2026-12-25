# 47z-1d: a drop inside another drop keeps its own colour

Ships: 47z-1d

**What was reported, and what it was.** "A drop inside another drop goes dark where they meet."
The ring of water between the two already holds on `main`; what was left was the line the check
called `dark`, owed since 2026-12-15 on a reading of 0.467: the ring's water drawn at 0.22 of
white against the darkest liquid's 0.47. That reading was the check's own. The lab's picture at
zoom 1 shows the middle two thirds of the plate (`uvToFluid` in `src/gpu/wgsl/plate/lighting.ts`:
picture = 0.5 + (plate − 0.5) × 1.5), and line 3 sampled the picture at the plate's own
coordinates, so its "ring" patch sat inside the inner drop and its "open water" patch on the
host. Read where the liquids are, the ring's water is 0.971 of the open water's on `main`, and
0.971 at 10 s and 0.973 at 40 s after: nothing was dark in the water.

**The real fault** is one ring further out. The inner drop's dye bleeds across the open water
into the host's oil and is drawn there as a halo of the wrong colour round the hole, (101, 191, 0)
on a host of (255, 193, 0), 0.676 of the host's luminance at 10 s and 0.643 at 20 s. Unmixing the
oil's dye field into the two drops' dyes: on `main` 23.6% of the inner drop's dye is outside the
hole's circle at 10 s and 41.8% at 20 s (2.5% a second across four cells of water that never
passes 0.14 oil), and 5.5% of that amount of the host's dye has come the other way.

**Why.** The carry smears a little oil colour into the ring's water every step, and
`bodyPartition` (`src/gpu/wgsl/fluid/oil.ts`) is the pass that should put it back. It did two
things wrong there. Its levelling evened the oil's concentration across any face with oil on both
sides, however thin: the two drops' diffuse tails (0.02 to 0.14 oil) overlap in the ring, so it
ran a wire through open water. And its drift sent stray colour up the blurred reach, which leans
to the bigger body: the host.

**What changed, in the physics' terms.** An oil-soluble dye does not cross water; it crosses a
neck of oil. So (a) the levelling opens only where the lesser side is past a tenth oil, fully at
a fifth (a neck by the check's own measure is a half); (b) stray colour in a cell that is nearly
all water leaves through one face only, at 0.9 of its stock a pass, so nothing is parked in the
ring; (c) the face is chosen first by whose colour it is (the cosine between the stray colour and
the neighbour's oil colour, neighbours that are themselves stray counting as a match), then by
the pull among those within 0.02 of the best match, the pull being the reach plus eight times the
cell's own oil so that a drop two cells away outweighs a larger one four away. Constants
`NEAR_OIL` 8.0, `DRIFT_HOME` 0.9, `SAME_COLOUR` 0.02.

**What it measured** (`npm run compounddrop`, 192², still plate, Film Hold 1):

| | `main` 10 s | `main` 20 s | after 10 s | after 40 s | bar |
|---|---|---|---|---|---|
| inner drop's dye outside the hole | 0.236 | 0.418 | 0.000 | 0.001 | < 0.02 |
| host's dye inside the ring | 0.055 | | 0.000 | 0.000 | < 0.02 |
| darkest host pixel round the hole, of the host's own | 0.676 | 0.643 | 0.963 | 0.978 | ≥ 0.9 |
| ring's water against open water | 0.971 | | 0.971 | 0.973 | ≥ 0.6 |

**The check.** Line 3 now maps plate to picture and is no longer owed. Three new lines: 5c puts a
known tenth of the inner drop's dye outside the hole in the reading (not on the plate) and
requires the reader to say 0.100, and a twentieth of the host's inside to say 0.050; 5 is the
bleed both ways at 10 s and 40 s under 0.02; 6 is the halo at 10 s and 40 s, at least 0.9 of the
host's own luminance. `checks.json` runs it with nothing owed.

**This is a repair, not the law.** The real law is that an oil's colour moves only with that
oil's own flux; the carry in `src/gpu/fluid/passes.ts` moves the oil's dye field with the whole
flow and smears it into water, and the partition then sorts it home by colour. That stands in for
a flux-consistent carry (47z-1d-carry below) and has two limits said in the code: two oils whose
dyes are within 0.02 in cosine are not told apart, and a stray cell holding both colours goes
whole to the better match.

**What the check's review found, and what changed for it.** Line 5 now also counts either
drop's dye left in water anywhere (cells under a tenth oil: 0.004 of the inner drop's at 10 s,
0.003 at 40 s), since colour that leaves the drop and never reaches the host is on neither side
of the circles; it holds each drop's total within 0.02 of the inner drop's laid (the host's bar
had been 2% of its own, seven times looser) and the two together to the field's amount within
1%; line 0 asks the host over 0.2 brighter than the water, which the old sampling could not
pass; line 5c proves the stray count on dye put on the ring's water.

**Tried and measured on the way** (40 s unless said): the gate alone 0.036 out at 10 s; gate plus
drift up the pull 0.001 at 10 s but 0.050 at 40 s (halo 0.806); a rule that only linked cells
drift 0.031; a wider gate 0.040; the gate on the lesser side's smoothstep 0.021; one-face drift by
pull alone 0.001 at 30 s and 0.029 at 40 s, the jump coming when the inner drop crept toward the
host's wall and a film cell touching both tails climbed to the fuller neighbour.

## Found
- **47z-1d-carry** (M, open, Claude): carry an oil's dye with the oil's own flux, so that no
  colour is put into water for `bodyPartition` to sort home. The general carry in
  `src/gpu/fluid/passes.ts` advects `oilDye` with the mixture; with the oil's flux (the same face
  fluxes that move `mix`) the colour-matched drift of 47z-1d (`likeOil`, `SAME_COLOUR`,
  `DRIFT_HOME`) becomes a no-op and can go. **Pass mark:** `npm run compounddrop` lines 5 and 6
  green with `DRIFT_HOME` set to 0, and `npm run gridiso` unchanged.
- **47z-1d-creep** (S, open, Claude): on a still plate the inner drop creeps toward the host's
  thin wall from about 17 s to 31 s, in a different direction from one run to the next (the
  halo's darkest pixel sat at 0° in one reading and 180° in another). Nothing drives it: find whether it is the capillary force's grid
  bias or the hole's 0.02 offset. **Pass mark:** a line in `npm run compounddrop` that holds the
  inner drop's centroid within half a cell of where it was laid over 40 s.
- **47z-1d-mirror** (S, open, Claude): the mirror case is unmeasured: a film of oil between two
  waters of different dye. The water's side of `bodyPartition` kept its old drift (clamped at
  0.2 a pass, by the reach alone). **Pass mark:** a `compounddrop` arm with the liquids swapped,
  the same two lines.

- **47z-1d-dark** (S, open, Claude): `compounddrop`'s darkness line (3) cannot go red for an edge
  drawn through the water and an oil together with this lay: the cobalt water is the darkest
  liquid (0.225) and both oils pass the green it passes, so Beer's law puts such an edge at about
  0.92 of the water against the bar of 0.6 (found by the check's review; the line would still
  catch the water's colour handed over twice, about a half). **Pass mark:** an arm whose oil
  darkens the water (a dye pair with no shared band), with a control that draws the ring through
  both and reads red.

## Notes
- **47z-1d**: built 2026-12-25. The `dark` line's 0.467 of 2026-12-15 was the check sampling the
  picture at plate coordinates (the picture is the plate's middle two thirds at zoom 1); the
  water in the ring was never dark (0.971 of open water on `main`). What was wrong was the inner
  drop's colour bleeding into the host, 23.6% by 10 s.
- **19ak-74c**: `npm run rimdye` line 4 is red on `main` and stays red here, unmoved by this
  change: 7.35 gone with Oil Bodies on against 2.98 off at `main` (525d21a), 7.34 with this
  partition (2026-12-25, SwiftShader). The other four lines pass on both.
