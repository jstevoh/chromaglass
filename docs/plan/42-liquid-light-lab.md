# 42. What Liquid Light Lab's tutorials and gear showed (asked 2026-11-07)

Asked 2026-11-07: go through the tutorials linked from Liquid Light Lab's Linktree (a working
New York liquid light show, active since the late 2000s) and find what the app could learn,
in the controls and in the physics.

**What was reached and what was not.** The Linktree links the YouTube channel, the main site,
the shop, a magazine interview and a history blog. The channel's how-to videos were listed
(below) but none could be watched or transcribed from a cloud session: YouTube refuses the
video and its captions to a cloud address (`.claude/skills/watch/SKILL.md`, "YouTube from a
cloud session"). What *was* read in full: the shop's product pages, written by the performer
about the glass, dyes, dishes, turntables and transparencies he uses and why; the gear tour's
chapter list; the interview. Every item below names which of those it rests on. Where only a
title was seen, the item says so and does not guess at what the video shows; **42m** is the
pass that watches them.

The how-to videos, by title: *How To Make A Liquid Light Show, Pro Tutorial, Part 1* (16:54)
and *Part 2, The Overhead Projector* (10:04); *Mixing Two Plates & How to Fix Some Problems*
(6:55); *Fast Glass vs Slow Glass* (2:19); *Quick Tutorial* (2:11); *(Demo) Classic Mixture,
Super Color Dancer, Triple Plate, and Evaporation Plate*; *How To Make A Color Wheel* (12:23);
*Warping a Ripple Wheel* (3:26); *Analog-Digital Gear Tour* (31:35, chapters: signal flow,
video mixer, MIDI controller, camera arms, LED turntables, moiré transparencies, "shiny
things", digital feedback, kaleidoscope, oscilloscope and lasers); a short on the diffraction
film over an oscilloscope; *Analog Video Signal Flow, Video Feedback*.

What the shop says the craft turns on, in its own words:

- **The glass pair is the instrument.** Matched clock-style glasses, a 15" bottom and a 10.5"
  top, 1/8" (3.4 mm) thick, both curved so the bottom spins. "The relationship of the top and
  bottom glass affect the patterns possible, along with control. More space between them
  leads to easier, faster control, while less space between them creates a broader, slower
  'squish'." *Fast* glass: a very curved top against the bottom, "speed and accuracy... tight
  control... great for beginners". *Slow* glass: flatter, "a broader, tighter squish... big
  gooey, bubbly shapes much easier... can even be used as 'set and forget' plates."
- **A triple plate**: 15" bottom, 12" middle, 10.5" top, "individual movement for both the
  middle and top plate".
- **Open dishes**: 6" borosilicate petri dishes "for blow plates, floaters, and plates where a
  flat bottom with spherical outline is desired".
- **The classic mixture**: concentrated, transparent, vegetable-based oil dyes that "mix easily
  with mineral oil, and float well on top of water"; "only require a few drops".
- **Light from underneath that moves on its own**: an RGB turntable (6" and 12") with 12 solid
  colours and 366 patterns ("scanning, scrolling, spinning, breathing, fading, and blending"),
  and a platter whose spin, direction and speed are on a second remote, independent of the
  light.
- **Moiré transparencies on a ball-bearing lazy Susan**: "line up patterns and spin them
  perfectly on top of one another... a very tight and mesmerizing interference effect, which
  is not achievable by hand."

Already in the app, so not items: a gel wheel over the lamp (the colour wheel), the LED
platform under the plate with its own rotation, the Spin tool and Auto Spin, two projectors
and five layers with the Mixer, a film layer that takes a live camera, kaleidoscope (Show),
MIDI with factory maps, OSC, Syphon and Resolume (§13), Evaporation and the lamp's heat (38f).
Video feedback is a VJ tool's job downstream of the plate (§31's "Not copied"), so it is not
an item.

## Items

- **42a. A glass pair, not a unitless Plate Shape** (*proposed*, M; physics at the core).
  *The evidence:* the shop's Fast and Slow glass and its rule of thumb above; the *Fast Glass
  vs Slow Glass* video (title only). *Today:* the gap at rest is already a dome
  (`wgsl/fluid/gap.ts`, `gapRest` and `squeezeUpdate`: `GAP_REST·(1 − plateCurve·(2r² − 1))`),
  but its curve is **Plate Shape**, a −1…1 number no preset sets, and the code's own comment
  says the shape "has never been visible". *The physics:* a top glass of radius R_t resting
  convex side down in a bottom glass of radius R_b leaves a gap h(r) = h₀ + r²/2·(1/R_t − 1/R_b),
  the same r² the shader already draws; Fast is R_t well under R_b, Slow is the two close. The
  gap's flow is a Hele-Shaw cell, mobility ∝ h³, so liquid pressed out from the middle runs
  through Fast glass's wide rim many times faster than through Slow glass's narrow one: that
  cube *is* "easier, faster control" against "broader, slower squish", and it needs no new
  force, only the real shape. h₀ is not free either: the top glass floats on the liquid, so
  the volume poured sets it (the Liquid amount dial proposed with 38r part 2, #655). *Build:* a **Glass** choice (Parallel, as
  today and the default, keeping every look; Fast; Slow; and a custom pair in R_t and R_b, or
  in each glass's sag measured with a ruler and a straightedge, R = r²/2·sag) that sets the
  dome from those numbers; Plate Shape becomes the custom curve's dial and may still ramp past
  any real glass. The top glass's own diameter (10.5" over 15") bounds the squeezed region,
  with the open ring outside it (the open-rim rule #655 adds). Desk, MIDI, phone's Play
  sheet. *Check:* the same press on Fast, Slow and Parallel: the pressed ring's spread speed
  ordered Fast > Parallel > Slow, by the h³ ratio at the ring's radius within a stated
  tolerance, and the liquid's volume conserved on each (extend `npm run gap`). Lands after
  #655 (38r part 2, 2 mm), whose rest gap it shapes; the owner's own glass, measured, answers
  38r's "a guess to confirm".
  - 2026-12-22, #1872: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its   first piece, the default, not the Glass choice.
  - 2026-12-22, #2006: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its   first piece, the default, not the Glass choice.
  - 2026-12-22, #2097: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its   first piece, the default, not the Glass choice.
  - 2026-12-22, #2332: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its   first piece, the default, not the Glass choice.
  - 2026-12-22, #2467: a glass pair chosen by name, not a unitless Plate Shape, stays proposed: 42a-1 is its   first piece, the default, not the Glass choice.

- **42a-5** (S, open): on the dome the oil drifts inward by itself, about 1.7 points of the middle
  third a second on Lava Pop's still dish. That is `domeCurve()`'s confinement-gradient pull
  (`capillary.ts`, Reyssat; Dangla and Baroud), real physics, but nobody has set its speed against
  a real clock glass. It is why classichand's ask 2 is red (the water slides whole, 0.54 of what
  moves against a bar of 0.3; flat 0.21): a look change, not a fault in the check, so the bar
  stays. Settle the speed, then either the look or the bar moves, the owner's call.
  - 2026-12-23, #2060: pools, neonmix, filmrate and classicdish's drops are all red on the dome and green   (or less red) flat, so they wait on the same question as classichand's ask 2. For the owner's   call, the real speed: a non-wetting drop in a gap h(r) has a meniscus pressure about 2 sigma/h,   so across a drop of length L the jump is 2 sigma (dh/dr) L / h^2 and Darcy's law gives   u = sigma (dh/dr) / (6 mu), mu the more viscous liquid, independent of the drop's size (the   bulk-viscous regime of Reyssat, JFM 748, 2014; far from the tip contact lines slow it below   this). With 2 mm of depth change across the dish's radius, that is mm/s for a light mineral   oil and cm/s for water-thin oils. Read the solver's drift as a speed against this before   either the look or a bar moves.
  - 2026-12-23, #2097: pools, neonmix, filmrate and classicdish's drops are all red on the dome and green   (or less red) flat, so they wait on the same question as classichand's ask 2. For the owner's   call, the real speed: a non-wetting drop in a gap h(r) has a meniscus pressure about 2 sigma/h,   so across a drop of length L the jump is 2 sigma (dh/dr) L / h^2 and Darcy's law gives   u = sigma (dh/dr) / (6 mu), mu the more viscous liquid, independent of the drop's size (the   bulk-viscous regime of Reyssat, JFM 748, 2014; far from the tip contact lines slow it below   this). With 2 mm of depth change across the dish's radius, that is mm/s for a light mineral   oil and cm/s for water-thin oils. Read the solver's drift as a speed against this before   either the look or a bar moves.
  - 2026-12-23, #2332: pools, neonmix, filmrate and classicdish's drops are all red on the dome and green   (or less red) flat, so they wait on the same question as classichand's ask 2. For the owner's   call, the real speed: a non-wetting drop in a gap h(r) has a meniscus pressure about 2 sigma/h,   so across a drop of length L the jump is 2 sigma (dh/dr) L / h^2 and Darcy's law gives   u = sigma (dh/dr) / (6 mu), mu the more viscous liquid, independent of the drop's size (the   bulk-viscous regime of Reyssat, JFM 748, 2014; far from the tip contact lines slow it below   this). With 2 mm of depth change across the dish's radius, that is mm/s for a light mineral   oil and cm/s for water-thin oils. Read the solver's drift as a speed against this before   either the look or a bar moves.
  - 2026-12-23, #2467: pools, neonmix, filmrate and classicdish's drops are all red on the dome and green   (or less red) flat, so they wait on the same question as classichand's ask 2. For the owner's   call, the real speed: a non-wetting drop in a gap h(r) has a meniscus pressure about 2 sigma/h,   so across a drop of length L the jump is 2 sigma (dh/dr) L / h^2 and Darcy's law gives   u = sigma (dh/dr) / (6 mu), mu the more viscous liquid, independent of the drop's size (the   bulk-viscous regime of Reyssat, JFM 748, 2014; far from the tip contact lines slow it below   this). With 2 mm of depth change across the dish's radius, that is mm/s for a light mineral   oil and cm/s for water-thin oils. Read the solver's drift as a speed against this before   either the look or a bar moves.

- **42a-6** (S, open): the old discs pump the oil inward on the dome (+7.2 points past the still
  dish), where on the flat dish they pumped it out (64.8 → 58.6). The control line now asks only
  that they pump it.

- **42a-8** (S, open): ferrokick is red on the dome, 0.00141 inward by the centre of mass, most likely
  (not yet proven by a run with the pull off) because the dome's confinement pull acts on the pool while the kick holds it out. To ask the check's own
  question (does the press ratchet the pool) on a dome, the lab needs a way to take the dome's
  pull off alone, the way `inertia: 0` takes the momentum off, keeping the dome's gap; or the owner
  accepts the drift as the dome's and the bar is set from a real clock glass. Not done here.
  - 2026-12-23, #2006: ferrokick: the glass now springs back to the dish's own rest, as the app's press   does (it passed curve 0): the pool's drift went 0.00148 → 0.00109 in, still over the 0.0005   bar, so it stays red and open. Two causes ruled out in the cloud lab: the dome's pull   (`domeCurve` forced off: 0.00109 to five places, so it is not that) and the grid (384²:   0.00103). Quasi-static Stokes squeeze on a one-parameter gap is reversible, so what is left   acts in time while the pool is held out (the ferro's own tension or the squeeze's owed lag   are the next to switch off alone). The bar stays.
  - 2026-12-23, #2026: the bar question is put to the owner in `docs/plan/needs/42a-8-ferrokick-step.md`:   the check asks for Stokes's reversible flow, and about 0.0004 of what it reads may be the   water's own unsteadiness in a 2 mm gap (it takes about 0.4 s for the flow across the gap to   settle, about as long as a kick), which a real clock glass would show too.
  - 2026-12-23, #2097: ferrokick: the glass now springs back to the dish's own rest, as the app's press   does (it passed curve 0): the pool's drift went 0.00148 → 0.00109 in, still over the 0.0005   bar, so it stays red and open. Two causes ruled out in the cloud lab: the dome's pull   (`domeCurve` forced off: 0.00109 to five places, so it is not that) and the grid (384²:   0.00103). Quasi-static Stokes squeeze on a one-parameter gap is reversible, so what is left   acts in time while the pool is held out (the ferro's own tension or the squeeze's owed lag   are the next to switch off alone). The bar stays.
  - 2026-12-23, #2097: the bar question is put to the owner in `docs/plan/needs/42a-8-ferrokick-step.md`:   the check asks for Stokes's reversible flow, and about 0.0004 of what it reads may be the   water's own unsteadiness in a 2 mm gap (it takes about 0.4 s for the flow across the gap to   settle, about as long as a kick), which a real clock glass would show too.
  - 2026-12-23, #2332: ferrokick: the glass now springs back to the dish's own rest, as the app's press   does (it passed curve 0): the pool's drift went 0.00148 → 0.00109 in, still over the 0.0005   bar, so it stays red and open. Two causes ruled out in the cloud lab: the dome's pull   (`domeCurve` forced off: 0.00109 to five places, so it is not that) and the grid (384²:   0.00103). Quasi-static Stokes squeeze on a one-parameter gap is reversible, so what is left   acts in time while the pool is held out (the ferro's own tension or the squeeze's owed lag   are the next to switch off alone). The bar stays.
  - 2026-12-23, #2332: the bar question is put to the owner in `docs/plan/needs/42a-8-ferrokick-step.md`:   the check asks for Stokes's reversible flow, and about 0.0004 of what it reads may be the   water's own unsteadiness in a 2 mm gap (it takes about 0.4 s for the flow across the gap to   settle, about as long as a kick), which a real clock glass would show too.
  - 2026-12-25, #2332: `npm run ferrokick` ("the pool comes back where it was", 0.00109 against 0.0005) was   reported again as maybe cloud only. It is not: the Mac read 0.00108 on 2026-12-23. Most of it is the   thin-gap solve's step (42a-8b), and the bar is the owner's question in   `docs/plan/needs/42a-8-ferrokick-step.md`. Nothing changed here.
  - 2026-12-23, #2467: ferrokick: the glass now springs back to the dish's own rest, as the app's press   does (it passed curve 0): the pool's drift went 0.00148 → 0.00109 in, still over the 0.0005   bar, so it stays red and open. Two causes ruled out in the cloud lab: the dome's pull   (`domeCurve` forced off: 0.00109 to five places, so it is not that) and the grid (384²:   0.00103). Quasi-static Stokes squeeze on a one-parameter gap is reversible, so what is left   acts in time while the pool is held out (the ferro's own tension or the squeeze's owed lag   are the next to switch off alone). The bar stays.
  - 2026-12-23, #2467: the bar question is put to the owner in `docs/plan/needs/42a-8-ferrokick-step.md`:   the check asks for Stokes's reversible flow, and about 0.0004 of what it reads may be the   water's own unsteadiness in a 2 mm gap (it takes about 0.4 s for the flow across the gap to   settle, about as long as a kick), which a real clock glass would show too.
  - 2026-12-25, #2467: `npm run ferrokick` ("the pool comes back where it was", 0.00109 against 0.0005) was   reported again as maybe cloud only. It is not: the Mac read 0.00108 on 2026-12-23. Most of it is the   thin-gap solve's step (42a-8b), and the bar is the owner's question in   `docs/plan/needs/42a-8-ferrokick-step.md`. Nothing changed here.
  - 2026-12-26, #2467: `npm run ferrokick` is still red as filed: the pool comes back 0.00112 short here,   against 0.00109 on 12-23 and a bar of 0.0005. The bar waits on the owner's answer.

- **42a-8b** (M, thin-gap lane, hsPrep): make the press's flow and the ferrofluid's carry second
  order in time together, so a press and its release undo each other at 60 steps a second as they
  do with the step cut in four. The single-pass changes above each took a little (0.00109 →
  0.00095 to 0.00099); none alone is enough, so the next try is all of them at once (gap and
  share at the half step in the same run), then a predictor–corrector step of solve and carry.
  Cutting the whole step in four is the brute way (0.00052) and costs four times the frame.

- **42a-8c** (S, check): ferrokick's momentum reading (`P` with inertia, printed beside the
  answer) is exactly 0.00000 to five places on every run here, kicked or not. That may be a run
  that never kicked; it is printed and not judged, but should be looked at before it is trusted
  (check-skeptic).

- **42a-9d** (S): gridmove's lava-lamp line fails on this Air for the Mac's own grid hold, not the
  move: it holds 256² before and 384² once settled, longest gaps 1.01 and 3.02 refreshes against a
  2.5 bar, while the move itself took 33.3 ms (2.01 refreshes). The line should read the move's
  frames only, or pin the grid before it.

- **42a-9b** (S): a lost-device keep (keep.ts) still comes back at the flat rest and re-lays
  the dome on its first step, as a regrid did before this. Carrying the gap there needs the
  keep's CPU copy to hold the squeeze texture too.

- **42a-9c** (S): the ask 5 margin is thin (+0.018% against 0.020%, cloud lab). Read it on
  Metal before the bar is called comfortable (docs/plan/needs/42a-9-dish-regrid-air.md).
  - 2026-12-23, #2050: ask 5 on Metal reads -0.020%, at the 0.020% bar's edge and passing, so the margin is   no more comfortable on the Mac than in the cloud (+0.018%).
  - 2026-12-23, #2097: ask 5 on Metal reads -0.020%, at the 0.020% bar's edge and passing, so the margin is   no more comfortable on the Mac than in the cloud (+0.018%).
  - 2026-12-23, #2332: ask 5 on Metal reads -0.020%, at the 0.020% bar's edge and passing, so the margin is   no more comfortable on the Mac than in the cloud (+0.018%).
  - 2026-12-23, #2467: ask 5 on Metal reads -0.020%, at the 0.020% bar's edge and passing, so the margin is   no more comfortable on the Mac than in the cloud (+0.018%).

- **42a-7** (S, open): Mac readings owed in `docs/plan/needs/42a-7-dome-reds-mbp.md` and `-air.md`: fx and
  ferroband on both Macs, albumplate's Go control, pools and neonmix on the dish.
  - 2026-12-23, #2060: pools and neonmix now read on the Air: red on the dome, green flat, so both are   42a-5's look change, never a bar to loosen.
  - 2026-12-23, #2006: keepliquid did not finish in 20 minutes on lavapipe, and oillaid needs a build; both   are for the Mac reading in the needs file.
  - 2026-12-23, #2097: pools and neonmix now read on the Air: red on the dome, green flat, so both are   42a-5's look change, never a bar to loosen.
  - 2026-12-23, #2097: keepliquid did not finish in 20 minutes on lavapipe, and oillaid needs a build; both   are for the Mac reading in the needs file.
  - 2026-12-23, #2332: pools and neonmix now read on the Air: red on the dome, green flat, so both are   42a-5's look change, never a bar to loosen.
  - 2026-12-23, #2332: keepliquid did not finish in 20 minutes on lavapipe, and oillaid needs a build; both   are for the Mac reading in the needs file.
  - 2026-12-25, #2332: fx 23 of 23, ferrodrift 7 of 7, albumplate 5 passed. pools 1 FAIL (Velvet Underground   81.8 / 93.4 / 53.2%, bar 85), neonmix 2 FAIL, classichand 1 FAIL (0.52, at most 0.3).
  - 2026-12-23, #2467: pools and neonmix now read on the Air: red on the dome, green flat, so both are   42a-5's look change, never a bar to loosen.
  - 2026-12-23, #2467: keepliquid did not finish in 20 minutes on lavapipe, and oillaid needs a build; both   are for the Mac reading in the needs file.
  - 2026-12-25, #2467: fx 23 of 23, ferrodrift 7 of 7, albumplate 5 passed. pools 1 FAIL (Velvet Underground   81.8 / 93.4 / 53.2%, bar 85), neonmix 2 FAIL, classichand 1 FAIL (0.52, at most 0.3).

- **42a-2** (S, open): the depthDrag A/B (types.ts) was measured with every preset flat. Re-run it
  on the dished plate before anyone turns depthDrag up.

- **42a-3** (S, idea): a saved user look from before this carries `plateCurve: 0` and stays flat.
  That is the owner's saved choice, so it is left; a Load could say "flat dish" if that confuses.

- **42a-10a** (S, open): classicdish's water mottle reads 13.35 of spread on the dome against 1.71
  flat. Most likely the dome's own depth shading (a thicker middle reads darker), which is a
  check input under the owner's 12-22 rule (42a-4): judge against the still dish's own shading,
  bar kept. Not yet proven: read the still dish's mottle on the dome first.

- **42a-10b** (S, open): classicdish's cells apart (102/133, 115/134, bar 120), cell sizes
  (29.3%, 23.5%) and drops held (11/18, 12/16, bar 75%) are red on the flat dish too, so the dish
  is not their cause; on the dome they read worse still (78/133, 0/18). Find the flat cause first.

- **42a-10c** (S, open): pressfacets reads bowl 0.00e+0 and creases 0.00 on the dome and fails 3
  of 4 cases flat: a zero is more like a reading that no longer reaches its field than a weak
  press. Check the probe before the physics.

- **42a-10d** (S, open): thick's riding line 0.82 curved, 1.03 flat, both red; a timing line on a
  busy Mac, read again on a quiet one before blaming either.
- **42b. Turn and slide the top glass by hand** (*proposed*, M). *The evidence:* "tight control
  over liquids in the right hands" (the shop, of the Fast top); the triple plate's "individual
  movement" of the top. *Today:* the Spin tool turns the dish (the bottom glass); the Press
  presses the top; Plate Rock and Frame Sway slide the cover by its shear on the film, but
  no tool lets the hand drag or twist the top glass. *The physics:* Couette shear across the
  gap, the film's depth-averaged velocity half the cover's, on top of the pressure-driven
  flow; twisting the top over a still bottom winds the middle against the rim (what 22l says
  nothing does now). *Build:* a Cover hand on the Spin tool (a modifier, or a second finger on
  touch) that drags or turns the top glass, coasting on the film's drag when let go; the
  phone's pad the same. *Check:* a turned cover over a still dish carries dye at half the
  cover's speed in the film (Couette), and the dish under it stays still.
- **42c. A triple plate** (*proposed*, L; after 42a and 42b). *The evidence:* the shop's triple
  plate set; the *Demo* video's title. *Today:* up to five layers, but each is its own dish;
  none shares a glass with another. *The physics:* two gaps with the middle glass between
  them: the middle glass's motion shears both films, and pressing the top presses the middle
  and so both gaps. *Build:* a layer may be set as the gap *above* another, sharing its middle
  glass's motion and press; the Mixer shows the pair as one stack. *Check:* turning the middle
  glass moves dye in both gaps the same way; turning the top moves only the upper gap.
- **42d. An open dish: blow plates and floaters** (*proposed*, L). *The evidence:* the shop's
  petri dishes "for blow plates, floaters"; a short titled "You're not blowing" (a petri dish
  on an overhead, title only). *Today:* every plate is a covered sandwich; Blow makes air
  pockets between glasses (38b), which is right for a covered plate and wrong for a dish with
  no lid (15g-3 says the same). *The physics:* a free surface: a straw's jet dimples it
  (Δh = p/ρg, about 2 mm at 6 m/s, 15g-2) and shears it outward, so a blow plate pushes the
  floating oil aside in a ring instead of trapping a bubble; floaters ride the surface. Shares
  15g-3's moving height (dh/dt + ∇·(hu) = 0) and decides 38r-1 (an open dish sloshes; a
  sandwich does not). *Build:* a **Dish** choice, Sandwich (today) or Open, round and flat
  bottomed; on Open, Blow is a surface jet. *Check:* on Open a held blow clears a ring of oil
  that closes when the breath stops, with volume conserved; on Sandwich, Blow is unchanged.
