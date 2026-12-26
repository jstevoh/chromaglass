# 38. Realism audit: what still imitates, after §18 (continued)

Part 2 of 2 of §38; it begins at 38v. The section starts in `38-realism-audit.md`.

## 38v. A fourth pass (2026-11-21)

A read-only sweep of the whole visualization code at 801a815e (Antigravity, branch
`antigravity/realism-sweep`, commit 7755e5fa), the same question as 38u: what is drawn,
scripted or pushed by sound rather than solved. Every finding was then checked against the
code by a Claude Code pass, line by line: the WRONG ones are dropped, the COVERED ones are
noted on the item that already holds them (only where the check found a new fact), and
where the plan's own text was wrong it is corrected in place (15g-2, `18-physics-3.md`'s
"Already physical", `01-sharp-liquid.md`'s header). Most findings belong to an open section
and went there under its next free id, each ending "(38v, from RS-n.)"; the ones with no
other home are 38v-1 to 38v-9 below. RS-n is the sweep's own numbering, kept so the
verifier's evidence can be found.

Ranked: the live bugs a person sees today first, then High, then Medium from the smallest
cost, then Low.

| # | Id | What | File | Cost | Priority | |
|---|---|---|---|---|---|---|
| 1 | 29a-10 | Every ferrofluid closeup draws the plate through white milk (RS-25) | `29-ferro-drop.md` | S | High, live bug | new |
| 2 | 9ac | Ferrofluid is weightless under Plate Rock and on a standing plate (RS-22) | `09-ferrofluid.md` | S | Medium, live bug | new |
| 3 | 15g-17 | The pointer shoves bubbles and beads; a pop pushes and swirls (RS-37) | `15-tools-on-liquids.md` | S | High | new |
| 4 | 18c-14 | The ambient seed pours dye and heat into every look (RS-38) | `18-physics-2.md` | S–M | High | new |
| 5 | 18c-3b | The mouse's dye stamp and the themes' kicks lay no volume (RS-39) | `18-physics-2.md` | M | High | partly shipped (`spraySplatter.ts`; stationary replay `pour` check owed) |
| 6 | ~~38v-1~~ | Sound Drive's built-in hands become cords on real actuators (RS-43) | here | L | High | shipped |
| 7 | ~~18c-13~~ | ~~Every drop splashes as water, and its satellites add dye (RS-13)~~ | `18-physics-2.md` | S | Medium–High | **shipped** (`npm run dropwindow`; 18c-13b left) |
| 8 | 9ad | The domes rise on \|B\|, not on its normal part (RS-20) | `09-ferrofluid.md` | S–M | Medium–High | new |
| 9 | ~~18i-2~~ | Beads slide, merge and appear on fixed numbers (RS-11) | `18-physics-2.md` | M | Medium–High | shipped |
| 10 | 36e-6 | The lamp's buoyancy rides past the speed cap; heat diffused twice (RS-2) | `36-analog-operators.md` | S | Medium | `heatVisc` shipped; lift open behind 36e-7, 36e-8 |
| 11 | ~~38v-2~~ | ~~Comet's pull flickers with the beat, and is absent on the open plate (RS-3)~~ | here | S | Medium | **shipped** (thin-gap `coverH2` scaling; open-plate check owed) |
| 12 | ~~29a-11~~ | The closeup drop is clipped to a fixed gap and loses volume (RS-21) | `29-ferro-drop.md` | S | Medium | shipped |
| 13 | ~~9ae~~ | Ferrofluid rounds at the step rate, not in seconds (RS-23) | `09-ferrofluid.md` | S | Medium | shipped |
| 14 | 9t-11 | The domes' film has no upper wall; two magnets start nothing (RS-24) | `09-ferrofluid.md` | S | Medium | new |
| 15 | ~~18e-9~~ | A thin film's optical path steps the wrong way (RS-26) | `18-physics-2.md` | S | Medium | shipped |
| 16 | 32d-6 | Soap film on the plate takes out 8× the light Airy allows (RS-29) | `32-soap-film.md` | S | Medium | shipped #928 |
| 17 | 38r-17 | The milk scatters through 6 mm, not the cover's gap (RS-30, RS-28) | `38-realism-audit.md` | S | Medium | updates |
| 18 | 15g-18 | A press twists the liquid it squeezes (RS-36) | `15-tools-on-liquids.md` | S | Medium | new |
| 19 | 15g-2 | A still breath carries the ferrofluid out (RS-40; plan text corrected) | `15-tools-on-liquids.md` | S | Medium | updates |
| 20 | ~~9af~~ | ~~The magnet's strength and walk ride the music outside the cords (RS-44)~~ | `09-ferrofluid.md` | S | Medium | **shipped** (`check owed`) |
| 21 | ~~38u-6~~ | ~~The surge's speed terms, measured (RS-45)~~ | `38-realism-audit.md` | S | Medium | **shipped** (`check owed`) |
| 22 | ~~38v-3~~ | ~~The kick pours soap and seeds the reaction (RS-46)~~ | here | S | Medium | **shipped** (`check owed`) |
| 23 | ~~38v-4~~ | ~~The spin and the cover read one viscosity and one gap for every layer (RS-50)~~ | here | S | Medium | **shipped** (`spinDrag`, `npm run turntable`) |
| 24 | 32g-2b | A ruptured cell thins on below Newton black (RS-12) | `32-soap-film.md` | S–M | Medium | new |
| 25 | 38h-6 | The ferro glint's nine-arm star lights projected looks (RS-27) | `38-realism-audit.md` | S–M | Medium | updates |
| 26 | 38l-5 | Bass Press lets go in one step (RS-42) | `38-realism-audit.md` | S–M | Medium | updates |
| 27 | ~~38v-5~~ | ~~The chorus turns the look's dials outside the cords (RS-47)~~ | here | S–M | Medium | **shipped** (`check owed`) |
| 28 | 36e-4 | The boil carries heat at the steam's speed (RS-1) | `36-analog-operators.md` | M | Medium | updates |
| 29 | 38v-6 | Cords that drive noise dials, not actuators (RS-49) | here | M | Medium | new |
| 30 | 18l-8 | The gap and the dye's depth are not Beer–Lambert on most looks (RS-51) | `18-physics-3.md` | M | Medium | new |
| 31 | 38v-7 | Thin film and bead cores brighten a backlit plate (RS-33) | here | S | Low–Medium | new |
| 32 | 18d-13 | A dye has no partition coefficient between liquids (RS-14; plan text corrected) | `18-physics-2.md` | M | Low–Medium | new |
| 33 | 1b | Liesegang steps by frames and grid cells (RS-4) | `01-sharp-liquid.md` | S | Low | updates |
| 34 | 22g, 22r | The spin's viscosity misses the glycerine; tanh on the weight (RS-5) | `22-spin.md` | S | Low | updates, 22r spin half shipped |
| 35 | 18m-3 | The slump reads one global viscosity (RS-6) | `18-physics-3.md` | S | Low | updates |
| 36 | 1k | Retire the sharpen pass still behind Sharpness and CC15 (RS-9; plan text corrected) | `01-sharp-liquid.md` | S | Low | new |
| 37 | ~~18f-4~~, 38s | Vogel's law for warm glycerine; the cover's density is water's (RS-10) | `18-physics-2.md`, `38-realism-audit.md` | S | Low | 18f-4 shipped (`antigravity/pq-heat`), 38s open |
| 38 | 15g-19 | The straw's lobes are clipped at a reach, not conserved (RS-15) | `15-tools-on-liquids.md` | S | Low | shipped |
| 39 | 20b-17 | The lace's solvent evaporates under the cover (RS-17) | `20-lace-and-holes.md` | S | Low | new |
| 40 | 47b-4 | The glint's spikes add light the disc keeps (RS-28) | `47-macro-photography.md` | S | Low | new |
| 41 | 47n-8 | The tank's glow adds white at any exposure (RS-31) | `47-macro-photography.md` | S | Low | new |
| 42 | 18e-2 | The moiré bends by the dye's slope, not the path (RS-34) | `18-physics-2.md` | S | Low | updates |
| 43 | 29a-6, 38p | A hard switch at total reflection; encoded and linear light summed (RS-35) | `29-ferro-drop.md`, `38-realism-audit.md` | S | Low | updates |
| 44 | ~~38v-8~~ | ~~The room stir, the video flow and the splat step per frame (RS-41)~~ | here | S | Low | **shipped** (`npm run halfstep`, `videoflow`; displacement check owed) |
| 45 | 27a-8-3 | Two plate uniforms nothing reads (RS-48) | `27-controls-you-see.md` | S | Low | new |
| 46 | 36e-4b | The boil's bubbles are one size (RS-16) | `36-analog-operators.md` | S–M | Low | new |
| 47 | 38r-1 | The slosh is added after the thin solve (RS-7) | `38-realism-audit.md` | M | Low | updates |
| 48 | 18d-8 | Polarity's forces and the liquids' stir go with the CPU fields (RS-8, RS-19) | `18-physics-2.md` | M | Low | updates |
| 49 | §11.7 | The Lumia from a real reflector (RS-32) | `11-mixer.md` | M | Low | new |
| 50 | 38v-9 | Defaults that keep a fake, and a clean-glass start (RS-53) | here | M | Low | new |
| 51 | 18b-2 | Where the blend modes act on the lamp (RS-52) | `18-physics-2.md` | — | note | updates |

