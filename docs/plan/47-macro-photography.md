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
  - 2026-12-25, #2239: molecular diffusion shipped as **47a-2a** (`npm run moldiff`). Still open from 47a-2: capillary and Marangoni forces at the window's scale, and giving the back plate (`layer1`) its own fine window (note `scripts/eargc.mjs:519` currently pins `fullBack.fineWindow === null && fullBack.windows === 0`). Also owed to checks: registering `npm run moldiff` in `scripts/checks.json` and adding `FINE_DIFFUSE_WGSL` to `FINE_KERNELS` in `scripts/wgsl-entry.ts` (no existing check edited here).

- **47a-3. A sharp interface carried** (M). A real dye's edge is sharp at the closeup's scale
  (its diffusion length over ten seconds is an eighth of a cell here), the grid's is a cell or
  two of numerical blur, and the fine fields only sharpen what the flow squeezes. Sharpening the
  seed (one backward heat step, clamped) was tried and taken out: it turned the grid's edge,
  a staircase at its cells softened by the Catmull-Rom read, into a row of teeth on a still
  poured column (filmed on the owner's Mac, 2026-11-13). Carry the edge instead: a level set
  or VOF fraction per dye body in the fine field, so an edge is never rebuilt from a blur.
  - 2026-12-24, #2332: the owner's round-five note on Macro Bead ("needs more defined details, it's blurry") is this item's; five takes with depth of field off, crisp edges, grain, glitter and side light read 1.17 to 1.22.
  - 2026-12-24, #2155: the owner's round-five note on Macro Bead ("needs more defined details, it's blurry") is this item's; five takes with depth of field off, crisp edges, grain, glitter and side light read 1.17 to 1.22.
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
  - 2026-12-22, #2035: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
  - 2026-12-22, #2035: landed (PR 1960). In the cloud on main + that head: `npm run closeupdepth` 5/5, `npm run stillcloseup` 14/14. Its log's `Ships: none` stays until the Macro Zoom 3 foam and bubble lines are read.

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
  - 2026-12-25, #2316: Satellite bubbles' own lens defocus and stars remain separate.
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
  - 2026-12-25, #2316: Re-run `npm run stars`, `npm run glint`, and `npm run foamoptics` after the final `foamMix` gating edit (`src/gpu/plate.ts`, `src/gpu/glint.ts`) and `projectorFocus: 0.0` change for `B`/`C` (`scripts/stars.mjs`) — the final GPU verification run was canceled at the time limit. Also inspect the 2 pixels darker (`d < -1`) in `scripts/closeupdepth.mjs` line 4 (likely `rgba16float` + `toLinear`/`toDisplay` + `pictureOut` dither rounding between `lightPlay: 0` bypassing `lensOn` and `lightPlay: 1` entering `lensOn`). Pre-existing on `main` (untouched here): `packVelDrop` (`src/gpu/wgsl/ferroDrop.ts:297`) writes `2.0` into `vel0.a`, colliding with `packVel`'s milk scatter used by `milkTransmission` (`src/gpu/wgsl/plate/lighting.ts:116`, `src/gpu/wgsl/plate/layer0.ts:396`), turning empty black glass (`lampGround: 0`) to `[235, 235, 235]` when `macroRelief > 0.005` and `phaseAmount > 0.002`; and `foamoptics` Light 0 bubble centre offset `(333.1, 294.2)` vs `(335.6, 296.2)` (`3.2 px`) is already tracked as `19ak-74h`.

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
  - 2026-12-22, #2035: (2026-12-22, no code changed): blocked on missing checks on `main`, cross-domain export changes, and owner design decisions across all three parts: (1) a round jet (`(Q/v)^½`) requires choosing axisymmetric (loses off-axis `tankNozzle` and Cartesian lock exchange) vs. 3D tank, plus a new check (`scripts/tank.mjs` and `scripts/tankgpu.mjs` test only the 2D sheet); (2) glitter (`47e`) and side light (`47b-1`; the item cites `47v-7`'s red rake, which on `main` is "watching where the file can't be fetched") exist only in the dish's `PlateGlint` pass (skipped when `drawTank` runs), so carrying them in the tank needs `TankField`/`TankPlateField` to expose velocity buffers and a new check; (3) 2–3 dyes with separate weights and colours need new settings/defaults, `Tank`/`TankField`/`TankPlateField`/`TankStepParams` export changes, and a new check. A Claude Code brief choosing the scope/defaults and landing checks for the first sub-piece clears it.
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
  - 2026-12-19, #2035: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
  - 2026-12-20, #2035: , **51a-5**, **29a-9**, **54i-3e**, **55-13b**, **30a-4**, **8e-1**, **28h-5**, **28h-11**: owed check lines landed (see above); their needs files are deleted.

## 47w. Found doing this: the watch tool keeps the audio and stops (S)

- **47w-3. Open: *Streams II* again.** The film that showed the miss is on the owner's Mac
  (`~/chromaglass-films/watch/`); watch it once with this tool and write its cuts a minute
  beside the 7 counted by eye. Needs a thread with the Mac connected.

## 47v. Watching any link: a design read, a physics read and the techniques (S–M)

- **47v-4. Open: the third real show.** Tried 2026-11-12 with Liquid Light Lab, fetched on the
  owner's Mac, and none of their films makes a plain row. Their own films (*Melt Your Face
  Vol. 1*) run the dish camera through a video mirror and colouriser: flow 14.5, carried
  0.27, turnover 0.8 s, lifetime 0.2 s, spectrum −2.37, mirror symmetry 0.69, colour flips
  read as a burst of cuts at 3:33. That is their look, so it is kept in the library
  (`lll-melt-your-face-1`, for `--vs`) and left out of `REAL_SHOWS`, whose rows are filmed
  oils. Their concert videos lay photographs of the band over the oils. Their set behind
  High Time at Brooklyn Bowl (2024) is filmed from the crowd: the screen is a strip about
  250 pixels wide between the truss and the band's heads, and read there it gives carried
  0.03, turnover 0.5 s and a lifetime longer than the clip, which is the stage lights and the
  camera, not the oils. Still wanted: a projected show filmed square-on and close, or a dish
  camera with no video effects (the owner's own rig filmed is the surest).
- **47v-8. Open: what still keeps carried low on real footage.** With the grain taken out the pairs
  of the 1969 film still read carried 0.23 where the pairs with the least grain (a floor under half a grey
  level) read about the same, 0.23, so the rest is not noise: the lamp's brightening and fading
  across a whole shot, loops superimposed (two flows in one picture, one of which the other
  hides), a dissolve, and flow faster than a second's search. Try, on those two films and the
  synthetic cases, a second measure beside it: the share carried only over pairs inside one
  shot with no whole-frame brightness change, and one with the lamp's change (the picture's
  mean) taken out of both sides; see which of them moves real shows toward 0.5 without moving
  the pulsing-in-place case. Keep the band's words as they are until one does.
