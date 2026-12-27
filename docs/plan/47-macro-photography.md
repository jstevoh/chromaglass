# 47. The closeup as a macro photographer films liquid (asked 2026-11-11)

The owner, 2026-11-11, sharing a macro artist's site (davyevans.co.uk, its Microlab page
above all): "Anything we should get ourselves? This is beautiful work", then "our macro
stuff isn't great". This section is what that work is made of, as physics and optics, set
against what our closeup (`macroMode`, `macroCamera.ts`, `dropCam`, §33g, 38h-7) draws today,
and ranked by how much of the gap each item closes. We take the techniques, never a
particular piece: no item reproduces one of the artist's films or images.

**What was read.** The site's project pages (the text on each), the Microlab page's eleven
films by their own descriptions and their poster frames (Vimeo's public oEmbed), and two
press features. The Microlab films themselves were not played: Vimeo refuses a cloud
address, and on the owner's Mac a headless browser met its bot check, which we do not get
round; they were watched later in the owner's own Chrome (below). What the descriptions say, in their own words: "Micro chemical
reaction in a 3x3 inch Petri dish [6144 x 3456 30fps]"; "filmed under UV lights using
fluorescent materials"; "All macro effects have been filmed with a canon 5D Mark 3 and a
100mm macro lens"; "blending acrylic paints in a 90mm Petri dish", time-lapsed over five to
ten minutes; "chemicals are dropped onto the surface of a thin layer of water, where organic
Voronoi patterns form before the material solidifies"; "inks and dyes are used to visualise
water currents as they pass through a vortex"; "glass and light"; reactions "often no larger
than a few inches in diameter". The press: "completely analog, created by the reactions of
chemicals in water", oil-rich liquids mixed with household chemicals.

**Watched over time (2026-11-11, `npm run watch` on the owner's Mac).** Two of the
artist's films that are on YouTube: the official visualiser for a Max Richter piece (3:52)
and *Biolume* (3:50, a third party's upload under the artist's name). Read over each whole
film: near black 30 % and 46 %, motion median 4.7 and 2.7 (90th percentile 17.1 and 9.6),
3.4 and 3.1 swells a minute, calm 53 % and 52 %, two hues a frame, 10.4 and 7.6 cuts a
minute. Both are edited, so the swells are mostly the edit; inside an uncut shot, sampled 8
times a second, the motion is very even (median 1.1 to 8.5 by shot, the 90th percentile
barely above the median in three shots of four). So each shot is one slow, continuous
process, and the variety comes from cutting between processes. What the frames show:
in the visualiser's long shot (from 1:49) **almost the whole picture is a caustic network**,
bright lines of focused light on black that drift and re-form, not dye colour at all (47j);
in *Biolume*, under UV, a film that opens dark holes with rims as it thins, a polygonal mesh
like a dewetting film, closely packed cells with thin walls and radial streaks inside them
(Marangoni flow, 47g), and a second, orange fluorescent colour growing in the cells' cores
(47c). Then two more of his on YouTube: *Streams II* (a re-upload, 3:24) and the official
Mikky Ekko video *Pull Me Down* (3:28, credited to him and a co-director); a third, TR/ST's
*Iris*, is a song over one still (he made its cover) and was set aside. *Streams II*: near
black 25 %, motion median 1.35, calm 60 %, takes of about 7.5 s joined by dissolves; it is a
soap film filmed close, pastel high-order interference bands behind a sharp domed meniscus,
fine zigzag bands relaxing into a few broad ones over about 6 s and back, almost nothing
breaking, the whole field turning orange to teal to lilac as the film thins (§32's film,
seen at the closeup's scale; its thick, washed-out higher orders and the steep zebra where
the thickness changes fast are what our film needs to reach). *Pull Me Down*: near black
31 %, motion median 1.77, calm 61 %, very shallow focus (47d); in its longest take a black
channel of ink pinches into a row of beads in about a second, the beads then throw fine
tendrils into dark stars and cells with pale droplets drifting between (47k), and the
motion settles from its peak to a steady low within about 2 s. Sheets and timelines:
`~/chromaglass/scratch/davy/` on the owner's Mac.

**The Microlab films themselves, watched in the page (2026-11-13).** Ten of the eleven,
played in the owner's own Chrome on vimeo.com (no bot check there) and read frame by frame
into a canvas in the page: 24-frame sheets, a centre slit-scan, and per sample the mean
luma, saturation, share near black, hue spread, motion (mean luma change over 1/24 s on a
96×54 copy) and edge detail at 384×216 and at 96×54 ("fine" and "coarse"; their ratio is
how much detail sits below a coarse grid). Read across the ten: near black 20 to 90 % (the
glass and sphere films 80 to 100 %); saturation 0.7 to 0.85 in the fluorescent films and 0.3
to 0.45 in the glass ones; azure and blue are the leading hues in eight of ten, with
magenta, rose or amber as a second light in five; fine over coarse is 2.2 to 3.1 in every
film. Motion splits two ways: *Rebirth*, *Forms IV* and *Fryars* drift (median 0.004 to 0.006,
calm about half the time), *Underworlds*, *III* and *At0m* churn (0.02 to 0.04, calm under
5 %). What recurs: cellular networks in five (*Rebirth*'s core bursting into a mesh that
drifts apart as fragments, *Underworlds*' dense foam of cells with glowing cores, *Fryars*'
thin-rimmed polygons with sparkles along the rims, the rings of *II* breaking into fine
cells: 47g); suspended glitter or specks in four (47e); big out-of-focus discs and
starburst spikes on speculars from a stopped-down lens (*Forms IV*, *III*: 47d, 47i); a
second coloured light raking in from one side over the blue glow (*II*, *Underworlds*:
47b's Rheinberg); a top-down vortex with concentric rings (*At0m*: 47f); clear glassy
strands glinting gold (*III*); a left-right mirror laid on in the edit (*IV*); and a side
view through a tank (*Gravity L1*: 47n). Numbers and sheets:
`/mnt/project-files/macro-davy-evans/microlab-watch/` in the project's shared files.

**What the poster frames show, across the eleven.** A black ground everywhere, with the
liquid as the only light. Structure at every scale at once: a front a few millimetres
across is lined with filaments and pores a few hundredths of a millimetre wide, each sharp.
Interfaces brighter than the bodies either side (rims, fronts, the edge of every pore).
Fluorescent blue and magenta that glow and bleed a soft halo into the black. Pin-point
glints and out-of-focus discs from tiny bubbles and suspended specks. A sharp slice with
the rest falling off into blur. Dye wound into helices by a vortex. Clear viscous threads
lit from the side, glinting.

**What ours draws today, photographed from the owner's Mac** (Macro Bead, 2026-11-11,
`look_at_plate` large; `/mnt/project-files/macro-davy-evans/ours-macro-bead-2x.jpg` and
`-6x.jpg` in the project's shared files). At 2x: a smooth blob of dye, a soft gradient
inside with no fine structure, a serrated edge where the grid's cells show, beads drawn as
lenses with a hard dark crescent. At 6x: one soft smear, a few faint streaks, the edge
rippling at the cell's pitch. No glint, no particle, no blur that depends on depth, and the
black ground is flat. The single largest difference is not the lighting: **ours magnifies a
coarse field, theirs films a small field at fine resolution.** A 76 mm dish at 6144 px is
12 µm a pixel; our plate's grid over a dish of tens of centimetres is most of a millimetre a
cell, so at 6x one cell covers about twenty screen pixels.

Every item keeps the standing rules: physics at the core (each names the phenomenon and any
shortcut), no whole-frame motion from sound, a default that keeps today's look, and the
phone version in the same PR.

## 47a. Detail at the closeup's own scale: a fine window, with the dye finer than the flow (L)

- **47a-2. The rest of the fine window's physics** (M). Molecular diffusion at the dye's real D
  in the fine fields (today none: a filament keeps its edge for the field's whole life, where a
  real one blurs by √(Dt), a tenth of a millimetre in ten seconds, about a texel at 6x), and
  capillary and Marangoni forces at the window's scale (they grow as the scale shrinks). The back
  plate gets no fine dye (it is drawn through its own zoom and offset, `layer1`); give it its own
  window.
  - 2026-12-25, #2332: molecular diffusion shipped as **47a-2a** (`npm run moldiff`). Still open from 47a-2: capillary and Marangoni forces at the window's scale, and giving the back plate (`layer1`) its own fine window (note `scripts/eargc.mjs:519` currently pins `fullBack.fineWindow === null && fullBack.windows === 0`). Also owed to checks: registering `npm run moldiff` in `scripts/checks.json` and adding `FINE_DIFFUSE_WGSL` to `FINE_KERNELS` in `scripts/wgsl-entry.ts` (no existing check edited here).
  - 2026-12-25, #2467: molecular diffusion shipped as **47a-2a** (`npm run moldiff`). Still open from 47a-2: capillary and Marangoni forces at the window's scale, and giving the back plate (`layer1`) its own fine window (note `scripts/eargc.mjs:519` currently pins `fullBack.fineWindow === null && fullBack.windows === 0`). Also owed to checks: registering `npm run moldiff` in `scripts/checks.json` and adding `FINE_DIFFUSE_WGSL` to `FINE_KERNELS` in `scripts/wgsl-entry.ts` (no existing check edited here).
  - 2026-12-25, #2467: `FINE_DIFFUSE_WGSL` is now in `FINE_KERNELS` of `scripts/wgsl-entry.ts` (owed since 47a-2a), with the three new kernels.

- **47a-3. A sharp interface carried** (M). A real dye's edge is sharp at the closeup's scale
  (its diffusion length over ten seconds is an eighth of a cell here), the grid's is a cell or
  two of numerical blur, and the fine fields only sharpen what the flow squeezes. Sharpening the
  seed (one backward heat step, clamped) was tried and taken out: it turned the grid's edge,
  a staircase at its cells softened by the Catmull-Rom read, into a row of teeth on a still
  poured column (filmed on the owner's Mac, 2026-11-13). Carry the edge instead: a level set
  or VOF fraction per dye body in the fine field, so an edge is never rebuilt from a blur.
  - 2026-12-24, #2332: the owner's round-five note on Macro Bead ("needs more defined details, it's blurry") is this item's; five takes with depth of field off, crisp edges, grain, glitter and side light read 1.17 to 1.22.
  - 2026-12-24, #2467: the owner's round-five note on Macro Bead ("needs more defined details, it's blurry") is this item's; five takes with depth of field off, crisp edges, grain, glitter and side light read 1.17 to 1.22.
  - 2026-12-25, #2467: the carried interface (a level set or a volume fraction per dye body, so an edge is never rebuilt from a blur) stays open. 47a-3a rebuilds the edge at each birth on the grid's half-way contour, which is where a carried interface would be to within the grid's own error for a thin edge, and is a picture of 47a-3b's front for a wide one.

- **47a-3b** (M, open): a pour with a sharp front. Macro Bead's poured bodies have rims ten to thirteen cells wide on 512² because a pour is laid soft and its film spreads it by a linear diffusion, whose front has a tail. A real spreading drop has a front (the thin-film and Marangoni spreading laws have compact support). Fine Edges past a half draws that front where the grid's half-way contour is; the grid's own rim stays soft, so the 1x view and the closeup differ there. Give the pour's lay and the film's flux a front and the dial's upper half is not needed.

- **47a-3c** (S, open): the shoulder inside a sharp rim. With Fine Edges up a disc's rim goes from the ground to four fifths of its light in a pixel and the last fifth comes over the next cell or two (10-to-90 5.25 px at 0, 8.75 px with the dial up), because the detail holds the dye in any three cells to the grid's and the grid has less just inside its soft rim than a sharp disc would. It reads as a darker band inside the rim. Holding the mean over the reach and not three blocks, or scaling by the grid's dye sharpened the same way, would take it out; `npm run fineedge` prints the 10-to-90 to measure it.

- **47a-3d** (S, open): which looks wear Fine Edges, and how far. Macro Bead first, on the owner's yes after films from the Mac app at 0, a half and 1 (docs/plan/needs/47a-3d-owner-films.md).

- **47a-3e** (S, open): the edge maps are made for the whole plate each step the dial is up (two passes over at most 256² cells); only the cells under the window are read. Time a held closeup on the owner's Mac with the dial at 0 and at 1, and cut the passes to the window's box if it shows.

- **47a-3f** (S, open): `fineedge` reads thickness and light, no colour by itself. A dial that thinned the dye's thickness and left its colours soft would pass every line. A rim-width line on a ratio of two channels, on two discs of different dyes that touch.

- **47a-3g** (S, open): no lab plate shows Fine Edges lopsided by the way an edge faces, or a border slope taken for an edge, though a toy of the maps predicted both for the first gate. Find the plate that shows either (a rim wider than twenty cells on 512², a pool against the plate's border under the closeup) or say why the lab does not, so the two fixes have a check of their own.

- **47a-3h** (M, open): a soft frame after every camera cut. With Fine Edges up, the first frame of each new shot in the Mac app's films is drawn soft and the edges snap in on the next (mean Sobel 3.98 on the cut's frame and 6.95 one frame on at 1; 4.21 and 4.24 at 0). A cut makes the window afresh, and something of the sharp birth (the edge maps, the wider means, or the step that takes the dial) arrives a step late. `fineedge` draws from a window made afresh too, but reads the frame after a further step, so it cannot see it: give it a line on the first frame.

- **47a-3i** (M, open): the picture is brighter and more saturated with the dial up. The films' mean light is 76.4 at 0, 83.5 at a half, 88.0 at 1, reelreader's colourfulness 112, 127, 142, and green and cyan fringes appear at dye borders. Thickness is held to the grid's over three cells (line 4), but light through dye is not linear in thickness, and each dye's edge is moved by itself, so two dyes that overlap no longer overlap where they did. Sharpen the dyes together (one phi from the thickness, the colours following it) and measure the frame's mean light at 0 and 1.

- **47a-3j** (S, open): the dial moves the camera's cuts (the first at 2.05 s in every film, then 3.97, 6.03, 7.72 s at 0 against 4.02, 6.40, 8.60 s with it up), so something the closeup's camera reads follows the fine dye. Find what, since a picture-only dial should not move the camera. And at a half some borders are torn and streaky, and seams inside blobs straight and faceted, where at 1 they are smooth; at 1 soft gradients go to flat patches with hard outlines, which is the dial's upper half as designed and the owner's to judge (47a-3d).
- **47a-5. Bars after a camera whip** (S). Filmed on the owner's Mac, Macro Bead, 2026-11-13:
  for about half a second after the auto camera whips to a new bead, straight horizontal smear
  bars at the top of the frame with Fine Detail at 1. Not reproduced in the lab; suspect the
  window's margin reaching past the plate's edge (the fine fields clamp to the edge row there)
  or the fields' remap across a jump. Film it again after the per-frame step and find it.
- **47a-6. The fine fields resampled every step** (S, a shortcut named). Each step reads the
  fields back through a clamped Catmull-Rom and stores them again, so three seconds of steps are
  a few hundred resamplings, each a little blur and a little rounding (32-bit now, after 16-bit's
  rounding drew a grid of squares on still pools). The physics is a characteristic map: carry
  each texel's back-trace to where its dye was at the field's birth (a displacement field,
  advected) and read the birth snapshot once, through the plate's own read, so a field resamples
  its dye once in its life whatever the steps. Measure against finedye's lines 1 and 4.
- **47a-4. Where the films' fine structure comes from** (finding, 2026-11-13). On the lab's
  stirred swirl the fine dye raises fine over coarse from 1.08 to 1.11, where the films read 2.2
  to 3.1: the thin gap's drag stops a free vortex in nine steps, so the plate's flow is slow and
  smooth and folds little below a cell in the fine field's few-second life. More detail needs
  more folding: a stir bar (47f), chaotic stirring, reactions and Marangoni cells (47g, the
  owner's call). Measure each against `npm run finedye`'s line 1 on the owner's Mac.

## 47j. Caustics: the light focused into a network by a rippled or mixing layer (M)

*The projected plate's half shipped as 31s-2 (2026-11-28): the Jacobian of the ray map, folds
kept by splatting, clamped by the lamp's disc; `npm run caustics` line 7 holds a ripple to
1/|1 - c sin kx| within 6% and its first fold between c 0.9 and 2. Open: the closeup's half (its
Focus dial, 47d, and 47b's dark field), and a measure of the onset tighter than that bracket.*

*Seen:* in a whole long shot, the picture is bright lines of focused light on black that
drift and re-form, like sunlight on a pool floor. *Physics:* a layer whose optical path
varies (a rippled surface, or two liquids of different index mixing) bends the light by the
gradient of the optical path; at a distance z past it the light lands where the ray map
x → x + z·∇OPL sends it, and the intensity is the source's divided by the map's Jacobian,
I = I₀ / |det(I + z·∇∇OPL)|. Where the determinant passes through zero the rays cross and
the light piles up into caustic lines (folds and cusps), bright and sharp, with dark
between. *Today:* the shadowgraph (38h-3, `defocusShadow` in `plateTransmit.ts`) is the
linear term, ΔI/I ≈ −Δz·∇²OPL/OPL: right only while z is short of the first crossing, so it
draws Becke doublets at edges and can never make the network; no file in the plan or the
code says "caustic". *Build:* past the linear range, take the intensity from the Jacobian of
the ray map (the Hessian of OPL, which the derive pass's Laplacian already half computes),
clamped at the folds by the source's angular size (a lamp is not a point, which sets how
thin and bright a caustic line can be) and by diffraction; on the projected plate and in
the closeup (with 47b's dark field, the network is the whole picture). The defocus that
reaches it is the projector's focus and the closeup's Focus dial (47d). *Shortcut, named
if taken:* a single bounce through the column's summed OPL rather than layer by layer.
*Measure:* in the lab, a sinusoidal OPL of known amplitude and period forms its first
caustic at z = 1/(k²·A) within 5 %, the light is conserved over a period within 2 %, and at
Δz below the first crossing the result matches today's linear shadowgraph within 1 level.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

**Shipped on the projected plate, 2026-11-28** (this PR), after the owner's three macro films
of soap foam, a dyed bubble and his rig (Cosmodernism's, kept in
`/mnt/project-files/bubbles-foam-2026-11-28/`; "our bubbles still suck", "his colours are also
awesome"). Dark Field moves the lamp from the bulb to a ring RING_IN..RING_OUT aperture radii
across, outside the pupil; the share of it the aperture catches at each point's bend
(`oplTheta`, the bright field's own |grad OPL|) is two circles' overlap taken twice; Ring
Colour, Inner Hue and Outer Hue are Rheinberg's two gels; a bubble's meniscus is bent by
`airBend` of its tilt and lost past the critical angle (`gpu/wgsl/plateDarkField.ts`,
`lib/darkField.ts`). Foam Cells' middles go black and its films glow as double lines; a bubble
wears a pink ring inside a blue one (`npm run darkfield` 13/13). Named shortcut: DARK_EXPOSURE,
the eye or camera opening up for the dark ground. Findings page with the films, our looks
before and after and the ranked plan: https://claude.ai/artifact/5KJtgj7oHJV7rDwfaCWADJ. What
stays open:

- **47b-4. A ring split by azimuth.** Half pink and half blue by direction needs the bend's
  direction, not only its size (the derive pass's near.xy carries the dye's slope, not the
  optical path's). *Measure:* a bubble's ring pink on one side and blue on the other, turning
  with the Ring Angle.
- **47b-5. The closeup's dark field.** The camera's view (the closeup, a photographed look)
  draws its edges with `edgePass(bend, 1)` against the light box and its bubble with
  `airWallSeen`; neither reads Dark Field yet, so zooming in crosses back to bright field where
  `dropCam` takes over. The owner's third film is the rig itself: a small lit dish under a
  macro lens, which is the closeup. *Measure:* the same lines as `npm run darkfield` at
  Macro Zoom 3.
  - 2026-12-22, #1960: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #1978: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.
  - 2026-12-22, #2006: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #2006: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.
  - 2026-12-22, #2097: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #2097: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.
  - 2026-12-22, #2332: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #2332: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.
  - 2026-12-22, #2467: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #2467: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.

- **47b-5b** (S, open): physical camera height (`U.cameraOn > 1`) still shares `derived.z` with `shMm`, so the closeup's dark-field `oplGrad` skips that combination and keeps the camera's bright-field edges when a physical camera lens is active.
- **47b-7b. The borders' own water.** Named shortcut in 47b-7: the wall is the wet limit the
  gap sets, so a four-cell film reads as about 6.5 cells of water in the column, and the
  volume the solver holds is not moved. Needs the film carried as its own thin field (28k-2
  (a)); then each border's half-round radius is set by the water it holds (r² (4 − π) = w H,
  capped at H/2). *Measure:* the water the plate draws within 2% of the water the solver holds.
- **47b-11b. The front's borders bend the back's light.** Named shortcut in 47b-11: where a front
  border lies over a back one the back's light is bent again by the front's slope and mostly
  lost; the sum keeps it (those pixels are the front border's own, the brightest). Needs the
  back's light multiplied by the front's bright-field keep before the blur, which the focus
  pass's split cannot do: a pass that blurs B's light first. *Measure:* the wall over front
  borders within 5% of the sum less the lost share.
- **47b-11c. The back's depth under the bulb.** Bright field stacks the two plates as filters,
  which multiply, so the back's defocus has to be worked before the front's filter: the depth is
  drawn only under the ring. Needs the back's filter blurred in its own pass and multiplied in.
- **47b-11d. Two projectors under the ring.** With Two Projectors, B's plate is lamp-washed under
  Dark Field (wallB is the lamp through its dye, no ring): it needs its own fieldLight from its
  derive pass, as the stacked back now has.
- **47b-11e. The deeper layer smaller on the wall.** A dish Δz lower is Δz further from the lens,
  so it is drawn u/(u+Δz) the size (0.89 at 45 mm); the back plate is drawn at the front's size.
  Needs a layer zoom under 1 (layerZoom1 only zooms in).
- **47b-17. The layer below as hairlines, in the ground's azure.** Found in 47b-16: judged by
  the macro lens, the back foam's borders are thinner but still soft violet bands, both gels
  lit across each one, because the back plate keeps the front's wet half-round meniscus
  (Meniscus 1) and its slope stays under the ring's reach over a wide middle. The owner's film
  shows the deeper bubbles' walls as pale azure hairlines. Needs the back layer's own Plateau
  radius (a deeper layer drains toward its own liquid fraction, PLAN 47z-5) and its light read
  through the front's caps (47b-14). *Measure:* the structure read's back-layer lines under a
  third of the front borders' width, hue azure within 20 degrees of the cell interiors'.
- **47b-13. The films' thickness carried, not a fixed drain.** Named shortcut in 47b-12: a cap's
  film thins from 1900 nm at its foot to 1100 nm at its top by a fixed law, where a real film
  drains by its own flow and marginal regeneration, which is where the film's swirling colour
  bands come from. Needs the film thickness as a field on the foam surface, thinned by gravity
  and suction into the borders each frame. *Measure:* a cap's hue bands move and thin over
  seconds, the top first, as a draining film's do.
  With it, foamOver (wgsl/plateFoam.ts) moves onto the shared optics layer (wgsl/optics.ts,
  PLAN 52: OpticsSurface, optSpecular, optFilmRgb), so the foam and the rest of the plate share
  one light model.
- **47b-14. The cells refract the layer below.** The film's cells hold curved images of the
  foam beneath (its brightest blue arcs); the back plate shows through flat. Needs the back
  layer read through the front's caps and borders as lenses (the cap's slope bending the ray
  into the back plate's uv), after 47b-11b. *Measure:* the back's borders seen through a
  front border bent by the slope's Snell deviation times the depth.
- **47b-15. Satellites on the foam's surface, and as many as the film's.** 47b-8's specks
  (shipped) are drawn by their own pass as lenses; under Foam Optics they should be small caps
  on the same surface, mirroring the ring light as the cells do. And the owner's film holds
  about four times as many as Foam Light (structure read: 396 satellites a frame against 107 on
  the Mac take), and they stay sharp when Focus A is racked Down (47b-8d). *Measure:* the
  structure read's satellites within half of the film's, each with a ring reflection.
- **47b-8b. Satellites a foam sheds.** Named shortcut in 47b-8: a speck that dissolved or was
  taken is born again in the dish's water elsewhere, fading in over 1.5 s, standing in for the
  satellites a foam sheds when its films break (Foam Light's films hold). Needs film rupture to
  make them where a film broke, sized by the film's thickness. *Measure:* births only at a
  broken film, within two cells of it.
- **47b-8c. The dye's filter on a speck's ring light.** Named shortcut in 47b-8: under Dark
  Field a speck's light is the ring's through clear water in the lamp's colour; in dyed water
  the dye should take its share as it does the borders'. *Measure:* a speck in blue-dyed water
  under a white ring reads blue, within 10% of the border light's hue beside it.
- **47b-8d. Satellites in focus and out.** They rest at the top glass, so Projector Focus
  set to the floor glass should soften them as the glitter's flakes soften (lib/glint
  defocusRadiusPx). Today they are drawn sharp at any focus: under a back foam (47b-11) they
  are laid over the focus pass's composed light (wgsl/focus.ts GLINTS_OVER), so Focus A
  racked Down blurs the front's foam and leaves its specks sharp. *Measure:* the specks' edge
  width grows with |1 − focus| as the flakes' discs do, and with Focus A racked by the back's
  depth they take the front's box (`npm run backfoam` draws its law with Satellites at 0
  until then).
  - 2026-12-25, #2332: Satellite bubbles' own lens defocus and stars remain separate.
  - 2026-12-25, #2467: Satellite bubbles' own lens defocus and stars remain separate.
- **47b-10. The outline's black line, held.** Past the critical angle (n sin = 1) the
  bubble's wall turns the light back into the water, so a thin black line stays at the
  outline under the ring. `npm run darkfield` does not hold it: at 480 px the band is under a
  pixel, and a shader that lit it passed (the check-skeptic, 2026-11-28). *Measure:* at a zoom
  where the band is several pixels wide, the outline's brightest pixel under 0.6 of the ring's.
- **47b-2. Open: the side lamp casts no shadows.** Its light reaches every height of the
  dye undimmed: a thick blob should shade the dye behind it from a lamp this low, and the
  lit side of a front should be brighter than its far side by the dye's own transmission
  along the slanted ray. Needs a short march through the dye toward the lamp (four to eight
  taps along `sideRay`), in the lens pass. *Measure:* in the lab, dye behind a dense blob on
  the lamp's line reads at least 30 % darker than the same dye with the blob moved aside.
- **47b-3. Open: the lens pass on every picture.** Projector sources drawn by `drawSource`
  and the kaleidoscope's copy are drawn without it, so glitter and the side lamp vanish when
  a source is up. Run `PlateGlint` after those paths too. *Measure:* a `glint` line with a
  source up.
- **47b-4. Open: the glint's light is counted twice.** The disc carries all of E
  (`glint.ts:277`) and the spikes add another 0.31·E (`:326-328`); the wall's reflectance is
  `WALL_FRESNEL` 0.03 (`:382`, `src/lib/glint.ts:131`), and the air-glass Fresnel loss is
  missing (`:376`; 17.5% at 70°, 33% at 78°). Scale the disc by (1 − SPIKE_SHARE·arms·π/6) and
  apply the Fresnel loss. *Measure:* in `npm run glint`, the totals within 2% of E. (S; Low;
  38v, from RS-28.)

## 47c. Blacklight: fluorescent dyes under a UV lamp (M)

*Seen:* blue and magenta that glow out of black, brightest where dye is thin and fresh, with
a halo. *Physics:* fluorescence: a dye absorbs the lamp's near-UV (365 nm) by Beer-Lambert
and re-emits a share of it (its quantum yield) at a longer wavelength, equally in every
direction, so it looks self-luminous whatever the viewing angle. The glow grows with the
absorbed UV, 1 − exp(−ε c L), so it saturates where dye is thick (the inner-filter effect)
and a non-fluorescent dye in front absorbs the emission and reads dark. The emitted light
scatters in the liquid, which is the halo. Household examples: fluorescein and pyranine
(highlighter ink, green), quinine (tonic water, blue), rhodamine (orange-pink). Blacklight
shows are part of the liquid light show's own history, so this is an instrument as well as a
macro look. *Today:* no dye has a fluorescence; black-ground looks make the liquid "its own
light" by its colour, not by absorbed UV. *Build:* a per-bottle fluorescence (emission
colour, yield) beside the existing absorption in `lib/chemistry.ts`; a UV Lamp dial that
dims the visible lamp toward black and adds the emission term in the plate shader in linear
light, with the inner filter and the cross-absorption by other dyes; the halo as the
emission blurred by the liquid's scattering length. A few bottles in the palette that
fluoresce (named for real dyes). *Measure:* in the lab, emission against concentration
follows 1 − exp(−εcL) within 10 %, a non-fluorescent dye laid over a fluorescent one darkens
it by its own transmission, and with the UV Lamp at 0 every look is unchanged to the bit.

## 47d. Depth of field from the gap's real depth, with bokeh in linear light (M)

*Seen:* one slice sharp, the rest soft; bright specks become discs. *Physics:* at 1:1 a
100 mm macro at f/2.8 holds about 2·N·c·(1+m)/m² ≈ 0.3 mm in focus (c = 0.03 mm), less
than a sixth of our 2 mm gap (38r), so a bead touching the top glass and dye on the bottom
cannot both be sharp. A point brighter than its surroundings is spread into the aperture's
disc, which only reads as a bright disc in linear light. *Today:* depth of field is a
screen-radius mask and a five-tap cross, its circle from the dye's opacity (38q). *Build:*
this is 38q and 31f-3's Macro 1:1 made concrete for the closeup: give each drawn thing its
depth in the gap (the bottom and top dye layers, a bead's or bubble's centre, a particle's
height), a Focus dial that moves the focal plane through the gap, and a disc kernel of
radius A·|z − z_f|/z_f on linear light so glints become discs. Built under 38q, not beside
it. *Measure:* 31f-3's DoF law within 10 % in the lab, and a glint's disc at the radius the
law gives for its depth.

- **47d-2. Open: discs and stars on every highlight.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47d-2-stars.md`). Only the glitter is drawn through the
  lens; the beads' and bubbles' speculars and the softbox's glints on the dye stay sharp and
  starless. The whole-plate disc kernel above is the rest of 47d.
  - 2026-12-25, #2332: Re-run `npm run stars`, `npm run glint`, and `npm run foamoptics` after the final `foamMix` gating edit (`src/gpu/plate.ts`, `src/gpu/glint.ts`) and `projectorFocus: 0.0` change for `B`/`C` (`scripts/stars.mjs`) — the final GPU verification run was canceled at the time limit. Also inspect the 2 pixels darker (`d < -1`) in `scripts/closeupdepth.mjs` line 4 (likely `rgba16float` + `toLinear`/`toDisplay` + `pictureOut` dither rounding between `lightPlay: 0` bypassing `lensOn` and `lightPlay: 1` entering `lensOn`). Pre-existing on `main` (untouched here): `packVelDrop` (`src/gpu/wgsl/ferroDrop.ts:297`) writes `2.0` into `vel0.a`, colliding with `packVel`'s milk scatter used by `milkTransmission` (`src/gpu/wgsl/plate/lighting.ts:116`, `src/gpu/wgsl/plate/layer0.ts:396`), turning empty black glass (`lampGround: 0`) to `[235, 235, 235]` when `macroRelief > 0.005` and `phaseAmount > 0.002`; and `foamoptics` Light 0 bubble centre offset `(333.1, 294.2)` vs `(335.6, 296.2)` (`3.2 px`) is already tracked as `19ak-74h`.
  - 2026-12-25, #2467: Re-run `npm run stars`, `npm run glint`, and `npm run foamoptics` after the final `foamMix` gating edit (`src/gpu/plate.ts`, `src/gpu/glint.ts`) and `projectorFocus: 0.0` change for `B`/`C` (`scripts/stars.mjs`) — the final GPU verification run was canceled at the time limit. Also inspect the 2 pixels darker (`d < -1`) in `scripts/closeupdepth.mjs` line 4 (likely `rgba16float` + `toLinear`/`toDisplay` + `pictureOut` dither rounding between `lightPlay: 0` bypassing `lensOn` and `lightPlay: 1` entering `lensOn`). Pre-existing on `main` (untouched here): `packVelDrop` (`src/gpu/wgsl/ferroDrop.ts:297`) writes `2.0` into `vel0.a`, colliding with `packVel`'s milk scatter used by `milkTransmission` (`src/gpu/wgsl/plate/lighting.ts:116`, `src/gpu/wgsl/plate/layer0.ts:396`), turning empty black glass (`lampGround: 0`) to `[235, 235, 235]` when `macroRelief > 0.005` and `phaseAmount > 0.002`; and `foamoptics` Light 0 bubble centre offset `(333.1, 294.2)` vs `(335.6, 296.2)` (`3.2 px`) is already tracked as `19ak-74h`.

## 47e. Sparkle: microbubbles and mica that show the flow (M)

*Seen:* pin-point glints scattered through the liquid; specks that light up along the
currents. *Physics:* a bubble far smaller than a cell is a convex mirror: it returns a tiny
image of the light source, a glint of the same brightness whatever its size. Platelets of
mica or pearl pigment (rheoscopic fluid, the classic flow-visualisation liquid) turn in the
flow (Jeffery orbits) and spend most of their time aligned with the shear, so they flash
where they tilt to the mirror angle and draw the flow's structure as a shimmer. *Today:* the
bubbles are cell-scale and up; H1's particles carry dye, not reflectance; mica appears in
the plan only as pigment colour. *Build:* a Sparkle population (microbubbles, or mica as a
bottle additive) riding H1's particle machinery, each with an orientation taken from the
local strain's stretching axis, reflecting the closeup's softbox (Light Play, 38h-7) by
Fresnel at its angle; drawn as points, and as discs through 47d. *Shortcut, named:* the
orientation is quasi-steady (the stretching axis), not an integrated Jeffery orbit; an item
to integrate it if the shimmer reads wrong. *Measure:* glint count follows the population,
and in a shear flow the mica's brightness correlates with the strain's direction as the
mirror law predicts (lab).

- **47e-1. Open: microbubbles.** The other half: bubbles far smaller than a cell, each a
  convex mirror returning a glint of the same brightness whatever its size, beside the flakes.
- **47e-2. Open: two shortcuts in the flakes.** A flake's orbit constant (which of Jeffery's
  closed orbits it is on) is stood in for by a fixed lean, so every flake tumbles in the
  flow's plane; and a flake that has lived 40 to 160 s fades out and is born again elsewhere,
  standing in for a stir lifting it off the floor. Integrate the orbit constant from the
  flow's vorticity, and lift landed flakes by the shear at the floor. *Measure:* in a shear
  flow the share of flakes flashing settles to the closed-orbit average, and a stirred plate
  lifts what a still one lets lie.

## 47f. A stir bar: the magnetic stirrer's vortex as a tool (S)

*Seen:* dye wound into helices and spirals by a vortex. *Physics:* a magnetic stir bar
spinning under a dish drives a vortex: near the bar a solid-body core, outside it the
velocity falling as 1/r (a Rankine or Burgers vortex), with dye stretched into a
logarithmic spiral whose arms thin as they wind. *Today:* Spin (§22) turns the whole dish; no
tool makes a local vortex. *Build:* a Stir tool (and a cord) placing a rotlet at a point
with a core radius and a rate, ramped up and down as a real stirrer is; MIDI-learnable, on
the desks and the phone. *Measure:* the azimuthal velocity against the Rankine profile within
10 % in the lab, and the dye spiral's arm spacing against the rate.

## 47g. A drop on a thin layer: Marangoni spreading, fingering and bursting (L; owner's call)

*Seen:* a drop lands on a thin film and spreads into a front with fingers, sometimes into a
mesh of pores. *Physics:* solutal Marangoni flow: a drop of lower surface tension (alcohol,
soap, solvent) pulls the surrounding surface away, the film thins behind the front and
fingers; an alcohol and water drop on oil can burst into hundreds of droplets (Marangoni
bursting); a thin evaporating layer breaks into Bénard-Marangoni cells whose size is set by
its depth. *Today:* Marangoni forces exist in the solver (soap, oil, capillary passes); the
painted cells were retired at the owner's word ("No I don't want cells", 2026-10-29, 33g-3).
*Build, if wanted:* a "drop on a thin layer" pour that lets the real Marangoni term spread
it, with the layer's depth as the dial that sets the finger and cell size. Cells that come
from the physics are not the painted ones; whether to have them at all is the owner's call.
*Measure:* spreading radius against Marangoni scaling in the lab (r ∝ t^(1/3) for a surfactant on
a thin film, after Jensen and Grotberg; t^(3/4) on a deep layer).

## 47h. Time-lapse recording (S)

*Seen:* a slow reaction of five to ten minutes shown in seconds. *Physics:* nothing changes;
a time-lapse samples real time sparsely. *Build:* a Time-lapse rate on the Record button (one
frame every N seconds of show time, the solver untouched), on the desk and the phone.
*Measure:* the file's frame count against duration over N.

## 47i. Point lights behind the dish, seen through the beads (S; after 47d)

*Seen:* glass spheres holding small inverted images of a field of coloured points, with
out-of-focus discs behind. *Physics:* a sphere is a ball lens (focal length nR/(2(n−1)) from
its centre) that inverts what lies behind it. Our beads already invert the plate (`dropCam`,
`droplens`). *Build:* a ground of point lights under the dish in the closeup, which the beads
and bubbles image, and which 47d blurs to discs. *Measure:* `droplens`'s inversion lines on a
point ground.

## 47k. A thread of ink or oil pinches into beads, then throws tendrils (M)

*Seen:* a channel of dark ink pinches into a row of beads in about a second, and each bead
then spreads fine tendrils into a star. *Physics:* the capillary (Rayleigh-Plateau)
instability: a liquid thread is unstable to waves longer than its circumference, the
fastest at about 9 radii, and breaks in a time near sqrt(ρr³/σ) (slower by the viscosity
ratio, after Tomotika, when one liquid is inside another); between glass plates only a
thread narrower than the gap can bead, since a strip wider than the gap has no curvature to
lower. The tendrils are solutal Marangoni spreading from each bead (47g's physics on a small
scale). *Today:* §20 names the same beading for the lace's ligaments ("the dotted rows");
nothing says whether a thin thread of oil or ink in the bulk beads at all on our plate.
*Build:* first measure it: lay a thread of each width in the lab and see whether, how fast
and at what spacing it breaks; then, if it does not, add the gap-direction curvature to the
capillary pass so threads narrower than the gap bead at the Rayleigh-Plateau wavelength.
*Measure:* bead spacing 9.0 r within 15 %, breakup time against the Tomotika rate for the
two liquids' viscosity ratio, and a strip wider than the gap stays whole.

*The beading part shipped 2026-11-28* (`npm run pinch`, with 38w-27's `npm run beads`). The
gap curvature was in (38w-27), but measured, the beads came at the wrong spacing: the
per-cell clip on the capillary force (OIL_CELLS) bound about twelve times over on a thread's
edge, so neck and bulge pushed alike and a wave at kr = 1.5, past Plateau's cutoff, grew.
Now a thread's whole pull is slowed by one factor (THREAD_PULL in
`src/gpu/wgsl/fluid/capillary.ts`), which keeps the law's shape. Measured against the
plate's own law (Darcy between the glasses, the oil 1.9 times the clear liquid's viscosity:
s = (mσ/r³) x sinh x (1 − x²)/(cosh x + m sinh x), fastest at kr = 0.67, 9.4 radii, near
Rayleigh's 9.0 and Tomotika's 9 to 11): waves past kr = 1 shrink, the fastest of eight is at
0.70, the three longest grow within 23% of the law's rate, and noisy threads bead 4.3 to 5.1
widths apart against the law's 4.7 (main: 4.0 to 8.6). The breakup time is the shortcut: a
real 1 mm thread breaks in milliseconds, the explicit force cannot step that at 60 Hz, so
the plate's takes about a second (and longer on a finer grid, the factor being in cells a
step); the implicit capillary, **27f-9s**, takes it out.

- **47k-2. Open: the tendrils from each bead.** The film's beads then throw tendrils into a
  star: solutal Marangoni spreading from each bead (47g's physics, small), not built.
- **47k-3. Open: ink threads.** An ink thread in water is miscible, with no interfacial
  tension, and does not bead by Rayleigh–Plateau; the films' ink channels that do are paint
  or ink in an immiscible carrier. Which our dye is, on which looks, wants the reference
  first (47m) before anything is built.

## 47m. Gear: a small kit to film real references (owner's call, not code)

The realism rule asks for the real phenomenon before each build; three of the items above
are easiest to judge against a real dish filmed on the owner's own desk. A kit, cheapest
first: a 365 nm UV torch (not 395 nm, which spills visible violet), a few 90 mm glass Petri
dishes, highlighter ink and tonic water (fluorescent, household), black velvet, a small LED
light pad; then, if wanted, a clip-on macro lens for the iPhone, or a 90 to 100 mm f/2.8
macro lens on a camera, on a copy stand. The artist's own kit, per the films' descriptions:
a full-frame camera with a 100 mm macro lens, later a 6K cinema camera, UV lights and
fluorescent materials, 3 inch and 90 mm Petri dishes, acrylic paints, inks and dyes, glass.
Filming the kit is a `watch` pass (`npm run watch`) that sets each item's bar.

## 47n. A side view: a falling thread and a gravity current in a tank (L; owner's call)

*Gravity L1* films a tank from the side: fluorescent dye falls as a jet that stretches into
one thread over about 40 s, lands, and spreads along the floor as a gravity current whose
head curls into filaments, with glitter floating in dark water (near black 76 to 83 %, motion
median 0.013, a jump to 0.029 at the landing). The owner asked for it on 2026-11-13 and chose
its own solver over standing the plate up (the plate's glass drag eats the momentum a jet and
a curling head need).

- **47n-2. Open: momentum carried with less smearing.** The momentum is carried
  semi-Lagrangian, which smears it by about u·dx/2, about three times water's own viscosity
  at a centimetre a second on 0.94 mm cells: the slice behaves like slightly thicker water,
  and the lock exchange's floor front reads 0.42 of √(g′H) where experiments read 0.44 to
  0.48. A MacCormack or BFECC carry would sharpen the gravity current's curling head; the
  reference changes first, then the GPU, held by `tankgpu` as now. (Shortcut named in
  `src/lib/tank.ts`, item 5.)
- **47n-3. Open: a finger's place on the screen, exactly.** A held finger carries the nozzle
  through the plate's hold coordinates, turned back to the screen assuming its long side is
  the width and the camera unzoomed and unturned (`gpu/tankPlate.ts`, `screenX`). Hand the
  solver the screen's own mapping so a portrait screen or a zoomed camera lands the nozzle
  under the finger. A screen wider than 16:9 is off too: the tank keeps its shape and fills
  the height there, with black water at the sides (`gpu/tankDraw.ts`), so the finger's x wants
  that letterbox taken out as well.
- **47n-4. Open: a Gravity Tank look.** Tank is a switch on any look today. A built-in look
  needs its plate entries (`presetPlate.ts`: dyes, tools, liquids) and a seed case in
  `sim/fluidSimulation.ts`, which is over its size ceiling, so the seed goes in a module
  beside it first. Its cords: the bass on Feed, the kick on Dye Weight a little.
- **47n-5. Open: the rest of the film in the tank.** A rod, not a sheet: the slice is 2D, so
  the thread thins as a ∝ 1/v where the film's round jet thins as (Q/v)^½ (a 3D tank, or an
  axisymmetric solve about the jet's axis, replaces it). Glitter (47e) and the side light
  (47v-7's red rake) carried and lit in the tank once they exist; two or three dyes of
  their own colours and weights, each a concentration the flux form carries.
  - 2026-12-22, #1964: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
  - 2026-12-22, #2006: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
  - 2026-12-22, #2097: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
  - 2026-12-22, #2332: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
  - 2026-12-22, #2467: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
- **47n-6. Open: the dish's solver rests while the tank shows.** With Tank up the plate's
  own solver still steps under it, unseen. Skipping it would hand the tank the frame's
  whole budget; it has to come back where it was when Tank goes off. Touches and pours land
  on that hidden plate too (a pour's dye, a magnet, a blow), so a tap meant for the tank
  changes a look nobody sees until Tank goes off: route them to the tank (a tap drops a bead
  of dye where it lands) or hold them while it shows.
- **47n-7. Open: a real tank's stir, so the jet is not a mirror.** Filmed on the Mac
  (2026-11-13), the flow is mirror-symmetric about the nozzle for the first 45 s: nothing in
  the slice breaks the symmetry but float rounding, which takes that long to grow into the
  buckling a real jet shows within seconds. A real tank is never still (the pour's own
  wobble, a fraction of a degree of temperature): seed the water with a small, physical
  disturbance (velocity noise of a few µm/s, or the nozzle wandering by a tenth of its bore),
  in the reference first, the GPU after, and let `tankgpu` measure the left-right difference
  growing where today it stays at rounding.
- **47n-8. Open: the tank's glow is painted white.** — **Shipped** 2026-12-19, #1779 (`docs/plan/log/2026-12/19-47n-8-tankglow.md`). `tankDraw.ts:57-59` adds 0.35·e² of
  white, so the glow washes the dye's colour out. Light from the dye is the dye's colour: sum
  it in linear light and let the shoulder roll it off. *Measure:* the chroma at glow 0.25
  within 5% of the dye's. (S; Low; 38v, from RS-31.)
  - 2026-12-19, #1779: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-19, #1792: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #1833: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
  - 2026-12-19, #1822: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-19, #1937: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #1937: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
  - 2026-12-19, #2006: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #2006: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
  - 2026-12-19, #2097: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #2097: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
  - 2026-12-19, #2332: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #2332: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
  - 2026-12-19, #2467: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #2467: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.