Notes that only point here: 38e (to 9ae), 38k-3 and 9t-5 (to 9t-11), 9j (to 9af), 29a-3 (to
29a-11), 38m and 38u-9 (to 38v-7 and §11.7), 38s (to 38v-4), and 38u's straw line under
"Also found" (refreshed: 15g-12 shipped Paterson's count, see 15g-19). RS-18 was dropped
(WRONG, or held whole by an older item), and so was the half of RS-19 that said the
viscosity floor in `liquidProps.ts:84-99` engages: no bottle on the shelf is thinner than
water, so it never does.

- **38v-4b. The cover glass and the bubbles still read Layer 0's gap (found with 38v-4)**
  (S; Medium). 38v-4 gave the spin each layer's own ν and gap (`spinDrag`), but the cover's
  drag (`coverDrag`, one shared cover), `LiquidVisualizer.tsx`'s cover read near the press,
  `bubbles.ts`'s gap and `fluidSimulation.ts`'s slosh still take Layer 0's `coverUnits`. A
  back layer under a thicker glass then drains, presses and holds its pockets at the front
  glass's pace (Stefan's squeeze goes as h³). Read each from that layer's `gpu.coverMetres`.
  Check: `npm run turntable` or `npm run stefan`, a two-layer plate with 1.5 mm and 3 mm
  covers giving each layer its own squeeze time.
