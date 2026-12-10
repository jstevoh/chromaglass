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

- **47x-18** the card cannot rank our own takes. The 0.59 over 19 clips is the card telling real
  shows (marked 3 to 4) from our takes (2 to 3); among the 12 takes alone it is -0.05. By canon over
  all 19: Complexity and Surprise 0.55, Arc 0.38, Unity 0.34, Music fit 0.22, Restraint 0.10,
  Intensity -0.27 (the owner marks the intense ones down). Among the takes, the measures that
  follow the owner's marks are the share of the plate that is coloured (-0.63: more dark marks
  higher, as "dark is part of the picture" says), the sound's rms (0.63) and hue spread (0.58);
  on 12 clips marked only 2 or 3 these are leads, not findings. Next: rate a round of takes only,
  spread on purpose from bad to good, and see whether those three hold; a canon built on them
  would be what tells one take from another.
- **47x-16** calibrate `REAL_SHOW_CARDS` (now in the reelreader package, `scripts/watchcard.mjs`)
  with more real optical liquid-show references so leave-one-out scoring (`(f2)` in
  `npm run watchcard`) passes `>= 6` on at least five canons per row; today three rows leave each
  film outside one or two peers' bands. The bands are made in jstevoh/reelreader (its PLAN.md
  47x-16); the item stays here too because `(f2)` runs in this repository's `watchcardtest` and
  its quarantine in `scripts/checks.json` names this id. A reelreader release that passes it
  ends the quarantine here when the pin is raised. The first quarantine ran out 2026-12-06 with
  the bands still red (also on reelreader 0.3.7); the owner chose (a card, 2026-12-06) a second
  one to 2026-12-20, so the reelreader bump could merge (main carries it, #1257, #1264). Owed in reelreader: recalibrate the bands.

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

- **47p-7a** the open reelreader items (47p-3b, 47p-3c, 47p-4b, 47p-5c to 47p-5i, 47p-6c to
  47p-6f, 47x-6b, 47x-9, 47x-17, and 47x-16's bands, whose quarantined check stays here; and 47p-5j, written here after the move, to carry over) now live in jstevoh/reelreader's PLAN.md under the same
  ids; work on them happens there. What stays here is ChromaGlass's side: the owner's ratings
  for 47x-15, the settings map, and our films as references.
- **47p-7c** adopt 0.3.7's new reads, each its own thread (ranked in the owner's 0.3.5 findings
  and the 12-06 uses scan): the real-show benchmark and compare first, then the frame-cadence
  read on our takes, lurch and motion p90 and dead stretches, `--metrics-only`, sound in before
  and after.
  - **47p-7c-2** every launch look under the jitter bar on the owner's Macs: the
    first table is the before; each look over it is a V1 item of its own, named by where its
    hitches come from (the page missing refreshes, the step clock with the page on time, or the
    recorder). Then the same take from the Mac app (Electron, the rehearsal's) and the native
    app's recorder (13-native-5), since a show plays there and not in a test Chromium.
    - **47p-7c-2l** (`V1`, `S`, Air): the 2i reading on a real GPU, once "Keep Classic at 384² on
      the Air" (47p-7c-2g) has freed the Air: under the film lock, `npm run jitter` on the six
      looks, then `npm run jitter -- --capture submit`, then `-- --twin-beside`, alternated
      twice. Adopt `captureStream(0)` + `requestFrame()` in `useRecorder.ts` (and change its
      macshell-live line with it) only if the submit takes read fewer hitches a minute on the
      looks and the twin at the same `GPU done`; otherwise record why and leave the timer.
      - *Audit note (`#1308`):* `47p-7c-2i`'s cloud/check part shipped in `#1304` (`979b541a`); if the Air reading adopts `captureStream(0)` + `requestFrame()` in `useRecorder.ts`, driving `track.requestFrame()` after `device.queue.submit(...)` (`src/gpu/stage.ts` / `src/components/LiquidVisualizer.tsx`) also needs a cross-domain hook (`src/lib/frameTaps.ts` ↔ `src/hooks/useRecorder.ts` or `src/app/useRecording.ts`) and paused/proxy/watermarked paths (`paintAgain` / `watermarkRaf`) kept pumping.
    - **47p-7c-2j** (`V1`, `S`): cut `ferro-paint` (`74.3 ms` p50 / `158.2 ms` p90) and `lava-lamp`
      (`26.3 ms` p50 / `96.8 ms` p90) per-frame GPU completion under one 16.7 ms refresh so neither
      async `rAF` nor `captureStream` falls 2–8 frames behind submission.
    - **47p-7c-2d** (2026-12-06, the probe, PR #1292): `npm run framecost` reads where a look's
      missed refreshes come from (rAF stamps and the app's rAF cost, GPU passes, stage split,
      a Chromium trace, a Record-button take, every pass timed with `--allpasses`). Mac only.
    - **47p-7c-2f** Classic's misses are not Beat Squeeze. Five alternated Air runs (12-06,
      384² pinned, 30 steps a second, on AC): squeeze on, before and after 2e, 0 misses a
      minute in all four; squeeze off, 556. Earlier runs read the reverse (625/710 on, 0/108
      off). A run misses about none or about 550-700 a minute, whatever the squeeze does; in
      the missing run the app's own CPU was the lowest of the five and Chromium's GPU thread
      was 59% busy (10-30% in the others), mostly in IOSurface scheduling. Next: time each
      frame's GPU completion (onSubmittedWorkDone after each rAF) in both states, read the
      GPU's clock state (does the GPU lower its clock under an average load that the step
      frames then overflow?), and try submitting the step after the frame's present so no
      frame carries a whole step on top of a draw. Chemical Clock's sheet step is 2.7 ms in
      node (exp per cell, two FFTs): a cost to take later if the CPU turns out to matter.
      **Found (12-06, thread 3):** the GPU. Eight runs at 384² pinned with each frame's GPU
      completion timed (`npm run framecost`, now in its quiet window) read the whole GPU 93–97%
      busy (`ioreg`) and every frame done 50–97 ms after its submit, four to six refreshes
      behind: Classic asks 1053 ms of GPU a second (a 15.2 ms step at thirty, about 10 ms of
      drawing at sixty), just over the Air's rate, so whatever else warms the fanless Air (the
      reelreader runners, an ffmpeg, a backup) decides whether it fits (none missed) or not
      (600–1160 a minute). The governor held the rung: at thirty steps a missed refresh owes no
      second step, so its miss share never moved, and the average wandered either side of 22 ms.
      **Shipped:** at the floor, a share of missed refreshes over one in ten (about 200 frames)
      with the GPU over budget gives the next rung (lib/governor.ts, `npm run rungs` replays).
    - **47p-7c-2g** Classic at 384² on the Air is about 5% over the GPU even when nothing else
      runs; the fix gives up the grid. To keep 384² there instead, cut the frame's GPU work:
      the drawing at sixty redraws a field that changes thirty times a second (plate 6.3 ms,
      surface height 1.9, slosh 1.7 every frame), and the step's mix (3.4), surface height
      (3.4) and dye advection (3.1) lead it. Runs 5 and 8 also read the squeeze stage at
      15–17 ms a step once (0.2 normally): find what made it.
      **First part shipped (2026-12-07):** the derive (each field's neighbourhood at the grid's
      size) and the caustic trace ran on every frame, so at thirty steps on sixty hertz every
      other one redrew the same bytes; they now run only after a write, as the pack does
      (H2c-9), keyed also on the uniforms the derive's WGSL reads (`deriveKept`, plate.ts).
      `npm run framereads`: 120 layer derives to 30, 60 traces to 30, pictures equal to a
      fresh plate's. **Air timing (2026-12-07, 3 alternated pairs, Classic `rung=3&steps=30`,
      384² confirmed, AC, under the film lock):** GPU time per frame fell in every pair,
      stepping frames 27.8 → 22.7 ms and drawing frames 18.4 → 14.0 ms (medians, mean of 3),
      whole-GPU busy 90 → 88%; the display pass 3.86 → 3.24 ms (`--allpasses`). Misses per
      minute did not follow (282 → 239 mean, runs swing 36–566 over the session), and every
      stepping frame still ends after the 16.7 ms refresh, so 384² is still over the Air:
      the step itself is next (47p-7c-2g-2).
    - **47p-7c-2g-2** The squeeze stage is the largest in the Air's step. Under `--allpasses`
      the after build read 12.58 ms a step in all six samples (equal to two decimals, while its
      per-frame share moved 6.4–6.6 ms: a stuck reading or a real constant cost), and the before
      build flipped between 0.13 ms and 9.8 ms (those frames ran 35–47 ms); survey run 8 read
      12.8. Find which it is, then cut the stage's cost without changing the physics; mix
      (2.9), surface height (2.9) and dye advection (2.9–3.7) follow it.
      **Second part shipped (2026-12-09, from Antigravity's #1326, landed with a Claude review):**
      the canvas keeps its finished picture and a frame with no write and no display word
      changed draws it through a blit instead of the display (`keptFrame`, `displayKept`,
      plate.ts); the squeeze stage is not opened when it has nothing to dispatch (the stale
      12–17 ms Metal reading: an empty pass's timestamps, and the profiler now marks a label
      seen only on a valid reading); `filmReach`/`filmSqueeze`, the oil's 5×5 hand-over scan and
      `mixSmooth` (a shared tile) do the same sums with less work. `npm run samelook`: 6 looks,
      0.00% of pixels differ; `npm run wgsl` 281 shaders. No check reached the blit (a blit
      that drew nothing left `framereads` at 27/27): three lines added, 30/30, and the same
      blank blit fails two of them. Owed: the Air timing of this build (47p-7c-2g-3).
    - **47p-7c-2g-3b** Follow-up to `47p-7c-2g-3`: measure `KEPT_BYPASS_STREAK` (on vs off) on the
      MacBook Pro at 120 steps on 120 Hz (`--display native`, HDR), and add the `framereads` check
      (Claude Code) that consecutive step-and-draw frames bypass and release `keptFrame` while a
      non-step frame resumes it.
      **Audit (2026-12-09, `origin/main` `3b040aa9`):** `47p-7c-2g-3` shipped in `#1381`
      (`2a2814a5`, `src/gpu/plate.ts:127,911-945,1131-1139`, `KEPT_BYPASS_STREAK = 8` and
      `releaseKept()`) and `npm run framereads` passes `30/30` on Metal. Left with no source or
      check edits for two blockers: (1) this machine is the 60 Hz MacBook Air (`Mac16,12`, M4,
      `2560 x 1664 Retina`), not the 120 Hz ProMotion HDR MacBook Pro needed to measure 120 steps
      on 120 Hz (`--display native`, HDR); and (2) adding the `framereads` check in
      `scripts/framereads-owed.mjs` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    - **47p-7c-2k-2** `npm run framereads` (`scripts/lab-plateframes.ts` `freeze` /
      `scripts/framereads-owed.mjs`) did not catch the invalid `"plateframes freeze"` command
      buffer because `freeze` logged `[lab] gpu error` without failing a check line; add a
      check (Claude Code) that `freeze` records no validation error and copies non-empty
      fields.
      **Audit (2026-12-08, `origin/main` `bcc8020c`):** `47p-7c-2k` shipped in `#1323` (`cec46573`,
      `src/gpu/fluid/passes.ts:772` `FIELD_USAGE`), and `npm run framereads` passes `23/23` on Metal
      with zero `[lab] gpu error` lines, while `scripts/lab-plateframes.ts:122-136` `freeze()` still
      has no `validation` error scope or byte check and `scripts/framereads-owed.mjs:188` asserts
      neither (nor is `viewTex` in `scripts/mutants.json`). Left with no code or check edits because
      adding/editing checks in `scripts/` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    - **47p-7c-2l-2** On `origin/main` (`bcc8020c`), `npm run encode -- --owed=h2c2` reads
      `21/22` (`112 B` per dispatch, `128 direct and 65 indirect dispatches a step`): `FAIL H2c-3`
      reads `193 dispatches a thin step against at most 192` (`65` indirect dispatches instead of
      `64`, added by `#1309` / `19ak-38d-2g` dispatching `carryClamped` via `carryPlan`'s indirect
      slot on every thin step). Claude Code / the owner's card decides whether `scripts/encode-solve.mjs`
      `TAIL_TOTAL` moves `198 → 199` (check-owned) or whether `carryClamped` avoids an indirect
      dispatch when no face exceeds the clamp.
      **Audit (2026-12-08, `origin/main` `ae9287e9`):** `npm run encode -- --owed=h2c2` still
      reads `21/22 checks passed` (`128 direct and 65 indirect dispatches a step`, `107 B a dispatch`),
      `FAIL H2c-3` (`193 dispatches a thin step against at most 192`). `clampCarried`
      (`src/gpu/fluid/fields.ts:209-218`, called by `planCarry` at `src/gpu/fluid/passes.ts:1125`)
      records `pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * CARRY_PAIRS)` on the CPU in
      the same compute pass right after `carryPlan`, before `carryCourant`/`carryPlan` execute on
      the GPU (it executes `(0, 0, 1)` workgroups when `clamps` is false, and cannot be skipped
      on the CPU without a mid-step GPU readback stall, while `#1309` already showed in `npm run
      thick` that checking the clamp inside the planned carries is slower). Because `scripts/encode.mjs:136-143`
      counts every `dispatchWorkgroupsIndirect` call, resolving `H2c-3` requires updating
      `scripts/encode-solve.mjs:84` (`TAIL_TOTAL` `198 → 199`) or how `scripts/encode.mjs`
      counts 0-workgroup indirect dispatches. Left with no source or check edits because
      changing checks in `scripts/` belongs to Claude Code / the owner's card (`AGENTS.md`, `docs/handoff.md`).
    - **47p-7c-2n** (`V1`, `S`, 2026-12-07) Lava Lamp stuttered on the owner's new 120 Hz Mac: the
      governor took 1024² at sixty steps and held it with frames done 47.5 ms after their submit (p50,
      five and a half refreshes), the GPU 94% busy and 1745 refreshes a minute missed, while its
      average frame read 8 to 16 ms (`npm run framecost`, the Mac's first baselines). Cause: its GPU
      budget was a 60 Hz frame's 9 ms on every screen at sixty steps and below, so on 120 Hz a
      frame's 6.4 ms predicted cost (77% of the GPU) read as room. **Built (this PR):** the budget is
      the same 54% share of the screen's refresh on every screen (4.5 ms at 120 Hz, 9 at 60 as
      before), and the GPU's own lag behind its submits (`queue.onSubmittedWorkDone`, one probe in
      flight, `src/gpu/gpuLag.ts`) steps down past 2 refreshes and blocks a climb past 1.5. `npm run
      rungs` 171/171 (Lava never takes 1024² on the Mac's measured costs, Chemical Clock still
      does; 6 lines red on main); the 120 Hz controls now hold calm plates to their 60 Hz moves up
      to the first their GPU cannot draw at that refresh. **Measured** on the new Mac (120.5 Hz panel,
      1440×900 at one pixel, unpinned): Lava 0 refreshes missed a minute (was 1745), GPU lag 5-8 ms,
      device 47%; Chemical Clock 0; Classic 512² 0. The debug status now carries the governor's
      moves and, when the climb clock runs out with nothing taken, why (`trail`; framecost prints
      it). Both looks hold 512², not the 768² the replay expected: see 47p-7c-2r.
    - **47p-7c-2o** (`V1`, `S`, 2026-12-07) `npm run jitter`'s control on a 120 Hz screen: the take is
      captured at 60 a second, so a planted miss of one 120 Hz refresh is half a captured frame and
      no read can see it (the new Mac found 0 of 3), and the twin control read 22 hitches a minute
      with a 39% clock there. **Built (this PR):** the control reads the page's refresh first and a
      planted miss leaves one captured frame's refreshes undrawn (two at 120 Hz). The new Mac then
      found 1 of 3 (the clean control clean): two undrawn refreshes at 120 Hz hold the canvas three
      refreshes, which a 60 a second capture can land either side of; try leaving `2 × per - 1`
      undrawn (a repeat at either capture phase) before anything else. **Owed:** `npm run
      jitter -- --control` and the full run on the new Mac; if the twin is still over the floor
      there, try the twin at `captureStream(0)` + `requestFrame` per paint, else run that Mac's
      baselines with its display set to 60 Hz and say so on the table.
      **Per-Mac (50h-5 PR):** on the MacBook Pro the control now plants three refreshes (`2 × per
      - 1`, as above) and sets the clean take's one-refresh wobble aside (`scripts/macbars.mjs`);
      the cause of the wobble is 47p-7c-2v.
      **Audit (2026-12-08, `origin/main` `ae9287e9`):** checked `#1316` (`6b64ea80`) and
      `scripts/jitter.mjs:278,304,310-312`: `controlPage` still sets `skip = per - 1` and
      records with `captureStream(60)` by default. On this 60 Hz Mac (`59.5 Hz`, `per = 1`, where
      `2 × per - 1` is still `1`), `npm run jitter -- --control` passes cleanly (`0.0/min`, 3 of 3
      planted 1-refresh misses found) and `npm run jittermarks` passes all checks. Left with no
      code or check edits: `npm run jitter -- --control` is a check in `scripts/checks.json`
      (`tools` shard), so editing `scripts/jitter.mjs` belongs to Claude Code (`AGENTS.md`,
      `docs/handoff.md`), and testing `2 × per - 1` or the twin's `captureStream(0)` fallback
      requires the 120 Hz Mac.
    - **47p-7c-2p** (`V1`, after 2n's Mac reading) On a 120 Hz screen at sixty steps every image is
      drawn twice, and the second draw is half the GPU a heavy look spends (Lava at 1024²: 120 × 2 ms
      of drawing beside 60 × 12.8 of steps). Since 2n a plate whose drawing does not fit 120 times a
      second gives up its rung there. The look-first lever is to draw at the step rate instead
      (the draw gate's ambient pacing, 60 draws a second) before any rung, keeping the pointer and
      camera moves at 120 only where they fit; a governor lever beside the step rate, replayed in
      `npm run rungs` against the 60 Hz moves.
      **Blocked on check ownership & cross-domain seam (2026-12-08 audit on `ae9287e9`):** no
      source or check code changed here. (1) `npm run rungs` (`176/176`) has no red or `--owed`
      check for `47p-7c-2p`; instead, `scripts/rungs-120.mjs` (`fitsShare`, `upToFit`, lines
      230–237, 282–285, 350–358, 406–415, 455–458) asserts the `47p-7c-2n` rule that `light`
      at 120 Hz stops at `512²@1` (120 steps/s) rather than climbing to `512²@2` at 60 draws/s
      and `mid` stays under the 4.5 ms 120 Hz share, and `replayAt` (`scripts/rungs-120.mjs:130–165`)
      does not wire any governor draw-pacing lever into `DrawGate`. Claude Code must write/update
      the `scripts/rungs-120.mjs` checks first (`AGENTS.md`, `docs/handoff.md`). (2) Wiring a
      new draw-pacing export from `QualityGovernor` (`src/lib/governor.ts`) to `DrawGate`
      (`src/lib/drawGate.ts`) crosses into `src/components/LiquidVisualizer.tsx` (`drawGate` at
      `:2037`, `:2070`, `:3818`; `governorRef` at `:1086`, `:3592`) and `src/engine/debug.ts`,
      and needs a decision on how pointer/camera moves hold 120 Hz where they fit alongside
      `47p-7c-2r` (`#1328`, where Lava's `1024²` step measured `24 ms` on the MBP so `1024²`
      no longer fits even at 60 draws/s, making Retina/4K/draw-bound plates like `47p-7c-2q` the
      primary target).
    - **47p-7c-2r** (`V1`, 2026-12-07, found by 2n's Mac reading) On the new Mac the governor opens
      Lava and Chemical Clock at 512² and never climbs, though 768² holds for both (pinned, 60 s:
      0 refreshes missed quiet and while recording; Lava GPU work 4.2-4.8 ms of a 4.48 budget, lag
      ~10 ms, device 64%; Clock work ~3.0, device 48%). 1024² holds for neither (Lava work 20-26 ms,
      825 missed a minute; Clock clean quiet but 854 a minute while recording). The gate is the
      climb's prediction (`workAt`), which scales a step by the cells: from 512², 768² predicted
      5.61 ms for Lava (step 4.28, draw 0.71) and 5.41 for the Clock (step 3.64, draw 1.22), against
      measured steps 512→768 ×1.8 (Lava) and ×1.0 (Clock), not ×2.25, and 768→1024 ×5.6 and ×2.7
      (a big GPU's cost is part fixed per pass and part cache, not cells alone). Fix to build: the
      governor keeps each grid's measured step and predicts from it where it has one; a never-tried
      rung may be tried while the GPU's work is well under its budget (a share to set from these
      runs); and a rung whose settled work comes out well over the budget is left at once as a
      failure, so a wrong guess costs one settling period and is not retried on the same costs.
      Replay the Mac's measured costs in `npm run rungs` (Lava and Clock end at 768², neither parks
      at 1024²) and keep every Air line. Then the same on the Retina and projector displays (2q).
      **Built (this PR):** the governor keeps each grid's step as it stood once settled (`stepAt`,
      kept at the end of the settling and again on leaving) and prices a climb to a measured grid at
      that; a grid never measured is tried when the plate's work is under 0.75 of the budget and
      its cells price it under 1.4 (Lava 768² from 512² 1.25, the Clock's 1.21; Lava's 1024² from
      768² 1.7, never tried); a rung above the opening one whose work stays over 1.2 of the budget
      for 1.5 s after its settling goes back (`'over'`), the grid and not the step rate, and its
      measured step keeps it from being tried again; a step on the current grid that moves more
      than 35% from the one kept (a new look, a layer on) lets every grid's measurement go. `npm
      run rungs` 174/174, three new lines in `scripts/rungs-measured.mjs` replaying each grid's
      measured costs, lag and misses (red on main: both stay at 512²): Lava 512²→768² at 10.5 s
      and stays; the Clock 512²→768² at 10.5 s, tries 1024² at 21 s, back at 25 s (3.5-4.0 s
      there), never again; a lighter look after the Clock gets 1024² back. Then, after the
      check-skeptic (one 10 ms hitch in the step's timing wiped the memory): a drift must hold 3 s,
      the try gate reads draw + step × rate × frame (the average frame swings ±0.3 ms at 120 Hz),
      0.75/1.4 → 0.9/1.6 from the Mac's recorded range, and the replay carries ±10% scatter and a
      hitch every 10 s for 600 s. **Measured on the MBP** (39b26ae, framecost `--settle 40`,
      ~/cg-scratch/climb-2r/run1): Lava quiet 512²→768² at 101.6 s, then 0 misses at 768² (87 in
      the window, all one 724 ms freeze at the climb itself: 47p-7c-2t); Lava recording held 512²
      (its 512² step read 5.74 ms recording, so 768² priced 7.84 of 4.54, 1.73, over the 1.6 cap);
      the Clock quiet 512²→768² (24 s)→1024² (34.8 s)→back `over` at 61.6 s and held 768² with
      1024² priced at what it measured, 0 misses; the Clock recording tried 1024², fell behind,
      and the GPU-behind rule gave up sixty steps (`1024²/30` for 33 s, 143 misses a minute). Fixed
      in the same PR: on a rung above the opening one, a GPU behind its submits gives back the
      rung it climbed from, not the rate (not for a busy tab, whose rate is still the free thing:
      rungs.mjs's control); replayed as "Chemical Clock, recording, behind at 1024²" (red without
      it: `dropping 1024²/30`). **Second MBP run** (b3e78ee, run2): quiet, both end 768²/60 with
      0 misses (GPU 56% Clock, 68% Lava); the rate never left sixty. Recording, both climbed into
      the recorder's start (100-140 ms frames for about 3 s) and ended at 512²: the Clock left
      768² `over` at 36 ms of work, a transient, and then priced 768² at 14.4 ms for the session;
      Lava tried 1024² from 768² (priced 1.41 of the budget, 4 s at 19.7 ms). Fixed in the same
      PR: a drift must hold 5 s, past the recorder's start; an untried grid is tried only from the
      opening rung (Lava's 512²→768² and 768²→1024² price the same 1.4-1.7, so the cells say
      nothing past one rung), and that one rung is tried again on its cells' price when its
      retry clock runs out, measured or not, so a transient reading does not shut it for the
      session (`npm run rungs` "a 768² left on a transient", red without it: ends 512²). With
      that the 46e-4 mid plate is back on its share. **Third MBP run** (80ef458, which kept a
      visit's lowest step instead): all four phases ended 768²/60 with 0 misses, no long frames,
      neither look on 1024² recording; but the lowest step priced the Clock's 1024² at 4.18 of
      4.48 (it left at 6.3: its cost there grows over the visit), so it would be back at every
      retry, and the step at leaving is kept again. **Fourth MBP run** (4c02b1a, settle 120 s):
      Lava quiet 768² 0 misses; the Clock's 1024² was retaken at its retry clock (measured step
      priced 4.41 of 4.48 with that moment's drawing) and left again, a 217 ms frame and 83
      misses; Lava recording left 768² `over` at 5.4 ms (1.2) without a miss. Fixed in the same
      PR: a measured grid the plate has left is retaken only under 0.85 of the budget (`RETAKE`),
      and the first rung's cells-price retry only follows a leave more than 2 times over
      (`SUSPECT_OVER`, the recorder's start was 8). `npm run rungs` 176/176 (the retake line red
      without `RETAKE`). Open from that run: 47p-7c-2u. **Fifth MBP run** (d20f3e3, settle 120 s):
      0 misses in all four phases, no long frames, sixty steps throughout; the Clock held 768²
      quiet and recording and never retook 1024² (measured 4.72-5.48 of 4.48); Lava recording
      768²; but Lava quiet held 512² for 200 s, its 512² step reading 5.8-6.2 ms that run (3.6-4.3
      in others) so 768² priced 7.76-8.30 (1.73-1.85), over the 1.6 try cap. `EXPLORE_OVER` 1.6
      → 2: with tries only one rung above the opening one, the cap no longer guards Lava's 1024².
    - **47p-7c-2s** (`V1`, 2026-12-08, found building 2r) Each grid's measured step lives as long as the
      governor (a session): on every launch Chemical Clock on the new Mac tries 1024² once and spends
      3.5-4 s there before it is measured over, missing refreshes while recording. Keep the
      measurements per GPU and look (localStorage, beside the ladder's memory in `engine/governor.ts`),
      dropped when the app's build changes the solver, so the try is once per machine, not per show;
      or rehearse it before doors. Replay: a second session on the same costs never visits 1024².
      **Built (this PR):** `QualityGovernor` (`src/lib/governor.ts`) exposes `StepMemo` (`stepAt`,
      `leftAt`), `memo`, `loadMemo`, `setHandover` (pausing `MEMO_DRIFT` during a crossfade so an
      outgoing look does not wipe the incoming look's memo), and `onMemo` (called only when `stepAt`
      or `leftAt` changes, zero work on steady frames); `rungFree` also applies `RETAKE` when a grid
      was previously left (`leftAt.has(grid)`). `src/engine/governor.ts` persists entries per
      `(gpu, look)` in `localStorage` (`chromaglass-governor-steps`, listed in `LEFT_OUT` of
      `src/lib/showKit.ts`), keyed by `SOLVER_BUILD` (`src/lib/appVersion.ts`, SHA-256 of
      `src/gpu/**/*.ts` defined in `vite.config.ts`) so solver-changing builds drop old entries, and
      `syncLook` swaps memos when `livePresetRef` changes. **Check owed:** add the two-session
      `makeGovernor` replay (`scripts/rungs-measured.mjs`) asserting a second session on the same
      costs never visits 1024², per-GPU/look isolation, and drop on `SOLVER_BUILD` change.
    - **47p-7c-2t** (`V1`, 2026-12-08, found by 2r's MBP run) A rung change freezes the plate: Lava Lamp's
      climb 512²→768² on the new Mac was a 724 ms gap (one 729 ms animation frame, the GPU's work done
      745 ms after its submit), 87 refreshes in one go. Every rung move pays it, and 2r makes more of
      them (the Clock moves three times in its first minute). Find what the 0.7 s is (pipelines
      rebuilt for the new size, the regrid copy, textures allocated) with `npm run framecost`'s trace
      across a pinned move, and make a move cost a frame: build the new grid's resources beside the
      old one and swap. Bar: no gap over 2 refreshes at a move.
      **Built (this PR, `npm run gridmove`):** the 0.7 s was compiles first. A move carries the plate
      with `takeOver`, which projects the carried flow with the old plate's projection; a thin plate
      (every look) never runs it in a step, so `prepare` stopped building it for a thin opening, and
      the first move of every show compiled eleven pipelines on its frame (the lab: the old way builds
      all eleven at the first move, the Air's app the same, 11 on every first move under `?swap=0`).
      Now they are built behind the show (`gpu/fluid/move.ts`), and the new solver is built beside the
      playing one and the plate carried across once the GPU has made it (`engine/solverSwap.ts`, one
      layer at a time; an allocation that fails leaves the old solver playing). Physics unchanged.
      **Measured on the Air** (d49bf81, Lava Lamp and Classic, 60 Hz): 256²↔384² every move 1.01
      refreshes, nothing built on the frame, 25/25 (the old way builds the 11 there, gaps 1.01 on a warm
      shader cache: the stop is the cold-cache case the new Mac hit); 384²↔512² cannot be judged on
      the Air, which does not hold 512² (settled gaps 3 to 6 refreshes, the GPU process waiting on a
      full queue, `WaitForCommandsToBeScheduled`), and the check fails naming the grid rather than
      pass. Owed: 47p-7c-2t-b.
    - **47p-7c-2t-b** (`V1`, 2026-12-08, from 2t) The new Mac's own move, 512²→768² at 120 Hz, with
      `npm run gridmove -- --grids 512,768 --looks lava-lamp,chemical-clock` and `--query swap=0`
      beside it: the bar (no gap over 2 refreshes at the move) on the machine that reported 724 ms.
      The Air cannot hold 512². Also read `--query swap=beside` against the shipped way there: on
      the Air, at 256²↔384², building beside and building in place both cost one refresh, so what the
      build beside saves is only seen where a solver is hundreds of megabytes.
    - **47p-7c-2t-c** (`V1`, 2026-12-08, from the closed Antigravity PR 1341 on 2t) If 2t-b still
      finds a gap at the swap frame, three costs that PR named are left on it: `attachGpu` clears a
      solver the constructor already cleared (and that the build beside already waited on); `clear()`
      fills mix, liquids and species twice (drop the first block only: rxn and lies, and their Live
      flags, are reset only there, which that PR's trim lost); and the new grid's textures fault in
      on first use (its idea: clear them in slices across frames before the swap). Its other idea,
      skipping `project()` on a Thin Gap carry, changes the carried flow: only with a check that the
      thin solve's first step leaves the same field.
    - **47p-7c-2v** (`V1`, 2026-12-08, found by 50h-5) The Record button's takes on a 120 Hz
      screen are uneven on their own. Chromium's canvas capture at `captureStream(60)` keeps a
      paint only if a sixtieth of a second has passed since the last it kept; at 120.5 Hz two
      refreshes are 16.6 ms, a hair under, so it keeps every second paint or every third, and a
      clean 2D control's 60 fps file has intervals of 16.6 and 24.9 ms (clock 20-21%, 8 to 27
      one-refresh gaps in 12 s on the MacBook Pro, CI 8e04983 and ce4a1bd). A plate take there
      carries the same wobble before the app adds any. Try capture at each kept paint
      (`captureStream(0)` + `requestFrame` on every second refresh, by the refresh clock), or
      capture at the screen's own rate, and read the control's clock under 5% on that Mac.
      **Audit (2026-12-09, `origin/main` `3b040aa9`):** no source or check code changed here.
      (1) `feed-COMMON.txt` freezes Record ("never touch desktop/, mac/, the stream or Record").
      (2) `scripts/macshell-live.mjs:169` (`npm run macshell -- --core` in `scripts/checks.json`)
      requires `src/hooks/useRecorder.ts:309` to call `captureStream(fps)`, and `controlPage`
      (`scripts/jitter.mjs:292`, `npm run jitter -- --control`) is check/harness code under
      `scripts/` owned by Claude Code (`AGENTS.md`, `docs/handoff.md`). (3) Driving
      `track.requestFrame()` from kept WebGPU paints requires a cross-domain export between
      `src/hooks/useRecorder.ts` and `src/lib/frameTaps.ts` / `LiquidVisualizer` (`#1308` note
      under `47p-7c-2l`), while capturing at 120 Hz instead of `options.fps = 60` changes
      output frame rate semantics (an owner decision). (4) This Mac is the 60 Hz Air (`M4`,
      `59.5 Hz` measured; `npm run jitter -- --control` clock `4.4%`, `674.2/min`, worst
      `18.3 ms`), not the 120 Hz MacBook Pro (`M5 Max`) needed to read the `< 5%` clock bar.
    - **47p-7c-2u** (`V1`, 2026-12-08, found by 2r's fourth MBP run) Chemical Clock, about three
      minutes in on the new Mac, stepped 768²→512²→384² on capped carries (`carry`, 185 and 194 s;
      its 768² work had risen to 7.0-7.8 ms, lag 13.6), and ended the quiet window at 384². Is the
      Clock's cost and flow growing with the reaction (more front, faster carries), and does main
      do the same at 512² past three minutes? Run framecost `--settle 240` on main and on 2r, and
      read `carries` beside the work. The fix is the reaction's, not the governor's, if main does.
    - **47p-7c-2q** (`V1`, the owner, 2026-12-07: "optimize the system for this new Mac and its
      display/GPU; things will be projected a lot, so manage projectors too") The new Mac's baselines
      so far are 1440×900 at one pixel on its own panel; its Retina 3024×1986 at two pixels, ProMotion
      and the HDR/P3 canvas are unmeasured, and a show usually plays on a 60 Hz projector on a second
      display. What follows the display the plate is drawn on, and what does not yet: the governor's
      refresh since 2n is the plate's own cadence (so a window on a 60 Hz projector is judged at 60
      Hz), the ladder is the stage's (14c); `npm run framecost` and `npm run jitter` read the page's
      own refresh but run only on the built-in panel. Owed: baselines on that Mac at its Retina scale
      with HDR on, and with the plate on a 60 Hz second display (a projector or a TV standing in),
      each row naming its display (refresh, pixels, SDR or HDR); then fix what they show, one PR each.
      The projector to plan for (the owner, 12-07): his own 4K laser projector, 3840×2160 (by XPR),
      HDR10/HLG over HDMI, 60 Hz (to confirm off the Mac's display list when it is attached): tune
      the stage's ladder, pacing and HDR canvas for 4K60 HDR on that second display, not 1080p.
      Tooling built (2026-12-08, this PR): `--display native` (no viewport emulation, the window
      fullscreen, so the scale, canvas pixels, refresh and HDR are the screen's) and `--screen
      internal|external|<label words>` (the window put on that screen before the app loads, since
      the stage picks its canvas format once) on both runs, and every row names its display
      (`scripts/display.mjs`: label, built in or not, points and pixels, scale, refresh from the
      page's own stamps, SDR/HDR and P3, the plate canvas and whether the app's canvas is HDR this
      frame, beside macOS's own display list); `npm run displayname` holds its sums to known
      answers. Retina rows measured 2026-12-08 on dda12c2 (MBP, built-in XDR 3024×1986 px at 2x,
      120.5 Hz, HDR and P3 read true once Playwright's sRGB flag was dropped; window 1512×771 pt,
      canvas 3024×1542 rgba16float, see 2q-c; two framecost runs native, one on the old page):

      | look | native 2x: grid, quiet misses, GPU work / budget, recording misses | old 1x page: grid, recording misses |
      |---|---|---|
      | Classic | 512², 0/min, 4.2-4.3 / 4.48 ms, 74/min then 0 | 512², 410/min (a run of 60 Hz presents from 8 s) |
      | Lava Lamp | 512² (drawn 1x), 0/min, 3.1 / 4.48, 0 | 768², 0 |
      | Chemical Clock | 512² (drawn 1x), 0/min, 3.0 / 4.48, 0 | 768² (tried 1024²), 2.2/min |

      So at the show's scale nothing misses a refresh quietly, but the 2x canvas costs Lava and the
      Clock their 768² rung, Classic runs at the budget's edge, and the HDR canvas is never shown as
      HDR (2q-a). Owed: the projector's rows (4K60 on a second display), then 2q-a..d.
    - **47p-7c-2q-a** (`V1`, 2026-12-08, from 2q's Retina rows) On the XDR panel the stage builds the
      HDR canvas (rgba16float, headroom read) but every frame of all three looks read `hdrNow` false
      ("SDR now") with nothing recording: one of `screenDirect`'s inputs (`src/engine/frame/draw.ts`:
      a projector pass from a non-identity wall output, a camera without the chain, a draft, a frame
      copy wanted) holds the show SDR on the owner's own screen, so 52-3's highlights never reach it.
      Expose which in `chromaglassDebug().webgpu.screen` (a `why`), read it on the MBP, fix the
      cause; bar: `now` true on all three looks in the quiet phase of `framecost --display native`.
      **Partly shipped (2026-12-09):** exposed the frame's SDR-hold reason in
      `chromaglassDebug().webgpu.screen.why` (`gpuState.ts`, `frame/draw.ts`, `start.ts`), reproduced
      `"SDR now: TV feed"` (`now: false`) on all three looks with `?screen=hdr`, and fixed
      `tvFeedWanted()` (`src/lib/tvFeed.ts`) to require `sender !== null && sender.tapping`
      (`useRemote` keeps `TvFeedSender` registered for the whole session even with no TV watching).
      Verified on this Mac (`28E850`, 60 Hz) with `--query screen=hdr`: `framecost --display native`
      reads `rgba16float HDR now` (`now: true`, `top: 2`) on Classic, Chemical Clock and Lava Lamp.
      **Open:** confirm `now` true on all three looks in `framecost --display native` (without
      `?screen=hdr`) on the owner's MBP XDR panel, and add the check owed for `tvFeedWanted()` and
      `screen.why`.
    - **47p-7c-2q-b** (`V1`, 2026-12-08) At the Retina's 2x the governor holds 512² where the 1x page
      held 768² (Lava's 768² priced 4.95-5.9 of 4.48 ms, the Clock's 6.8-7.1), and Lava and the Clock
      draw the plate at 1x (their takes 1512×771) while Classic draws 2x at 4.2-4.3 of 4.48 ms (one run
      burst 74 misses/min while recording, the next 0). Decide the Retina trade by look (draw scale
      vs grid, 2p's draw rate), from the measured passes (`plate` 1.8 ms at 2x vs 0.5 at 1x on Classic).
      **Audit (2026-12-09, `origin/main` `f36f89bd`):** no source or check code changed here.
      (1) Owner decision & eyes on a real GPU required: the item asks to "Decide the Retina trade
      by look (draw scale vs grid, 2p's draw rate)" between sharper solver grid (`768²@1x`, which
      `qualityLadder` in `src/lib/platform.ts:229-233` does not currently offer on `2x`: `768@2
      512@2 512@1 384@1 256@1`), sharper 2x canvas (`512²@2x`, where `QualityGovernor` in
      `src/lib/governor.ts:1120` skips `untried` exploration because `grid === costRung.grid`),
      and `47p-7c-2p`'s 60 draws/s rate on 120 Hz. (2) Check ownership & missing check on `main`:
      `scripts/rungs.mjs:147,153,177` (`npm run rungs`, `177/177`) hard-pins the existing 2x
      ladder (`768@2 512@2 512@1 384@1 256@1 | weak 4, mid 3, strong 2`), while `47p-7c-2p`
      itself remains blocked on `scripts/rungs-120.mjs` ownership and a cross-domain
      `QualityGovernor` → `DrawGate` / `LiquidVisualizer.tsx` / `engine/debug.ts` seam (`891-905`
      above); Claude Code must write the chosen bar/check first (`AGENTS.md`, `docs/handoff.md`).
      (3) Hardware mismatch: this Mac is `Mac16,12` (M4, 60 Hz external `28E850` `1920×1080`
      display), not the 120.5 Hz ProMotion HDR MacBook Pro (`3024×1986` Retina at 2x, `4.48 ms`
      budget) needed to measure or judge the Retina 2x trade.
    - **47p-7c-2q-c** (`V1`, harness) On macOS the harness cannot make its window fullscreen: CDP's
      window state, the page's `requestFullscreen()` with a gesture, `--start-fullscreen` and `--kiosk`
      all leave a maximised 1512×771 pt window (Playwright's Chromium is never the frontmost app). Rows
      say so ("window not fullscreen"); 78% of the screen's pixels. Try an app-mode window (no tab
      strip or address bar) or activating the browser first, then retake the Retina rows.
      **Partly shipped (2026-12-10):** measured on macOS that activating the main Chromium process
      (`NSRunningApplication.activate()`) still left a tabbed window at `top: 88`, `1920×992` under
      both CDP `windowState: 'fullscreen'` and `requestFullscreen()`, and a `popup` window still kept
      a 35 pt bar (`1920×1045`), whereas an app-mode window (`--app=data:text/html,...`) via
      `launchChromiumContext` (`scripts/chromium.mjs`) + `openDisplayPage` (`scripts/display.mjs`,
      used by `scripts/framecost.mjs` and `scripts/jitter.mjs` on `--display native` headed runs)
      enters true fullscreen (`left: 0, top: 0, 1920×1080` on `28E850`) and stays borderless after
      navigating to the app's origin. Verified on `28E850` (`1920×1080` pt at 2x = `3840×2160` px,
      `59.9 Hz`): `framecost --display native` went from `window 1920×992 pt; canvas 3840×1984`
      (`window not fullscreen`) to `canvas 3840×2160` at `x:0, y:0` with no `problems`, and
      `jitter --display native` also ran `1920×1080` pt (`3840×2160` px twin) with no window problem.
      **Open:** retake the Retina rows on the owner's MBP built-in XDR panel (`3024×1964` at 2x,
      120 Hz; not attached to this Mac).
    - **47p-7c-2q-d** (`V1`, harness) The jitter run at 2x: the twin control was not clean (8.1
      hitches/min, clock 6.4%; at 1x on the Air 0), and Lava's and the Clock's takes came out
      1512×771 against 3024×1542 controls (the app draws them at 1x). Size the twin to each look's
      canvas, not the window, and find what the recorder drops at 3024×1542 before reading 2x takes.
      **Partly shipped (2026-12-09):** `scripts/jitter.mjs` (`controlPage`, `controlTake`, look loop)
      now sizes the twin control (and `--twin-beside` via `#liquid-canvas`) to each look's own
      canvas pixels rather than the window's, caching one clean twin per distinct recorded size so a
      1x look on a 2x screen is judged against a 1x twin instead of a 2x window control (verified on
      `28E850` `--display native`: `classic` at `1920×992` now judges against `twin-1920×992` at
      `117.0/min` instead of `3840×1984` at `793.3/min`, with `twin beside` at `1920×992` and no
      size mismatch error; `--display harness` at `1440×900` reuses the initial `1440×900` twin).
      On this M4 Air (`Mac16,12`, `60 Hz`), a `3024×1542` control probe shows software VP9 in
      `MediaRecorder` drops across all four controls (`old` 2D flat silent `176.2/min`, `webgpu`
      `296.6/min`, `sound` `180.3/min`, `twin` `391.2/min`, `--capture submit` `640.1/min`, `vp8`
      `124.9/min`), whereas hardware `avc1` MP4 (`video/mp4;codecs=avc1.64002A,mp4a.40.2`) drops
      `24.7/min` (`clock 7.0%`, 592 frames vs 351–454 on VP9).
      **Open:** read the `3024×1542` four-control breakdown and retake `npm run jitter -- --display native`
      on the owner's 120.5 Hz M5 Max MacBook Pro (`3024×1964` at 2x, not attached to this Mac) to
      confirm Lava/Clock (`1512×771`) and Classic (`3024×1542`) against their own canvas-sized
      twins; any change to `src/hooks/useRecorder.ts` (`Record` frozen) or `npm run jitter -- --control`
      bars remains out of scope for harness feed runs.
  - **47p-7c-3** reelreader counts one missed refresh twice: a gap in the clock and then a skip on
    the frame that closes it, because a step is judged per frame and not per second (a made film
    with one frame left out and the motion kept to time reads gap 3.000 s and skip 3.033 s); and
    MediaRecorder's first interval reads as a gap at 0.000 s in every take. `dropsOf` in
    `scripts/jittermarks.mjs` folds the one into the other and leaves out the first 0.25 s; sent
    to reelreader to do in the read itself (its R-195 and R-196). When a release does, drop the fold and keep
    `npm run jittermarks` (b) and (e) as the proof.
- **47p-5j** the refit only learns "real show or take" when every take is marked below 4: `likedOf`
  takes the clips marked 4 or 5, which were all real shows, so the bands are the real shows'
  again, and the fit cannot see what makes one take better than another. Fit within a group
  (the top third of each source) when the liked clips all come from one source, or say on the
  card that the fit is only the source.

Later, not now: photosensitivity (flash) screening, real units (mm/s), dance and pose, "what is
in it". The reference library stays private and ships empty (watch-plugin-plan.md, point 3).

## 47q. The structure and light read: what a frame is made of (the owner's ask, 2026-11-28) (M)

Sent three macro films of soap foam (dark-field light, pink cores, blue walls, glints and
satellite bubbles), the watch tool gave whole-frame statistics, and the owner asked what our
reel tool was missing: "you don't seem to see a lot of the things in the images that make them
different from our own generated ones, or things that would help us build simulated physics
versions". Our takes beside them were "sad illustrated versions".

47q-2 to 47q-7 are the read's own and, with the rest of reelreader (47p-7), are made in
jstevoh/reelreader under the same ids; they are kept here for the history until that plan holds
them. 47q-8 and 47q-9 are the plate's and stay here.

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
47h, 47i and 47n when wanted; reelreader's own items, 47q-2 to 47q-7 among them, in its repository's PLAN.md (47p-7a); 47q-8 and 47q-9 (the plate's side of the fringe) before the next foam look is judged; 47w-3, 47v-4, 47v-7 and 47v-8 whenever the watch tool is next touched; 47y
as each of its bullets' items comes up; 47z-1, 47z-2, 47z-3, 47z-4 in that order (the owner asked
for the drops' physics and their colour, 2026-11-12; ~~47z-5~~ shipped early, 2026-11-13, as Foam
Cells), then 47z-7 after 47z-3, 47z-8 and 47z-6 after 28k-2 (a). Each its own thread
and PR.
