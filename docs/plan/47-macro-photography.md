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
- **47a-3. A sharp interface carried** (M). A real dye's edge is sharp at the closeup's scale
  (its diffusion length over ten seconds is an eighth of a cell here), the grid's is a cell or
  two of numerical blur, and the fine fields only sharpen what the flow squeezes. Sharpening the
  seed (one backward heat step, clamped) was tried and taken out: it turned the grid's edge,
  a staircase at its cells softened by the Catmull-Rom read, into a row of teeth on a still
  poured column (filmed on the owner's Mac, 2026-11-13). Carry the edge instead: a level set
  or VOF fraction per dye body in the fine field, so an edge is never rebuilt from a blur.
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
- **47a-7, closed by PR 842 and PR 807, not built here. Scalloped drop edges in macro** (M, reported by the owner 2026-11-13: "the drops in
  macro still have jagged edges"). Not the fine window's: photographed on the owner's Mac (Macro
  Bead, 6x, the same frame drawn four ways in one page), the bead outline is scalloped with Fine
  Detail at 0 as at 1, a regular row of bumps about 12 to 13 screen pixels apart with a dark dot
  in each. Edge Detail (`macroEdge`, `macroWarpOffset` in `wgsl/plate.ts`) adds an fbm
  "silhouette crinkle" on top, visibly rougher at 0.75 than at 0. Two parts. (a) Retire the
  crinkle: surface tension makes a drop's edge a smooth curve at this scale, so a drawn wobble
  breaks the physics rule; whatever real roughness an edge has (capillary ripples, 47a-3's carried
  interface) should come from the solver. It is a setting four presets lean on (0.75, 0.9), so
  it needs the setting auditor and a film. (b) Find what draws the scallops at Edge Detail 0:
  check whether their spacing is the grid's cell at 6x (a bilinear read of the phase or the
  bead mask, `wgsl/beadMask.ts`, kinks at each cell), and read that field through the plate's
  bicubic or carry it as a level set.
  Closed 2026-11-13: PR 842 (38u) deletes Edge Detail, which is part (a), and PR 807
  (38h-15, 38h-17) draws bubbles and beads at the screen's resolution rather than the bead
  mask's grid, which is part (b). Judge the bead rims on the owner's Mac once both are on main;
  if scallops remain, reopen this with the spacing measured.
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
- ~~**47b-6. A Foam Light look.**~~ *Shipped 2026-11-28* (`npm run foamlight`): Foam Light,
  Foam Cells' pressed crowd laid by the same lay but clear (Pure White lays no dye at all),
  under Dark Field 1, Meniscus 1 and Ring Colour 0.7, the gels the way round the owner's film
  has them (inner azure 205 on the flanks, outer rose 330 where the walls are steep), its own
  palette and the foam looks' quiet music (47z-9). `src/presetsFoam.ts`.
- ~~**47b-7. Thick, glassy Plateau borders.**~~ *Shipped 2026-11-28* (`npm run foamlight`):
  the Meniscus dial (`meniscus`, desk Chemistry and phone beside Film Hold, MIDI). A drop the
  glass does not wet has a half-round edge of radius half the gap, so the share of the column
  it fills at a distance s inside its outline is sqrt(1 − (1 − s/R)²); a pass before packView
  writes that share from the phase field's outline (`gpu/wgsl/fluid/meniscus.ts`, the distance
  the least |k| + d_k over the wall's oil-side taps, d_k read from the tanh), so the path, and
  the dark field it lights, curves across the whole wall and two cells pressed together are
  two lenses back to back with the film's clear core. Lab, Foam Light at 384²: the plate lit
  under Dark Field 27.8% at Meniscus 0, 33.5% at 1 (the borders lit across their width);
  Meniscus 0 the plate to the byte. The derive pass's tap test reads every cell's taps while
  the dial is up (`plateView.ts` says why: the wall's water is 0 to the bit, and the film drew
  a staircase). The cells per frame (20 to 30 in the films) stay 47z-8's.
- **47b-7b. The borders' own water.** Named shortcut in 47b-7: the wall is the wet limit the
  gap sets, so a four-cell film reads as about 6.5 cells of water in the column, and the
  volume the solver holds is not moved. Needs the film carried as its own thin field (28k-2
  (a)); then each border's half-round radius is set by the water it holds (r² (4 − π) = w H,
  capped at H/2). *Measure:* the water the plate draws within 2% of the water the solver holds.