- **38v-6. Cords that drive noise dials, not actuators** (M; Medium). The house looks'
  patches cord `vorticityConfinement` 16 times, `platePressure` 8, the beads 7,
  `oilTension` 6, `buoyancy` 5, `fingering` 5 and `lacing` 3, and Turing Print cords a dead
  `mazeDetail`. A cord onto a property (a tension, a buoyancy) changes what the liquid is
  on the beat; onto a noise dial it is the old scripted motion with a cable. Move each onto
  the actuator a performer would use (a pour, a press, the motor, the lamp's heat), one
  look at a time with the owner judging. Check: a static audit in `npm run soundpatch`
  that lists every cord whose target is not an actuator and fails on a new one; the dead
  cord goes. (38v, from RS-49.)

- **38v-7. Thin film and bead cores brighten a backlit plate** (S; Low–Medium).
  `plateThinFilm.ts:128-137` multiplies the light by up to 1.8 using the reflection table
  on a plate lit from behind (`filmColourAt`, `plate.ts:579-583`), and the beads' cores add
  30% at any focus (`plate.ts:3376`, `plateTransmit.ts:123`). A film or a bead in
  transmission can only take light away (T ≤ 1); a bead's bright core is its lens focusing,
  which depends on the focus. Use `filmTableAt(t, true)` capped at 1, and drive the core
  from `defocusShadow`. Check: add thin film and beads to `scripts/nolight.mjs`, so no pixel
  passes the lamp's level. Updates 38m and 38u-9. (38v, from RS-33.)

- **38v-9. Defaults that keep a fake, and a clean-glass start** (M; Low). `DEFAULT_SETTINGS`
  (`types.ts:1070-1333`) still turns on most of what §38 calls drawn or scripted, and
  `LOOK_BASE` (`lookFade.ts:91-104`) zeroes only the beads, cells and fingering. Each default
  moves to its physical value as its own item ships, never in one sweep: turbulence 38u-4,
  polarity 38u-7, granulation 38u-8, Glass Smear 38u-11, surge 38u-6, evaporation 18g-4 and
  18c-2, the black ground 18b-2, the gooey edge 18b-4, Film Physics 38m, the vignette 38a-2
  and 38u-9, Sound Drive 38v-1, saturation 18l-8. Until then a "clean glass" start on the
  Design desk: the lamp, a thin gap, Transmission 1, Thickness Optics 1, saturation 1, Sound
  Drive off, the noise dials at 0. Check: the clean start under loud music adds nothing
  without a cord; every built-in look renders as before (`npm run panel`, `npm run desk`).
  (38v, from RS-53.)

## 38w. Classic Light Show as a real dish (2026-11-21)

The owner, 2026-11-21: Classic "looks nothing like a traditional liquid light show". Watched
against the Joshua Light Show, Glenn McKay, Bill Ham and the period photographs (the gap list
is in the project's files).

- **38w-2. Classic's motion as a hand's, measured** (S–M; Medium). The references rest about
  40% of the time and swell every 12 to 20 s from a tilt, a press or a fresh pour. 38w-1 gave
  the look a hand (Plate Rock, the kick's press) and stopped the motor, but nothing measures
  the rest-and-swell rhythm in the app. Check: on the Mac, the flow's speed over a minute of
  the band has a median under a third of its peaks, peaks 12–20 s apart (`moving` style).
- **38w-3b** (new): the radial fingers. A coverage front over a flat surface spreads round, because the flux is a diffusion in Γ that smooths every angular mode. The fingering grows from the film's thickness (Troian, Herbolzheimer & Safran, PRL 65, 333, 1990) and from vortex pairs in the bulk's shear layer outside a soluble surfactant's clear zone (Roché et al., PRL 112, 208302, 2014). Needs a film-thickness field coupled to the coverage (the solver's `pourFilmThickness`, which `pourstreaks` line 2 waits for), then line 2 must pass.
  - 2026-12-20, #1831: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over   control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
  - 2026-12-20, #1841: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
  - 2026-12-20, #1839: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003   against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of   `--owed` in `scripts/checks.json`.
  - 2026-12-21, #1857: (fingers of a pour film) stays open: 47g-5 is the layer's version of the same   question.
  - 2026-12-20, #1937: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over   control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
  - 2026-12-20, #1937: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
  - 2026-12-20, #1937: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003   against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of   `--owed` in `scripts/checks.json`.
  - 2026-12-21, #1937: (fingers of a pour film) stays open: 47g-5 is the layer's version of the same   question.
  - 2026-12-20, #2006: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over   control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
  - 2026-12-20, #2006: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
  - 2026-12-20, #2006: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003   against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of   `--owed` in `scripts/checks.json`.
  - 2026-12-21, #2006: (fingers of a pour film) stays open: 47g-5 is the layer's version of the same   question.
  - 2026-12-20, #2097: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over   control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
  - 2026-12-20, #2097: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
  - 2026-12-20, #2097: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003   against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of   `--owed` in `scripts/checks.json`.
  - 2026-12-21, #2097: (fingers of a pour film) stays open: 47g-5 is the layer's version of the same   question.
  - 2026-12-20, #2332: check `npm run pourstreaks -- --owed=streaks` (existing), line 2 ≥ 0.1 and ≥ 0.07 over   control once `pourFilmThickness` exists. Feed brief written 12-20 (M).
  - 2026-12-20, #2332: #1837 measured with #1835 under it: streaks 0.004 milk against 0.003 control (bar ≥ 0.1, still owed), reach ×5.13 → ×4.41 (milk 14.7%, glycerine 10.7%), and up to 64 substeps × 4 dispatches a step during a pour. At the app's grids (384² and up) its substep cap and ±0.22 face guard set the answer rather than the thin-film equation; the next try starts from a semi-implicit step. Branch `antigravity/feed-38w-3b-fingers`.
  - 2026-12-20, #2332: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003   against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of   `--owed` in `scripts/checks.json`.
  - 2026-12-21, #2332: (fingers of a pour film) stays open: 47g-5 is the layer's version of the same   question.
  - 2026-12-25, #2332: the thickness-coupled film is measured and does not finger on the check's plate: best 0.032 against the bar of 0.1 across seventeen runs (layer 0.02 to 1 mm, a poured heap or none, weight on and off, 2% and 5% noise in the thickness, the film soluble and insoluble, 128 and 256 cells), and what contrast there is sits equally in the grid's 4k modes. Do not build `pourFilmThickness` on the GPU expecting line 2 to pass; the item waits on 38w-3f. The note of 2026-12-20 that the next try starts from a semi-implicit step is answered too: a quarter of the sub-step changes the reading by 0.0003, so the step is a matter of cost, not of the answer. Moving the pour film onto the layer would also halve its reach (the dye rides the volume at about half the surface's speed: 9.4% against the fixed-depth film's 20.8%, the control near 3%), which line 1 would still pass (×3) but is a change of look for no fingers.
  - 2026-12-25, #2332: `src/gpu/fluid/wet.ts` says above `POUR_FILM_MONOLAYERS` that streaks wait on a thickness-coupled film; that sentence is now out of date and is corrected by the PR that next touches the file (left alone here: an open PR works in the pour's code).
  - 2026-12-25, #2332: stays owed, now waiting on 38w-3g and no longer on a model. Do not brief it as a build.
  - 2026-12-25, #2332: the comment above `POUR_FILM_MONOLAYERS` in `src/gpu/fluid/wet.ts` (streaks wait on a thickness-coupled film) is still out of date; the PR that next touches the file should say instead that a viscous thin layer spreads round and point here.
  - 2026-12-25, #2332: `pourstreaks` reads as on main, its owed streaks line red with the same numbers (angular contrast 0.003 for milk, 0.003 for the control).
  - 2026-12-25, #2332: , **38w-3g**: the pour's streaks line is not helped by this. Its plate is 1 mm deep with no heap; this instability wants a drop twenty times thinner on a film five hundred times thinner.

- **38w-3c** (new): the three film constants (12 monolayers a full take, 3 s desorption, floor 0.02) are set by order of magnitude, not measured; a real milk pour on a dish filmed against `npm run pourstreaks`' reach would set them.

- **38w-4. The old Classic's plate as a look of its own** (S; Low; parked, waits on the owner's call). The neon pools on black
  that Classic was (11 blobs, screen blend, gooey) are the opposite of a real dish but were a
  look some may want. Offer it as "Neon Pools" if the owner asks; until then it is gone.
  - **38w-4 audit (2026-12-11, `origin/main` `5cefa651`, no source or check code changed):** stopped without changing source or check code because offering "Neon Pools" requires the owner's decision ("if the owner asks; until then it is gone"). Verified on `origin/main` (`5cefa651`), git history (`9b332545` / `38w-1`, `d8949fec` / `38w-30`), and GitHub PRs/issues that `38w-4` has not shipped and no owner request for "Neon Pools" exists. Marked parked on the item line so the plan picker waits on the owner's call.
- **38w-11. classicdish's size bar on the references' own measure** (S; Medium). The bar is a
  cell diameter, 5–15% of the frame's height, a proxy chosen after the owner's call for more
  detail; the stills were measured by the watch tool's form scale, a correlation length against
  the width (9.0% on the round-two film, 5.1% on the stills). Render the lab plate
  (`lab.render`), crop it to the wall's frame, run watchdesign's `corrLen` on it and bound
  that against the stills' band, so the check and the references read the same quantity.
- **38w-18. The oil/water interface sharp in the solver** (L; Low). 38w-15 draws the rim sharp
  from the solver's tanh band; the solver still carries the band (Cahn–Hilliard's width is set
  by the grid). A conservative level set or a volume-of-fluid interface would carry the step
  itself, and the dye's own mixing across the band with it. Worth it only if a check finds the
  band's mixing showing through somewhere 38w-15 cannot reach (the chemistry, the oil's dye).
  - *Audit on `origin/main` (`5cefa651`, Metal GPU, 2026-12-11; no source or check code changed — awaits Claude Code brief/check, `53-16a`, and `53-16` / owner decision):*
    1. *Missing Claude Code brief & target check:* `38w-18` is explicitly gated on a check finding the Cahn–Hilliard band's mixing showing through somewhere `38w-15` (`crispInterface` / `decodeFluidBodies`) cannot reach, and `docs/handoff.md` requires a Claude Code brief and red check on `main` for open-ended physics/solver work. On `5cefa651`: `npm run classicdish` passes `13/13` (rims median `1 px` antialiased, water 2–8 px outside rim `97.4%` / `98.3%`, oil holds `92.9%` / `92.8%` of laid colour), `npm run oilpace` passes `6/6`, `npm run bodies` reads `16/17` (`amber in open water 0.24%`, `teal inside a body 0.02%`, failing only `1.3e-3` vs `1e-3` max oil diff), `npm run oilride` (`--plate=thin`) fails `1/9` (`98.7%` vs `99.0%`, `in open water 0.36%`, already audited as `52-13a-7` from `mix.r` band broadening under `38w-38`'s 60× hand), and `src/gpu/wgsl/fluid/reactions.ts` (`grayScott`, `rxnStep`, `liesStep`) does not read `mix.r`.
    2. *Upstream ladder prerequisite (`53-16` / `53-6`):* `docs/plan/53-speed-then-visuals-2.md` (`53-16`, "Drops that survive: the oil-edge ladder") carries `38w-18` into Rungs 2–3 (conservative phase field Jain 2022 / THINC / VOF), and `53-6` explicitly gates comparing oil-edge rungs on first stabilising `filmHold` at `512²` / `30 Hz` (`53-16a`, still open).
    3. *Check conflicts & solver coupling:* replacing Cahn–Hilliard (`mixMu`, `mixUpdate`, `mixCHPlan`, `mixAdvectSub`) breaks or invalidates Claude-owned checks (`oilpace` pinning `4 × 0.012` at `384²/60` and Ostwald ripening ratios, `bodies` relying on bulk mobility to relax 1-ULP `vel` transients, `lavaround`'s `lip open >= 2%` and roundness diff, `lavacycle`'s `FALL_BY = 40`, and `mixUpdate`'s coupling of `mix.g` soap, `mix.b` acid, `mixFilm`, `capCurve`/`capFace`, and sealed-bottle packed wax `±8`) and needs a Claude Code / owner ladder choice and real-GPU look review.
- **38w-19e** (S, open): the two cells on the press's rim that the review of #1459 found still
  close at a steady rate on the old plate's 0.6 dome (sum −0.093 a second after 360 held steps,
  lab), where a film under Stefan's law slows as it thins. Since 38w-19 their squeeze no longer
  moves the far plate (3.7e-5), so this is a wrong film, not a moving plate: find why those two
  cells do not slow (the press's clamp against the dome's rest gap at the rim, gap.ts) and make
  them.
  - 2026-12-19, #1796: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-19, #1792: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-19, #1822: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-19, #1937: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-21, #1861: #1802 green and ready since 12-19; `heldpress`'s rim lines need their settle and   watch frames moved (heldpress.mjs, lift.mjs). Waits on the owner's word on those inputs.
  - 2026-12-19, #2006: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-21, #2006: #1802 green and ready since 12-19; `heldpress`'s rim lines need their settle and   watch frames moved (heldpress.mjs, lift.mjs). Waits on the owner's word on those inputs.
  - 2026-12-23, #2021: #1802 does not land yet. heldpress waits on the owner (hold length, the radial   line's form; `docs/plan/needs/38w-19e-heldpress-lift-checks.md`); lift waits on 38w-19f. Main   already reads two lift lines red without #1802 ("the rim breaks into fingers at the spokes"   0.008/0.63, "which the gap's spring alone does not do" 0.0061 against 0.0052).
  - 2026-12-23, #2031: the owner's same answer covers the held-press checks' method change in `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (lengthen the hold, radial share in magnitude form); it lands with PR 1802's carry once 38w-19f (held press not round on springy glass) is fixed.
  - 2026-12-19, #2097: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-21, #2097: #1802 green and ready since 12-19; `heldpress`'s rim lines need their settle and   watch frames moved (heldpress.mjs, lift.mjs). Waits on the owner's word on those inputs.
  - 2026-12-23, #2097: #1802 does not land yet. heldpress waits on the owner (hold length, the radial   line's form; `docs/plan/needs/38w-19e-heldpress-lift-checks.md`); lift waits on 38w-19f. Main   already reads two lift lines red without #1802 ("the rim breaks into fingers at the spokes"   0.008/0.63, "which the gap's spring alone does not do" 0.0061 against 0.0052).
  - 2026-12-23, #2097: the owner's same answer covers the held-press checks' method change in `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (lengthen the hold, radial share in magnitude form); it lands with PR 1802's carry once 38w-19f (held press not round on springy glass) is fixed.
  - 2026-12-24, #2134: its question to the owner (the hold's length and the radial line's form) is   unchanged. Those readings were all taken without the eased rim.
  - 2026-12-19, #2332: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-21, #2332: #1802 green and ready since 12-19; `heldpress`'s rim lines need their settle and   watch frames moved (heldpress.mjs, lift.mjs). Waits on the owner's word on those inputs.
  - 2026-12-23, #2332: #1802 does not land yet. heldpress waits on the owner (hold length, the radial   line's form; `docs/plan/needs/38w-19e-heldpress-lift-checks.md`); lift waits on 38w-19f. Main   already reads two lift lines red without #1802 ("the rim breaks into fingers at the spokes"   0.008/0.63, "which the gap's spring alone does not do" 0.0061 against 0.0052).
  - 2026-12-23, #2332: the owner's same answer covers the held-press checks' method change in `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (lengthen the hold, radial share in magnitude form); it lands with PR 1802's carry once 38w-19f (held press not round on springy glass) is fixed.
  - 2026-12-24, #2332: its question to the owner (the hold's length and the radial line's form) is   unchanged. Those readings were all taken without the eased rim.
  - 2026-12-25, #2332: — #1802 (the press's rim) stays open: `lift` reads 29/33 on the merged tree. Its reds are the roundness and spoke lines, not a hold length or a bar that the physics would move.
  - 2026-12-25, #2332: `heldpress`'s Thin Gap control for its rim line ("0.51 against Stefan's 0.54")   is the same run, now also held to the law itself; when the old plate gets Stefan's law,   `heldpresslaw.mjs` gives its known answer too (the old plate's h0 is the cover).
