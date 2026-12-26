# 48. Ideas: more compelling visuals from real phenomena (brainstormed 2026-11-21)

*Asked 2026-11-21, with the plan's refactor: "lets reprioritize the remaining work to focus
on beautiful visualizations/physics for this week. Let's also brainstorm more ideas for how to
make the visuals more compelling." These are ideas, not commitments: each is a phenomenon a
real dish, lamp or tank shows, why it would look good on a wall in front of an audience or
under a performer's hands, and a rough cost. The owner picks; a picked idea becomes an item
in the section it belongs to (or keeps its 48 id), with its check written first, like every
other item.*

The rules every idea keeps (PLAN.md's operating rules and the owner's standing ones): the
physics is at the core and the dials may ramp past real; the plate shader draws what the
solver makes and fakes no motion or mixing; sound reaches the plate only through cords and
preset patches; no whole-frame motion or flash from the music; a new setting defaults to
today's look, is MIDI-learnable and reachable from the desks and the phone; and the phone
version ships in the same PR.

Cost, as §38 counts it: S is under a day, M a few days, L a week or more. "Builds on" names
what already exists, so the cost is the new part only.

## The short list (put to the owner 2026-11-21)

Ranked by what an audience would see change against what it costs, with the owner's love of
the chemical clock counted in:

1. **48a** the chemical clock steered by light, and stirring itself
2. **48b** every oil drop a lens: caustic rims and focused light on the wall
3. **48c** bioluminescent trails: a dark plate that glows where the liquid is sheared (shipped 2026-11-21)
4. **48d** lift the glass: air fingers branch into ferns
5. **48e** oil-slick rainbows from a real spreading film
6. **48f** Faraday waves: the music's vibration stands up as a pattern, through a cord (shipped 2026-11-21)