- **47v-7. Open: watching where the file can't be fetched.** Vimeo refuses the cloud and a
  headless browser, and a recording saved by the owner's Chrome lands in Downloads, which a
  thread may not open. What worked (2026-11-13): read the frames in the page itself, in the
  owner's Chrome, stepping the video by seeks (live playback skipped ahead and restarted
  under the per-frame work) and taking a pair of frames 1/24 s apart for motion. Make that
  a script the watch skill keeps (`scripts/watchpage.js`, pasted into the page), printing the
  same names as `watch.mjs` so `--vs` can compare, with the run's own numbers checked
  against `watch.mjs` on one clip both can read.
  - 2026-12-22, #1964: (2026-12-22, no code changed): blocked on the watch tool having moved out of this repository to `jstevoh/reelreader` (47p-7, #1081, pinned at `0.7.0` in `package.json`; `docs/watch.md` and `.claude/skills/watch/SKILL.md` send new watch scripts/measures there, not forked in `scripts/` or patched in `node_modules`) and no check existing in `scripts/checks.json` for `scripts/watchpage.js`. Checked `jstevoh/reelreader`: no `watchpage.js` or `47v-7` PR or PLAN entry exists there yet, and this run may only work inside this folder. A PR in `jstevoh/reelreader` adding `watchpage.js` checked against `watch.mjs` on a clip both can read, a release there, and a pin bump here (or a decision to keep a ChromaGlass-only copy with a check) clears it.
  - 2026-12-22, #2006: (2026-12-22, no code changed): blocked on the watch tool having moved out of this repository to `jstevoh/reelreader` (47p-7, #1081, pinned at `0.7.0` in `package.json`; `docs/watch.md` and `.claude/skills/watch/SKILL.md` send new watch scripts/measures there, not forked in `scripts/` or patched in `node_modules`) and no check existing in `scripts/checks.json` for `scripts/watchpage.js`. Checked `jstevoh/reelreader`: no `watchpage.js` or `47v-7` PR or PLAN entry exists there yet, and this run may only work inside this folder. A PR in `jstevoh/reelreader` adding `watchpage.js` checked against `watch.mjs` on a clip both can read, a release there, and a pin bump here (or a decision to keep a ChromaGlass-only copy with a check) clears it.
  - 2026-12-22, #2097: (2026-12-22, no code changed): blocked on the watch tool having moved out of this repository to `jstevoh/reelreader` (47p-7, #1081, pinned at `0.7.0` in `package.json`; `docs/watch.md` and `.claude/skills/watch/SKILL.md` send new watch scripts/measures there, not forked in `scripts/` or patched in `node_modules`) and no check existing in `scripts/checks.json` for `scripts/watchpage.js`. Checked `jstevoh/reelreader`: no `watchpage.js` or `47v-7` PR or PLAN entry exists there yet, and this run may only work inside this folder. A PR in `jstevoh/reelreader` adding `watchpage.js` checked against `watch.mjs` on a clip both can read, a release there, and a pin bump here (or a decision to keep a ChromaGlass-only copy with a check) clears it.
  - 2026-12-22, #2332: (2026-12-22, no code changed): blocked on the watch tool having moved out of this repository to `jstevoh/reelreader` (47p-7, #1081, pinned at `0.7.0` in `package.json`; `docs/watch.md` and `.claude/skills/watch/SKILL.md` send new watch scripts/measures there, not forked in `scripts/` or patched in `node_modules`) and no check existing in `scripts/checks.json` for `scripts/watchpage.js`. Checked `jstevoh/reelreader`: no `watchpage.js` or `47v-7` PR or PLAN entry exists there yet, and this run may only work inside this folder. A PR in `jstevoh/reelreader` adding `watchpage.js` checked against `watch.mjs` on a clip both can read, a release there, and a pin bump here (or a decision to keep a ChromaGlass-only copy with a check) clears it.
  - 2026-12-22, #2035: (2026-12-22, no code changed): blocked on the watch tool having moved out of this repository to `jstevoh/reelreader` (47p-7, #1081, pinned at `0.7.0` in `package.json`; `docs/watch.md` and `.claude/skills/watch/SKILL.md` send new watch scripts/measures there, not forked in `scripts/` or patched in `node_modules`) and no check existing in `scripts/checks.json` for `scripts/watchpage.js`. Checked `jstevoh/reelreader`: no `watchpage.js` or `47v-7` PR or PLAN entry exists there yet, and this run may only work inside this folder. A PR in `jstevoh/reelreader` adding `watchpage.js` checked against `watch.mjs` on a clip both can read, a release there, and a pin bump here (or a decision to keep a ChromaGlass-only copy with a check) clears it.

## 47x. Watching in words, and what changed between two films (S–M)

The owner asked (2026-11-22) for the watch tool to say what it sees, not only measure it,
and to tell what changed between a before and an after film. The vocabulary is
`reelreader/skill/watch-words.md`: Laban's Effort factors for motion, Itten's contrasts for colour,
Ching's ordering principles and Greenberg's all-over against centred for composition,
Arnheim's balance, and the wet show's own words (cells, beads, threads, marbling, a wash,
a bloom, a turned dish, a pour). Every word carries the number that chose it, a word from
an unsteady measure says "may vary from take to take", and every word names its source.