- **42e. The classic mixture's real numbers** (*proposed*, S; folds into 18d-3 / 38s).
  *The evidence:* the shop's dyes ("mix easily with mineral oil, and float well on top of
  water"; a few drops of concentrate) and the *Classic Mixture* demo (title only). *Today:*
  the oil bottle's numbers are scattered (38s lists them); 38e (#624) gives oil its σ in N/m.
  *Build:* the oil bottle named and set as light mineral oil: ρ ≈ 850 kg/m³, μ ≈ 15–30 mPa·s,
  oil–water interfacial tension ≈ 0.04–0.05 N/m (handbook ranges; pick one value per bottle
  and cite it), its dye soluble in the oil and not the water, so colour stays with the oil
  body (Oil Bodies already keeps the two colours). *Check:* the bottle's table entry is read
  by every reader 38s names (`npm run gap`'s grep pattern, one number per liquid).
- **42f. The RGB turntable: patterns that breathe and scan, apart from the spin**
  (*proposed*, S–M). *The evidence:* the shop's Color Dancer pages; the gear tour's "LED
  Turntables" chapter. *Today:* LED platform modes are static conic gradients (rainbow,
  ocean, fire, cyberpunk, single colour) with an LED Rotation Speed. *Build:* LED patterns
  that move in time (breathe, scan, chase, fade between solids) on the beat clock or free;
  the light's rotation kept apart from the dish's Spin, as the real unit's two remotes are;
  both on MIDI, the desks and the phone. The light stays the lamp: it goes through the dye by
  Beer–Lambert (18b), so a red light under a blue dye goes dark as it does on glass, never a
  colour painted over the plate. *Check:* a breathing pattern's lamp brightness follows its
  period; with Spin at 0 the LED pattern turns and the dye does not.