**The owner's pick, 2026-11-21:** "lest do anything that can be impacted by the music itself.
Like lke the standing-wave patterns for example." So the music-driven ideas go first, each
through a cord the owner patches (never the solver's step taking sound): **48f** now, then
**48c**, **48a**, **48d** and **48i**, the ones a cord can move.

## The ideas

- **48a. The chemical clock, steered by light and stirring itself** (M; builds on the BZ
  stage in `src/gpu/wgsl/fluid/reactions.ts`, the Chemical Clock look, the force pass).
  Two real things the Belousov–Zhabotinsky reaction does that the Oregonator stage does not
  yet: (1) with the ruthenium catalyst instead of ferroin, light *inhibits* the reaction (the
  photosensitive BZ of Kuhnert and Steinbock), so a lit patch holds the waves back and a
  spiral's tip can be pushed around by a spot of light; (2) a wave front changes the
  liquid's density and surface tension, so in a thin open layer the waves drive their own
  convection (chemo-hydrodynamic coupling) and the spirals wobble, fold and break into
  scrolls rather than turning like clockwork. On the plate: the performer's hand (or the
  lamp's own pattern, or a projected gobo) paints where the waves may not go, and the
  spirals curl round it; the clock stops looking like a screensaver because the liquid
  answers it. Why it is first: the owner loves the chemical clock, and nothing else in
  VJ software is a living chemistry you can steer. The model: one inhibition term in the
  Oregonator's activator equation scaled by the local light (Φ), and the BZ state's
  density and σ fed to the existing buoyancy and Marangoni forces. Check: a lit disc holds
  a wave out (the front's speed inside the disc under a tenth of outside), and with the
  coupling on the front's shape bends where the flow does.

- ~~**48b. Every oil drop a lens: caustic rims and focused light on the wall**~~ **Shipped** as 31s-2 (2026-11-28, `npm run caustics`: a lens focuses at Rc/dn, a flat layer throws nothing) (M; builds on
  **47j** caustics, **47z-4** each drop a lens, **18e**'s optical path, **18c-4** lens or
  film by the spreading coefficient). In a real overhead-projector show the brightest thing
  on the wall is light the oil *focused*: every drop's meniscus is a lens, so a drop throws a
  bright rim or a bright point and a dark collar, and a field of drops throws a network of
  caustics that crawls as they move. The derive pass already has the optical path; the
  missing step is to trace the projector's rays through its slope to the wall and pile the
  light where they land, in linear light, so the bright lines come from the liquid's shape
  and nothing is painted. Why it looks great: it is the single biggest difference between
  a real projected show and a picture of coloured liquid, and it makes every drop sparkle
  at the size of the wall. Check: a drop of known curvature focuses at the distance a thin
  lens of that curvature does, and a flat layer throws no caustic at all.

- **48d. Lift the glass: air fingers branch into ferns** (M–L; after **38r-16** the pinch
  and the air edge; builds on the thin gap, 18a). The liquid light shows' oldest trick: two
  glasses pressed together with oil between, then lifted, and air invades the thinning
  liquid as branching, tip-splitting fingers (Saffman–Taylor in a lifted Hele-Shaw cell),
  leaving tree and fern shapes. The plate is already a Hele-Shaw gap with its own gap
  height; a lift is the gap growing in time, the pressure dropping in the middle and the air
  coming in from the rim along the instability. A hand (Press, held and pulled) or a cord
  would drive the lift. Why it looks great: fractal branching is something every person
  recognises from frost and lightning, it is unmistakably physical, and it is the move
  operators make by hand on real shows. Check: the fingers' width scales with the gap and
  the lift speed as the Saffman–Taylor wavelength does (narrower when lifted faster), and a
  slow lift gives fewer, fatter fingers.

- **48e. Oil-slick rainbows from a real spreading film** (M–L; builds on the soap film's
  thickness solver in §32, `filmTable.ts`'s Airy sum, the Thin Film setting). A drop of oil
  on water spreads into a film a few hundred nanometres thick, and interference paints it
  in Newton's series, thickest in the middle, the bands moving as it spreads and thins.
  Today Thin Film's colour comes from a noise (one of 38u-9's dormant drawn dials). Carry a
  film thickness per oil body, spread it by its spreading coefficient and thin it by
  gravity and evaporation, and read its colour from the table at the angle the lamp makes.
  Why it looks great: rainbow slicks round every oil body, the bands rippling with the
  flow, are what people remember from a puddle in the street, and they would replace a
  drawn dial with physics. Check: the band order from the middle out is Newton's series,
  and a film that has spread twice as wide shows bands of the colours of half the
  thickness.

- **48g. Thermochromic liquid-crystal dye that shows the heat** (M; builds on the heat field
  of **18f**, **18f-2** Bénard–Marangoni cells). Cholesteric liquid crystals reflect a
  colour set by their pitch, and the pitch changes with temperature: red, gold, green, blue
  across a few degrees. A bottle of it on the plate turns the lamp's heat and the convection
  it drives into a moving rainbow, cool edges red and the plumes blue. Why it looks great: a
  colour that moves on its own, slowly, in the calm parts of a set, and it is a real product
  painters and science shows use. Check: the reflected hue follows a measured
  colour–temperature table, and an unheated plate stays one colour.

- **48h. The cells the heat makes** (M; this is **18f-2**, raised). A heated thin layer
  breaks into hexagonal Bénard–Marangoni cells, the dye swept to their walls: the honeycomb
  real shows got from their lamps' heat. 18f-2 is written; this idea asks for it to be on
  the list because it is one of the most recognisable patterns of the genre, and the lamp
  already heats the plate.

- **48i. Ferrofluid stripes that turn with the field** (S–M; builds on the labyrinth, 38d,
  and the magnet's field, 9v). In a field laid along the plate rather than through it, a
  ferrofluid labyrinth straightens into parallel stripes along the field, and turning the
  field turns the stripes. A knob on the desk (and a cord) that rotates an in-plane field
  would make the labyrinth the performer's instrument. Check: the stripes' mean direction
  follows the field's within 15° after the turn settles, and a field through the plate
  keeps the labyrinth isotropic.

- **48j. Colour from stress in cellophane art** (S–M; after **31p-1** and **31p-3**
  polarised light). Layers of stretched cellophane or tape between crossed polarisers make
  the Michel-Lévy colours, set by each layer's retardance, and stacked layers make stained
  glass. A slide of such layers on the stage (an art pack like the moiré sheets, §45), drawn
  by the same Jones calculus as 31p, with the liquid's own flow birefringence on top, and the
  analyser turned by a knob. Check: one layer's colour at a known retardance matches the
  Michel-Lévy chart, and turning the analyser 90° gives the complementary colour.

- **48k. Ink drops that roll into vortex rings and split** (M; builds on the tank, **47n**,
  and **47k** threads that bead). A drop of ink falling into still water rolls up into a
  vortex ring, which slows, goes unstable and breaks into a crown of smaller rings, each of
  which does the same: the most famous macro shot of liquid. The tank's solver is a 2D
  slice; the ring is axisymmetric, so an axisymmetric solve of the same equations is the
  honest form. Check: the ring's speed falls with time as a viscous ring's does, and it
  splits into a number of daughter rings set by its Reynolds number.

- **48l. Salt fingers in the tank** (M; builds on **47n**). Warm salty water over cool fresh
  water is stable by density but not by diffusion, because heat diffuses faster than salt,
  so thin fingers sink and rise in a regular comb (double-diffusive convection). In the
  side view, a pour of warm dyed brine grows a curtain of fingers on its own. Check: the
  fingers' width scales with the quarter power of the diffusivities against the gradient as
  the theory says.

- **48m. Frost: crystals that grow as the solvent dries** (L). An evaporating salt or sugar
  solution grows dendrites from its edge: branching, six-fold or four-fold by the crystal,
  slower in the calm. A phase-field growth model fed by the solvent the plate already loses
  at its rim (18g-3's evaporation) would grow ferns of crystal across a corner of the plate
  over a slow song. Why it looks great: slow growth suits a quiet section and every person
  knows frost on a window. Check: tip speed and branch spacing follow the model's
  undercooling, and the symmetry is the one chosen.

- **48n. The Tyndall colours of a milky liquid** (S; builds on **18j** milk's scattering).
  Fine particles scatter blue more than red (Rayleigh), so a faintly milky liquid looks blue
  from the side and casts an orange light through it: an opal glass. Make 18j's scattering
  depend on wavelength by the particle size, so a thin milky veil turns the wall amber and
  its edges blue. Check: the transmitted colour's ratio of red to blue follows λ⁻⁴ for
  particles much smaller than the light, and goes grey for large ones.

- **48o. Kelvin–Helmholtz billows where two layers slide** (S to look, M to build). When
  the plate spins or the top glass is pushed, two liquids sliding over each other roll their
  interface into cat's-eye billows. First check whether the solver already makes them at
  the grid it runs (a spun two-layer interface, `npm run spin`'s setup); if it does not, the
  missing piece is the shear layer's resolution, which is a solver item, not a drawing one.

- **48p. Dichroic glass on the gel wheel** (S; builds on the mixer's gel wheel, §11). A
  dichroic filter is a stack of thin films whose colour shifts with the angle the light
  meets it, cyan to magenta to gold. A dichroic gel that the performer tilts by a knob would
  change the whole lamp's colour the way real dichroic slides do, and the colour would come
  from the same interference table as the soap film. Check: the passband shifts to shorter
  wavelengths as the tilt grows, by the thin-film law.

- **48q. The liquid looks move at a real show's pace** (M; found 2026-11-12, not an item
  until now). The study that filmed every look against the owner's references and real
  shows (`/mnt/project-files/looks-vs-references-2026-11-12/`, page
  <https://claude.ai/artifact/AGacG985eJtgmijoJ7geUh>) found 25 of 33 liquid looks slower
  than the real shows, and a closer view does not fix it: Classic at three times the zoom
  turns over in 7–10 s against a real show's 1.5–2.4 s. That is the physics' forcing, not
  the camera. The fix is the liquid worked harder by the things that work a real dish (the
  operator's tilts and presses, heat, the pour's momentum) on the looks that should be
  lively, measured by `npm run watch`'s turnover and lifetime against the reference
  library, never by speeding the clock (38u-6 is the clock's own item).

  **First part shipped** (#944, `npm run pace`): four lively looks (Oil and Water, Home
  Movie, Red Cabbage, Crowd Plate) run in a thin water-and-glycerine (4–8 cSt, Thickness
  0.2–0.3) instead of light oil (22 cSt), with a firmer Plate Rock, Beat Squeeze and pours
  (`src/presetsPace.ts`). In the thin gap a body force moves the liquid at h²Δρg sinθ/12μ
  and a push coasts for h²/12ν, so the thinner liquid is the real lever: the harder hand
  alone at light oil gave a 1.07x median. Filmed on the Mac after the flower fix (#949),
  one clean run of 60 s takes, turnover went 5.8→2.8, 8.6→4.1, 5.7→3.4 and 4.3→3.5 s
  (median 1.87x), each keeping 90% of its colourfulness and half its dark. Still slower
  than a real show's 1.5–2.4 s; the rest is below.

- **48q-1. The viscosity mode is dead on the thin gap** (S; found 2026-11-22 in 48q). With
  the thin gap on (every look), the plate's viscosity comes from Thickness alone
  (`thicknessViscosity`), so a look's `viscosity: 'thin'` (Galaxy's, the fixture's) does
  nothing. Either the mode feeds the gap's liquid or it goes from the looks and the desk.
  Check: a look's viscosity mode changes its filmed turnover, or no look carries one.
  - *Audit on `origin/main` (`da7866dd`, checked against `525d2b2e`, 2026-12-12; no source or check code changed):*
    - *Current state:* `48q-1` has not shipped. Of `48` `PRESETS`, `13` carry `viscosity: 'thin'` (`11` without `gapThickness`, so they drag at the `0.45` default `22.39 mm²/s`, while `night-sea` sets `0` and `soapy-mess` sets `0.3953`), `34` carry `'thick'` (`4` paced looks set `gapThickness: 0.2–0.3` / `4.0–7.9 cSt`), and `1` (`mushy-mushy`) omits it. Meanwhile `viscosity` is still read by `BubbleField.prototype.liquid` (`src/lib/bubbles.ts`, `WATER_AIR` `72 mN/m` vs `OIL_AIR` `30 mN/m`), dish bed friction (`src/components/LiquidVisualizer.tsx`, `src/gpu/opening.ts`), `FluidSimulation.deriveStep` (`p.nu`), `ChemistrySections.tsx` (`ViscosityDrip`, `src/lib/dripPace.ts`), and `thinGap === 0` fallbacks (`layerSpinDrag`, `filmDrain`, `beadStep`).
    - *Blockers before implementation:* (1) **Owner decision needed** between wiring `viscosity` into the thin gap (which shifts `11` `'thin'` looks away from `22.39 mm²/s`, where `48q-2` saw `1 cSt` turn looks to mud and `48q-3` saw Galaxy not speed up) vs. removing `viscosity` from looks and Settings → Chemistry → Physics (`35e`'s `ViscosityDrip`); (2) **Cross-domain exports** across `src/types.ts`, `src/lib/` (`turntable.ts`, `bubbles.ts`, `dripPace.ts`), `src/sim/`, `src/gpu/` (`opening.ts`, `filmDrain.ts`), and `src/components/`; (3) **Check ownership:** `scripts/turntable.mjs` explicitly asserts `spinNu === thicknessViscosity(gapThickness)` on a thin gap (and tests `WORD[o.viscosity]` as a failing control), `scripts/panel.mjs`, `scripts/sanitize.mjs`, `scripts/pace.mjs`, and `scripts/bubblephysics.mjs` assert the current `viscosity` field/UI/carrier behaviour, and no Claude Code brief or red check for `48q-1` exists on `main`.
  - 2026-12-25, #2332: step 53-14 (real pace and real form size) opens with this item, and it waits   on the owner's choice between wiring the viscosity mode into the thin gap and taking it   off the looks, now a needs file (`docs/plan/needs/48q-1-viscosity-mode-owner.md`, which   states both sides). The rest of 53-14 was not started behind it.
  - 2026-12-25, #2210: step 53-14 (real pace and real form size) opens with this item, and it waits   on the owner's choice between wiring the viscosity mode into the thin gap and taking it   off the looks, now a needs file (`docs/plan/needs/48q-1-viscosity-mode-owner.md`, which   states both sides). The rest of 53-14 was not started behind it.
- **48q-2. Water stirs to mud: real, or the grid?** (M; found 2026-11-22 in 48q). At 1 cSt
  (Thickness 0) the paced looks turned over fast (Red Cabbage 1.8x, Oil and Water 3.4x) and stirred their colours
  into one: Red Cabbage's colourfulness 83→51, Home Movie a flat yellow plate. Real water does
  stir dyes together, but a real dish of water keeps sharp filaments far longer than the
  plate's semi-Lagrangian advection, whose numerical diffusion grows with the speed. Measure
  a filament's width against time at 1 cSt on two grids: if it thins with the grid it is
  numerics (sharper advection, 32c), if not it is the stirring and the looks stay thicker.
  - *Measured on `origin/main` (`da7866dd`, Metal GPU, 2026-12-12; no source or check code changed):*
    - *Baseline:* `npm run smear` `23/23` (`leveque 256²/512²/768²` lostContrast `2.28% / 1.30% / 0.95%`, edge `2.408 / 2.814 / 3.071 cells`; `zalesak` `11.11% / 5.97% / 4.28%`, edge `3.162 / 3.288 / 3.585 cells`; third-order PPM from `53-11` #1411 is already live on `bodyAdvectSub`).
    - *Isolated 1 cSt filament under fast swirl (`gapThickness=0`, `diff=0`, `t=0→3s`, `maxN=3/5`):* edge width (`Band(0.1..0.9)/perim`) thins ~2× from `256²` to `512²` across every scheme (`minmod`: `0.03377→0.02086 uv`, peak `0.510→0.720`; `mc`: `0.02497→0.01347 uv`, peak `0.730→0.890`; `ppm` on `main`: `0.01920→0.01003 uv`, peak `0.832→0.907`; `superbee`: `0.01957→0.00968 uv`, peak `0.842→0.982`). `53-11` PPM already halved 2026-11-22's `minmod` edge smear, matching `superbee`.
    - *Two-colour 1 cSt stirring (`Rock 0.75 + Beat Squeeze 0.5 + Turb 0.45`, `diff=0`, `t=0→16/24s`):* while interface scale `wTanh` thins with the grid (`t=8s`: `0.02184 / 0.01401 / 0.00956 uv` on `256² / 512² / 768²`; `t=24s` PPM: `0.05512→0.02946 uv`), chaotic folding at `1 cSt` drives filament spacing to the grid cutoff within `6–8 s`, so colour contrast (`std(R/(R+B))/0.5`, `89.2%` at `t=0`) still collapses alike across all grids and schemes (`t=16s`: `60.0%` at `256²`, `59.1%` at `512²`, `62.6%` at `768²`; `t=24s`: `minmod 52.2%/51.7%`, `mc 52.3%/56.1%`, `ppm 55.0%/54.8%`, `superbee 52.8%/56.6%`), and `768²` saturates `CARRY_SUBSTEPS=33` (`cap=135`, `clamp=99`). At `5.6 cSt` (`0.25`) and `7.9 cSt` (`0.30`), contrast holds at `87.3%–88.2%` at `t=16s` (`maxN=5–9`, `cap=0`).
    - *Open:* **stirring beats Eulerian grid sharpening** — even with `53-11` PPM (or Superbee) up to `768²`, `1 cSt` stirs to mud in `< 24 s`, so paced looks stay thicker (`4–8 cSt` in `src/presetsPace.ts`, `LIQUID_MIN_CST = 2` in `scripts/pace.mjs`); check owed (`1 cSt` contrast/width comparison against `5.6 cSt` on `256²`/`512²`) and owner/Claude decision to close `48q-2` (or pursue a sub-grid Lagrangian filament representation beyond grid advection).
- **48q-3. The calm looks and the rest still to pace** (M; found 2026-11-22 in 48q). Galaxy
  and Milk Marble did not turn over faster at light oil with a harder hand, at water, or at
  4–8 cSt (Galaxy 7.7 s before, 8.0, 9.3, 8.0 after; Milk Marble 6.4, then 7.2, 6.4, 7.6):
  what thins and stirs them grows their forms as fast as it speeds them. Their pace may come
  from heat or from more, smaller pours rather than the liquid. Classic waits for #923; the
  other slow looks in the 2026-11-12 study are not yet in `PACE`. Check: `npm run pace`
  with `--film`, the same bars.
  - *Audit on `origin/main` (`a3b91b60`, 2026-12-12; no source or check code changed):*
    - *Current state:* `48q-3` has not shipped. `PACE` (`src/presetsPace.ts:105-110`) still holds only the `4` looks from `#944` (`crowd-plate`, `red-cabbage`, `oil-and-water`, `home-movie`), and `src/presetsPace.ts:67-89` still excludes `galaxy`, `milk-marble`, `comet`, `aurora-borealis`, `jellyfish-bloom`, `solar-flare`, `classic`, and `splodascope`. `galaxy` (`src/presets.ts:176-238`) keeps `buoyancy: 0.25`, `heatDecay: 0.998`, `automateRate: 0.11`, `viscosity: 'thin'`, unset `gapThickness` (`0.45` / `22.39 cSt`), and `kickHit -> buoyancy` (`depth: 0.1`); `milk-marble` (`src/presets.ts:1341-1410`) keeps `buoyancy: 0.05`, `heatDecay: 0.995`, `automateRate: 0.14`, `plateRock: 0.1`, `beatSqueeze: 0.0`, `viscosity: 'thick'`, unset `gapThickness` (`0.45` / `22.39 cSt`), `kickHit -> areaPour` / `snareHit -> areaStir`, `RESTS_ON_LIGHT` (`src/presetsLight.ts:73`), and child `moire-garden` (`src/presetsMoire.ts:88`). In `53-6`'s `2026-12-06` `60 s` Metal baseline (`docs/plan/53-speed-then-visuals.md:235-278`), `28/41` house looks had `turnover > 2.43 s` (`23/41 > 3.0 s`), including `galaxy` (`11.37 s`) and `milk-marble` (`44.12 s`).
    - *Blockers before implementation:* (1) **Check ownership & no red check on `main`:** `npm run pace` passes (`17/17`, `4 looks`) and `scripts/pace.mjs` hardcodes `KEYS = ['plateRock', 'beatSqueeze', 'automateRate', 'gapThickness']` (`:60`), `WAS` (`:76-82`), and `BEFORE` / `BEFORE_COLOUR` / `BEFORE_DARK` (`:93-118`) to the `5` looks from `#944` — adding any look to `PACE` fails check 3 (`quieter`, `:138`) and check 7 (`--film`), while check 4b (`notItsLiquid`, `:186-198`, control 6h `:241`) requires `2 cSt <= cst < 22.39 cSt` (`gapThickness < 0.45`), blocking heat or pour-only tuning ("rather than the liquid") until Claude Code updates `scripts/pace.mjs` (Step 14 in `docs/plan/53-speed-then-visuals-2.md:10` also lists `Needs: 1, 2, 6`, with `48q-1` and `48q-2` still open); (2) **Owner decisions needed:** deciding which slow looks in `53-6` / the `2026-11-12` study belong in `PACE` vs stay calm/slow by design (`milk-marble`'s dead-still-between-drops contrast at `src/presets.ts:1348-1352`, `chemical-garden` `90.09 s`, `foam-cells`/`foam-light` `19.00`/`7.46 s` with pours off per `47z-9`, `louche` `18.86 s`, `velvet-underground` `14.23 s`, `saffron-lace` `11.18 s`, `night-sea` `9.12 s`, `turing-print` `9.04 s`, `lava-lamp` `6.58 s`, `magnet-garden` `5.50 s`, `chemical-clock` `4.98 s`, `poster-1969` `4.41 s`, `microscopic-chaos` `4.39 s`, `roy` `3.67 s`, `jellyfish-bloom` `3.09 s`, `cell-bloom` `3.07 s`), and whether `PaceKey` (`src/presetsPace.ts:102`) expands beyond `KEYS` to carry heat (`buoyancy`, `heatDecay`) or pour size/rate (vs `src/lib/musicCords.ts` / `src/presetsBeat.ts`); (3) **Real-GPU filming & owner's eyes:** verifying `48q-3` requires `60 s` Mac GPU films (`npm run film` + `npm run pace -- --film <dir>`, disallowed here under `MEASURE WITH NUMBERS, NO FILMS`) and the owner's eyes to confirm faster turnover preserves Galaxy's dark void and Milk Marble's dead-still contrast.
- **48q-4. Comet's pace is its stream** (S; found 2026-11-22 in 48q). Comet is a torrent
  that carries its ink off the plate, so a thinner liquid only empties it sooner: filmed at
  5.6, 11 and 16 cSt its colourfulness fell from 33 to 3, 16 and 24 while it turned over
  little faster (4.55 s, then 4.0 at 16 cSt). Its pace should come from `cometSpeed` and
  the pours that feed it, held to the same film's colour bar. **Tried 2026-12-09 (#1392,
  branch `antigravity/feed-48q-4-comet-pace`, closed 12-10 by the owed-PR pass):** scaling
  only the music pours' volume and size (`layCometPace`: bloom 1.75/0.145 with 6 drops,
  stream 0.85, swell 0.90, pulse 0.45) held the lab's dye drift (60→600 steps, red +11.8%
  → +6.1%) but on its own 30 s film Comet turned over *slower* (11.5 → 12.5 s) and duller
  (colourfulness 86 → 72; 103 → 79 in the first five seconds), so it failed this item's
  colour bar and its pace. Don't retry pour size alone: the next try moves `cometSpeed`
  and the pour rate together and is held to turnover under 11.5 s at colourfulness ≥ 86.
- **48q-5. Splodascope's pace** (S; found 2026-11-23 in 48q). Paced like the others (rock
  0.65, squeeze 0.4, pours 0.16, Thickness 0.3) it turned over 1.30x as fast on the film
  before the plate's slope fix (#949), but after it, two takes a setting on the same code,
  its old settings turned over in 3.74 s at colourfulness 134 and the paced ones in 4.36 s
  at 83 (4.50 s and 89 at Thickness 0.4): slower and muddier, its crowd of oil drops (Film
  Hold) broken up by the harder hand. So it stays as it was. Its pace may come from the
  drops' own motion (more drops, a gentler tilt that lets them slide) rather than a harder
  push. Check: `npm run pace -- --film` with it back in `PACE`, the same bars.
  - 2026-12-19, #1782: not taken (above).
  - 2026-12-19, #1792: not taken (above).
  - 2026-12-19, #1822: not taken (above).
  - 2026-12-19, #1937: not taken (above).
  - 2026-12-19, #2006: not taken (above).
  - 2026-12-19, #2097: not taken (above).
  - 2026-12-19, #2332: not taken (above).
  - 2026-12-25, #2332: 2026-12-25: not taken; it needs films on a Mac (settings tried by eye and by   `npm run pace -- --film`), which a cloud session cannot make.   `docs/plan/needs/48q-5-splodascope-pace-mac.md`.
  - 2026-12-19, #2035: not taken (above).
  - 2026-12-25, #2197: 2026-12-25: not taken; it needs films on a Mac (settings tried by eye and by   `npm run pace -- --film`), which a cloud session cannot make.   `docs/plan/needs/48q-5-splodascope-pace-mac.md`.

- ~~**48r**~~ **Shipped (#1145); its owed check is 48f-13 (§30).** **Timbre and harmony as cord sources** (S–M; asked 2026-11-21 with the owner's pick:
  "what music aspects can we send through cords? ... like melody, timbre?"). *Built 2026-11-28
  (`antigravity/pq-cords`): `lib/harmony.ts` (`HarmonyEar`, `timbreFromHz`, `chordChromaFromDb`,
  `majorMinorOf`), `HIT_FEATURES` (`timbre`, `harmony`, `majorMinor` in `lib/hitSource.ts`),
  and Follow/Gate + Gain on level `hits` cords in `lib/sceneMap.ts` and `PatchesSection.tsx`.
  Open: check owed (sine-to-sawtooth sweep at one pitch lifts `timbre` while `pitch` holds
  steady; chord change moves `harmony` while a held chord stays near 0, and `majorMinor`
  separates major from minor triads).* A cord today
  reads the level, the kick, bass, snare and hats, the pitched part (`note`) and the
  sustained part in three registers (`tonalLow`, `tonalMid`, `tonalHigh`), eight EQ bands,
  hits as events, the lead's pitch (`pitch`, the melody's height) and which of the twelve
  notes it is on (`noteClass`), the beat and the bar, the song's build, drop and breakdown,
  and MIDI notes. The ear already works out two more that no cord can take: the sound's
  brightness (`brightness` and `timbre` in `audioFeatures.ts`, the spectral centroid: a
  bright synth or a cymbal against a warm pad) and its harmony (`chroma`, the twelve notes
  sounding, which only the song follower reads). Offer both as sources: timbre as a level,
  and harmony as how much the chord changes (the distance between this and the last
  second's chroma) and whether it is major or minor. For the music-driven ideas these are
  the natural drives: brightness to 48f's drive frequency (a brighter sound, a finer
  pattern), a chord change to 48a's light. Check: a sweep from a sine to a sawtooth at one
  pitch raises the timbre source and leaves `pitch` alone; a chord change moves the harmony
  source and a held chord does not.

## Second pass: the real phenomena still missing (2026-11-27)

*Asked 2026-11-27: "Are there any liquid physics we're missing that could make things even
more realistic and visually awesome?" Research only, nothing built. Checked against §18, §20,
§31, §32, §38 (all passes), §47, the ideas above and the solver's own kernels, so each line
below is something no item already holds. The owner's priorities that day weigh the ranking:
beautiful pictures with as little jitter as possible, and clean code, so GPU cost counts and a
phenomenon that grows smoothly from a field beats one that needs random nucleation or
sub-cell droplets. Ranked by what a person watching the wall would see against what it costs.*

| Rank | Item | On the wall | GPU cost | Build |
|---|---|---|---|---|
| 1 | 48s ouzo clouding (shipped #1007: the Ouzo bottle and the look Louche; check 48s-1, the retune 48s-6, the middle 48s-7 and its swells back 48s-8 shipped) | a clear pour blooms into opal clouds where it mixes | low: one carry and two per-cell passes, only with Ouzo on the plate | built and checked (`npm run ouzo`) |
| 2 | 48t chemical gardens (built: Water Glass and Metal Salt, the Water Glass setting, the look Chemical Garden) | a pour grows its own coloured walls, spirals and coral | medium: one carry and one reaction pass, only with a garden on the plate | built and checked (`npm run garden`); 48t-2..48t-4 owed |
| 3 | 48u shear-thinning gum | fingers turn from tulips into sharp cracks and lightning | low–medium: a viscosity per cell | Claude |
| 4 | 48v electric field on the oil | a voltage pulls drops into needles that spray fine jets | medium: one potential solve, reuses the magnet's stress | Claude |
| 5 | 48w Marangoni bursting | an alcohol drop explodes into a firework of droplets | medium, short bursts | Claude |
| 6 | 48x dancing droplets | food-colour drops on dry glass chase and flee each other | low: one coarse vapour field | Claude |
| 7 | ~~48y thermocapillary drift~~ | drops creep slowly into the lamp's hot spot | low: a term in a force pass | **shipped** (`antigravity/pq-heat`); check owed |
| 8 | 48z partial coalescence | a drop merges in steps, shrinking by half each time (closeup) | medium, closeup only | Claude |

Looked at and left out, so a later pass does not raise them again: von Kármán vortex streets
(the gap's Reynolds number is far below shedding, so a street there would be a fake);
Rayleigh–Taylor fingers on a tilted plate (the Boussinesq density force in `forces.ts` already
makes them when the dish tilts); dispersion of the oil's index (§31, per band in 18e's
shadowgraph); the Cheerios effect (needs a free surface the sandwiched gap does not have; the
bubbles' crowding is 38g); the coffee ring (in §18 with evaporation as solvent loss); Bénard
cells (18f-2, 48h); salt fingers (48l); Kelvin–Helmholtz (48o).

- **48s-2. Alcohol poured before any Ouzo is not remembered** (S; a shortcut 48s took for
  cost). The `solvent` field starts at the first pour that brings anise oil, so a plate that
  only ever sees Alcohol carries nothing new; ethanol poured before that first Ouzo is
  therefore not in the field, and an Ouzo poured into a pool of Alcohol clouds as though the
  pool were water. Real: the alcohol there would hold the oil. Either start the field at any
  ethanol pour (one more carry a step while Alcohol is on the plate; measure its cost on the
  Mac first), or lay the field from the species at its start when Alcohol is the only poured
  liquid so far.
- **48s-3. The ouzo's droplets ripen** (S–M; with **48n**). The droplets are taken at the one
  micron they form at; real ones grow to three over hours by Ostwald ripening, faster in
  less alcohol (Sitnikova and others 2005), and μs′ per unit of oil falls from 209 to 108
  per mm as they do, with the blue-to-red ratio going from 1.20 to 1.09. Carry the droplets'
  number beside their volume (the field's first channel is free for it) so the mean size is
  volume over number, and give 48n's Tyndall colours the size.
- **48s-4. The ouzo's front is as thin as the plate's mixing** (M; waits on **48w** and
  **18d-5**). On the thin gap a pour pushes the liquid before it aside more than it mixes
  with it, so the cloud is a ring a few cells wide at the pour's edge and wherever water is
  poured back in. In a real dish alcohol meeting water spreads and stirs itself (its lower
  surface tension pulls it out over the water, and it is lighter), which is what makes a
  louche billow. When the plate has that flow the cloud will follow it with no change here.
- **48s-5. A bottle's ethanol and anise oil as Liquid Designer dials** (S). The two numbers
  are a bottle's behaviour (`ethanol`, `anise` in `LiquidBehaviour`) and the Designer does
  not show them yet: with them a performer could make a stronger or weaker louche (past
  real: more oil than alcohol can hold is already cloudy in the bottle). The look this item
  also asked for shipped with 48s after all, as **Louche** (`src/presetsOuzo.ts`): the pull
  request's `npm run plate` was red on "every liquid with physics in it is used by some
  preset — ouzo", and the check is right that a bottle no look pours is never seen on Go.
  A new look, not a new bottle in an old look's dish, so every look that was there is as it
  was. Its dish is water, Ouzo and Alcohol by thirds; in the lab on its own settings a bloom
  reads 228 of 255 on a ground of 0, 208 after one drop of Alcohol and 0 after two. How it
  looks over a show is the owner's (docs/judging.md 150, step 6; judging skipped 2026-11-29, 54h-2).
- **48s-9. Kick Bloom on the other dark looks** (S). The same bloom (eight dye drops a kick,
  two a second) on any look whose dish is mostly dark lifts the plate's median motion over the
  Press's passages, so its swells read under the 1.8 bar (48s-8 measured it on Louche only).
  Film the dark looks (Night Sea, Foam Cells and any other under 30% dye) at their Kick Bloom
  and at 0.3 and read swells, calm and near black before changing any. *Check:* the film's
  swells a minute and calm, per look, before and after.
- **48s-10. The kick's platePressure cord moves nothing a film can see** (S). Louche's
  `kickHit → platePressure` (depth 0.3) pulled out changed neither swells (1 → 1 a minute) nor
  the beat flicker (0.61 → 0.60): the press a film sees is the bass Press cord. Find what
  platePressure still does on the GPU plate (it scales a squeeze that is only there under a
  finger, passes.ts squeezeGain, and the CPU plate's clock) and either make the kick's press a
  real squeeze of the gap or take the cord off the looks that carry it. *Check:* a lab or film
  number that moves with the cord in and not with it out.
- **48t. Chemical gardens in the gap** (M–L; builds on the Liesegang precipitate,
  `LIES_GRID`, and the pours). A metal salt pushed into silicate between two glasses grows a
  membrane of precipitate at the front, and the front's speed against its reaction sets the
  shape: spirals, flowers, worms and filaments (Haudin, Cartwright, Brau and De Wit 2014,
  confined chemical gardens). The precipitate becomes solid: the cell's permeability falls to
  zero and the liquid flows around what it grew, so the picture builds coral the flow then
  works around. Slow and continuous, so no jitter. *Check:* the same pour at two injection
  rates gives the paper's two regimes (spirals at low, filaments at high), no liquid crosses a
  grown wall, and the reactants are conserved.
  **Built (2026-11-29).** Two bottles, Water Glass (sodium silicate) and Metal Salt, and a
  Water Glass setting (Reactions) that fills the dish's own water with the silicate; the
  look Chemical Garden (water glass's 15 cSt, drops of four salts, one in six Water Glass).
  The solver carries metal, silicate and precipitate in one field (`garden`), reacts them
  one for one once a step (`gardenReact`), and hands the thin solve and the plate the
  sealed column's drag (×1000), index (+0.04) and scattering (1/mm) on the species'
  channels (`gardenView`), so no read was added to either. What the lab measured on the
  way: a precipitate kept still grew a round filled disc under a held pour, so the
  precipitate is carried as the gel it is, and the same pour then grows an eight-petalled
  flower whose walls finger inward (inner edge ±26% round the pour against a round ring's
  3%); a pour laid on top of the dish's silicate grew discs, so a drop lays its salt in
  place of what the column held; and four salts dropped at once grew rounded squares (a
  thousandfold drag jump on a square grid favours its axes), so each cell needs its own
  share of precipitate to seal, ±60% (`GARDEN_GRAIN`, a membrane's weak places, fixed per
  cell), and the same drops grow ragged stars whose walls branch inward. *Check:* `npm run garden` (metal + precipitate and
  silicate + precipitate kept to 2e-8 through two seconds of reaction, none where the two
  did not meet, the plate's view cell for cell, sealed walls moving at 0.16 of the salt's
  speed, the fingered ring, the garden across a regrid; controls: 2% extra precipitate,
  twice the silicate, no drag, no hand-over, and a round ring, an offset ring and a disc).
  The garden comes across the governor's moves and Undo as the ouzo's solvent does. The paper's two
  regimes by injection rate wait on 48t-2.
- **48t-2. The membrane breaks and heals: spirals and flowers** (M). A real membrane
  ruptures where the pressure behind it passes its strength, and fresh precipitate heals
  the break at once; that stick-slip is what curls Haudin's fronts into spirals. Here a
  wall only thickens and is pushed. A strength per column (the pressure jump across a
  sealed cell against a threshold) that drops the seal for a step would give it. *Check:*
  the paper's two regimes by injection rate.
  **Built (2026-11-29, with 48t-5).** A sealed column tears where the pressure across it
  passes GARDEN_TEAR_PA (100 Pa): the pressure is the thin solve's own, its Darcy flow
  through the column times the column's drag (12μ·drag·|u|·Δx/h²), so no field was added;
  a torn membrane's precipitate moves to the garden's r channel (carried on, no wall), the
  salt breaks through, and a new membrane forms on the silicate beyond that same step.
  Only on the front (a column with silicate beside it), against a strength with a flaw
  drawn fresh each step (the front's membrane is new each time it forms). In the lab
  (128², the look's pump, 20 s) the round eight-lobed flower breaks out into ragged
  branching arms, over a third of its precipitate torn on the way (62 of 168). *Check:*
  `npm run garden` 12 and 12b (the pump breaks out past 1.35 of its sealed disc's radius;
  nothing torn, it does not). Still owed: the paper's two regimes by injection rate, and
  48t-6. The strength is set by the pattern, not measured.
- **48t-6. The torn branches follow the grid's axes** (M). A torn column opens a canal one
  cell wide, and on the thin solve's five-point Darcy stencil the jet through it runs
  straight along the axis it entered by, so the salt's canals inside a broken-out garden
  are straight lines and right angles (fixed flaws, flaws fresh each step and tearing
  only on the front each left them). Tearing by each face's own pressure drop, or a
  jet that spreads over its neighbours as a real one does, would take the lattice out.
- **48t-7. A long show fills the dish** (S). The pump's sunflower has 13 needles (about six
  minutes) before it comes round to the middle again, and nothing but the open rim takes a
  garden away. Film an hour on the Mac; if the dish is full, grow the next round only
  where silicate is left, or let the reverse runs clear an old garden.
- **48t-8. The plate breaks after a minute or two of the pump** (M). **Fixed (2026-11-29, with 48t-5).**
  Filmed on the Mac (2026-11-29, build 8e02678, seed 1, the band simulated, no hands): the
  gardens grow and break out into arms (black 75% at 5 s, 16% at 150 s; coloured about 20%
  throughout, where main with Evolve on stays 90 to 99% black), but with the tear off (B) the
  plate turned flat grey in one sample at 80.5 s and stayed so, and a 600 s take (C) flipped
  to a near-white negative at 159 s, then jumps of 8 to 26% of the frame at once until the
  end, the broken frames showing dot lattices and square dark blocks on the grid. No console
  error and no lost device. Not the tear (B has none); main without the pump did not break in
  150 s. First suspects: the pump's volume, 0.25 mL/s into an 80 mL dish, 14 mL by 80 s, and
  what the thin gap's pressure or cover does with it; a NaN in the garden or species field.
  Reproduce in the lab first (a pump at the look's flow for 160 s, every field read for
  NaN and range each 10 s), then fix the cause, and a line in `npm run garden` that pumps
  that long. Films: the owner's Air, ~/chromaglass-films/chemical-garden-pump-2026-11-29/.
  **The cause.** Not a NaN and not the volume: in the lab (the look's pump, 128²) the salt
  piled past what a column holds, 4.7 columns in one column at 10 s, where the same pump into
  a dish with no walls held every column at its height. The thin solve lost liquid in the
  pockets between walls of a thousandfold drag (net flow out of a walled-in open cell −0.22 a
  step, a sink, against −0.002 with no walls). **The fix:** GARDEN_LN_DRAG ln 1000 → ln 400,
  where the solve conserves under the pump (`npm run gardenpump` worst column 1.030 of its
  height; 500 read 1.055, 700 piled 1.88 by 40 s) and the walls are still walls (`npm run
  garden` 4: 0.195 of the salt's speed against the bar 0.2; 500 read 0.211 after #1153). Tried and failed, in the solve: more V-cycles (78 → 23
  piled cells at eight, thirty dispatches each); eight extra fine sweeps (clean in one run,
  3.3 columns in the next); a wall-aware prolongation (2.9 columns). Check: `npm run
  gardenpump` (the pump 30 s, no column past its height, nothing not finite; control: the
  old drag piles). `npm run garden` 8's no-tear half reads 0.254 at 400 (0.238 at 500) against its old 0.2;
  the owner set it at 0.3 (2026-12-05). Line 5's ring is now fitted over only the directions it
  reaches (a circle with a gap read lobed before), and its inner edge must reach 0.3 of the outer,
  not 0.4 (the owner, 2026-12-05): at 400 the walls grow a little thicker inward, 0.37, and the
  filled-disc control reads 0.17. Both bars go back with 48t-9. Not refilmed on the Mac: the owner asked to skip judging and ship
  (2026-11-29).
- **48t-5. The look grows by itself** (S). **Built (2026-11-29), with 48t-8 fixed.** Filmed on the Mac,
  Chemical Garden left alone stayed 96% black for 92 s: Evolve's drops were its only hand,
  and the salt of a small pour never landed (a dome of a whole column √(2QΔt/πh) across,
  under a cell, reached no cell's middle: 0.1 mL/s laid nothing in the lab). `layGarden`
  now lays a dome at least GARDEN_DOME_CELLS wide with a share of the column (0 → 335
  sealed cells at 0.1 mL/s, 51 → 88 of precipitate at 0.25), and the look has a syringe
  pump (`sim/pump.ts`, LOOK_PUMPS): the salt at 0.25 mL/s for 20 s, 8 s rest, needle to
  needle on a sunflower from the middle out, each salt the next working colour, every
  fourth run Water Glass into the last garden's heart (the reverse garden of Haudin,
  Cartwright and De Wit 2015), with Evolve on or off (a fresh page opens with it off, which
  is how the film harness shot the black take). Evolve at 0.12 (was 0.3). *Check:* `npm run garden` 11,
  11b, 13.
- **48t-3. The precipitate's own colour** (S). Cobalt chloride is pink and its silicate
  blue; copper's is a paler teal. The precipitate could carry a tint of its own on the
  plate instead of only the dye the salt was poured with.
- **48t-4. Water Glass live on a growing garden** (S). The setting fills the dish's water
  when the garden starts (the first salt on a fresh or cleared plate); moved afterwards it
  does nothing until a Clear. A live dial would top the silicate up toward its share
  where no wall stands.
- **48u. A shear-thinning gum: fingers that crack** (M; sharpens **37x-10h**, which names the
  gum, and **48d**, the glass lifted). A polymer or clay in the liquid thins where it is
  sheared, so the viscous fingers of a pour or a lift narrow from round tulips into sharp,
  branched cracks, and at strong thinning the pattern looks like fracture (Lemaire, Levitz,
  Daccord and Van Damme 1991; Lindner, Bonn and Meunier 2000). In the gap it is a viscosity
  per cell from the local shear rate (a power law with an index n set by the dial), which the
  Hele-Shaw drag already takes cell by cell. *Check:* the same lift with n = 1 and n = 0.5,
  the finger width falls as the papers measure and the branch count rises; n = 1 is today's
  plate to the bit.
  - *Audit on `origin/main` (`feb42084`, Metal GPU, 2026-12-12; no source or check code changed — blocked on check ownership, cross-domain exports, owner decisions, and real-GPU eyes):*
    - *Status & baseline:* `48u` has not shipped (`37x-10h` was dropped with `37x-10m`, `48d` remains open, and `53-speed-then-visuals-2.md` step 17 schedules `48u` with `Needs: 14`, where `48q-1` and `48q-2` remain open). On `feb42084`, `hsPrep` (`src/gpu/wgsl/thinGap.ts:695-879`) computes shear-independent Newtonian `kdt` and mobility `mo` from `A.a.x`, `phase`, `species`, `mixT`, `film`, and temperature; `npm run gap` passed (`34/34`, `all ok`) and `npm run airedge` passed on Metal GPU (`4/4`, Newtonian `nMax` independent of `μ`: `Thickness 0.6` at `-0.4` `mode 27.8` vs `n_max 30.6`, `-0.15` `mode 16.6` vs `n_max 15.2`, `Thickness 0.9` at `-0.4` `mode 27.6` vs `n_max 30.1`, `0.6 over 0.9` `1.01`).
    - *Check ownership:* `48u` is listed as `Build: Claude` (line 274) and has no Claude Code brief or red check on `main`; `scripts/airedge.mjs` checks Newtonian `nMax` only, while `48u` requires a lift check (`n = 1` bit-identical to today's plate, `n = 0.5` narrower fingers and higher branch count) and `53-17` requires per-look carry pass counts.
    - *Cross-domain exports:* any solver hook requires adding fields to `GpuStepParams` (`src/gpu/solverTypes.ts`) and wiring through `src/sim/fluidSimulation.ts` and `scripts/lab-entry.ts`; exposing a dial further crosses `src/types.ts` (`VisualizerSettings` / `LiquidBehaviour`), `src/lib/` (`deskPins.ts`, `midi.ts`, `sceneMap.ts`, `lookFade.ts`), and `src/components/` (`settings/ChemistrySections.tsx`, desks, `RemoteControl.tsx`, and phone).
    - *Owner decisions & real-GPU eyes:* (1) `48u` names a power law with a dial `n`, `53-17` names Carreau's law lagged a step and damped plus added carry substeps, and `37x-12a` asks for per-poured-liquid shear-thinning (note `speciesSplat` in `src/gpu/wgsl/fluid/splats.ts:202-220` already occupies all four `species` channels: `r` share, `g` `lnNu`, `b` `scatter`, `a` `index`); choosing Carreau vs regularized power law (`μ_0`, `μ_∞`/floor, critical shear rate `λ` against Poiseuille gap shear `|u|/h`, step damping), whether `coverStep` (`src/gpu/fluid/cover.ts:73-78`) also thins during lifts, and dial/bottle/preset scope requires an owner decision; (2) lagged velocity-dependent drag (`k(γ̇)`) stability, crack morphology, and added carry-substep frame cost require real-GPU eyes (`docs/judging.md`).
  - 2026-12-25, #2332: the row's source. The pearls-on-a-thread half ("threads that bead like pearls later") is not started; it needs an elastic stress, not a viscosity.
  - 2026-12-25, #2219: the row's source. The pearls-on-a-thread half ("threads that bead like pearls later") is not started; it needs an elastic stress, not a viscosity.
- **48v. An electric field on the oil** (M; builds on the ferrofluid's magnetic stress,
  **38d**, **38k**). Electrodes at the dish's rim and a voltage: a leaky dielectric drop
  stretches along the field (or flattens across it, by the ratio of its charge-relaxation
  time to the oil's), and past a threshold tip-streams fine jets from its ends; under DC some
  drops spin by Quincke rotation (G. I. Taylor 1966; the leaky dielectric model of Melcher and
  Taylor; in a Hele-Shaw cell, Mirzadeh and Bazant 2017 on electric control of fingering). The
  maths is the magnet's with permittivity for permeability, so the stress kernel is shared. A
  new instrument for any oil look, a knob or a cord, the way the magnet is for ferrofluid.
  *Check:* a drop's aspect ratio against Taylor's small-deformation law at three fields, and
  the sign flips with the conductivity ratio as the theory says.
- **48w. Marangoni bursting: a drop explodes into droplets** (M; builds on the oil's
  Cahn–Hilliard field, the Marangoni stress and evaporation). A water and alcohol drop laid
  on an oil layer spreads, the alcohol evaporates fastest at its rim, the surface tension
  gradient pulls the rim outward, and the rim breaks into hundreds of droplets that fly out
  in a ring (Keiser, Bense, Colinet, Bico and Reyssat 2017). A firework on every drop; a cord
  can lay one on a kick. The droplets are near the cell size, so it wants the closeup's finer
  grid or the fine dye; on the wall at 1x it reads as a radial spray. *Check:* the burst's
  radius grows as the paper's law in time, the number of droplets rises with the alcohol
  fraction, and the oil and water are conserved.
- **48x. Dancing droplets on dry glass** (S–M; builds on the dewetting of **20b** and the
  Marangoni stress). Two-component drops of water and propylene glycol with food colouring,
  on clean glass, sense each other through the vapour they give off: a neighbour's vapour
  slows evaporation on a drop's near side, which raises its surface tension there and pulls
  it closer, so drops pair, line up, and (of unequal mix) chase and flee, all on their own
  and slowly (Cira, Benusiglio and Prakash 2015). One vapour field on a coarse grid
  (one diffusion pass) and the Marangoni force at the drop's rim. A plate that is alive
  without any noise, and calm enough for a quiet look. *Check:* two drops of equal mix
  attract, two of unequal mix chase in the direction the paper measured, and with the
  vapour turned off nothing moves.
- **48z. Partial coalescence: a drop merges in steps** (M; closeup and tank only, **§47**,
  builds on **33f** and **38r**). A drop resting on a layer of its own liquid across a thin
  film of the other merges only partly: the neck pinches and a daughter about half its size
  springs back, rests, and merges again, four to six times (Thoroddsen and Takehara 2000;
  Blanchette and Bigioni 2006). A rhythmic shrinking blink, small on the wall, striking in
  the macro view. *Check:* the daughter's radius ratio near 0.5 over the cascade and the
  cascade stops at the Ohnesorge number the papers give.