- **47x-18** the card cannot rank our own takes. The 0.59 over 19 clips is the card telling real
  shows (marked 3 to 4) from our takes (2 to 3); among the 12 takes alone it is -0.05. By canon over
  all 19: Complexity and Surprise 0.55, Arc 0.38, Unity 0.34, Music fit 0.22, Restraint 0.10,
  Intensity -0.27 (the owner marks the intense ones down). Among the takes, the measures that
  follow the owner's marks are the share of the plate that is coloured (-0.63: more dark marks
  higher, as "dark is part of the picture" says), the sound's rms (0.63) and hue spread (0.58);
  on 12 clips marked only 2 or 3 these are leads, not findings. Next: rate a round of takes only,
  spread on purpose from bad to good, and see whether those three hold; a canon built on them
  would be what tells one take from another.
- **47x-16g** (S, Claude, open): the second way's bar is close to the dim shows. The lowest real
  show is uk-style at 70; an everyday how-to clip (hands making a bracelet, one take) sat at 67.1
  and read liquid at the first bar tried, 65. Re-measure when the calibration set grows.

## 47y. Found doing this: Poster 1969 against a real overhead projection (M)

Liquid Light Lab's *Quick Tutorial* (cropped to the projected disc) against our *Poster 1969*
take from 2026-11-11, by `npm run watch -- … --vs`:

- **Cells.** Theirs: 22 bright forms a frame, elongation 0.87: the oil beaded into round cells
  on the water, dozens across a pool. Ours: 12, elongation 0.66. Immiscible break-up and
  coalescence at the plate's own scale; see 33f and 38r for the drop physics.
- **Rims.** Theirs: each cell outlined by a thin dark line (light refracted away at the
  meniscus), soft colour washes between: edge width 2.2% of the width. Ours: soft outer dye
  edges (3.9%, 1.8× softer) and hard combed striations inside each dye body (flow-line
  coherence 0.75 against 0.57). 47j caustics and 38h's shadowgraph carry the rim; the
  striations want a look at the dye's own stretch and diffusion.
- **Ground.** Theirs: dark around the cells with the lamp's hot centre (luminance 0.36);
  ours: a white ground (0.63). A look's choice, but the projector's falloff is optics.
- **Turnover.** Ours 2.6× brisker (5 s against 13 s to carry a form its own size): a viscous
  pool moves slower.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

The owner sent a screen recording (2026-11-12) of a Liquid Light Lab post, oils on an overhead
projector with an oscilloscope's figures mixed over them, and asked for the physics of the
drops and bubbles and for its vivid colour (the oscilloscope is not wanted). Kept in the
library as `lll-oscilloscope-vectors` (`npm run watch -- --refs`); cropped to the video,
`--crop 0,0.2,1,0.64`. Read against our closest takes from 2026-11-11 (`--vs`, 10 s windows,
24 frames):

| | theirs | Splodascope | Macro Bead | Crowd Plate | Poster 1969 |
|---|---|---|---|---|---|
| separate forms a frame | 63 | 12 | 25 | 17 | 11 |
| elongation (1 round) | 0.75 | 0.60 | 0.62 | 0.49 | 0.66 |
| edge width, % of width | 1.38 | 2.90 | 1.04 | 3.28 | 3.91 |
| colourfulness | 137 | 43 | 47 | 125 | 138 |
| coloured share of the frame | 0.99 | 0.39 | 0.34 | 0.80 | 0.66 |
| hue spread (0 one hue) | 0.08 | 0.06 | 0.31 | 0.39 | 0.40 |

What the frames show: hundreds of round drops from specks to a tenth of the frame, warm
(red, orange, yellow) on a dark blue or violet water, each a lens with a bright core and a
thin dark rim, a few drops inside drops, and fingers of yellow pinching into chains of
beads. Their pace is not a target: a social edit of short clips (17.5 cuts a minute) whose
turnover and lifetime (0.4 s) are under every real show's. Some of their saturation is
likely the camera and video mixer's gain; the plate's should come from the dye and the light.

The physics, in the order to build (each its own thread and PR):