- **42g. Moiré transparencies on a turntable** (*proposed*, M; **built as §45**, the moiré
  pack: `45-moire-pack.md` has the sheets, the turn, the check and what is left, such as 45a-3
  the hand on the sheet; this item stays for the turntable's own patterns). *The evidence:* the shop's
  moiré sets and lazy Susan; the gear tour's "Moiré Transparencies" chapter. *Today:* nothing.
  *The physics:* two transparencies in the beam multiply their transmissions; two line
  gratings of pitch d at an angle θ beat into fringes of spacing d / (2·sin(θ/2)), so a slow
  turn sweeps the fringes fast and wide. *Build:* a Moiré layer in the Mixer (a pair from a
  small set: lines, rings, dots), one sheet turning at a rate or by hand, its angle on MIDI;
  through the lamp like the gel wheel, so it darkens the plate where the lines block it.
  It is an object in the beam, not a warp of the picture, so §31's "Not copied" does not
  cover it. *Check:* the fringe spacing measured off the frame matches d / (2·sin(θ/2)) at
  three angles.
- **42h. A diffraction film in the beam** (*proposed*, S–M; low). *The evidence:* the short
  "how the diffraction film over the oscilloscope works" (title only); the gear tour's
  "shiny things" chapter (title only). *The physics:* a grating film throws each bright
  point into spectra at sin θ = mλ/d; on the plate the lamp's hot spot, bubble glints and
  clear pools would fan into rainbow streaks along the grating's axis. *Build:* a Diffraction
  sheet in the Mixer (pitch, axis, strength), applied to the light, not painted.
  *Check:* the first order's red sits farther out than its blue by the ratio of wavelengths.
- **42i. A ripple wheel** (*the owner's call*). *The evidence:* *Warping a Ripple Wheel*
  (title only). A disc of rippled glass turning in front of the lens; its displacement is
  refraction, (n − 1)·t·∇h of the glass's surface. §31 put "Ripple and Displacement warps"
  under "Not copied", as a VJ warp; a turning wheel of real glass in the beam is closer to
  the gel wheel than to a warp, but it does move the whole picture. Written down so the owner
  can say yes or leave it under "Not doing".
- **42m. Watch the tutorials on the owner's Mac** (*proposed*, S; before 42a's numbers are
  final; **words done 2026-12-14, pictures owed**). Six were read through YouTube's own
  transcript panel in the built-in browser on the owner's Mac (the cloud is still refused):
  *Pro Tutorial* parts 1 and 2, *Mixing Two Plates & How to Fix Some Problems*, *Fast Glass
  vs Slow Glass*, the *Demo* (classic mixture, triple plate, evaporation plate) and the
  Franklin Institute planetarium show (which feeds 36b-dome). What they teach is in 42n to
  42p below. Still owed: the pictures (`npm run watch` on the Mac), *Warping a Ripple Wheel*,
  and 42a's radii read off the frames. The first plan of this item: The how-to videos above could not be reached from the cloud. On the Mac, `npm run
  watch` takes each URL (the watch skill's first choice): contact sheets, a timeline and the
  captions for *Pro Tutorial* parts 1 and 2, *Mixing Two Plates & How to Fix Some Problems*,
  *Fast Glass vs Slow Glass*, the *Demo* (classic mixture, triple plate, evaporation plate)
  and *Warping a Ripple Wheel*. Then revise 42a–42i from what they show, and add what they
  teach that the shop does not: the problems and their fixes, the evaporation plate, the
  order a performer builds a plate in (which 36c's practice plate should follow).
- **42n. The evaporation plate** (*after launch*, M; after 18c-4, 18d-5 and 42d; from the
  *Demo*, which its performer believes he invented). *The evidence:* a bed of pure glycerine,
  a drop of oil dye that spreads over it as a thin film, then a spray of 91% isopropyl
  alcohol: the film shrinks at once into many tiny droplets, and as the alcohol evaporates
  (about five minutes, faster when he blows across it) the droplets open back up and join
  into a film again; each oil dye does it a little differently. *The physics:* whether an
  oil spreads or beads is the spreading coefficient S = γ_bed − γ_oil − γ_interface (18c-4).
  Clean glycerine's surface tension (about 63 mN/m) makes S positive, so the oil spreads.
  Alcohol landing on the surface dissolves into it and pulls its tension down towards
  alcohol's own (about 22 mN/m), S turns negative and the film dewets into lenses (the same
  physics as 20's holes). As the alcohol evaporates the tension climbs back, S turns
  positive and the lenses spread and merge. Moving air thins the vapour layer over the
  surface and speeds evaporation, so a breath is a real control. *Today:* alcohol is a CPU
  channel that fades on a timer and "rises through water" (18d-5); nothing evaporates as a
  property. *Build:* a Glycerine bed bottle under the open dish (42d), alcohol as a surface
  amount that lowers σ by a σ(Γ) law and leaves by evaporation at a rate that rises with
  the local air speed (Blow on an open dish), S read per cell, an Alcohol Mist tool.
  *Check:* `npm run evapplate`: after a mist the oil film's covered fraction falls below a
  quarter within a second; it recovers with one time constant at rest and a shorter one
  under a held Blow; the oil's volume is conserved throughout.
  - **42n-2** The oil film beads and re-spreads by S (the old step 2, after launch, M): read the
    tension field 42n-1 makes (`tensionDrive`, in the soap's units, or σ itself) into 18c-4's
    spreading coefficient, so a film dewets under a mist and opens back as the alcohol leaves;
    the smallest droplets to BeadField so they do not pixelate.
  - **42n-3** The open glycerine bed and the Alcohol Mist tool (the old step 3, after launch, M),
    with the alcohol as a skin on top: glycerine mixes so slowly (D about 1e-11 m²/s) that a mist
    stays a near-pure layer for minutes, evaporating at the pure liquid's vapour (7.87 kPa) and
    not Henry's dilute one, which is the demo's five minutes. Needs a surface amount beside the
    column's (42n-1 mixes the alcohol through the column, right for water 2 mm deep).
  - **42n-4** The open rim's four corner strips leak the surface flow (S, Low). `marangoniFlux`
    cuts faces across the rim by radius only (`rimmed`), but `pastOpenRim` also counts the grid's
    edge cells, which at OPEN_RIM 0.5 lie inside the radius where the rim touches the wall: a
    surface flow carries soap, dye and now ethanol into them, and the rim passes empty them (a
    pool of alcohol laid out to 0.42 lost 0.9% of its ethanol there in two minutes, against the
    air's 2%). The same strips 38r-15 found for the species. Cut those faces too.
  - **42n-5** What evaporation leaves out (S, Low): the heat it takes (the surface cools and its
    tension rises a little), the column's own volume going with the ethanol, and the vapour's
    weight pooling over the dish. Each is small beside the draught.
  - **42n-6** Soap and alcohol together (S, Low): their drops are added and held at the deeper
    floor of the two (`tensionDrive`, a judgement); a measured soap–ethanol–water tension would
    replace it.
  - **42n-7** Which looks turn Alcohol Bursts up (the owner's call, after a film): Solar Flare,
    Saffron Lace and Louche pour Alcohol and would burst at 1; Louche's ouzo also carries ethanol.
- **42o. An open dish fills with film, then drops stay drops** (*after launch*, S; folds
  into 18c-4; from *Pro Tutorial Part 2*). *The evidence:* oil dye dropped on water in a
  petri dish spreads into a very thin layer over the whole surface; once the surface is
  covered ("saturated"), later drops no longer spread and sit as lenses; blowing through a
  rubber tube then pushes the layers into swirls. *The physics:* the same S as 42n, with
  the water's own tension falling as film covers it: clean water (72 mN/m) lets the first
  drops spread, a covered surface's lower tension turns S negative, so later drops bead.
  *Build:* in 18c-4, γ of the water's surface read from how much of it the oil film already
  covers. *Check:* drops dropped one by one on an open dish: the first spreads over more
  than half the dish; once it is covered, the next stays a lens below a set radius.
- **42p. The plate's faults and their fixes, as physics** (*after launch*, M; notes for 42a,
  42b, 42c and 42e from *Pro Tutorial Part 1* and *Mixing Two Plates*). A performer learns
  these faults first; each should come out of the plate's physics, not a rule.
  - *Stuck and muddy:* the mineral oil sticks to the glass and the plate looks "pasty";
    the fix is more water, or alcohol, and stirring with a finger before the squeeze. Which
    liquid wets the glass (its contact angle) decides it, and alcohol in the water lowers
    the oil–water tension so the water can get under the oil (38v, 18d-5).
  - *Which liquid forms the drops:* more oil than water and the water beads inside the oil;
    more water and the oil beads; half and half, half and half. The smaller share makes the
    drops.
  - *The hot spot:* where two curved glasses touch, the gap is nearly zero, no dye is left
    in it and the lamp shows through white. Absorbance grows with the thickness of dyed
    liquid, so 42a's curved gap should make that spot by itself; the performer's fix is a
    dyed oil layer on top of the top glass (42c's stack).
  - *The domed bottom glass:* the water pools in the middle and the oil rides out to the
    rim (density on a curved bottom, with 18d-4's buoyancy).
  - *The hands:* rolling the top glass gives a jittery motion; he holds the bottom glass
    with some fingers, the top with others, about a millimetre apart, and bounces the top
    rather than pressing it flat (pressing all the way opens the plate). Bouncing makes
    oscillations with nodes he plays in time with the music (42b, and the Stefan squeeze
    film the kicks already use).
  - *The mixture:* 70% isopropyl alcohol, or a 70/90 mix (never pure water, never pure
    alcohol); black water-based ink in the alcohol and water phase so a video mixer's
    black key can lay two plates over each other (§51's two plates) (42e's numbers).
  *Check:* each fault made on the lab plate and its fix measured, one line per fault in a
  new `npm run platefaults`.