- **38w-25. Classic's meniscus from the oil, not the dye** (M; High, after 18e-2). A real cell's
  rim is the light its curved oil surface bends: a thin dark and bright line at the oil's edge,
  set by the oil's index step (about 1.47 against 1.33), not by the dye. Build 18e-2 (deflection
  by the gradient of the optical path, the oil's thickness in it), then give Classic a narrow
  rim at the crisp edge from it and turn the classicdish no-halo line into "a rim, and no halo".
  Untraced on the way: at Edge Relief 0 the water 2–8 px outside a rim is already about 5%
  darker than open water (94.9% and 94.6% on Metal), with no slope shading drawn. Find what
  darkens it (dye crowded at the rim by the flow, or the plate's own blur) before the rim goes in.
  - *Traced & audited on `origin/main` (`a7a00f74`, Metal GPU, 2026-12-11; no source or check code changed — awaits `47z-4`/`31s-2b`, owner real-GPU review, and Claude Code `classicdish` check):*
    1. *Edge Relief 0 trace:* `18e-2` shipped (`#755`), and `19ak-31c` (`OIL_PURE = 0.0121` in `src/gpu/wgsl/plateInterface.ts`), `38w-17`, and `38w-17b` lifted `npm run classicdish`'s `Edge Relief 0` 2–8 px water ring from `94.9%`/`94.6%` to `97.4%` (seed 1, `183990 px` vs `183534 px` open at `49` levels) and `98.3%` (seed 2, `182317 px` vs `205232 px` open at `48` levels; `13/13` passing). On seed 1 with `lampHotspot: 0` (`384²` rendered at `1024 px`, `RIM_VIEW = 1.5`), `ring/open` is `97.08%` (`47.49` vs `48.92`), `bubbles: 0` and `oilBodies: 0` (at `crispEdges: 1`) move nothing (`47.40` vs `47.40` in `2–4 px`, `97.38%`), while `water/(1 - mix)` steps smoothly from `0.8207` (`2–4 px`, luma `47.40`) → `0.8130` (`4–6 px`, `47.43`) → `0.8019` (`6–8 px`, `47.64`) down to `0.7938` (`open >= 16 px`, `48.92`), so the remaining `-2.6%`/`-1.7%` is slightly higher water-dye concentration (`+1%` to `+3.4%`) in the interface tail rather than bubbles, oil decode, or blur.
    2. *Meniscus rim blockers (`47z-4` / `31s-2b`, owner real-GPU eyes):* with `edgeRelief > 0` on `origin/main`, `DERIVE_WGSL` reads `|∇OPL|` across the 3-cell Gaussian stencil (`SLOPE_REACH2 = 10`, `SLOPE_SIGMA = 1.5` in `src/gpu/wgsl/plateSlope.ts`, read in water cells since `18e-13`), spanning ~12 px past `s = 0.5` at `384²`/`1024 px` and darkening the 2–8 px ring to `88.97%` at `edgeRelief: 0.1`, `71.94%` at `0.3`, and `45.91%` at `0.6` on seed 1 (`89.67%` / `72.23%` / `45.63%` on seed 2). Replacing that wide band with a narrow oil meniscus rim from `N_OIL = 1.47` vs `N_WATER = 1.333` is tracked by `47z-4` (PR `#1382`, `CHANGES` 2026-12-10: SwiftShader device loss on `rimshadow`/`leandisplay`, unmeasured `framecost`, and look-by-look review across all `edgeRelief > 0.005` looks) and `31s-2b` (*"changes every oil look in focus, so films for the owner"*), requiring real-GPU films and the owner's call.
    3. *Check conflicts (`classicdish.mjs` and `rimshadow.mjs`):* turning the `classicdish` no-halo line into `"a rim, and no halo"` requires Claude Code to write the check (`scripts/classicdish.mjs:623,719-721` currently asserts `r.old < 0.92` at `HALO_OLD = 0.6`, which would fail if `edgeRelief: 0.6` stopped darkening the 2–8 px ring; and `scripts/rimshadow.mjs` asserts `derived.z` retains the 3-cell Gaussian reach).
- **38w-27. Classic's oil edge holds under stretch** (L; High, the owner's round five). Filmed
  2026-11-22 with a hand on the dish (Beat Squeeze 0.6, Plate Rock 1.6): cells merge and are
  pushed, but their edges blur into soft blobs and the colour washes out, where the 1969
  footage (Liquid Loops) stretches pressed oil into sharp threads and bead strings. A real
  interface is molecularly thin and its tension pulls a stretched thread into beads
  (Rayleigh–Plateau); the Cahn–Hilliard band is a few cells wide and the strain smears it
  faster than the chemical potential restores it. Measure the band's width against the strain
  rate first, then sharpen the interface (mobility and ε matched to the grid, or a sharp-
  interface reconstruction) so a press makes threads that pinch into beads.
  *Part shipped 2026-11-22 (PR #946):* superbee limits the oil's flux in the carry
  (mixAdvect). Measured on the live app under the hand (Beat Squeeze 0.6, Plate Rock 1.6):
  the interface share of oil cells fell from 0.24–0.28 to 0.11–0.14 (a still plate: 0.07),
  the oil level inside bodies rose from 0.78–0.82 to 0.88–0.90, and body cells from about
  2,360 to about 5,070. Eight Cahn–Hilliard substeps gained a little more but were left out
  (less of the oil's colour kept, and a half-built 15g-8e mix line in `npm run bubbleair`).
  Still open: threads that pinch into beads (Rayleigh–Plateau) want a sharper interface.
  *Beads part shipped 2026-11-27 (`npm run beads`):* not a sharper interface after all. A strip
  whose tension is only its outline in the plane cannot bead in any model (a varicose wave
  lengthens the outline), so the edge's curvature now gains the thread's own across the gap,
  2/w − 2/h, where the oil is narrower than the gap (w read across the oil along the edge's
  normal; a ribbon wider than the gap is flat against both glasses and gains nothing, which is
  confinement holding it, Humphry et al. 2009). THREAD in `wgsl/fluid/capillary.ts`, the local
  gap from the squeeze, so a pressed ribbon holds and beads as the glass lets it go. Lab, 512²
  (the gap 5.1 cells), a thread 3.5 cells wide with a 2.5% wobble, the plate level, 120 steps:
  main one body, its width ± 10% (36% by 360 steps, the ends drawing in); now 11 bodies,
  ± 59% (12–14 by 360 steps, 6.6 widths a bead); a ribbon 8 cells wide stays one at 180. No
  effect at 192² (the 2 mm gap is 1.9 cells, under the narrowest thread the field draws,
  THREAD_CELLS). Still open: Classic under a hand in the app at 512² judged (judging 151, skipped 2026-11-29, 54h-2), and
  the band's width against the strain rate, which a press thins into threads only once 38w-28
  gives the water its shear.
  - *Band-width vs strain-rate audit on `origin/main` (`76966d5b`, Metal GPU, 2026-12-11; no source or check code changed — remaining interface-sharpening paths sit in `53-3h`, `53-3i-1`, `53-16a`, and `53-16` pending Claude Code check updates and real-GPU look review):*
    1. *Existing thread-beading checks green on `origin/main` (`76966d5b`, Metal):* `npm run beads` (`5/5 checks passed`: `13` bodies, width `3.51 ± 83%`, `5.6` widths/bead; ribbon `1` body, `8.51 ± 11%`) and `npm run pinch` (`6/6 checks passed`: cutoff `kr = 1.16`, `4.89` widths/bead across four threads).
    2. *Classic `512² @ 60 Hz` (`seed=1`, `mixCHPlan` = `6` substeps, `M·dt/s = 3.84 s⁻¹`):*
       - Rest edge (`t = 0.0 s`): coarea width `N_band / (0.8 · Σ|∇c|) = 2.25` cells, `1/|∇c|` (`0.35 <= c <= 0.65`) `p50 = 1.79` (`p90 = 1.99`) cells, `ifaceShare` (`0.1 < c < 0.9` over `c > 0.05`) `= 0.199`, `haze(0.01..0.1) = 0.15%`, `151` bodies (`37` thin).
       - Still plate (`beatSqueeze = 0, plateRock = 0, filmHold = 0.8`, `t = 0.2..2.0 s`): `filmHold` + capillary rounding drive interface `|∇u|` to `p50 = 16.2–71.4 s⁻¹`, `p95 = 256–574 s⁻¹`, `max = 1504–2503 s⁻¹` (`carry = 7–9`, `c = 2.46–3.55`), widening coarea width to `3.46–3.64` cells (`1/|∇c| p50 = 2.38–2.43`, `p90 = 4.54–4.81`), `ifaceShare = 0.302–0.329`, `haze = 0.87–1.18%`. With `filmHold = 0` still (`t = 2.0 s`): `|∇u|` drops (`p50 = 8.4 s⁻¹`, `p95 = 141.5 s⁻¹`), `ifaceShare = 0.251`, `bodies = 151 → 120`.
       - Shipped hand (`38w-28`: `beatSqueeze = 1, plateRock = 0.3, kickGlass = true, filmHold = 0.8`, `t = 0.2..6.0 s`): interface `|∇u|` reaches `p50 = 51.1–89.2 s⁻¹` (`158.5 s⁻¹` on kick 1), `p95 = 344–705 s⁻¹`, `p99 = 609–1132 s⁻¹`, `max = 2126–3126 s⁻¹` (**`13×–23×`** `mixCHPlan`'s `3.84 s⁻¹` at the median, `90×–180×` at `p95`), widening coarea width to `4.02–4.40` cells (`1/|∇c| p50 = 2.74–3.14`, `p90 = 6.53–7.60` cells), `ifaceShare = 0.340–0.374`, `haze(0.01..0.1) = 2.01–2.73%`, `core(c>=0.5) = 89.6–90.2%`, `oilDye` in bodies `= 90.7–91.7%`, `bodies = 151 → 163` (`thin = 37 → 53`), `carry = 7–13` (`c = 2.65–4.81`). With `filmHold = 0` (`t = 6.0 s`): `|∇u| p50 = 23.5 s⁻¹`, `p95 = 242.5 s⁻¹`, coarea width `3.55` (`1/|∇c| p90 = 3.84`), `ifaceShare = 0.216`, `bodies = 151 → 70`. Round-five hand (`beatSqueeze = 0.6, plateRock = 1.6, sheet`): `|∇u| p50 = 89.6–131.7 s⁻¹`, `p95 = 292–610 s⁻¹`, coarea `3.55–4.08` (`p90 = 4.07–6.19`), `ifaceShare = 0.298–0.353`, `haze = 1.85–2.36%`. (`256²` shipped hand, `M·dt/s = 1.92 s⁻¹`: `|∇u| p50 = 8.2–26.1 s⁻¹`, `p95 = 32–51 s⁻¹`, coarea `3.11–3.48`, `ifaceShare = 0.360–0.399`, `haze = 1.13–2.78%`.)
    3. *Controlled `12`-cell ribbon stretch (`512²`, `gap = 5.1` cells, `filmHold = 0`):* axis-aligned straining (`25.2–76.2 s⁻¹`) compresses the normal profile (`coarea = 2.99–3.48` cells, `1/|∇c| = 2.32–2.42`, `haze = 0.42–1.28%`, `1` body), then on `2.5 s` release `THREAD` pinches into `10–19` beads (`haze = 2.43–3.00%`); `45°` diagonal straining (`15.5–26.5 s⁻¹`) smears obliquely across grid faces (`coarea = 4.91–5.60` cells, `1/|∇c| p50 = 6.44–7.40`, `p90 = 17.00–20.05` cells, `ifaceShare = 0.776–0.806`, `haze = 4.03–4.14%`, `body = 1098–1209` vs `1800`), tearing into `3` pieces mid-stretch (`23–32` fragments, `5.59–7.51%` haze after relax).
    4. *Why sharpening/reconstruction cannot land here without Claude Code check updates & owner review:* (a) strain-scaled Cahn–Hilliard (`53-3h`, `docs/plan/53-speed-then-visuals.md:167-174`) breaks `npm run lavaround` (`4/5 FAIL` at `margin >= 0.05`) and `npm run lavacycle` (`5/7 FAIL` at `margin >= 0.22`) until `53-3d` (`4c(1-c)`) or check updates land; (b) lowering `OIL_SPINODAL` or raising `MIX_CH_STEP` or compressing `mixAdvectSub` (`53-3i-1`, `docs/plan/53-speed-then-visuals.md:182-186`) breaks `npm run oilpace` / `MIX_CH_MAX_M` stability / `split.ts` + `oilride`; (c) sharp-interface reconstruction (`53-16` Rungs 1–3: `4c(1-c)` / Jain 2022 / THINC) is gated by `53-6` on stabilising `filmHold` at `512²`/`30 Hz` first (`53-16a`, matching the `p95 |∇u| = 256–574 s⁻¹` still-plate strain above); (d) `judging 151` requires the owner's eyes on a real GPU.
- **38w-36. Lava Pop at the real shows' pace** (M; High, after 38w-28). The rigid glass and a
  real rock reach 0.79 %/s own and 4.2 s turnover against the real shows' 1.96–8.0 and 1.5–2.4
  (`npm run classichand`, whose bars are this PR's). A reciprocal press brings the liquid back,
  so its shear is the breathing and little stays; the 1969 hand also slid and turned the second
  glass, not only pressed it. Find what the period hand did besides (the films), model that,
  and raise the check's bars to the real shows'.
  - *Audit on `origin/main` (`76966d5b`, Mac GPU, 2026-12-11; no source or check code changed — awaits Claude Code brief/check, cross-domain export design, and owner decision / real-GPU eyes):*
    1. *Check ownership & no red check on `main`:* `npm run classichand` passes `all 7 ok` on `origin/main` (`76966d5b`, Mac Metal GPU: `own 0.85 %/s` vs `OWN_MIN = 0.7`, `turnover 4.29 s` vs `TURN_MAX = 5`, `whole 0.16` vs `WHOLE_MAX = 0.3`, `colourfulness 152.1 → 148.5`, 20 s drift `65.8 → 65.5 %`, `|Δ| 0.22 < 1`, total `+0.025%`). Raising `scripts/classichand.mjs` bars to `1.96–8.02 %/s` and `1.51–2.43 s` and writing the failing check on `main` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    2. *Why preset tuning cannot reach it & cross-domain export changes required:* `classic` (`src/presets.ts`) already sets `beatSqueeze: 1`, `kickGlass: true`, `plateRock: 0.3` (`ROCK_REAL_TO = 0.45` in `src/lib/plateRock.ts` and `classichand` check 1), `plateCurve: 0` (pinned flat until `38w-19`), `turbulenceScale: 0`, `rotationSpeed: 0`, and `frameSway: 0` (`npm run framesway`). Faster vertical pressing alone was already tried in `#1044` (`0.05 s` downstroke reached `0.97 %/s`, `3.5 s`, and doubled oil drift); uniform horizontal sliding (`GpuStepParams.coverX`/`coverY` via `hsPrep` `A.b.zw` in `src/gpu/fluid/passes.ts` and `src/gpu/wgsl/thinGap.ts`, held at `0` on `classic` by `coverRoom(frameSway)`) or whole-dish spinning (`spinDish` in `src/gpu/wgsl/fluid/forces.ts`) produces affine motion (`wholeShare` in `scripts/watchphysics.mjs`), not non-affine `own` shear. The reference films (`jls-liquid-loops-1969` `own 7.39–8.02 %/s`, `turnover 1.51–1.56 s`, `wholeShare 0.16–0.17`, `curl p10..p90 -0.120..+0.121 /s`; `jls-fillmore-east-1968` `own 3.5 %/s`, `wholeShare 0.17`, showing a smaller top clock glass moving inside the larger dish) and `22l`/`42b` point to sliding/twisting a finite top glass (`R_top < R_bottom`, or off-center non-reciprocal press+slide/twist) so shear concentrates locally while `wholeShare` stays `0.14–0.17`. Passing top-glass radius, angular velocity, or non-uniform cover motion changes exports across `src/lib/`, `src/sim/`, `src/engine/`, `src/gpu/` (`GpuStepParams` in `src/gpu/solverTypes.ts`), and `src/types.ts`/desks/phone/MIDI if exposed as a control.
    3. *Owner decision & real-GPU eyes:* `scripts/framesway.mjs` (`FRAME_MOVING_LOOKS` in `src/lib/plateRock.ts`) forbids cover-glass frame motion on `classic` without owner opt-in, and choosing the 1969 hand mechanism (`42b`/`22l` smaller top glass vs asymmetric press-slide/twist) and judging Lava Pop's stretched oil cells (`38w-27`) and carry substeps (`53-1`, `53-14`) needs an owner decision and real-GPU inspection.
- **38w-38. oilride's hand is 60x the app's** (S; Low, a note from 38w-28's probe). oilride.mjs
  passes Beat Squeeze's dial (0.6) as lab.sheetPress's amount; the app passes kickDepth × share
  (about 0.01). Hand it the app's amount and re-read its numbers. Red on main meanwhile
  (2026-11-28, software WebGPU, 9e226c1 and 38e-2b alike): "the oil's colour stays in the
  oil" reads 99.0% against its 99.0% bar (96.1% of the share at the start); start here.
  - *Audit on `origin/main` (`ac66a8bf`, Metal GPU, 2026-12-11; no source or check code changed — check-input change belongs to Claude Code, and `0.01` still fails `--plate=thin`):*
    1. *Baseline on `origin/main` (`ac66a8bf`, Metal GPU):* `npm run oilride` (`--plate=thin`, `KICK = 0.6`, `nu = 1e-6`, `ROCK = 0.2`) fails `1 of 9` (`98.7%` vs `99.0%`: `inside the oil 4995.3 → 4930.7`, `96.2%` of share at start, `moved 20.0%`, `share 100.00%`, `in open water 0.36%`, `amber in open water 0.36%`); `--plate=air` passes `all 11 ok` (`98.6%` vs `98.5%`, `24.6%` moved); `--plate=old` passes `all 9 ok` (`98.6%` vs `98.5%`, `38.5%` moved).
    2. *App amount (`kickDepth × share`) measured without editing `scripts/oilride.mjs` (`scratch` probe on `ac66a8bf`, Metal GPU):* `RhythmSheet.pressVolume` (`src/lib/sheet.ts:459`) caps centre depth at `SHEET_DEEPEST = 0.02`, which `stampedVolume(amount, 0.125)` already saturates at `amount = 0.010` (`2.7907e-4`) and `0.015` (`kickDepth(1, 1, 1) * 3`, `3.5292e-4`), so on `--plate=thin` `KICK = 0.6`, `0.015`, and `0.010` produce identical `inOil = 98.708%` (`moved = 20.0%`, still `FAIL` `< 99.0%`). Even `kickDepth(0.6, 1, 1) * 3 = 0.006768` (`98.843%`, `moved = 19.8%`) and `kickDepth(0.6, 0.8, 1) * 3 = 0.006227` (`98.895%`, `moved = 19.7%`) remain `< 99.0%`; only `kickDepth(0.6, 0.8, 1) * 1 = 0.002076` (`99.063%`, `moved = 19.4%`) or `KICK = 0` (`99.064%`, `moved = 19.4%`) clears `99.0%`. (`classic` itself now uses `kickGlass = true` / `glassPress` at `nu = 2.239e-5` after `38w-28`, while `scripts/splitcarry.mjs` and `scripts/substeps.mjs` also pass `0.6` to `lab.sheetPress`.)
    3. *Why no check or solver edit is shipped here:* changing a check input under `scripts/` (`scripts/oilride.mjs`) is Claude Code's alone (`AGENTS.md`, `docs/handoff.md`, `docs/plan/52-photoreal-light.md:252` `52-13a-7`), and resolving `--plate=thin` (`98.7%` vs `99.0%`) still needs a Claude Code / owner decision on `scripts/oilride.mjs` (`KICK`, `nu`, `sheetPress` vs `glassPress`) or solver changes (`52-13a-7`, `53-3h`, `53-3d`, `53-16`).
- **38w-7b. A sheared drop stretches a third past the Hele-Shaw law** (S–M; Low, found by 38w-7).
  `npm run droplaw` 3a: in a steady shear R 12 holds at 1.36 of ε = γ̇R³/(6Mσ) and R 16 at 1.25,
  while the same drops at rest round at 0.87–0.93 of the law in every direction (38w-7 made
  that the same on the diagonal as on an axis; main's 1.31 was the old gradient's diagonal
  stiffness). The bar went 1.35 → 1.40 on the owner's word (2026-12-14). Start from the
  comment above `heldOf` in droplaw.mjs: the push inside a drop (7% over), the shear at the
  drop (4%), and what is left of the pull's steady stiffness on the semi-implicit step.
  - *Audit on `origin/main` (`ae9d0755`, Metal GPU, 2026-12-14; no source or check code changed — awaits owner real-GPU / design decision and Claude Code check ownership):*
    1. *Root-cause decomposition (`R 12` `1.36` / `R 16` `1.25` vs rest `0.87–0.93`):* the semi-implicit step `P = P' + G(2σκ − σκ' − P')` in `src/gpu/wgsl/fluid/capFace.ts` is not the missing stiffness — in steady shear (`s = 80`), `mixAdvect`/`mixCH` kinematics balance tangential rotation to `1e-5`, and `capF.x` retains `96.4%` of exact `3ε/R` (`capHRatio = 0.9684`, `capXRatio = 0.9640` at `m = 1`; `0.963` at `m = 0.509`; `CAP_LEAK = 0` gives `1.349`, `noVote` `1.360`, `8` V-cycles `1.359`, `0.03x` rate `1.20–1.26` adjusted for `r0`). Instead:
       (a) *Diffuse-band Poisson short-circuit `1 − 2a/R` (`a ≈ 0.85` cells, ~`15–18%` at `R = 12`):* `capFace` lays `(σκ)∇c̃` over `soft = mixSmooth(mix)` (`σ = 1` blur over `~2.2`-cell CH width, total `wSoft ≈ 3.4` cells). A 1D radial mode-2 Poisson solve gives `u_r(R)/sharp = 0.844` (`R = 10`), `0.867` (`R = 12`), `0.898` (`R = 16`), `0.917` (`R = 20`), `0.956` (`R = 40`) at `m = 0.509` (vs `0.908 / 0.923 / 0.941 / 0.953 / 0.975` on raw `mix`). At rest (`droplaw` `1`), pre-step `c(t − 1)` before `~14%/step` decay shifts the read `+4–5%` (`0.87 / 0.92 / 0.93`); in steady shear (`c(t − 1) == c(t)`), there is no decay lag and `ε = γ̇/λ` inverts the deficit (`m = 1` alone at `R = 12` holds at `1.237`, effective restoring rate `0.803` of sharp law; `0.850` per unit `normKx2`).
       (b) *Push inside a `m = 0.509` drop (`+4.3%`):* `m(c = 0.5) = 0.7135` over sharp `2m/(1 + m) = 0.6747` (`1.237` at `m = 1` → `1.290` single drop at `m = 0.509`; `TENSION = 0` in 3-drop line runs `1.033` of `2m/(1 + m)`).
       (c) *3-drop line interference (`+5.3%` at `R = 12`, `+4.8%` at `R = 16`):* the stretched `R = 32` obstacle on `y = 0.5` drops clear-line median `γ̇` from unperturbed `3.696` (`= 0.2941·4π`) to `3.498`, moving single-drop `1.290` / `1.189` to `1.359` / `1.246`.
    2. *Candidate fixes measured (none clean under existing check bars without owner / Claude Code changes):*
       (a) Passing unblurred `oil` instead of `soft` to `capFace` (`src/gpu/fluid/passes.ts:1433`, keeping `capCurve` and `capVote` on `soft`): passes `droplaw` `14/14` (rest `0.93 / 0.95 / 0.95`, slope `2.99`; shear `3a` `R 12` `1.29`, `R 16` `1.20`), `pinch` `6/6` (`kr 0.25 +6%`, `0.40 −0%`, `0.55 −1%`; `4.37` widths), `cellround` `5/5` (`fourfold 0.0013 ≤ 0.0025`), `beads` `5/5`, `foam` `7/7` (`14.4° → 8.6°`), `oilpace` `6/6` (`1.037`), **but fails `filmhold` `control` (`5/6`: `35 → 23` vs `≤ 17`; `held 35 → 33`)** because removing `mixSmooth`'s tail slows no-hold drop coalescence.
       (b) Diffuse-band curvature compensation `k *= 1.0 + clamp(0.85 * abs(k0), 0.0, 0.35)` on `whole` drops in `capCurve` (`src/gpu/wgsl/fluid/capFace.ts`): passes `droplaw` `14/14` (rest `1.02 / 1.00 / 0.97`, slope `3.04`; `3a` `R 12` `1.20`, `R 16` `1.14`), `filmhold` `6/6` (`35 → 33`, `control 35 → 14`), `pinch` `6/6`, `cellround` `5/5`, `beads` `5/5`, `classicdish` `13/13`, `filmrate` `2/2`, `substeps` `15/15`, **but fails `foam` (`6/7`: `12.4° → 7.6°`, `0.613 > 0.600` vs baseline `7.2°`) and `oilpace` (`5/6`: `1.062 > 1.050` at 30 vs 60 Hz vs baseline `1.031`)**; `0.50` also fails `foam` (`6/7`, `7.6°`) and `oilpace` (`5/6`, `1.052`).
    3. *Why no code or check was changed:* loosening or re-anchoring `scripts/filmhold.mjs`, `scripts/foam.mjs`, or `scripts/oilpace.mjs` belongs to Claude Code, and changing capillary force width or curvature scaling across all looks needs the owner's real-GPU review (or leaving `origin/main` under `38w-7`'s `1.40` bar).
    4. *Claude's read (2026-12-15, landing #1597):* main stays as it is, under the owner's 1.40 bar; neither candidate is taken. (a) passes only by moving `filmhold`'s no-hold control, and (b) is a fudge on the curvature, not the physics, and moves `foam` and `oilpace` past their bars. The real fix is the narrow interface the audit points at: the `1 − 2a/R` short-circuit is the diffuse band's width, so the next try is a sharper band for the pull alone (the force laid on `oil` with the coalescence its own, not `mixSmooth`'s tail), measured against all four checks with no bar moved.
- **38w-34. The poured liquids' species rides the split carry too** (S; Low, after 38w-33).
  With Oil Bodies and a pour on the plate the species is carried in its own stage again
  (bodyAdvectPairSub could no longer take it: the dye's carry is now the split's one pass).
  A third field in the split kernels (three storage targets and the species' rgba32float
  fits the four allowed) would put it back on the same faces; `npm run thick` with Oil
  Bodies on says what it saves.
  - *Measured on `origin/main` (`ac66a8bf`, Metal GPU, Air, 2026-12-11; no code changed):*
    1. *Baseline on `origin/main`:* `npm run splitcarry` `22/22 ok` (`0.325 ms` fused vs `0.453 ms` apart at `128²`, `0.72`); `npm run thick` (Oil Bodies off) `8/9` (`15.123 ms` `bodyAdvectPairSub` vs `7.491 ms` dye + `7.629 ms` species alone = `1.00×`, red against `0.75` on Air as recorded in `19ak-51e` because `52-13a-1` `PREBUILT_FACE` already caches faces in `carryFaces` and `53-11` PPM triples per-field stencil/register pressure).
    2. *3-field split prototype (`bodyAdvectSplitPairSub`/`OnSub`/`Air`, 3 storage targets `dst`, `dst2`, `dst3: rgba32float`, immediate `textureStore` in `splitSub`, Oil Bodies + `glycerine`/`alcohol`):* `wgsl` `288/288`, `splitcarry` `22/22 ok`, `substeps` `13/13 ok`; thin equivalence (`128²`, 30 steps with smear/rock/kick) `dye 0.00 / 1.91`, `oil 0.00 / 1.91`, `species 1.19e-6 / 1.39` (`8.55e-7`, `moved 0.961`); air equivalence (vs `fuseSplit = false` `bodyAdvectPairSubAir`) `dye 2.38e-7 / 1.89`, `oil 7.45e-9 / 1.89`, `species 0.00 / 1.35` (`moved 0.968`).
    3. *Metal Air `benchSpecies` timing (`split dye` + `species alone` vs `3-field split`):* at `256²` (`3` substeps), `0.464 + 0.300 = 0.764 ms` vs `0.735 ms` (`species adds 0.271 ms` = `0.90×` alone, `-3.9%`); at `512²` (`5` substeps), `2.459 + 1.587 = 4.047 ms` vs `4.242 ms` (`1.12×` alone, **`+4.8%` slower**); at `768²` (`33` substeps), `33.124 + 23.344 = 56.469 ms` vs `61.926 ms` (`species adds 28.802 ms` = `1.23×` alone, **`+9.7%` slower**; `69.498 ms` / `+27.9%` before immediate `textureStore`).
    4. *Air-carry bug found on `origin/main` while testing:* when Oil Bodies is on and a bubble sits on a poured species (`airCarry`), `carryShares` falls back to `stepSpecies(pass, true)` (`src/gpu/fluid/passes.ts:634`), which runs `bodyAdvectSub` **without `thinAt`** (`argsAt`), leaving `0.408 / 1.35` (`30.1%`) of `species` under the bubble vs `bodyAdvectPairSubAir`/`bodyAdvectSplitPairSubAir`.
    5. *Awaiting MBP measurement & owner/Claude decision:* on M4 Air at `512²`/`768²`, 3-field split loses speed rather than saving it; check on MBP (where `19ak-51e` has `thick` green) whether to close `38w-34` as superseded by `52-13a-1` + `53-11` and instead pass `thinAt` in `stepSpecies` for Oil Bodies + air.
  - 2026-12-19, #1749: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #1772: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #1792: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #1822: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #1937: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #2006: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #2097: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
  - 2026-12-19, #2332: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.