- ~~**47b-11. A defocused second foam behind.**~~ *Shipped 2026-11-28* (`npm run backfoam`): the
  back plate as the next layer of liquid down under the same lamp (lib/backDepth.ts). Under the
  ring each layer's bent light reaches the wall by its own path, so the back's (backRingLight,
  wgsl/plateDarkField.ts, its own derive pass) is added to the front's as B's share and the focus
  pass blurs it by the projector lens's own law at its depth (Back Depth, 0 to the rack's 75 mm;
  backBoxPx). Focus A racked Down by the depth brings the back sharp and the front soft. Foam
  Light: two plates, Back Depth 0.6 (45 mm), and it lays its own back plate (LAYS_BACK, each plate
  on its own dice). Two projectors were the first idea and not used: their focus knobs and
  crossfade are the operator's (RIG_KEYS), so a look cannot set them, and two lamps halve the
  front's light. The measure as written (reelreader focus layers 2) does not separate the layers:
  the owner's film reads 1 layer (blur 1.0 px), our one-plate Foam Light already reads 2 (the
  wall's soft flanks, 0.5 and 1.8 px), and the read's blur estimate tops out near 2 px; the check
  measures the law against the two shortcuts instead.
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
- **47b-8. Satellite bubbles.** 20 to 40 specks a frame in the foam film, 0.5 to 2% of the
  width, most on the borders and at the corners; under Dark Field each a small ring. Needs air
  specks smaller than the list's discs (47z-4's lenses, 28k-3's specks). Tried 2026-11-28
  (47b-6's thread) and failed: 150 oil drops 2.4 to 5.6 cells across laid in Foam Light's films
  were gone in three seconds at 384² (the double well dissolves a drop under its critical
  size and the films' hold does not keep them). The reelreader read of the owner's film: 396
  satellites a frame; ours 0. Needs a carried population of its own (the particles' advect,
  drawn as Meniscus lenses), not oil.
- **47b-10. The outline's black line, held.** Past the critical angle (n sin = 1) the
  bubble's wall turns the light back into the water, so a thin black line stays at the
  outline under the ring. `npm run darkfield` does not hold it: at 480 px the band is under a
  pixel, and a shader that lit it passed (the check-skeptic, 2026-11-28). *Measure:* at a zoom
  where the band is several pixels wide, the outline's brightest pixel under 0.6 of the ring's.
- **47b-9. Dark Field in the lean display.** Its two tests (`U.darkField`) are not in
  `displayLean.ts`'s list, so the opening look compiles them though it cannot reach them;
  about the size of the side lamp's. *Measure:* `npm run leandisplay` finds both.

*Seen:* a black ground on which only edges, fronts, pores and threads glow. *Physics:*
dark-field illumination: the lamp lies outside the lens's acceptance cone, so undeviated
light misses the lens and only light bent by a gradient of refractive index or scattered by
a particle reaches it. It is the complement of the shadowgraph and schlieren the plate
already draws (38h-3, `pupilPass`/`edgePass`, `plateTransmit.ts`). Rheinberg illumination
is the coloured form: a coloured centre stop and a differently coloured ring, so bent light
takes one colour and the ground another. *Today:* every lamp in the closeup sits inside the
pupil. *Build:* a Lighting choice in the closeup, Bright field (today) / Dark field /
Rheinberg (two colours), computed from the same bend the pupil law already reads, with the
lamp's cone set as an annulus outside the pupil. *Measure:* `nolight`-style lab lines: in
Dark field a flat dye with no gradient reads black within 2 levels, a front's ring reads
brighter than either side by at least 30 levels, and Rheinberg's ring takes the ring's hue.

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

- **47d-2. Open: discs and stars on every highlight.** Only the glitter is drawn through the
  lens; the beads' and bubbles' speculars and the softbox's glints on the dye stay sharp and
  starless. The whole-plate disc kernel above is the rest of 47d.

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
- **47n-8. Open: the tank's glow is painted white.** `tankDraw.ts:57-59` adds 0.35·e² of
  white, so the glow washes the dye's colour out. Light from the dye is the dye's colour: sum
  it in linear light and let the shoulder roll it off. *Measure:* the chroma at glow 0.25
  within 5% of the dye's. (S; Low; 38v, from RS-31.)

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

## 47x. Watching in words, and what changed between two films (S–M)

The owner asked (2026-11-22) for the watch tool to say what it sees, not only measure it,
and to tell what changed between a before and an after film. The vocabulary is
`reelreader/skill/watch-words.md`: Laban's Effort factors for motion, Itten's contrasts for colour,
Ching's ordering principles and Greenberg's all-over against centred for composition,
Arnheim's balance, and the wet show's own words (cells, beads, threads, marbling, a wash,
a bloom, a turned dish, a pour). Every word carries the number that chose it, a word from
an unsteady measure says "may vary from take to take", and every word names its source.

- **47x-6b** run `npm run watch -- --selftest`, `npm run watchwords` and `npm run watchcard` on the
  owner's Mac with ffmpeg-full 9.0.2 and with Homebrew's default ffmpeg, to confirm 47x-6 there.
- **47x-9** the overall read against itself. Swells, rests and the peak's place come from one
  take of a moving fluid: run two takes of one look through it and find which of its sentences
  hold between takes, as 47x-2 did for the words, and mark the rest as varying. It has no
  check of its own yet: `npm run watchwords` sees only that diff.md still holds its sections.
- **47x-17** own flow speed on a rigid slide is the read's own floor, 0.11 to 0.16 % of the width a
  second across phases of one drift, so a ratio between two takes of a picture that only slides
  can still reach most of a step (0.87 at worst of eight). Take the floor out of it as carried
  does (47v-5), or let the words compare a show measure under its floor as held.
- **47x-18** the card cannot rank our own takes. The 0.59 over 19 clips is the card telling real
  shows (marked 3 to 4) from our takes (2 to 3); among the 12 takes alone it is -0.05. By canon over
  all 19: Complexity and Surprise 0.55, Arc 0.38, Unity 0.34, Music fit 0.22, Restraint 0.10,
  Intensity -0.27 (the owner marks the intense ones down). Among the takes, the measures that
  follow the owner's marks are the share of the plate that is coloured (-0.63: more dark marks
  higher, as "dark is part of the picture" says), the sound's rms (0.63) and hue spread (0.58);
  on 12 clips marked only 2 or 3 these are leads, not findings. Next: rate a round of takes only,
  spread on purpose from bad to good, and see whether those three hold; a canon built on them
  would be what tells one take from another.
- **47x-16** calibrate `REAL_SHOW_CARDS` (`scripts/watchcard.mjs`) with more real optical liquid-show
  references so leave-one-out scoring (`(f2)` in `npm run watchcard`) passes `>= 6` on at least
  five canons per row; today three rows leave each film outside one or two peers' bands.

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
  - ~~**47z-1a. Lava Lamp and the other lays.**~~ (**done** 2026-11-28) `lava-lamp` (`layLavaLamp`)
    and `foam-cells` (`layFoamCells` oil bodies `k > 0`) now lay each oil body's dye via
    `addOilDensity`, leaving `foam-cells` water borders (`k === 0`) on `addDensity`; `npm run
    lavawax` `3/3`, `npm run foam` water dye per cell `0.563` borders / `0.001` middles, `npm run oillaid -- --node` `11/11`.
  - ~~**47z-1b. The averaging's path and the cells between.**~~ (**done** 2026-11-28) Merged
    `airDiscs` + `airRims` into interleaved `airGeo` at `@binding(20)` (`src/gpu/air.ts`,
    `src/gpu/wgsl/bubbleShape.ts`; `npm run bubbleround` `4/4`), freeing slot 21 for
    `oilDyeBuf`; `packOil` (`src/gpu/wgsl/pack.ts`) packs each cell's `oilDye` and `oilFrac`,
    and `decodeFluidBodies` (`OIL_DECODE_WGSL` in `src/gpu/wgsl/plateInterface.ts`) splits
    whole dye per pixel at each pixel's own `gapScale` and mixes `dyeThrough` via `mixLight`:
    `npm run dropcolour` off-line error halved (`0.102 → 0.055`, `4/4`).
  - ~~**47z-1c. A rebuilt solver forgets whose colour is whose.**~~ (**done** 2026-11-28)
    `handOver`/`takeOver` carry `oilDye` across grid moves via `carryArea` (`src/gpu/fluid/inputs.ts`;
    `384² → 256² → 384²` `oilSum` `17798 → 17798`), and `keepSeed`/`restoreSeed` preserve
    `seedOil` across `dropGpu(true)` (`36864 → 36864`).
  - **47z-1d. A drop inside another drop goes dark where they meet.** Splodascope's compound
    drops (a hole in one colour with another drop in it): measured 2026-11-28 with `SPLOD_GAP = 0.02`
    at 192² under `filmHold = 1`, `ringMinMix` still collapses `0 → 0.058` (60 steps) `→ 0.983`
    (180 steps) so the two oils become one phase and multiply. Still blocked on 47z-3's drainage
    films or a second oil phase (`47z-1b` keeps the gap clean while water remains).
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
  - ~~**47z-2b. Sheared small drops hold at about twice the law's ε**~~ (**shipped**, this PR,
    2026-11-28: most of it was the check's own shear, `npm run droplaw` 3c; what is left is
    47z-2d). The shear was laid as a stroke is, topped up to its speed every step (deltaFold
    on the thin gap), so oil and water were set to one speed and the oil went at the one
    step's drag-damped share, 0.66 of the water's, where a body force moves it at m = 0.51;
    and each step the top-up took back the capillary flow that ran against the push. Laid
    as a body force (the lab's `flush(dt, { add: true })`, `FluidInputs.deltasAdd`, never the
    app's), R 12 holds at 1.49 times the law's ε and R 16 at 1.32 (γ̇ 3.5), the push inside a
    drop is the law's within 5%, and 3a's bar tightens from four times to 1.8. Read on Metal
    too (the Mac, under the film lock): droplaw 14/14 with the same numbers to the second
    decimal (at rest 0.77, 0.83, 0.85, so R 10's bar tightens from 0.6 to 0.7, as 38e-2b
    asked), and `npm run pinch` 6/6, beads 4.46 widths apart against the law's 4.72. Before, as written: (R 12: 2.1, R 16: 1.7 at
    γ̇ 2.9 per plate width), and a big drop's rounding slows as it goes (R 40: 0.76 of the law
    over its first fifteen steps, 0.67 over forty), where the at-rest rate of the small ones is
    the law's. Both looked like the diffuse edge's spurious current. *After 38e-2b*
    (2026-11-28, the current round a still drop 0.47 → 0.01 at worst): R 40's rounding is the law's again (0.86,
    and the three sizes together), but the sheared R 12 still holds at 2.08 times the law's
    ε and R 16 at 1.78, so the shear's fault is not the current. Next suspects: the drop's
    edge spread by the shear's own blur (mixSmooth's width against R), and the shear read
    off the flow beside the drops rather than at them.
  - **47z-2d. The pull's static stiffness under a shear** (found doing 47z-2b). With the push a
    body force, a sheared R 12 still holds at 1.5 times the law's ε and R 16 at 1.3. Measured
    apart (512², software WebGPU, γ̇ 2.5, where they read 1.6 and 1.4): the push inside a drop with the tension off stretches it at
    0.72 of the strain against the law's 0.675 (a diffuse edge is a softer drop than a sharp
    one), the shear at the drop is about 4% over the line's median, and the rest is the pull:
    its steady stiffness is 0.65 of the law at R 12 and about 0.75 at R 16, where at rest the
    same sizes round at 0.77 and 0.83. The spread along the edge (capFace.ts, 38e-2b) keeps
    0.90 and 0.95 of their mode's pull, and a spread filters the steady pull too, where the
    implicit step it stands in for (Hysing's semi-implicit tension) leaves the steady state
    exact and calms only the motion. So the route is 27f-9s, the implicit capillary, with
    38e-2c; the rest (about 0.8 once the spread is out) wants a read of the pressure jump
    across a still drop against σ/R. Done when 3a's bar is the 30% the rest bar is.
  - **47z-2c. The count from a stir.** With 38e-2 in, stir a pool at three rates and count
    the drops and their sizes after five seconds; the count rises with the rate, the largest
    surviving drop's radius falls as γ̇^(−1/3) within 30%, and the sizes span a factor of ten
    (the beads at the gap's scale, the bodies the stir could not stretch). What a ribbon
    thinned to the gap does next is 47k's; what dissolves under three cells is 28k-3's.
- **47z-3. Drops that touch and wait.** A crowd stays a crowd because the water film between
  two drops must drain before they merge, a time that grows with the drop's size and the
  viscosity; Film Hold holds a film until pressed, which is the threshold without the timing.
  This is **28k-2** (Reynolds' drainage, μR²/(gap·σ)-scaled, and a rupture drawn from it).
  *Measure:* after a stir, the count halves over a time that scales with R² within 30% across
  two drop sizes, not at once and not never.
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
  rim with the oil's own index step (18e-2's deflection by ∇OPL). **18e-5** (2026-11-13) took the boundary line off every look, since two dyes in one liquid bend nothing; Edge Relief's slope line is what is left at a drop's rim until this ships.

Two more recordings the owner sent the same evening, both macro films from Cosmodernism's
page, add one build and a note:

- **47z-6. A crowd that packs itself.** Foam Cells is laid pressed; a crowd of round drops does not
  press itself into polygons, because nothing presses it: in open water a held crowd has room to
  stay round (Splodascope's bowed glass gathers it, but at 0.45 not past touching in six seconds).
  Real foams are pressed by gravity draining them, or held by films that stick (an attractive
  part of the disjoining pressure, as in adhesive emulsions, where the film's tension is under
  twice the interface's and drops meet at a contact angle). The second was tried here (a push
  falling as e^(−h/5) against Film Hold's e^(−h/2.5), and the same as a chemical potential): the
  drops did pull together, and then merged through the film at every strength from 0.3 to 1,
  the potential by seeding oil in the film. The field cannot hold a film under about four
  cells (28k-2 (a)), and the attraction brings the faces there faster than the hold answers.
  Needs a sharper film first (a film carried as its own thin field, or a phase field per drop
  colour as multiphase foam solvers do); then sticky films, or a gravity that drains a raft
  standing on a tilted plate.
- **47z-7. Films that pop by draining, not only when pressed.** Foam Cells' films hold until a
  kick presses one past the hold; a real foam coarsens as films drain and rupture by chance,
  the small cells losing to the big (von Neumann's law in 2D: a cell's area changes at a rate
  set by its number of sides less six). That is 47z-3's drainage time per film, then a check
  that cells under six sides shrink and over six grow.
- ~~**47z-9. The foam holds through the music.**~~ *Shipped 2026-11-28* (`npm run foamlight`):
  Foam Cells on the Mac with a band merged from about 13 s and had no polygons by 20 s
  (2026-11-13), the lab without sound kept every cell. The house cords a look gets from its
  wiring (lib/musicCords.ts) pour a bloom of eight drops a kick, a pulse on the bass, a stream
  on the mids and a swell on the energy (the last two whatever the routes say) and press the
  glass on the bass; each drives cells into each other until the films give. Foam Cells and
  Foam Light now hold every one of them silent (Sound Drive 0, Kick Bloom 0, no routes) and keep
  two cords of their own (the shelf's floor, `npm run soundpatch`): the kick on Plate Pressure
  by 0.2 (the gain on a hand's or a sheet's press, so it pushes nothing where none presses),
  and the mids tightening the films (Oil Tension +0.1), which rounds each cell where it stands;
  the snare's stir they had before set the cells swimming into each other. The lab drives both
  at full depth (a kick twice a second, the mids half of every second) for six seconds at 256²,
  counts the cells kept and asks that the cords moved the oil; it lays no press, so only the
  mids' cord is measured there. The Mac film with a band is the judge.
- **47z-8. Smaller cells.** A cell must be about fifty grid cells across for its films (four
  cells each, the field's edge) to leave under a sixth of the dish water; under that the cells
  round up into a wet crowd (lab: twenty across, fill 0.69, 68 cells to 33 in twelve seconds).
  So Foam Cells has about a seventh of the plate per cell at 384² and a ninth at 512², where
  the macro film has twenty or thirty. Thinner films (28k-2 (a)) give smaller cells; and with
  them `npm run foam`'s 120° bar can go toward the nine in ten first proposed, since the reader
  is exact only where a film runs straight for seven cells.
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

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

The owner asked (2026-11-28, after a brainstorm of who else could use it) for the watch tool
(`npm run watch`, 47v, 47x) to be packaged for public use: liquid and VJ artists, and anyone who
studies how a video looks and moves (film students, editors, colourists, ad teams, video
makers, video QA). It reads look and motion, not content. Its public name is **reelreader**,
under the MIT licence (the owner, 2026-11-28). Five pieces, one PR each, in this
order; the README is `docs/watch.md`, the plugin's layout `docs/watch-plugin-plan.md`.

- **47p-3b** an app take with cuts reads general: the closeup film of 38h-7 (two hard cuts in
  21 s) did, and a drained or frozen take fails the light or motion cue. Our own films are
  liquid by construction: have `film.mjs`, `gig.mjs`, `moving.mjs` and the 5b/7a bad-take
  set pass `liquid: true`, or let a take carry its own sidecar that says it is the app's.
  A real show can too: one minute (2:00 to 3:00) of the 1969 *Liquid Loops* film reads general
  on 3 hard cuts a minute from its splices (the test set's linked show, 47p-5b).
- **47p-3c** footage that is continuous, coloured, on a dark ground and moving by itself reads
  liquid though it is not (a night street with neon on a tripod, a VJ loop, a fish tank).
  A fourth cue (rigid motion: the flow's blocks moving as solid pieces) would tell them apart.
- **47p-4b** the best moment judged on real footage: chosen and checked on made clips only.
  Watch three or four of the library's films (a real show, an edited film, an app take) and
  look at whether `best.mp4` is the moment a person would pick; a liquid take may want the
  swell's peak (shape()'s swells) weighted over colour.
- **47p-5j** the refit only learns "real show or take" when every take is marked below 4: `likedOf`
  takes the clips marked 4 or 5, which were all real shows, so the bands are the real shows'
  again, and the fit cannot see what makes one take better than another. Fit within a group
  (the top third of each source) when the liked clips all come from one source, or say on the
  card that the fit is only the source.
- **47p-5g** a shot's palette is its share of the 64 colour bins the cut test keeps (4 levels a
  channel): it tells shots apart and says which is warmer, but two greens a colourist would call
  different read as one. The design read's palette per shot would be finer, at a pass's cost.
- **47p-5h** the beat comes only from music with a steady pulse: ambient music, rubato or a live
  band's drift reads "no steady beat" (the tracker needs eight onsets of 3 dB and a period that
  correlates), so the on-beat share is silent on most of the demo music. A beat from the motion's
  own swells, against the sound's, would read those.
- **47p-5i** the notes' themes read English words from a fixed list of fault names (froze,
  drained, flicker, …): another language, or a fault no word on the list names, comes up only as a
  plain repeated word. Claude reads the notes themselves as well (the skill's evals.md says so).
- **47p-5c** a freeze is filed as a title card: on the test set's frozen take the Footage read
  drops 0:04.8 to 0:10.2 as a "title span", so the motion reads never meet it, Overall says
  "holds one steady pace from start to end", and the summary never prints what `freezes()`
  finds (4.7 to 10.3 s). Print the freezes in the summary and keep a still span that is the
  picture itself (not a card) in the reads. Feeds the fault reads (handoff 7a).
- **47p-5d** a whole-picture turn reads as the liquid's own flow: the turned take (the whole
  picture inside a fixed rim, clockwise once every 8 s) reads own flow 17.2%/s, "fast,
  churning", over every real show, whole-field only 31%, and "about one turn in 22 s". The
  affine fit takes out too little of a rotation inside a round mask; name a rigid turn and
  its true period. Feeds 7a and the owner's rule of no whole-frame motion from sound.
- **47p-5e** the Footage read misfires on a slow dark liquid take: the test set's good take
  gets four "still overlays" masked (one the left quarter of the frame) and three 0.4 s
  "title spans" dropped, with no overlay or title on the sheets.

- **47p-6b** publish: the public repository jstevoh/reelreader (the owner creates it empty and
  adds it to the project; a cloud session cannot create one), the `NPM_TOKEN` secret there (the
  owner's npm account), then push the build and the tag `v0.1.0`; deploy the omnibrains.org card
  and its demo report from the Mac (source /mnt/project-files/omnibrains-site/, card added
  2026-11-28).
- **47p-6f** npm by trusted publishing (shipped, this PR): release.yml updates npm to 11.5.1+ and
  publishes with GitHub's OIDC token once the owner sets jstevoh/reelreader + release.yml as the
  package's trusted publisher on npm. The release also runs by hand (workflow_dispatch) and makes
  its own tag, because a cloud session's git proxy refuses a tag push (403); the NPM_TOKEN secret (a 2FA-bypass token, expiring 2026-12-05;
  npm revokes such tokens in January 2027) is only the fallback until then, then deleted.
- **47p-6c** community lists: submissions drafted, posted only with the owner's OK.
- **47p-6d** native Windows untried: watch.mjs's run-as-command test compares a URL's pathname
  with a resolved path, which differs on a drive letter. macOS, Linux and WSL work.
- **47p-6e** the copy ships without watchmodetest (it proves "Settings to try" goes with the
  liquid read, which needs the app's settings map); a version of its other cases with no map
  would cover the general-versus-liquid choice in the public CI too.

Later, not now: photosensitivity (flash) screening, real units (mm/s), dance and pose, "what is
in it". The reference library stays private and ships empty (watch-plugin-plan.md, point 3).

## 47q. The structure and light read: what a frame is made of (the owner's ask, 2026-11-28) (M)

Sent three macro films of soap foam (dark-field light, pink cores, blue walls, glints and
satellite bubbles), the watch tool gave whole-frame statistics, and the owner asked what our
reel tool was missing: "you don't seem to see a lot of the things in the images that make them
different from our own generated ones, or things that would help us build simulated physics
versions". Our takes beside them were "sad illustrated versions".

- **47q-2** a round dish in a dark frame: the app's takes hold the dish inside black corners,
  which read as border and as smooth blocks. Find the lit disc (the footage read's autocrop
  sees rectangles only) and read inside it; until then crop to the picture.
- **47q-3** focus layers under a sharp layer: a block holding a sharp reflection over a soft
  foam reads sharp, so the owner's foam film reads one focus layer where the eye sees two.
  Split each block's gradients into two populations, or read layers per pixel at edges.
- **47q-4** dish or camera: a steady turn reads alike from either. A second layer that does not
  turn (a background off the dish) or one that turns at another rate tells them apart.
- **47q-5** the illustrated index's bands were set on four films and three takes (2026-11-28);
  refit them on the owner's ratings when there are some (47p-5f).
- **47q-6** the structure read in report.html and the report card, and `--vs` against a
  reference's structure in the watch itself (watch.mjs is at 99.5 KB: a pure split first).
- **47q-7** per-cell motion: follow cells between stills for coarsening (von Neumann's law, a
  cell's area changes at a rate set by its sides minus six) and neighbour swaps (T1 events).
- **47q-8** the fringe on our takes reads 2.7 to 6.6 px though the plate has no lens: the
  recordings are 4:2:0 and scaled, and the plate's own dispersion may shift colours. Read it on
  an uncompressed still from the plate before trusting the app side of the fringe.
- **47q-9** a lens-character fringe on the plate (lateral chromatic aberration), which the
  owner's films show at about 1.1 px outward.

## Order

47a-1 first (the cheapest fix for the photograph's serrated, soft closeup), then 47b (one
lighting term on the bend the plate already computes, the biggest change to the look for
its size) and 47j (caustics, which the films watched over time showed to be most of the
picture, and which 47b's dark field shows best), 47c, 47d (with 38q; 47d-1 shipped), 47a, 47e (its glitter half shipped; 47e-1, 47e-2), 47f, 47k; 47b-2 and 47b-3 after 47b-1; 47g,
47h, 47i and 47n when wanted; the structure and light read shipped (47q-1), then 47q-2 and 47q-3 before the next foam look is judged; the release build shipped (47p-6), publishing next (47p-6b, waiting on the owner's empty repository and npm token), 47p-6c with the owner's OK, 47p-4b when the watch tool next watches real films, 47p-3b and 47p-3c when the watch tool is next touched; 47w-3, 47v-4, 47v-7 and 47v-8 whenever the watch tool is next touched; 47y
as each of its bullets' items comes up; 47z-1, 47z-2, 47z-3, 47z-4 in that order (the owner asked
for the drops' physics and their colour, 2026-11-12; ~~47z-5~~ shipped early, 2026-11-13, as Foam
Cells), then 47z-7 after 47z-3, 47z-8 and 47z-6 after 28k-2 (a). Each its own thread
and PR.