- ~~**47z-1. Colour: a drop takes the water out of the light's path.**~~ (**shipped**, this PR;
  story in `docs/plan-shipped.md` 47z-1, with 28i-7b and 28k-5): a part-oil cell's light is the two
  liquids' side by side (`packDyeBodies`), a look's lay puts each drop's colour in its own oil
  (`addOilDensity`); `npm run dropcolour`. Found doing it, open:
  - **47z-1e. Splodascope's water: cobalt was tried and is darker** (tuned in code 2026-11-28; filmed Mac run still owed): main's pale water read colourfulness 131, coloured 0.87, luminance
    0.42; the photograph's cobalt with this PR 62, 0.51, 0.20, the frame 0.40 near black. Switched
    `splodascope` to Cobalt (`[9, 0, 6, 3, 2]` in `src/presetPlate.ts`) at thinner wash
    (`SPLOD_WASH = 0.18` in `src/lib/oilLay.ts`, vs `0.5`); in the lab `SPLOD_WASH = 0.18`
    cobalt lifted luma `0.161 → 0.447` and colourfulness `132.1 → 193.7` (`0` near black;
    `npm run dropcolour` `4/4`, `npm run filmhold` `6/6`, `npm run oillaid -- --node` `11/11`).
    Still owed: a filmed `npm run pace -- --film` take on the Mac before closing.
  - **47z-1d-carry-tail** (S, open, Claude): the dye of an edge's thin tail is gathered into the edge beside
    it, 1.3% too strong round a drop and 2.4% in a haze. A thinner edge (53-16's sharpening) would leave less
    to gather. **Pass mark:** `npm run oildyecarry`'s haze within 1.2% with the way home open.
  - **47z-1d-carry-packed** (S, open, Claude): the book's entry for oil packed past full (`pairN` in
    `mixUpdateBooked`) is reached by no check: with it left out, `oildyecarry` still passes. It needs a plate that
    holds oil over 1, which `addMix` clamps away. **Pass mark:** a line in `oildyecarry` that is red with that
    entry left out.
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
- **47z-2. Drops of every size, from a stir.** A real oil layer stirred or swirled breaks into
  a crowd: a drop sheared past the critical capillary number stretches and splits, its pieces
  split again until each is under the critical size, so the sizes spread over a decade or
  more; threads between them bead at the Rayleigh–Plateau wavelength (**47k**).
  *Measured first (2026-11-28, `npm run droplaw`), and the first fault fixed (38e-2):* stirred
  in the lab (Turbulence 0.5, five seconds), a pool a quarter of the dish across stayed one
  body; under a laid shear, drops from R 8 to 48 cells at 512² stretched into ribbons
  whatever their size. The half-cell cap on the capillary force bound on every drop under
  about 45 cells' radius at the Mac's grid (a drop rounded at 2% of the law at R 10, 18% at
  R 40), so a sheared drop had no tension to hold its shape. Wide bodies on the open thin
  gap now have six caps (`OIL_WIDE_CELLS`): at rest 0.93, 0.80 and 0.67 of the law at R 10,
  20 and 40, falling as R^−3.2; in a shear R 12 and R 16 hold a steady shape while R 32
  stretches on (with the old cap, R 8 too stretched on). **The law the PR names:** between
  two glasses the drop is confined, and its shape is held by Darcy's flow, not the free
  drop's stress: ε = γ̇R³/(6Mσ), M = h²/12μ, so the critical size goes as γ̇^(−1/3), not as
  σ/(μγ̇). A ribbon wider than the gap is stable between two glasses (the 2/h across the gap
  is the same along it), so it breaks only once stretched thinner than the gap, where 47k's
  thread curvature takes it: the crowd's sizes are set by the gap and the stretch, not by a
  free-shear cascade.
  *Audit on `origin/main` (`a652cf4a`, 2026-12-11; no code changed):* `38e-2` (#1076), `47z-2b`
  (#1098), and `47z-2d` are shipped; `47z-2c` (`npm run stircount`) was PR #1451, closed
  2026-12-12 with no push after its `CHANGES` (count drops from `R >= 2.5`, run the
  `oilTension = 0` control in the script; branch `antigravity/feed-47z-2c-stir-count` is the
  start for whoever takes it). With #1451 measuring `count 1 → 5 → 3`
  and `35.7%` oil `>= 0.5` at `rate = 8` (`oilTension = 0`: `1 → 6 → 2`, `35.2%`), the remaining
  solver work for `47z-2` (`53-16` in `docs/plan/53-speed-then-visuals-2.md`) is blocked on 47z-2c
  landing `stircount` and on `53-3d` / `53-3h` / `53-3i-1` (Claude Code brief, check updates to
  `oilpace` / `bodies` / `oilride` / `lavaround` / `lavacycle`, and real-GPU look review). A Metal
  GPU stir probe queued under `maclock` timed out at the 40-min foreground cap (`2398.3s`) waiting
  behind active `deploy.yml` shards on `owner-mac`.
  - 2026-12-17, #1663: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #1698: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #1772: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #1792: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #1822: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #1937: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #2006: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #2097: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #2332: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
  - 2026-12-17, #2035: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.
- **47z-4. Each drop a lens.** A drop's curved meniscus bends the light: the projected drop
  has a bright core and a thin dark rim where light is turned out of the lens's aperture.
  That is **47y**'s rims, **18c-4** (lens or film by the spreading coefficient), **47j**
  (caustics) and **38h**'s shadowgraph; our edges are 1.7 to 2.4 times softer on the drop
  looks (Macro Bead's beads already read 1.04%). *Measure:* edge width on Splodascope's take
  under 1.6% of the width, from the optics, never a drawn outline. Found in 47z-1: the look's
  dark rims today are two stand-ins, the boundary line (Boundary Contrast, a colour step drawn as
  a deflection, though a dye moves water's index by almost nothing) and Edge Relief's slope line,
  each four or five of the solver's cells wide at a drop's rim; with both off a red drop's rim in
  cobalt is no darker than the water (`npm run dropcolour`). This build replaces them at an oil
  rim with the oil's own index step (18e-2's deflection by ∇OPL). **18e-5** (2026-11-13) took the boundary line off every look, since two dyes in one liquid bend nothing; Edge Relief's slope line is what is left at a drop's rim until this ships. **Tried 2026-12-09 (#1382, branch `antigravity/feed-47z-4-drop-lens`, CHANGES 12-10):** two Snell refractions through the meniscus against the aperture, found per pixel by a search of the oil field (`oilEdgeDist`). The line came out as this item asks: `npm run droprim` (written for it, kept at `antigravity/owed-checks/droprim.mjs` in the project's shared files until the build lands) measured it 0.013 of the plate wide on the branch against 0.047 on main, inside the meniscus (0.015), the same in plate units at two sizes; droplens 22/22, dropcolour 4/4. Held for three things: (a) the whole display shader loses the GPU device on SwiftShader (`npm run rimshadow` and `npm run leandisplay -- --looks splodascope,classic` die at their first draw; main's rimshadow 4/4), so a software adapter, and lab22 on Linux, would go black; (b) the search runs on every pixel of every look with Edge Relief above 0.005 (the default is 0.4), up to about 40 bilinear oil reads a pixel inside the oil, and its cost on a real GPU is unmeasured (`npm run framecost -- --display native` main against branch on the MacBook Pro, Classic, Splodascope, Oil and Water); (c) it changes every such look's rims, not Splodascope's alone, with no look-by-look picture. Next try: the rim's distance from the derive pass (once a texel, not a search a pixel), so the display reads one value; then droprim in the plate shard.

Two more recordings the owner sent the same evening, both macro films from Cosmodernism's
page, add one build and a note:

- **47z-6a** (M, open): the well's place and reach are in grid cells (`STICK_REST` 4, `STICK_WIDTH` 5), because the
  field cannot hold a film thinner than about four; a real adhesive film is tens of nanometres. So how far apart
  drops start to feel each other follows the grid and not the dish. Replace it when a film is carried as its own thin
  field (28k-2 (a)).
- **47z-7a** (S, open): the rate at which holes open (`POP_HOLES`, 3e6 a second before the barrier) was set so that
  a crowd pops one at a time, not taken from a measurement. The shape of the law is the published one; the number
  wants a source for an oil film in water with surfactant, or a clip of one timed.

- **47z-7b** (S, open): no look uses either dial. Splodascope and Foam Cells are the two that would; it is a look
  change, so film them on the Mac first and choose from that.
- **47z-8. Smaller cells.** A cell must be about fifty grid cells across for its films (four
  cells each, the field's edge) to leave under a sixth of the dish water; under that the cells
  round up into a wet crowd (lab: twenty across, fill 0.69, 68 cells to 33 in twelve seconds).
  So Foam Cells has about a seventh of the plate per cell at 384² and a ninth at 512², where
  the macro film has twenty or thirty. Thinner films (28k-2 (a)) give smaller cells; and with
  them `npm run foam`'s 120° bar can go toward the nine in ten first proposed, since the reader
  is exact only where a film runs straight for seven cells.
  - *Audit on `origin/main` (`91c5bf5c`, Metal GPU, 2026-12-12; no source or check code changed):*
    - *Baseline on `91c5bf5c`:* `npm run foam` `7/7` (`384²`, 4 s: `39 → 38 cells`, fill `0.84`, median `14.4° → 7.1°`, `33% → 75%` within `10°`, `oil 97814.9 → 97817.4`); `npm run filmhold` `6/6` (`192²`, 10 s: `held 35 → 33, control 35 → 16`). A 4 s Metal GPU probe on `91c5bf5c` (with `FOAM_CELL`/`FOAM_FILM`/`FOAM_LEAST` varied on `foam-cells`, `seed=7`) confirmed: (a) shrinking cells at `FOAM_FILM = 4` drops fill to `0.67` at `384²` (`cell=20`, `d=0.052`, `188c`, `w10=41%→71%`) and `0.71` at `512²` (`cell=25`, `d=0.049`, `224c→223c`, `w10=33%→78%`), leaving `29–33%` water (past the `1/6` dry-foam ceiling and under the `~0.84` jamming fraction); (b) thinning `FOAM_FILM` on today's Cahn–Hilliard + `FILM_WGSL` solver collapses the foam (`384²`, `film=2`: `40 → 8` cells / `45 → 1` junction / `0%` within `10°` at `cell=50`, `130 → 34` cells / `198 → 29` junctions / `59%` within `10°` at `cell=25`; `film=3`, `cell=25`: fill `0.76`, `w10=70%`, median `8.0°`).
    - *Blockers before implementation:* (1) `47-macro-photography-2.md` orders `47z-8` after `28k-2 (a)` (a sharper film carried as its own thin field or multiphase per-colour phase field, `53-16` Rung 2), which `53-6` gates on stabilising `filmHold` at `512²`/`30 Hz` (`53-16a`, still open); (2) architectural & owner choice needed between a separate thin-film field vs. multiphase per-colour phase fields (`28k-2 (a)`), plus real-GPU judging against `cosmo-packed-foam-cells` (`docs/judging.md §128`); (3) raising `scripts/foam.mjs`'s `WITHIN` bar (`0.6` toward `0.9`) or modifying `scripts/foamjunctions.mjs` (`PAST=2, RUN=5`, 7-cell straight film requirement) is Claude Code's check ownership (`AGENTS.md`, `docs/handoff.md`), and no Claude Code brief or red check exists on `main` for `47z-8`.
- **The magnet beside the drops.** `cosmo-ferro-maze-drops` (`--crop 0,0.22,1,0.53`):
  ferrofluid in a thin cell as a labyrinth where it is thick and a lattice of fine dots at a
  drop's thin rim, beside large orange drops; stripes against dots by the fill and the
  magnetic Bond number is **38d** (the dipolar sheet), §09 the rest. Its vivid colour
  (colourfulness 114) is on a bright ground (luminance 0.52), so 47z-1's measure is the
  colour itself, not a darker ground. Its white crescents are a ring light reflected in the
  domed drops: a camera over a lit dish, not a projection (§09's note on speculars, 47e).

Each lands as a watched take against its reference (`--vs lll-oscilloscope-vectors`, `--vs
cosmo-packed-foam-cells` for 47z-5), the
number it moves printed before and after.

47p, 47q and the section's order are in `47-macro-photography-2.md`.
  - 2026-12-25, #2332: smaller cells with the same four-cell film make the foam wetter, and the law's zero falls further   below six (53-21h).
  - 2026-12-25, #2371: What a smaller cell costs, worked out and not built. A film is four grid cells wide, so a foam cell must be   about fifty grid cells across for the films to leave under a sixth of the dish as water. That is about 7 cells across   the plate at 384² and 9 at 512². The macro film the item is judged against has 20 to 30, which at fifty each is a   1000² to 1500² grid: four to nine times 512²'s grid cells, before the shorter steps a finer grid needs. Shrinking the   cells at today's film width gives a wet crowd (fill 0.67 at 384² with cells twenty across), and thinning the film to   two grid cells collapses the foam (40 cells to 8). So it waits on 28k-2 (a), not on more grid.
  - 2026-12-25, #2322: smaller cells with the same four-cell film make the foam wetter, and the law's zero falls further   below six (53-21h).

- **47b-11f** (S, open, owner): *Classic's headroom to the focus pass.* Classic clips the scene at
  the lamp's white before the focus pass (`gradeOut`, display.ts), so any back light behind a white
  front is lost before it is blurred; Physical keeps 64× headroom. Whether Classic should keep
  headroom to the focus pass is a look question for the owner.
  - 2026-12-25, #2381: (Classic's headroom into the focus pass) is untouched and still the owner's look call: the check   measures below white because Classic clamps before the lens blurs.

- **47g-5** (M, open): fingering. Troian, Herbolzheimer & Safran (PRL 65, 1990) show the
  thinned region behind the rim is unstable and grows fingers. Nothing in a smooth start seeds
  them here, and whether the 128–192 grid resolves their wavelength is untested. Don't promise
  fingers until it is measured.
  - 2026-12-25, #2332: its question (does the layer's thinned region finger, and does a 128 to 192 grid resolve it) has a first answer from the same model: no at 128 and at 256, from a smooth start and from 2% to 5% noise in H, with weight on and off. Not tried: the capillary term the layer leaves out (47g-2), which sets the wavelength in Warner, Craster & Matar (JFM 510, 2004), and drops much wider than 4.5 cells.
  - 2026-12-25, #2332: the capillary term it left untried was run here on the layered model (0.07 N/m at water's viscosity): it smooths the rim and lowers the reading to 0.004; it does not set a fingering wavelength.
  - 2026-12-25, #2366: stays open. The Mac reading it waited on is taken and line 4 misses at 512. No fingers look before 47g-18.
  - 2026-12-25, #2332: stays open, narrowed. What a clean reading needs: 47g-11 first (so the limiter is not what breaks the ring), then the ring-mode measure used here as a line on the GPU layer at 512 and 0.1 mm, with a heaped drop, the bar on modes above the grid's fourfold ones and a wavelength near Troian's. Not to be promised as a look until that reads above 0.1 without the limiter.
  - 2026-12-25, #2332: stays open, narrowed again. The instability is in the layer (ripple 0.0059 → 0.0156 in 100 s on the GPU, 0.021 → 0.172 in 200 s on the strip; flat without oil), and line 4 of `layerpull` is the measure the 47g-2 note asked for. What it waits on: the reading at 512 on a Mac (`docs/plan/needs/47g-5-fingers-metal.md`), then 47g-18. Not a look: at the layer's viscosity floor it takes minutes of plate time to reach a tenth, on a drop a twentieth of a millimetre deep.
  - 2026-12-25, #2165: its question (does the layer's thinned region finger, and does a 128 to 192 grid resolve it) has a first answer from the same model: no at 128 and at 256, from a smooth start and from 2% to 5% noise in H, with weight on and off. Not tried: the capillary term the layer leaves out (47g-2), which sets the wavelength in Warner, Craster & Matar (JFM 510, 2004), and drops much wider than 4.5 cells.
  - 2026-12-25, #2192: the capillary term it left untried was run here on the layered model (0.07 N/m at water's viscosity): it smooths the rim and lowers the reading to 0.004; it does not set a fingering wavelength.
  - 2026-12-25, #2213: stays open, narrowed. What a clean reading needs: 47g-11 first (so the limiter is not what breaks the ring), then the ring-mode measure used here as a line on the GPU layer at 512 and 0.1 mm, with a heaped drop, the bar on modes above the grid's fourfold ones and a wavelength near Troian's. Not to be promised as a look until that reads above 0.1 without the limiter.
  - 2026-12-25, #2313: stays open, narrowed again. The instability is in the layer (ripple 0.0059 → 0.0156 in 100 s on the GPU, 0.021 → 0.172 in 200 s on the strip; flat without oil), and line 4 of `layerpull` is the measure the 47g-2 note asked for. What it waits on: the reading at 512 on a Mac (`docs/plan/needs/47g-5-fingers-metal.md`), then 47g-18. Not a look: at the layer's viscosity floor it takes minutes of plate time to reach a tenth, on a drop a twentieth of a millimetre deep.

- **47g-6b** (M, open, V3): the droplets. Keiser's drop sheds droplets of 50 µm to 2.5 mm from its
  rim; at 128² a cell is 1.56 mm, so most are under a cell and the plate cannot hold them as dye
  bodies. They need a carrier under the cell (as the ouzo cloud has) fed by the rim's speed, and a
  line that reads it. A body-count line was written and dropped: it could only count what the
  grid resolves.

- **47g-6c** (M, open, V3): the radius the drop reaches and its receding. The paper's spreading
  stops at R_max = 0.28 R* (evaporation against the Marangoni flow, R_max ∝ volume^¼) and the drop
  then draws back. The plate's drop has no volume of its own, and main's strong drop is still
  growing at 10 s (45.7 mm). A radius line was written and dropped: 41.8 mm against a law that
  gives about 39 mm for one guessed volume is not a reading. Needs the drop's volume carried
  first.

- **47g-6d** (S, open): the critical share for ethanol. The app's alcohol is ethanol
  (`lib/alcohol.ts`); the paper's 0.35 is isopropyl on sunflower oil. The check keeps clear of it
  (0.1 against two full takes); the build needs the mixture–oil tension for ethanol and water to
  place the threshold honestly, and says its source.

- **47g-6e** (S, open): the drop in the check is a full-depth hole in the oil (oil's share 0.00
  at its middle, 1.00 round it), where the paper's is a lens on a deep oil bath (no bursting under
  about 0.5 mm of oil; Pool Depth tops out at 1 mm). And Alcohol Bursts lives only on the Thin Gap
  plate, which is closed (47g-8), though the paper's dish is open. Decide where bursting lives
  with 47g-8.

- **47g-6f** (M, open, V3): on main a spreading drop does not ride over the oil, it clears it.
  The oil's share on a ring 12 mm from the drop goes 1.00 to 0.00 by 2 s for the strong drop and
  for the weak one, out to 40 mm by 5 s, and piles up past 1 further out (2.84 at one point at
  5 s). Keiser's drop spreads as a film on top of a deep bath. The owed line asks that the oil
  stands beside a drop that sits; what a drop that spreads does to the oil under it needs the
  drop and the oil in the same column, which is 47g-6e's question.

- **47g-8** (S, open): the layer assumes an open surface; under a closed thin gap (the default
  plate, Thin Gap on) a real drop could not lift a rim against the glass. Today the layer runs
  under the gap too, as RM-D's spread does. Decide whether Pool Depth implies an open dish.

- **47f-2** (M, open): the threads' spacing against the rate, which 47f asks for, is not measured:
  in a periodic stirring flow the number of turns sets how fine the threads are, so it needs a
  longer run than a cloud session's software GPU gives. Measure it on the Mac runner.

- **47f-3** (M, open): a bar moved while it spins (the performer's hand dragging the stirrer), and
  two bars at once. Aref's blinking stirrer is chaotic where one fixed bar is not: a single bar's
  flow is steady in the bar's frame, so its folding grows only linearly with time (measured in
  47f: 1.20x in 3.5 s, against the Finger's 1.36x). This is the real next piece of 53-15: the
  first run showed one fixed bar only S-twists the stripe.

- **47f-6** (S, open): with Thin Gap off the bar stirs nothing: it is laid only as a solid the
  thin gap's solve holds, and `fingerDrag`'s other path pushes by the hand's strength, which the
  bar lays as 0. No shipped look turns Thin Gap off; if one does, the bar needs a push on that
  path (a rigid-body velocity laid as a force), said in the guide meanwhile.

- **47b-19**: Dark Field foam red on main. `npm run darkfield` fails two foam lines on main itself (d5da869, before PR 1960): cell middles mean 213.09 over 116734 pixels (bar: black), and 48880 of 194783 lit pixels on an edge. The 12-22 17:57Z sweep on 320fb98 passed lab37, so the red came in between; likely 38h-16b (PR 1870) or the clock-glass dish (PR 1872). Owed: `npm run culprit -- --check 'darkfield'`.

- **47g-10** (S, open): `npm run layerpull` (47g-7, #2057) fails 4 of its 7 lines on `main` under
  software WebGPU. The soap drop does not open the layer: its centre is at 0.999 of the depth against
  a bar of 0.8. Dye is not kept: off by 4.5e-5 for alcohol and 2.2e-5 for soap against 1e-5. The run
  on a real GPU that 47g-7 was owed at merge is still owed.
  - 2026-12-25, #2366: `layerpull` is still in no shard, for its lines 1 and 2.
  - 2026-12-25, #2332: `layerpull` under software WebGPU reads 3 of 7 on main and 3 of 7 here, with one line swapped. The conservation lines and the soap drop's shape read as on main (dye off 4.56e-5 and 1.43e-5; main 4.54e-5 and 2.23e-5). The soap line's exponent now passes. The alcohol line's exponent turns red on its "never moves back" clause: rim r 0.121 → 0.158 → 0.154 → 0.193 (main 0.119 → 0.152 → 0.171 → 0.193). The radial profiles are the same to 0.003 on both: the rim is a flat plateau eight cells wide (H 1.058 to 1.063 at 0.5 s, 1.041 to 1.045 at 1 s) whose outer edge runs out alike (cell 22 at 0.5 s, 29 at 1 s), and the line's rim finder takes the highest cell of that plateau, which the capillary term moves by a cell or two. When 47g-10 is taken up, read the front as the plateau's outer half-height, not its highest cell. `layerpull` is not in `scripts/checks.json`, so no run on main changes colour.
  - 2026-12-25, #2332: `layerpull` is in no shard of `scripts/checks.json`, so nothing runs lines 3 and c3 but a hand; it cannot be registered while its four reds stand, so registering it (lines 3 and c3 in a lab shard, about 7 minutes) is part of closing 47g-10. Otherwise untouched; its four reds read as on main (dye off 4.56e-5 and 1.45e-5, the alcohol rim 0.121 → 0.158 → 0.154 → 0.193, the soap centre 0.991).
  - 2026-12-25, #2213: `layerpull` under software WebGPU reads 3 of 7 on main and 3 of 7 here, with one line swapped. The conservation lines and the soap drop's shape read as on main (dye off 4.56e-5 and 1.43e-5; main 4.54e-5 and 2.23e-5). The soap line's exponent now passes. The alcohol line's exponent turns red on its "never moves back" clause: rim r 0.121 → 0.158 → 0.154 → 0.193 (main 0.119 → 0.152 → 0.171 → 0.193). The radial profiles are the same to 0.003 on both: the rim is a flat plateau eight cells wide (H 1.058 to 1.063 at 0.5 s, 1.041 to 1.045 at 1 s) whose outer edge runs out alike (cell 22 at 0.5 s, 29 at 1 s), and the line's rim finder takes the highest cell of that plateau, which the capillary term moves by a cell or two. When 47g-10 is taken up, read the front as the plateau's outer half-height, not its highest cell. `layerpull` is not in `scripts/checks.json`, so no run on main changes colour.
  - 2026-12-25, #2313: `layerpull` is in no shard of `scripts/checks.json`, so nothing runs lines 3 and c3 but a hand; it cannot be registered while its four reds stand, so registering it (lines 3 and c3 in a lab shard, about 7 minutes) is part of closing 47g-10. Otherwise untouched; its four reds read as on main (dye off 4.56e-5 and 1.45e-5, the alcohol rim 0.121 → 0.158 → 0.154 → 0.193, the soap centre 0.991).

- **47g-20** (S, open): the heaped drop loses or gains more water on a finer grid. Line 3 allows 1e-5 of the total and reads 1.05e-5 at 512 and 3.34e-5 at 768 over its 10 s; over line 4's 100 s it is 4.34e-5 at 256 and 3.91e-4 at 512. It grows with the number of steps. The cause is not established: rounding in 32-bit floats summed over many small steps is a guess, not tested. Too small to have moved the widths above, but line 3 cannot be green at 512 or finer until it is found. The bar stays.

- **47g-11** (M, open): the Marangoni pull is still explicit under `LAYER_MAX_SUBS` = 32. kM grows fourfold per grid doubling, so past about 256 across (or under 0.3 mm) the 0.24-cell face limiter clips the front instead of the physics setting its speed: at 512 and 0.1 mm it fired on 4,214 faces in 4 s. Make the pull implicit too (the film's Π frozen over the step, in the same solve) or lift the sub-step count from the measured kM, with a line in `marangonidrop` holding the rim's exponent at 512.
  - 2026-12-25, #2332: not needed for the reading at 512 if the step is shortened by the cell's square, as line 4 does (17 sub-steps at any grid). It is still needed for the app, whose step is not shortened.
  - 2026-12-25, #2313: not needed for the reading at 512 if the step is shortened by the cell's square, as line 4 does (17 sub-steps at any grid). It is still needed for the app, whose step is not shortened.

- **47g-12** (S, open): the levelling uses clean water's σ (0.072 N/m) everywhere, under the film too, where the surface tension is lower by the film's own Π (up to about 0.04 N/m under soap). A named shortcut: ℓ² should read σ − Π per cell, which makes the curvature operator's coefficient vary in space and the solve's second block row with it.

- **47g-13** (S, open): the film that drives the layer is not carried across a regrid. RM-D's oil film and a pour's surfactant film with its desorption clock are `FluidWet`'s state (`oilSpread`, `pourFilm`, the private `filmClock`), so after a move the layer keeps its shape and levels but is no longer pulled. Carry them in `wet.ts` (`handOver`/`takeOver` there, by area as the layer is), with a line in `marangonidrop` for a move in the middle of a spreading drop. Held out of this PR because `wet.ts` is under another open PR.

- **47g-14** (S, open): the levelling solve is about 140 small dispatches a step on six levels (about 200 at 1024 across) while a layer is live. Fold a level's red and black sweeps into fewer passes if the real-GPU reading asks for it (`docs/plan/needs/47g-2-layer-solve-mac.md`). The solve's levels hold three `rgba32float` textures each, about 64 bytes a cell over all of them (38 MB at 768 across, 67 MB at 1024), made on the layer's first step and kept until the solver is disposed; two of the three need one channel, so `r32float` for those would halve it.

- **47g-15** (S, open): the levelling lags the Marangoni pull by one step (the pressure is solved from H at the step's start and held through its sub-steps). First order in time and stable; a second solve at the half step would make it second order if a reading ever shows the rim's crest ringing.

- **47g-16** (S, done here on the owner's answer): `filmgrid` line 4 (milk at 512 with Pool Depth at 1 mm) read red on its guard, not on its measure. The colour carries no checkerboard (0.0%), but at the end of the pour it covers 29 tiles where the line asks for 30 or more (main: 37), and 37 a sixth of a second on (main: 45). The pour is 4 mm in radius against a capillary length of 2.7 mm, so surface tension is as strong as weight at this size and holds the hole the film opens: the colour reaches 0.0279 of the plate's width at the end of the pour where main's reaches 0.0319 (0.0326 against 0.0381 a sixth of a second on), with the dye's sum the same to five figures (247.46). Run three ways to name the cause: eight V-cycles instead of two read the same 29 and 37 tiles, so the solve is converged; with ℓ² set to 0 (weight alone, still implicit) the colour reads 37 and 45 tiles, as on main. Asked which to change, the owner chose a longer pour over a lower guard (2026-12-25), so line 4 now holds the milk fifteen steps (a quarter of a second) where the other lines hold ten; the bar (10%) and the guard (30 tiles) are as they were. Measured for the length: 29 tiles at ten and at twelve steps, 37 from thirteen on; at fifteen the line reads 0.0% of 37 tiles at the end of the pour and 0.0% of 45 a sixth of a second on, the figures main read at ten. `HOLD_POOL` in `scripts/filmgrid.mjs` carries the reason; the need's file is gone with this answer.

- **47g-17** (S, open): a pour that carries surfactant lays coverage and no depth, so the drop Troian's instability needs (thick, on a film far thinner) is never made by the app: the layer under a pour starts level and thins from its own centre. The real thing has the poured liquid's own volume standing on the film. Lay it: a pour with Pool Depth on adds its volume to H over its footprint, and its oil is laid past the heap's edge (line 3's 15%, or better, coverage carried by the poured liquid). Line 3 then runs from a pour and not from `setLayer`.

- **47g-18** (M, open): nothing in the layer sets the spacing of the thinned band's ripple. Measured: 4 to 6 cells on the strip at two cell sizes, 7 cells on the layer, unmoved by weight or surface curvature. What sets it on a bench is not in the model at this scale; the candidates to read first (recollection of Matar and Troian and of Warner, Craster and Matar, to be checked against the papers before any is built) are the surfactant's own surface diffusion and the capillary term at the band's depth rather than the drop's, which the levelling solve holds at clean water's σ (47g-12). Until one is in and the spacing in millimetres holds across 256 and 512, a finger's width on the plate would be the grid's, and that is the look-imitating shortcut the plan forbids.
  - 2026-12-25, #2366: stays open, reworded by the reading: the width is not a fixed count of cells (a cell three times finer narrowed it 1.52 times), and it has not settled by 0.065 mm. The next step is what is missing from the model, not a finer grid: name what sets the width on a bench, put it in the layer, and line 5 is the check that it holds.

- **47g-19** (S, open): the oil has to cover the whole heap. Poured at the heap's own radius its soft edge falls inside the drop's foot (coverage 0.7 where the drop is a fifth of its height), the pull drags the foot out as a shelf four times the film and the film ahead never thins (1.00 at 10 s). A trap for any check or look that heaps a drop; folds into 47g-17 when the pour lays both.

- **47b-11i** (S, open): *Exposure may leave the glints behind.* In `wgsl/plate/display.ts` the iris
  (`irisGain`) scales the plate's colour but not `specOut`, the highlights handed to the focus pass
  on their own when a lens is on. If so, turning Exposure down there dims the liquid and not its
  glints, which a real iris cannot do. Read in the code only, not measured.

- **47b-11j** (S, open): *The best-box fit leans small.* On a right plate it reads 0.86 to 0.88 of the
  law's box, not 1, so its 0.8 to 1.25 bars catch a box a tenth too small but let one 1.4 times too big
  through. Find why it leans (the black cells' edges are the likely place) before touching a bar.
