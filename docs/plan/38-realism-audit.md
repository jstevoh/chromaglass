# 38. Realism audit: what still imitates, after §18 (asked 2026-10-30)

This section is in 2 files, cut between items: `38-realism-audit.md`, `38-realism-audit-2.md`.

Asked 2026-10-30: "a physics and realism evaluation across all of the visualization code.
Can we make things more realistic?" This is the second pass of the audit §18 began on
2026-09-28. Since then the plate became a Hele-Shaw cell (18a), the lamp shines through
the dye (18b), pours add volume (18c-1), each bottle has its viscosity (18d-1), drops slump
(18m), the lamp heats (18f), milk scatters (18j), and edges come from refraction (18e, in
part). So this pass read the code as it stands, area by area (the fluid core; drops,
bubbles and films; the ferrofluid; optics and light), and kept only what is **not already
an open item** in §9, §18, §20, §29, §31, §32, §33 or §36. Where a finding sharpens an open
item it says so and names it, rather than taking a new number for the same work.

Left out on purpose: the macro closeup's 3D beads (their tops, rims and the mask), which
the "Closer 3D macro view" work owns now (14ab-6, #601).

The music's stir, from the third pass (38u, 2026-11-13; its ranked list is in section 38u,
at the foot of this file):

The glass and the grain at rest (38u-8, 38u-11, shipped) left two:

- **38u-18. A look saved before 38u-11 still slides its glass all the time** (S; Medium). The
  built-in looks are laid out where they are defined; a look the owner saved with Glass Smear
  above 0, or with none written (the old default of 0.3 filled in when it was made), reads
  back sliding constantly, or not at all where none was written. Like 38u-16: hand a saved
  look the slide cord once as it is read (`parsePresetFile` and `upgradeSaved`, lib/glassSlide.ts
  `laySlideCords`), with a mark so a cord the owner pulls stays pulled. Check: `glassstill`
  gains a saved look read back with its cord and its dial at rest.
## The top picks

- **38a-2. The head's cos⁴ and the lamp's stage fall-off, always on** (S; Medium; changes
  every look, so the Mac's eyes first). 38a keeps Hot-Spot 0 an ideal projector, lit evenly,
  so no look changed. A real one is not: the head's lens dims the frame's corners as cos⁴ of
  the field angle (a 355 mm head over the 0.133 m frame: about 9% at the corners), and the
  lamp below the condenser lights the stage as cos³ of its own angle. Both belong in
  `lampField` as the default, applied to the light and (the stage's half) to the heat, and
  Lamp Warmth's painted vignette (`plate.ts`, the Lamp warmth block: a smoothstep that
  darkens corners by up to 45% with the warmth) goes in the same PR, since that is what it
  was standing in for. *Measure:* `npm run lampfield`'s law with the cos⁴ term; the warm
  looks' corners against the vignette's, judged on the Mac.

- **38a-3. Lamp Motion has nothing real left to move** (S; Low). After 38a it moves only the
  light the gloss and the bubbles' rims are lit from (`lampDir`, the lit-from-above shading
  38h takes out). When 38h lands, Lamp Motion and the plate rock's push on the lamp
  (`lampRock`) move nothing a projector has: retire the slider (its MIDI, desk pin and
  the two looks that set it, Crowd Plate with its `dirX` patch and Soap Film), or give it a real
  thing that moves, such as the gel wheel's hand.

- ~~**38c**~~ Soap is conserved: no decay, no grid-rate spreading. Shipped 2026-10-30
  (`npm run soap`); story in `docs/plan-shipped.md` §38c. What it left:
  - **38c-1c** (S, open): `alcohol` line 3's "the rim took none" is the loss over the law, so a
    leak smaller than the air's own shortfall (5e-5 and 1.6e-4 at 120 s) reads as none. An arm with
    the air shut, where every loss is the rim's, would close it; the signed loss less the law's is
    printed meanwhile.
  - **38c-1d** (S, open): `soapheap` lines 1 and 2 now only hold that the old front has not come
    back: today's front with the carry's limit out never heaps (0.42×, teeth 0.000). A setup where
    today's front heaps without the limit would let them prove today's limit is needed.
  - **38c-1e** (S, open): `soap` lines 4a and 4b compare a second moment of 8.7e-2 against an even
    spread's ceiling of about 0.165, which squeezes the grid and step gaps they compare; read them
    at fewer steps. And `soapfront`'s `why` in `scripts/checks.json` still calls F5 to F7 owed.
- **38c-1f** (S, open): `scripts/fixtures/soapheap-old/soap.ts.txt` (frozen from `7ca0cd0`) does not export `soapStrength`, which `src/gpu/fluid.ts:62` (added by #1993, `38c-2`) and `src/gpu/fluid/layer.ts:36` (added by #2057, `47g-7`) now import, so `npm run soapheap` fails its esbuild step on `origin/main` (`6c46e85b2`).

- **38d. The ferrofluid's labyrinth from the magnetic Bond number and the sheet's own
  repulsion** (M, same cost per cell; High: it is the whole maze look). Sharpens **9aa**
  (2–3× too coarse, and the haze) and the unnumbered "the labyrinth's scale follows the gap"
  line in §15. *Now:* the maze's period is 0.045 of the plate, divided by the Maze Detail
  knob up to 3 (`src/gpu/fluid/constants.ts:217, 238`; `fluid.ts:473-476`), the same at every
  gap and field. Its long-range repulsion is a screened Ohta–Kawasaki term with
  m² = 0.16·k*² (0.04 under the hand, `HAND_SCREEN`, `constants.ts:318`;
  `wgsl/fluid/labyrinth.ts:38-51`). Its "field" is an invented uniform coil, χ 0.45
  (`MAZE_UNIFORM`), plus the magnet's saturation as e/(e+800) rather than a Langevin curve,
  times 1 + 0.25 of a noise that drifts in time (`labyrinth.ts:78-80`). The double well is
  steepened under the hand so stripes survive (`labyrinth.ts:111-114`), which is the
  interfacial tension rising with the field; and the pull and the maze's flow are rescaled
  by hand, (1 − 0.75·maze)·(1 − 0.5·spikes) (`fluid.ts:710`, `constants.ts:277, 294-295`,
  "a tuning, not physics"). *Real:* a ferrofluid layer of thickness h in a normal field is
  a sheet of dipoles that repel by μ0M²/4π·(1/r − 1/√(r² + h²)) (Jackson, Goldstein and
  Cebers 1994), unscreened at long range with the gap as the only cutoff; the stripes'
  width goes as h·exp(c/N_B) with the magnetic Bond number N_B = 2M²h/σ (Langer, Goldstein
  and Jackson 1992), so the maze is finer where the field is stronger and the gap thinner,
  read from the field at each point, with no knob. M(H) is the Langevin curve of the real
  magnets' field; σ is a material constant; the Kelvin force acts whole whatever pattern
  forms; the disorder is the initial noise, not a pattern wandering across the plate. The
  standing film's FFT (`wgsl/standing.ts`) can apply the kernel. *Measure:* the period
  against N_B at three gaps and three fields, within 15% of the law; stripes, not dots, at
  the fill where the theory says stripes.
  - **38d-1b. Thin, branched fingers** (M, open). The photos' long, wavy, branched black
    fingers are the labyrinthine instability far above onset (high N) over a pool much
    wider than the period; our pours are small drops or a ring, which give beads and worms.
    Pour bigger pools, let their edges finger, less ferrofluid per area for thin black;
    38d-3 if the screened kernel will not branch. Bar: `photism-morphogen`.
  - **38d-2. One period at each point, from the field there** (M). 38d-1 reads one period
    for the plate from the coil; the hand's magnet and a phone's fingers still draw finer
    only through their stronger push, and the gap's dome (38r-5) does not reach it. The
    Ohta–Kawasaki solve takes one m² and one α; a per-cell k* means α and m² as fields
    (`labyrinth.ts`, screenJacobi and phaseMu read them from a texture).
    - 2026-12-22, #1962: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
    - 2026-12-22, #2006: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
    - 2026-12-22, #2097: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
    - 2026-12-22, #2272: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
  - **38d-3. The dipoles' own kernel, not a screened stand-in** (M-L). The repulsion is still
    α/(k² + m²), set so its fastest wavelength is 38d-1's period; the real one is
    (μ0M²/2)·h·(1 − f(kh)) on the layer's Fourier modes, through the standing film's FFT.
    With it the model's surface stiffness has to be σ in real units too, which is also what
    the look's magnet against the coil needs (38d-1's first cut, at the wide period, saw the
    grid-unit capillarity let an 18 mT magnet gather the maze into one blob in 40 s).

- ~~**38e. Oil's surface tension in newtons a metre, and no cap at the moment it matters**~~
  (**shipped** via **38e-1** #1035, **38e-2** #1076, **38e-2b** #1093, **38e-2c** #1126;
  `npm run gap`, `npm run droplaw`, `npm run pinch`; story in `docs/plan-shipped.md` §38e-1
  and `docs/plan/archive/38-realism-audit.md`). `oilTensionOf` / `oilMobility` reads σ in N/m
  from each bottle (`oilSigma`, default `OIL_TENSION_SIGMA` 23.88 mN/m), and on the open thin
  gap `capFace.ts` lays every capillary pull unclipped at the solve's faces on a semi-implicit
  step (no `OIL_CELLS` cap). What it left open:
  38v (2026-11-21): the ferrofluid's own rounding runs by steps, with no seconds and no grid
  size in its Cahn–Hilliard mobility (`fluid.ts:1393-1401`): 9ae.
  - **38e-3** A lava lamp's wax at a measured σ of its own (paraffin against water, about
    0.04–0.05 N/m, against the 0.0239 the lamp was tuned at), after 19ak-25b says why the
    no-cool-glass control's window in the wax's weight and tension is narrow. Shortcut in the
    meantime: a look's bottle-less oil is held at the looks' tuned tension (`fluid/core.ts`
    `oilSigma`).
    *Measured on `origin/main` (`ac66a8bf`, Mac Metal; no source or check code changed):*
    - Baseline on `main`: `npm run lavawax` `3/3`, `npm run sealed` `5/5`, `npm run lavacycle`
      `5/7` (line 1 fails: plume 2 `0.71` at `40 s` beats plume 1 `0.69` at `19–20 s`, so
      `peakOf` picks `40 s`; line 5 fails: `no cool glass` turns over in minute 2 with fall
      `0.53` / rise `0.63`), `npm run lavaround` `4/5` (line 1 fails: disc oil drifts
      `4373 → 4383`, worst `0.245%` vs `0.1%`).
    - `19ak-25b` weight sweep on the `19ak-28d` `lavacycle` bars (`128²`, `120 s`, `σ = 0.0239 N/m`,
      `SEALED_TENSION = 4`): `oilWeight = 0.45` passes (`LIT` `0.69@19s → 0.14`, min-2
      `0.63/0.61`; `NOCOLD` `0.87@20s`, `0.72@40s`, min-2 `0.25/0.03`), `0.50` (`main`) fails
      lines 1 & 5, `0.60` passes (`LIT` `0.68@20s → 0.13`, min-2 `0.56/0.58`; `NOCOLD`
      `0.87@21s`, `0.64@40s`, min-2 `0.38/0.07`).
    - Paraffin `σ` sweep at `oilWeight = 0.50`: `lavawax` (`128²`, `6 s`) passes across
      `0.040–0.050 N/m` (`clear 92.0–92.1%`, `inBody 85.6–87.2%` vs `74.7–75.6%` off, `kept
      28.5%` vs `99.2%`). On `lavacycle` (`SEALED_TENSION = 4`), `0.027 N/m` fails line 1
      (`LIT 0.73@40s`, `NOCOLD 0.66@40s`, min-2 `0.47/0.20`), `0.045 N/m` fails lines 1 & 5
      (`LIT 0.78@40s`, `NOCOLD 0.35@40s`, min-2 `0.72/0.72`), and `0.050 N/m` fails line 1
      (`LIT 0.83@40s`, `NOCOLD 0.37@40s`, min-2 `0.33/0.10`); holding effective pull constant
      (`σ = 0.045 N/m`, `SEALED_TENSION = 2.124` matching `0.0239 × 4`) passes `lavacycle`
      (`LIT 0.69@19s → 0.13`, min-2 `0.60/0.57`; `NOCOLD 0.86@21s`, `0.74@40s`, min-2
      `0.07/0.02`). On `lavaround` (`256²`, `120 s`), all tested `σ` fail line 1 (`worstDiscPct
      0.227–0.246%`), and `meanRound` drops from `0.779` (`0.0239`, `4.8` bodies) to `0.688` at
      `0.045 × 4` (below `0.72`, `2.8` bodies; `0.790` at `0.040`, `0.777` at `0.050`),
      recovering to `0.733` when `capillary.ts:688` `thermoPull` is decoupled from
      `A.a.x / OIL_TENSION_SIGMA` and `0.731` at `0.045 × 2.124` (`hazeEnd 37.6%` vs `43.8–45.8%`).
    - *Blockers before code:* (1) `19ak-25b` is open and `main` is already red on `lavacycle` /
      `lavaround`; (2) `0.045 N/m × SEALED_TENSION (4)` pushes explicit `mixForce` (`27f-9s` open)
      to `7.5×` `0.0239` and `capillary.ts:688` scales upright `thermoPull` by `oilSigma /
      OIL_TENSION_SIGMA`, needing an owner decision on `SEALED_TENSION` (or `27f-9s` first) and
      real-GPU eyes on Lava Lamp; (3) routing paraffin `σ` only to Lava Lamp crosses exports in
      `src/lib/oilLay.ts` (`layLavaLamp`), `src/sim/mixWait.ts` (`MixWait`), and
      `src/gpu/solverTypes.ts` (`PlateSolver.addMix` adding `interfacial?`), and
      `scripts/lavacycle.mjs`, `scripts/lavaround.mjs`, and `scripts/lavawax.mjs` call
      `s.addMix(..., { oil: 1 })` directly (check updates belong to Claude Code).
  - **38e-3b, open. Decouple upright `thermoPull` in `capillary.ts` from `oilSigma / OIL_TENSION_SIGMA`.**
    When upright (`lamp > 0`), `src/gpu/wgsl/fluid/capillary.ts:688` derives `thermoPull` from
    `A.a.x * (OIL_THERMAL_DSIGMA / OIL_TENSION_SIGMA) / SEALED_TENSION`, which inflates
    thermal Marangoni drift by `oilSigma / OIL_TENSION_SIGMA` (`1.88×` at `0.045 N/m`) even
    though `OIL_THERMAL_DSIGMA` (`6e-5 N/(m·K)`) is independent of `σ`. Pass or compute
    `thermoPull` without scaling by `oilSigma` once `38e-3` gives bottle-less oil a `σ` other
    than `OIL_TENSION_SIGMA`.
  - **38e-2d, open. The rim's Φ from the faces' own pull, and Film Hold's push on the step**
    (from 38e-2c). rimLaplace still integrates the cells' raw pull (`capillaryAt`), not the
    faces' P (κ at the middle, on the step), so a body at the rim is answered by a slightly
    different force than the solve lays; read last step's P there (one step's lag, which the
    step's own history already carries). And mixFilm's push is a cell force with no clip on
    the open gap since 38e-2b, explicit and stiff at a two-cell film: lay it at the faces on
    the same step. *Measure:* `rimhold` and `filmhold` held, `droplaw` 5 unchanged.
    *Started:* the rim half is built on branch `claude/project-thread-n0tuds` (draft #1181,
    last push 2026-11-29 at `964e2abd`, closed 2026-12-07 as a week-idle draft by 19ak-41):
    rimLaplace takes last step's P times the change in this step's c̃ along the ring, and
    `airblow` 5 and `rimhold`'s meter carry an oil as thin as the clear liquid, each with a new
    line holding the looks' oil to the Hele-Shaw drop law 2/(1 + λ) of the thin oil within a
    fifth (the owner's choice on the 2026-11-29 card). Left: merge `main` into it (it conflicts),
    Film Hold's push at the faces, and `rimhold` and `airblow` on the Air, where main's own
    reds on them are what the branch was fixing.
    - 2026-12-17, #1680: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
    - 2026-12-17, #1937: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
    - 2026-12-17, #2006: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
    - 2026-12-17, #2097: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
    - 2026-12-17, #2272: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
  - **38e-2e, open. One law where a thread leaves a pool** (from 38e-2c). A thread's pull is
    slowed by THREAD_PULL (the frame cannot follow a pinch past about a tenth a step) and a
    wide body's is not, so where a thread meets a pool the two sides are on two laws, now
    kept apart in the spread but still meeting at the faces between them. Real: one σ, the
    pinch's time compressed some other way (a pinch's own substeps on the thread's cells, or
    the edge kept sharp enough to follow it). *Measure:* `pinch` at σ 20 and 45 reading the
    law, so the factor can go.

- **38f. The lamp's heat lifts the liquid as a force, and cools by the plate's own losses**
  (S for the force, M for the cooling; Medium: plumes on the upright looks and Lava).
  Sharpens **18a-4** (the current into the field) for the heat path, and **36e-2**. *Now:*
  heat buoyancy and the lamp's pull still ride the half-resolution current, eased 0.98 a
  step with no dt and capped at 0.002 of the plate a step (`wgsl/fluid/forces.ts:252-260`,
  `fluid.ts:385-386`), although `fluid.ts:926-934` already moved the rock to `hsBody`; so a
  plume can never outrun the cap. Cooling is a per-look dial, `heatDecay^(4·dt)` with looks
  at 0.90–0.998 (`wgsl/fluid/dye.ts:219-221`, `src/presets.ts:49, 160, 227, 348`), a time
  constant from 2.4 s to 125 s; `LAMP_HEATING` 0.24 K/s is derived for a 1 mm layer while
  the rest gap is 6 mm (`constants.ts:156, 394-401`); and temperature is clamped 0–50 with
  no unit (`thinGap.ts:589`, `forces.ts:253`). *Real:* ρgβΔT is a body force in the Darcy
  solve, like the dye's weight already is (18a-2); the layer loses heat to the glass
  (τ ≈ h²/κ, seconds) and the glass to the air and by radiation, which
  `src/lib/lampBoil.ts:38-50` already models on the CPU. *Measure:* a plume's rise speed
  against Δρgh²/(12μ); the cooling time from lampBoil's model, the same in every look.
  *Found reading it for the build (2026-10-30), before any of it was built:*
  - ~~**The heat is not carried on a thin gap.**~~ **Shipped** (38f-1, 2026-11-11): the heat
    rides the liquid as the colour does, h·T beside h through the thin solve's faces
    (`carryHeat`, heatPack in `wgsl/fluid/dye.ts`). Story in `docs/plan-shipped.md` §38f-1.
- **38g-2. Facets and Plateau borders drawn** (M, GPU; Medium-High for the straw's rafts).
  The air field still draws every pocket as a disc (`gpu/wgsl/air.ts`), so two big ones
  pressed together overlap rather than meet in a wall, and a stretched one is drawn round
  (`packedShape` is read by no shader). The wall between unequal pockets is an arc of
  curvature 1/R_s − 1/R_b (`dropWall` in `beads.ts`); the stretch is an ellipse; a pocket
  stretched past SPLIT_D necks before it tears. *Measure:* facets on a jammed raft in the lab.
  - 2026-12-22, #1931: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-22, #2006: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-22, #2097: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-22, #2272: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-25, #2272: the shared Laplace walls are in (`facet`, `arc`, `raft` pass `npm run bubbleraft`); stretched ellipses (`packedShape`), necks past `SPLIT_D`, and the Plateau border's width stay open (`docs/plan/needs/38g-2-jammed-raft-check.md`). The Mac's Metal plate has its own bubble drawing and still needs the same wall cut. `src/gpu/wgsl/plateSurface.ts` still reads only discs and rims for Physical light's thickness pass.
  - 2026-12-25, #2293: what the walls cost a real GPU's compiler now is not read (`docs/plan/needs/38g-2s-walls-cost-mac.md`).
  - 2026-12-25, #2338: the real rafts pack until the bodies share flat walls. The shared walls are in; what keeps ours from reading as a raft is mostly that there are too few pockets to press (38h-16al).
  - 2026-12-25, #2272: the check for its walls is written and red (`facet`, `arc`, `raft`). `setBubbles` need not   change for them: centre and radius are already on the GPU. Stretch, necks and the border's width   still want a check, and those do need a wider `setBubbles`.

- **38g-2t** (S, check): nothing at pull request time sees a shader grow like this, because the browser and lab checks run on main only. A node check could count each WGSL function's pasted copies through the call graph (240 for `airWallEdge` on `83df0f7`) and fail a function past a set number.

- ~~**38h**~~ *shipped 2026-10-31.* Nothing on a lit-from-below plate makes light: the
  satellite droplets are lenses (a dark band past DROP_CORE, no dot), the oil's 8% moved onto
  the shadowgraph's 1 − Δz·∇²OPL (nothing at focus), the gel is a filter (Beer–Lambert in
  Gel Wheel, no 1.5, no floor), Glossiness is the dye surface's relief gain (1 to 4× the
  real slope; no Lambert, Blinn or Schlick), the dish's and the projectors' rims are dark
  lines, and the plate draws no grain. `npm run nolight`. Story in `docs/plan-shipped.md` §38.
  - **38h-10. filmlook's projected bubble tint is read mostly on the dark band, found doing
    38h-7's film** (S, nil). `npm run filmlook` line 9 holds the projector's light through the
    film at yellow over blue -1.0, but thickening every pocket's film to the most it keeps
    moves that only to -1.2, where the camera's swings +7.0 (the table's sign turns every
    hundred nanometres). The projector's film pixels are mostly its dark band; the middle's
    tint is a level or two a channel and falls under the two levels that count a pixel. Count
    the middle by the bubble's footprint instead and hold the projector's tint to the same
    thickness swing. *Measure:* the projector's swing in filmlook's thickest-film renders.
  - **38h-13. The closeup's bubbles drawn from their circles, not the grid** (M, nil;
    built once, never landed). The closeup traces a bubble (38h-7) from the air the grid
    holds, so at a zoom past the grid a bubble's edge is the grid's staircase blurred; the
    bubble list already knows each one's centre and radius. #712 (branch
    `claude/project-thread-5onpxe`, closed unmerged 2026-11-14; found by the closed-PR sweep
    of 2026-11-29) drew them from the circles in `plateTransmit.ts` and the air splat
    (`src/gpu/air.ts`, `wgsl/air.ts`), with its check `npm run bubbleedge` (sharp at every
    zoom, the same ball's middle) and `airlens` reworked; the zoom control and the recipe
    box it first carried went to #707 and #699. *Re-carry:* `bubbleedge` first, red on
    main, then the shader hunks onto today's plate shader, with a `look` render of a held
    bubble at three zooms. Updates 38h-8.
  - **38h-8. The rest of the closeup's depth, found doing 38h-7** (M, nil). The owner's
    photos (drops/references) have two more cues the bubbles now show and the rest of the
    closeup does not. *The beads:* an oil drop in water is traced the same way (Snell into
    the oil and out, total internal reflection leaving the oil past asin(1.333/1.47), 65
    degrees, so a bright line at its contact too), but its rim and camera line are what
    `droplens` holds on the owner's Mac, so it goes with **33g-2b**, generalising
    `airWall` to two indices. *The cells:* the dye's relief bends the light the same way,
    so the dye beyond a dome is seen shifted by its slope (the lensing that shades a dome
    in a photograph); `macroDetail` has the decoded colour only, so it needs the decode
    moved to the lensed point first. The softbox reflects off an oil drop by 0.24% at
    normal incidence, so no glint there unless asked past real. *Measure:* `npm run
    closeupdepth` lines on a bead and a cell field.
  - **38h-5. What Light Play and the Second Lamp do now** (S, nil; owner's call). Light
    Play is decided (38h-7, the owner's "the lighting can do whatever is most realistic and
    useful"): the closeup photographer's softbox. The Second Lamp is open. 38h-2
    took the lamp's side off every edge, so the Second Lamp drives only its share of the hot
    spot. A real meaning for both is there to draw: a bulb whose image sits off the
    pupil's centre (the second bulb's, at `SECOND_BULB`) lights edges on one side only,
    the share `pupilPass` gives a bend added to that offset (oblique light, as a
    microscope's). It belongs in `refractionOptics` with **18e-2**, so the projected path
    shows it, and with **38a-3**, which decides Lamp Motion. *Measure:* `npm run nolight`
    line 12 with the bulb's offset in place of the lamp's position: the same edge
    brighter on one side, darker on the other, never over the flat plate plus the second
    bulb's lost share.
  - **38h-6. Light still made at an edge, found doing 38h-2** (S each, nil). The back
    plate's derived boundary adds `edge1 · edgeK · 0.25` of white and 1.6 of the dye (the
    31a shortcut, left to **31a**); the ferrofluid's glint is a fixed key light (with
    - **38j-b** (S, open): `scripts/ferrolook.mjs`, `scripts/ferrodrop.mjs`, `scripts/fingers.mjs`, and `scripts/ferrofront.mjs` surface real downstream effects of removing the fake optical depth and `0.12` floor (tracked in `docs/plan/needs/38j-ferro-checks.md`).
  - **38h-16b. The rest of the grid's hole round a bubble** (S–M, nil). 38h-16 made the projected
    plate's decode read the true column inside the rim; what follows is still open. Found doing
    38h-15. Seen on the Air's after film (2026-12-06, PR 1285): a faint ripple left on the meniscus
    ring, likely the relief (`normal0`) still read from the grid's slope there; and rimless grey
    blotches where a bubble has left and the liquid has not refilled its hole (15g-8c, the solver's).
    ~~*The ripple and the halo*~~ *shipped 2026-12-07:* the plate's relief (`near0`, the derive
    pass's slopes, and the Sobel path) by a bubble is read past the grid's hole (`bubbleRelief`,
    `wgsl/bubbleShape.ts`), RELIEF_HOLE texels past the rim, flat where that point lies by
    another bubble. Measured on an oil body on Oil & Water's plate (`npm run bubbleround` line 5):
    the ring varied 28.5 levels round a circle, 19.4 outside the rim and a 39.4 dark halo, now
    1.9, 4.0 and 4.9. The oil's index made the hole's optical-path step four times the water's,
    which is why line 4's water plate never showed it.
    *The blotches, measured (2026-12-07):* the liquid does come back (the air leaving is a sink
    in `hsDivergence`), but short of colour: a bubble shrinking 8 to 4 cells in an oil body
    leaves its freed ring 3 to 15% short of the oil's colour (water 2 to 4% short, a 4% pile at
    the rim), every total kept. It is 15g-8f's donor (what comes in counted at the least it can
    be), not a fade. Check written first: `npm run bubbleair` id `refill` (owed with `donor`).
    Still open here: the camera's inside-rim read, the liquid under a ball narrower than
    the gap, and two more reads of the grid's hole by a bubble: the back plate's relief
    (`layer1.ts`, `near1` and its Sobel at `fuv1`) and a video in the lamp's bend
    (`lampBendAt` at `fuv0`, the derive pass's path), each wanting `bubbleRelief`'s point.
    Line 5 holds the hole's facets out of the relief, not that the liquid's own relief past
    the hole is kept (its oil is one colour there); a sloped dye across the bubble would.
    The solver cuts the dye out under a bubble on its grid, so the dye the plate
    decodes is thinned over a texel and a half inside each rim and, through the bicubic
    read, a texel or two outside it. 38h-15 draws the rim from the disc and the camera's
    view through the wall reads past the ramp outside the rim (`airLiquid`). Inside the rim
    the camera still reads the field's thinned hole, and `npm run airlens`'s closeup line
    (the camera's light through a small ball's wall 0.85 to 1.05 of the liquid round it)
    leans on that: read as clear air, with `airColumn` putting back the liquid above and
    below, it is 2.09, so that line wants re-deriving from a ray traced through a ball
    (two refractions, where `2ρ·tan(turn)` lands short of the rim) before the hole is made
    sharp there. And the projector's band is
    `outColor` times a tenth, and `outColor` is the main decode at the pixel: on the dark
    ground a dim ring of thinned dye inside every band, its inner edge the grid's; between
    two bubbles closer than about two cells the grid leaves no dye at all, where the liquid
    is a thin bridge; and `airNear` flattens the relief over the field's coarse coverage.
    The fix is the same sharp hole at the main decode (`decodeFluidParts` at `fuv0`): inside
    a rim no liquid, in the ramp past it the liquid radially out where the grid's hole ends,
    for one more gather a pixel while bubbles are on (perf §46 to measure it on the Mac).
    *Measure:* `npm run bubbleround` with a line for the pair at one cell apart, the dye
    between them read against the dye round them.
    Tried building 38h-17 (2026-11-11), both kept out: (a) the main decode moved past the
    ramp (`fuv0` taken radially out to the hole's end) drew radial streaks in the liquid
    between two bubbles a few cells apart, where each pixel's nearest bubble flips and the
    stretched read lands in the other's hole; it wants the pair's own rule. (b) The camera's
    read inside the rim taken as the liquid round it put `npm run airlens`'s closeup line at
    0.50 (as clear air it was 2.09; the field's hole gives about 1): the wall's light then
    crosses the liquid twice (`airColumn` adds it above and below), so the line's re-derivation
    from a traced ray comes first. The owner's "dark-cored holes with serrated rims" in Macro
    Bead's closeup are this item: the ring between a bubble's dark core and its round rim is
    that inside read, its edge the grid's at a dozen screen pixels a texel.
    - 2026-12-22, #1870: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
    - 2026-12-22, #2006: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
    - 2026-12-22, #2097: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
    - 2026-12-22, #2272: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
  - ~~**38h-18. The projected bubble traced through its meniscus**~~ *shipped 2026-12-10* (M, high).
    The owner (2026-12-10): the bubbles are "2 color gray white things that are pixelated and
    weird... They've never been good." Measured in the lab: the projected bubble was mixed in at
    `opac * bubbleStrength * mix(0.7, 1, filmT)`, 0.51 at the looks' Bubbles 0.2, so half of
    every bubble was the solver's faceted grid hole and its glow; and its own picture had two
    levels (the plate, then a smoothstep at AIR_CORE to a tenth), black on the dye-as-light
    ground every look but two draws on. Now inside the rim the bubble is drawn whole from the
    law (`src/lib/bubbleOptics.ts`, `wgsl/bubbleOptics.ts`): a ray from the lens traced back
    through a half-round wall of water half the real gap wide (a millimetre, `airHalfGap`; the
    drops' DROP_HALF_GAP is three times that), per colour line (Cauchy water), Fresnel at both
    faces, total internal reflection, the share reflected at the glass that is trapped and
    guided along the liquid layer; on the lamp ground the lamp through the aperture, under Dark
    Field the ring light's bend, on the black ground the dye's own light in the meniscus,
    deeper where light is guided, and the ring light at its own radiance. Four supersamples
    across the pixel give the rim its sub-pixel edge. The wetting film on the glass keeps
    Iridescence's colour above a quarter, as before. `npm run bubbleoptics` (laws 7/7; lab),
    `bubblelook`, `bubbleround`, `airlens` restated on the law (see the PR's Check changes).
    - **38h-18g. Miscible poured species' index at the bubble** (S, Low). Found doing 38h-18b:
      `display` already binds WebGPU's 16-texture limit and does not bind `speciesSrc`, so
      miscible pours (glycerine, syrup) still refract as water while oil bodies (`view0.oil`)
      bend at 1.47. Pack or pass the species index into the display (or into `airGeo` /
      `oilDyeBuf`) and mix `N_WATER_RGB` toward it by `poured` share.
    - **38h-18c. GUIDE_GAPS traced** (M, Low). How far guided light runs before it leaves the
      layer is a chosen three gaps; trace it from the dye's absorbance and the glass faces.
    - **38h-18d. Dye fronts ring-lit at Dark Field 0** (S–M, Medium). On the black ground the
      bubble's meniscus takes the ring's light (AIR_RING_ON_DYE) but the dye's own edges do
      not; one rule for both.
    - **38h-18e. The closeup's bubble from the real gap** (S–M, Medium). The camera's bubble
      (closeupDepth.ts) still shapes its wall from DROP_HALF_GAP, three times the real half gap,
      so a 2.5-cell bubble is a ball to the camera and a pancake to the projector. Its
      airlens line is red on main already (2026-12-10, main's shader: the camera 1.58 of the
      liquid through the wall, bar 0.85 to 1.05): over a dark liquid the camera's wall adds
      light of its own. On an even grey of half the lamp, 1.07, the same on main's shader and
      this one.
      *Audit (2026-12-12 on `origin/main` `ec7dbf8f`, no source or check code changed — blocked on Claude Code check re-derivation/updates):*
      Baseline on `origin/main`: `npm run airlens` `10/11` (line 9 `FAIL`, `the camera 1.07 of the liquid round it from 0.4 to 0.55 of the radius, projected 0.05 at tilt 0.4 to 0.55`, bar `0.85` to `1.05`); `npm run closeupdepth` `5/5` (`middle 239.8`, `band 0 at 93 px`, `pool right - left 76.2`, `line 5 ballBlack 85.7 / 191.4 = 0.45`).
      In WGSL, `src/gpu/wgsl/plate/bubblesDrops.ts` (line 169 `let rho = dropHalfGap(fuvAir)`) feeds `tB`, `curvedB`, `softB`, `lensUv`, and `airColumn` in `closeupDepth.ts`, and `src/gpu/wgsl/bubbleShape.ts` (`bubbleColumn` line 304) keeps `dropHalfGap(fuv)` in the blend. A scratch probe (`openLab` plugin swapping both to `airHalfGap`, leaving checks unchanged) shows moving to `airHalfGap` breaks both Claude-owned checks until they are updated:
      1. `scripts/airlens.mjs` line 9 (`m.smallCam`, `2.5` cells on `192²`): `airHalfGap` at rest is `0.96` cells, making `2.5` cells a pancake (`dropFlat = 0.616`), so `ring(0.4, 0.55) / liquid` reads the flat clear window at `1.796` (bar `< 1.05`); even on the tilted wall (`tilt(0.4, 0.55) / liquid`) it reads `1.069` because `lensUv` lands inside `h.rim` where `airLiquid` reads the solver's thinned hole (the same cause of `1.07` / `1.58` on `main`, which `38h-16` noted needs line 9 re-derived from a traced ray through a ball before making the hole sharp). An actual ball (`0.8` cells) at `ring(0.4, 0.55)` reads `1.029`.
      2. `scripts/closeupdepth.mjs` (`384²`, where `airHalfGap` is `1.92` cells): line 5 (`BALL = 4` cells, written for `B / 3 = 6` cells) becomes a pancake (`dropFlat = 0.52`) whose middle has `left = 0` (black on `lampGround: 0`), dropping `ballMid / ballLiquid` from `0.45` to `3.1 / 191.4 = 0.016` (bar `0.25` to `0.70`; at `BALL = 1.3` cells it reads `96.7 / 190.6 = 0.508`); line 2 (`B = 18`, `ZOOM = 4`) narrows the meniscus from `34.5` px to `10.8` px so `prof[band]` rises to `85.4 / 118.7 = 0.719` (bar `< 0.30`; at `EDGE_ZOOM = 12` `eBand` is still `0.0` at `-8` px and `eLine(<-3)` `65.6` at `-4` px vs `eLiquid = 121.3`); line 3 (`right - left > 40`) drops to `37.2` because `2 * rho * tan(turn)` shrinks 3.2×.
      Blocked for Antigravity because rewriting/re-deriving `scripts/airlens.mjs` and `scripts/closeupdepth.mjs` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
      - 2026-12-22, #2006: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
      - 2026-12-22, #2097: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
      - 2026-12-22, #2272: `bubblesDrops.ts:169` and `bubbleShape.ts:304` now call `camBubbleHalfGap` (`0.016`), isolating them cleanly from `DROP_HALF_GAP` until Claude swaps both to `airHalfGap` together with `scripts/airlens.mjs` and `scripts/closeupdepth.mjs`.
    - **38h-18f. The back plate seen through the window** (M, Medium). The window is the ground
      the look draws on; with a second plate behind (Back Depth) it should show that plate.
  - ~~**38h-19. Nothing drawn inside a pocket of air**~~ *shipped 2026-12-11* (S, high). The
    owner's Mac film of 38h-18 (Foam Light, 2026-12-10) had small beads on the pocket's black
    window. They were Foam Light's satellite specks (drawn in the glints pass after the plate)
    and the oil beads (drawn after the bubble block). A speck of air inside a pocket of air is
    one body: the satellite step now reads the air field and a speck the pocket reaches gives
    it its gas and is born again outside (`AIR_TAKES`, lib/satellites.ts); none is born
    inside. An oil bead cannot be in the air: it enters the pocket's meniscus (entering
    coefficient positive, the flotation law) and only its liquid side shows, so the plate
    draws beads up to the pocket's drawn rim and none past it. `npm run satellites` C's pocket
    line; `npm run bubbleround` line 6.
    - **38h-19b. The water between an oil body and a pocket loses its colour** (M, Medium,
      solver). The owner's "jagged dark notches where beads or drops touch the rim" on the
      lamp looks (38h-18 film). The lab (an oil body laid touching a straw pocket on Classic,
      `scratch/notch2.mjs` in that thread): the oil body is pressed flat against the pocket
      and the thin water lens between them draws as a white sliver edged in black horns, with
      Oil Bodies' own drawing off too, so it is in the solver's fields, not the plate. The
      likely cause is the air's carries (15g-8f donor rule, 38h-16b refill, both owed in
      `npm run bubbleair`): the lens's dye leaves with the air and the oil blocks it coming
      back. Fix there, not by masking the plate.
      *Rebuilt 2026-12-11* (`scratch/notch.mjs`, copied to
      /mnt/project-files/handoff/bubbles-rest-2026-12-11/): Classic, 128², a body of radius
      0.06 with a straw pocket of 0.05 grown into its side over twenty steps and held thirty,
      drawn at 1728 px a plate. The notch shows (a white strip between the body's flat face and
      the pocket, the rim's band missing along it, jagged ends). Ruled out: the air stamp's soft
      edge (soft 0.02 in place of 0.25 draws the same) and the oil's mix staying under the air
      (15g-8e's mix, built: the same picture). The solver's line through the contact: the
      body's face at mix 0.5 near 0.486, the water lens's two cells at 0.64 and 0.50 of the
      pool's 0.81 dye, then the hole; the drawn rim near 0.494. So the lens has lost a third of
      its colour, but the strip is drawn white, brighter than that liquid: the rim's band
      itself comes out lamp-white where the liquid beside it is the oil body. Next: draw the
      band's liquid read (liqB, COLUMN_HOLE past the rim) and bubbleLight's trapped share over
      an oil body, and the entering physics (oil on water against air, E > 0: the water film
      between a body and a pocket drains and the oil meets the air with its own meniscus,
      as dark as the water's).
      *Shipped 2026-12-11* (`npm run bubblenotch`): it was the plate after all, and not the
      bubble's optics. Crisp Edges reads each pixel of the oil's tanh band at the band's edge on
      its own side, a cell or two out; beside a pocket the water's side of that is the grid's
      hole, so the lens read the lamp (249/236/240 where the lens's own colour is 193/104/130)
      and the rim's band went missing along it. With Crisp Edges off the plate drew lens and
      rim whole. Now the move stops short of the air (layer0.ts: pulled back by four times the
      air the field has at the moved point beyond the pixel's own). Lamp-white pixels by the
      body 58% → 0%, the rim facing the body 244 → 0 levels lighter than facing away, its band
      within 1.25 px of its place elsewhere. The Metal film (pre-#1435 against this, page
      https://claude.ai/artifact/XLnMgHD6CQ8DPyrtG5VQBh) then showed small dark spikes where
      Classic's drops meet a rim: the pocket's disc was looked up at the crisp-moved point too,
      so it is now read at the unmoved one (bubblesDrops.ts, rim0): 7 dark pixels by the body
      → 0. Still on that film, Oil & Water's oil-touch take: a dark blob of clear oil at one
      side of the pocket and dark radial streaks in the ring just outside its rim, where the
      plate reads the liquid radially past the grid's hole (bubbleColumn, COLUMN_HOLE) and the
      oil beside it changes with the angle; both open as 38h-19g. Left: two faint pink glints where the
      lens's ends meet the rim, a few pixels each; the water lens itself still carries two
      thirds of the pool's dye (the 15g-8f donor rule, owed in `npm run bubbleair`).
    - **38h-19c. Oil Bodies cling to a pocket and trail it** (M–L, Medium, solver). The
      owner's "dye hole sticks out past the round bubble" in Oil & Water 0.8: the dark tails
      are clear oil hugging the pocket (a dark oil body in the lab bridges to the pocket's rim
      within twenty steps). The oil's mix carry does not take the air (15g-8e `mix`, owed: an
      oil pool keeps 0.149 of its oil under a bubble), and the phase field sees no oil–air
      tension, so oil wets the hole's edge as if spreading were favourable. Real oils on
      water against air have a negative spreading coefficient: a lens at the meniscus, not a
      film round it. Build 15g-8e `mix`, then give the phase an oil–air tension at the hole.
      *First half shipped 2026-12-11:* the oil's mix takes the air (15g-8e `mix`, 0.220 → -0.008
      left in a whole bubble's middle), so a pocket no longer keeps the oil it lands on while its
      colour leaves. The lab's moving pocket through a body's edge (`scratch/oiltail.mjs`) drew
      no clear oil on main or with this; oil left within three cells of its rim outside the body
      7 → 4 cells. The oil–air tension (a lens at the meniscus, Cahn–Hilliard with a wetting
      condition at the air) is still open, and whether the Mac's tails are gone is the film's.
      *The physics, for whoever builds it:* the entering coefficient E = σ_aw + σ_ow − σ_oa is
      positive for a mineral oil on water (about 72 + 50 − 30 mN/m), so oil does attach to a
      pocket's meniscus: a body that bridges to a pocket's rim is flotation, the real thing, and
      must stay. The spreading coefficient S = σ_aw − σ_ow − σ_oa is negative (about −8), so it
      stops as a lens with Neumann's angles (cos θ = (σ_aw − σ_oa)/σ_ow ≈ 0.84 through the oil),
      not a film run all round the rim. The wetting condition at the hole is that angle, not a
      repulsion. Build it only if the Mac film (Oil & Water, pre-#1435 against now) still shows
      the tails after 15g-8e; the lab never drew them.
    - **38h-19e. The rim is twice the real shows' width** (S–M, Medium). On the lamp looks
      the dark wall of a 6 mm pocket is about 16% of its radius (half the 2 mm gap); the real
      shows' rims are hairlines. Measure a real watch glass's gap and the projector's
      aperture before changing either: both move every look.
      *Measured 2026-12-11, kept.* A pocket's dark wall is its meniscus, about half the gap
      wide whatever the pocket's size (under the projection lens's narrow aperture nearly all
      of the half-round bends the lamp off it), so the wall's share of the radius is
      ρ/R: a hairline on a big pocket, a sixth of a 6 mm one. What sets the width is the gap
      against the dish, and the one real show here with its dish in frame is Liquid Light Lab's
      overhead projection (sRCtWxj0zIc, 1920×1080, the disc about 385 px): two small pockets
      at 0:36, 11 px across, have dark walls 2.5–3 px wide, 0.007–0.008 of the disc, and an oil
      body's wall at 0:52 is 5 px, 0.013 (codec blur adds about a pixel). Ours is 0.005 of the
      plate (1 mm on 0.2 m). So the real gap is, if anything, deeper than 2 mm, not shallower,
      and the JLS film's hairlines are big pockets (R/ρ over ten), not a thinner wall. The
      gap stays. What the real dishes have that ours does not is a gap that thins toward the
      rim (two watch glasses of different curvature), so a pocket near the edge has a thinner
      wall: 38r's curved glasses, off by default, are where that lives.
    - **38h-19g. Beside an oil body on Oil & Water: a dark blob and radial streaks** (M,
      Medium). The Metal film of 2026-12-11 (oil-touch take: a straw pocket blown into an oil
      drop's side). After 38h-19b and 15g-8e the big ragged dark halo is gone, but a smaller
      jagged dark blob stays at one side of the pocket (clear oil left against it: on a
      dye-as-light ground clear liquid is black), and the ring a few cells outside the rim has
      dark radial streaks: the plate reads that ring radially out past the grid's hole
      (bubbleColumn, COLUMN_HOLE 3), which by an oil body lands on oil at some angles and water
      at others. The blob is 38h-19c's question (oil should stop as a lens at Neumann's angle,
      not cling); the streaks want the ring read at the hole's edge along the liquid's own
      boundary, not along the ray. Lab repro first: `scripts/bubblenotch.mjs`'s plate with
      Oil & Water's look.
      *Streaks shipped 2026-12-11:* in the lab (a pocket of 6 cells pressed into an oil body
      of 10 on Oil & Water) the oil's dark edge ran into the rim as a straight radial cut:
      every pixel of the band from the rim to COLUMN_HOLE out read the one point at the
      hole's edge on its ray. `pastHole` (wgsl/bubbleShape.ts) now mirrors the liquid past
      the edge into the band, for the colour and the relief, so the oil's edge curves into
      the rim; along the rays where the ring varies the band now spreads 47 levels (the old
      read 3), with no halo (`npm run bubblespoke`, two controls). Tried and dropped: pressing
      a band two holes wide onto the one past it; the air field names a bubble only about a
      hole past its rim, so the read stopped on the field's square skirt. *Open:* the dark
      blob. The lab, with a still or a moving pocket in or beside an oil body, draws none;
      the Metal take's blob reached about a third of the radius past the rim, about where
      the hole's edge lies on a pocket of ten cells, so it may be the same band (a dark oil
      edge copied in along every ray of one side) or the solver's own liquid: clear oil held
      against the pocket (38h-19c's second half, the oil–air tension at the hole) or colour
      short after a refill (15g-8f). A Metal take after this ships tells which.
    - **38h-19f. Beads pushed out to a pocket's rim** (S, Low). 38h-19 hides the part of a
      bead past the pocket's rim; the bead itself should be carried out to the meniscus and
      held there (flotation), on the CPU where both lists live (lib/beads.ts, lib/bubbles.ts).
- **38h-16d** (M, open): a ball's own volume in the bookkeeping. `syncGap`, `inject` and the
  dissolve's Laplace pressure still treat every pocket as a pancake (V = πr²b, 2σ/b); a ball's
  are 4/3πr³ and 2σ/r.
  - 2026-12-25, #2272: (a ball's own volume in `syncGap`, `inject` and the dissolve's Laplace pressure) is   not in this PR. Conserving volume, not area, changes what four lines of `npm run bubblephysics`   expect (two merged radii, the tear's ratio, the melt clock), and an existing check's expectation   changes only on the owner's answer: `docs/plan/needs/38h-16d-volume-checks-owner.md`.

- **38h-16h** (S, open): the ring deposit (`fluidSimulation.ts`) skips pockets under 0.7 cells,
  which are now most of the music's.
  - 2026-12-25, #2272: is overtaken by 38h-16f and is not shipped: close it into 15g-8c. It asked that the   CPU's ring deposit (`depositBubbleRims`, Thin Gap off only) stop skipping pockets under 0.7   cells, written when `airExclude` deleted the dye under a pocket. Since 38h-16f (2026-12-24) the   solver hands that dye to the liquid beside the pocket itself. Measured here in the lab with Thin   Gap off and no CPU deposit at all (128², a dyed pool, 40 steps): the plate's dye total moves   +0.030% under a still 6.4-cell bubble, +0.341% under one drifting a fifth of the plate, −0.004%   under sixteen half-cell pockets and −0.058% with those drifting. So a ring for the small pockets   would add their dye a second time. It was built, measured and taken back out before the push.   The same reading says the deposit main already makes above 0.7 cells is now a second helping   too (a 6.4-cell bubble put down whole on a pool of depth 1 would add about π·6.4² ≈ 129 units,   worked not measured): that is 15g-8c's "then the CPU's half goes", whose owed lines are in   `npm run bubbleair` (`oldplate`). 15g-8c is no longer waiting on the old carries' accounting   for the dye total; what is left of it is removing the deposit and the hole's fill line.

- **38h-16i** (S, open): the dark ring's width is the meniscus's, about 0.65 of the half-gap
  past the lens's cut, whatever the pocket's size: about 1 mm in the curved dish's 3 mm middle.
  The thin layers of real shows (well under 1 mm) give rings a third as wide. The gap follows
  `liquidMl` and `coverWeight`; whether the looks should hold less liquid is the owner's call.
  - 2026-12-23, #2028: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-23, #2097: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-24, #2115: not started; it still waits on the owner's verdict on the grey rings films.
  - 2026-12-23, #2272: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-24, #2272: not started; it still waits on the owner's verdict on the grey rings films.
  - 2026-12-25, #2338: on this film the dark band is 34% of the radius at about 9% of the brightness round it. On a real dome of bubble the rim is 18% of the radius at about 65%. This supports the thinner layer, with the caution above about what the real bodies are; the owner's call stands.
  - 2026-12-25, #2349: in close up the dark band and the bright spot are already near a real dome's, with the dye showing through and the glint off center. The black ring and flat white disc are a fault of normal zoom, where a bubble is small on the screen, so a change to the optics should be judged there first and should not cost the close up.

- **38h-16n** (M, open): one albedo (0.16, a carbon pigment's) stands for every colourant and
  every channel. A dissolved dye scatters far less (a share near 0.001 to 0.01), a pigment
  scatters most in its own pass band, and a fluorescent dye moves light between channels
  (rhodamine B in water re-emits 0.31 of what it absorbs, fluorescein up to 0.9). Give each
  colourant its own albedo per channel, and fluorescence its own term.

- **38h-16o** (M, open): the layer's light is a filled, uniform guide with isotropic scatter:
  the dye round the pocket is taken as the dye everywhere within a few gaps, and the guided
  light as even in angle. Trace it through the solver's dye instead (with 38h-18c), so a ring
  beside a dark pool differs from one beside a pale one.

- **38h-16p** (S, open): other menisci, drop edges and satellites also turn lamp light into the
  guide (and out of it); only the dye's scatter feeds it today.

- **38h-16q** (S, open): milk's haze does not reach the pocket: `milkScatter` is set only in
  `plate/layer0.ts`, so the bubble block reads 0 and a bubble in milk gets no layer light from
  the fat's scatter, the strongest scatterer on the plate.

- **38h-16r** (S, open): under the dark-field stop the layer's light is switched off with the
  bright field (the wall's mirror stays, and shows the ring light there in place of the lamp),
  and the dye-as-light ground has neither the layer's light nor the mirror. Both exist there in
  life (the stop does not block the guide).

- **38h-16s** (S, open): the dye's scattered light is also seen directly, as a faint veil over
  dyed liquid (about the scattered share times NA²/4n² of the lamp); only the trapped ring
  shows it today.

- **38h-16t** (M, open, the owner's call): the projector's veiling glare and the room's bounce.
  A projected show's contrast is a few hundred to one, which lifts every black on the screen to
  roughly 17 to 27 of 255: the likely main reason real footage never shows a pure black ring.
  It changes every look's blacks, so it is the owner's choice whether and how much.
  - 2026-12-25, #2338: part of that 65% is the room and the projector's own glare lifting the black in a filmed show, which our film does not have.

- **38h-16u** (M, open): the slope loss the live projector path draws (`oplPupilLoss`) is a
  painted ramp with a clamp at 0.85, not the lamp's overlap with the aperture; replace it with
  `lampPass` of the bend on the screen's curve. It changes every look with Edge Relief, so it
  needs films and the owner's eyes. The projector branch of `edgePass` is drawn by no path.

- **38h-16x** (S, open): a pocket under a texel in radius lands between texel centres or on one, so
  its air in the field varies by position (±7% at two texels in radius, more below; the mean over
  positions is right).

- **38h-16y** (S, open; goes with 15g-8c): the old plate's ring deposit reads the mirror's cells half
  a cell off where the bubble is drawn (the list is in cells, the mirror's cells are centred at
  i + 0.5), and takes "the pocket that was here" as the largest old pocket within two cells, which
  for a small pocket beside a big one is the neighbour. Both go when the deposit goes.

- **38h-16z** (S, open): a rig that hands a hole in as the whole column (a share of exactly 1, lab
  rigs only) keeps the old soft disc, 0.7688 of its area. The rigs should pack a real share.
  - 2026-12-25, #2307: (the one in `25-bubble-carry.md`): stays open. Its reading shipped as 38h-16ah; the   fix it names (the dye's carry for the other fields) was built, measured and not shipped, for   the numbers above. It waits on 38h-16ag. Its lines are `liquids` and `chem` in `--owed` of   `npm run bubblecarry`.
  - 2026-12-25, #2307: the id is used twice. `25-38h-16e-pocket-air-volume.md` gave it to a rig that   hands a hole in as the whole column; `25-bubble-carry.md` to the carry of the other fields.   This entry means the second. The plan run should give one of them a new id.

- **38h-16af** `setBubbles`' third number (how soft a bubble's rim is) is read by nothing now. It stays in
  the signature because about thirty rigs and `src/sim/speciesPoll.ts` pass it. Remove it from all of them
  in one pure sweep.
  - 2026-12-25, #2307: the check's rig still hands `setBubbles` a third number, which nothing reads.

- **38h-16ag** (L, Claude, open): on the old plate the air's displacement is counted twice, by
  the carry along the projection's source and sink and by `airExclude`'s lift and levelling. A
  growing bubble adds 0.573% of the plate's dye and takes 0.402% of a poured liquid and 0.339% of
  the chemistry. Needs the face-centred projection and flux carry of 38h-16ab; a fix inside
  `macCormackAir` was tried four ways (above) and should not be tried a fifth. Done when
  `grow` comes out of `--owed` of `npm run bubblecarry`.

- **38h-16ai** (S, Claude, open): the poured liquids and the chemistry never meet `airExclude`, so
  their share stays in the cells a bubble stands on, where there is no liquid to hold it. Their
  totals keep through a put-down for that reason alone (+0.006%, +0.038%). Whether a poured
  liquid's field is an amount in the cell (and should be lifted, as the dye is) or a fraction of
  the liquid there (and should be left, and drawn as nothing under air) decides how 38h-16z is
  finished; read `stepLiquids` and what draws them before building either.

- **38h-16aj** (S, Claude, open): `npm run bubblecarry` reads the old plate without Oil Bodies.
  With Oil Bodies on, the dye, the liquids and the chemistry cross faces (`bodyAdvect`,
  `carryShares`) and only the dye meets `airExclude`; no line reads their totals under a bubble
  there, nor the oil's.

- **38h-16ak** (S, Claude, open): the chemistry's second channel is the worst reading on the
  page (4.3% lost to one drifting bubble) because it is the thinnest pool (94.6 against the
  first channel's 4286): a small amount with a sharp edge. A look that seeds a chemical clock
  under a crowd of bubbles could lose its autocatalyst this way; worth one film on a real GPU
  once 38h-16z is finished, to see whether the clock stalls round bubbles today.

- **38h-16aa** (S, Claude, open): putting a bubble down adds 0.043% of the plate's dye (0.028% for
  the drifting one's), all of it on the step the air arrives and none after. With the
  air's push off it reads 0.000%. The push carries dyed liquid outward past the pool's edge while
  `airExclude`'s levelling also puts the footprint's whole amount back into the level, so the
  ring the push moved is counted twice. Inside the 0.1% bar, and one-off for each bubble, but a
  look that spawns hundreds adds it each time. The levelling should lift by what the air
  displaced less what the flow already carried out.
  - 2026-12-25, #2307: the dye's put-down now reads +0.055% for a bubble 0.05 across (it read +0.043%   before 38h-16ae gave the pocket its own volume). Same cause as 38h-16ag, seen on one step.

- **38h-16ab** (M, Claude, open): the hold in (2) is a shortcut. It gives up a press's thinning
  in the two cells beside a moving bubble's edge for the step it moves, and its reach is the
  stencil of this projection written down by hand. The real quantity is the divergence the
  projection left, which is known from the pressure it solved: read the carry's divergence from
  that (or move the old plate's projection to faces, as the thin gap's is) and the hold goes.
  It is also what is left of the drift's error: after the put-down the drifting bubble still
  loses 0.018% over its sixty steps, about 0.0003% a step where main made 0.0017% a step, so a
  bubble that drifts for six hundred steps would pass the bar's 0.1% the other way.
  - 2026-12-25, #2307: stays open, and is now the way to 38h-16ag and 38h-16z both. Its first reading   (the carry's divergence read from the pressure the projection solved) was tried in two forms   (the whole divergence with a flux-form source; the same less the liquid share's own) and both   lose more than the hold does. Its second reading (the projection on faces) is the one to   build, as one piece with the flux carry; size L, not M.

- **38h-16ac** (S, Claude, open): with no air at all the old plate's dye total falls 0.003% over
  sixty steps on this plate (the probe with the push off). Not the air's; the plain carry's
  clamp or the edge of the plate. Small, and worth a line in a conservation check.
  - 2026-12-25, #2307: `npm run bubblecarry` now holds the line it asked for: with no bubble sixty steps   keep each family to 0.02% (the dye reads -0.003%, the others 0.000%).

- **38h-16ad** (S, Claude, open): from the skeptic's pass on the check. The `oldplate` total
  lines would also read green if the air's push on the old plate's flow were lost, since the
  carry then falls back to the plain kernel and reads 0.000% and -0.003%; the `press` lines that
  read the flow round a bubble run the thin gap. Give the old plate's drifting run a flow line
  (the liquid goes round the bubble, a number chosen before it is read). And no `oldplate` line
  reads where the dye is, only its total: a thin wake could be offset by the level elsewhere
  (`runIn` already returns the lowest and highest cell).

- **38h-16al** (M, open): the plate's crowd is too thin and stops too small. Real dishes hold bodies over 10 to 38% of their area with the largest at 10 to 28% of the diameter; Classic's cover is about 4% and its largest under 6%. Real sizes spread by joining and by what the hand pours, so the spread should come from pockets that live long enough to join and from larger pours of oil, not from a wider random draw at birth. *Measure:* cover, p90 and largest, on a film or a lab frame, against the table above.
  - 2026-12-25, #2349: stands for air. Counting our oil drops as well, the largest body is about 15% of the dish and the cover very roughly 9%, estimated by hand from one frame, against 10 to 38% in the real dishes.

- **38h-16am** (M, open): a body holds no other body. In the 1969 dish small discs ride inside big ones, slide to the wall and outlive the big one's joining with a neighbor: one liquid carried inside a drop of another. None of ours sits inside another. Pockets push each other apart when they overlap (`bubbleStep.ts`), which is right for air against air, so this belongs to the oil: a drop of the dish's water carried inside an oil body, not a pocket drawn within a pocket.
  - 2026-12-25, #2349: mostly answered. Our oil drops already hold air bubbles, and at least one holds another drop. What is left is how seldom it happens, which follows from the thin crowd (38h-16al); a candidate to close into it.

- **38h-16an** (S, open): the inside of a bubble looks still. In the soap bubble's clip swirls keep turning while the edge holds, with as much fine detail inside as round it, and two large domes show the same with less. On a soap bubble that is the film itself flowing, driven by differences in its surface tension; a pocket between glasses has only the thin wetting film left on each glass. Read first how much that film's dye moves under one of our large pockets now, before building anything.

- **38h-16ao** (S, check): nothing measures a look's body sizes and cover, so a change that thins the crowd goes unseen. The measuring script is a scratch tool; a lab check would read the pocket list and the oil field directly.

- **38h-16av** (S, open): two of our oil drops take about 2 s to pull round after their neck opens, where real ones in the 1969 dish take about a third of a second. One joining, read by eye at six frames a second. Time it in the lab against the drops' size, the surface tension and the thickness of the liquid before changing anything: a drop squeezed between glasses is slowed by both walls, and the real dish's gap is not known.

- **38h-16aw** (S, open): in Classic's close up, torn grey-white patches stand beside the clear bubbles and compete with them. What draws them was not looked into; the clean bubbles in the same frames say it is not the bubble's own optics.
- **38i. Milk's forward scatter takes light from the beam, it does not add it** (S–M, low;
  Medium on the milk looks: today a bright rim rings every pool). After **18j**; sharpens
  **18d-7** and **18d-12c**. *Now:* the direct beam is extinguished by
  exp(−(0.85, 0.95, 1.2)·0.9·sc·gap), then a forward halo 0.08·halo·exp(−0.6·sc) is *added*,
  so transmission passes 1 just outside a pool; the halo is a 4-tap blur at a fixed 0.020
  of the screen whatever the gap or zoom (`plate.ts:615-648`); and the colour of the
  extinction is Rayleigh–Gans, λ^−1.5 for casein, while the reflectance a few hundred lines
  up treats the fat globules as flat Mie scatterers (`:193-197`), two models of one liquid.
  *Real:* light scattered forward inside the lens's acceptance cone is light moved from the
  direct beam, so direct + forward ≤ 1 at every pixel, and the halo's radius is the gap
  times the tangent of the half-acceptance angle, in plate units. *Measure:* no pixel of a
  milk pool's surround above clear liquid; the halo's width doubles with the gap.

- **38j. The ferrofluid is black by its thickness, not by its distance from an edge** (S–M,
  low; Medium: rim width, the haze's colour, the domes' feet). Sharpens **9aa**, **29b**
  (after 9ab). *Now:* its optical depth is 1.2 + 12·t^1.3, with t the number of cells
  inside its half-full line, through an invented spectrum (0.45, 0.7, 1.0)
  (`plate.ts:2855-2857`); its strands read the phase instead (`:3041-3060`). *Real:*
  Beer–Lambert through the actual column: a magnetite colloid is opaque in tens of
  microns, so a millimetre layer is black and only a meniscus or strand under about 50 µm
  shows brown. The height is already packed for the display by the standing film and the
  drop (`ferroDrop.ts`'s pack). *Measure:* brown only where the column is under 50 µm, at
  two magnets.

## Smaller, each worth doing when its area is open

- **38k. The spikes' onset and the magnets' field, in tesla.** ~~Fields add, the onset
  worked out~~ **shipped** (#630): several magnets add as vectors, and the liquid's onset,
  Cowley and Rosensweig's field for EFH1 under water through the layer's inner field, is
  4.0 mT (`SPIKE_ONSET` since 38k-7, a share of 0.033), held to an independent solution by
  `npm run disc` 13/13. The plate runs on it since 38k-7 (shipped as #1055, the re-carry of #662). Story
  in `docs/plan-shipped.md` §38k.
  - **38k-1. A Magnetite dial** (S–M; Medium, the owner's call). The ferrofluid's loading
    φ sets Ms and χ together (both in proportion to φ; EFH1 is about 8%), so one dial
    from very dilute (no field raises domes: Ms under Mc) to very loaded (past real, 20%
    and over) moves the onset, the pull (Kelvin's χ in `MAGNET_GAIN`) and the density.
    Needs `SPIKE_ONSET` as a uniform (shared.ts's `spikeAmp`, the film's lift, `fluid.ts`'s
    film gate) and `fluid.ts` is 99.6 KB, so a split first (19ai-10).
  - **38k-2. The pitch and the tension are one number** (S; Low-Medium). The domes' pitch
    (`SPIKE_PITCH`, 8 mm) sets l_c, so the onset reads σ = Δρ g l_c² = 3.3 mN/m for EFH1
    under water: low for a hydrocarbon against water (10–30 mN/m without surfactant at the
    interface). A measured σ would set the pitch (2π l_c, about 14 mm at 10 mN/m) and the
    onset (5.3 mT) together; the pitch is the look's today.
  - **38k-4. The ramp past the onset** (S). `SPIKE_FULL` keeps the old proportion (1.94 ×
    the onset) when 38k-7 moves it: the solver's gate as domes arrive, not their height, which the film's
    lift makes. The subcritical jump and its hysteresis are 9t-3's.
  - **38k-5. The looks' own magnets in the dome checks** (S). `spikes` and `fingers` used
    Magnet Garden's own magnet as their control under the onset; at the real onset (38k-7)
    it is 4.6× past it, so the control becomes a magnet at 0.8 of the onset, whose pull is
    about 3% of Garden's. Add Garden's own magnet as a case that must raise domes, its bar
    set from the Mac's first reading.
- ~~**38l. The glass springs back by the second, not by the frame**~~ — **Shipped, this PR**
  (the glass opens against the film's suction, k(h₀ − h)(h/h_s)³ with Press Lift read at
  the film a full press leaves, STEFAN_FILM 0.30 (38l-4); the dt half already held on a thin gap;
  `npm run stefan`; story in `docs/plan-shipped.md` §38l).
  - **38l-1. The liquid's viscosity in the press and the lift** (S; Low-Medium). Stefan's
    rate goes as 1/μ, and neither the press's closing nor the lift reads the liquid under
    the palm: glycerine presses and lifts as water does. hsPrep's per-cell μ is there to
    read. Found building 38l.
  - **38l-5. A light press barely dents** (M; Medium). Since 38l a held press settles at a
    dent linear in how hard it presses (F/K), where before even a light press dug deep.
    The Mac's lighter recipe (one r30 disc at 0.004 every 60 ms, far lighter than the
    Press tool) went to 0.0129 before and 0.0292 after, and a phone's finger presses are
    lighter still. The press is laid as a gap change a frame, not a force: model the
    hand's press as a force over time (the third option the owner was offered), so a
    soft, long press digs as a soft hand on stiff glass does. Found filming 38l-4.
    38v (2026-11-21): the release too. `squish.ts:705-736` lets Bass Press go in one step; the
    cosine release (`:535-582`, `KICK_RELEASE` 1/3 s at `:478`) runs only for the multi-disc
    kick or off a thin gap (`fluidSimulation.ts:2156-2178`). A glass let go rises only as fast
    as the liquid flows back under it, Stefan's dh/dt = 2h³(F − K(h0 − h))/(3πμR⁴). Release
    through the same gap spring the press uses. Check: after release the gap follows the
    spring's curve, and the rate halves when μ doubles. (S–M; Medium; from RS-42.)
  - **38l-6. The lift's step reads the film at its start** (S; Low). `squeezeUpdate` (and
    the sheet's share in `lib/sheet.ts`) takes 1 − (1 − k)^((h/h_s)³) with the depth held
    at the step's start, so the glass lags where it opens fastest, the snap once a peeled
    press passes h_s: `npm run stefan` reads 2.14% of the press between 60 and 120 frames a
    second at 1 s (bar 3%). A midpoint step (the half step's gap, then the whole step's
    share) takes it to 0.1% in a model, but tried here it moved stefan's "the rate is
    k(h/h_s)³" line, which reads the rate at the step's start with the lab's big spring
    (0.02 a step), 16% off: that line has to read the rate at the step's middle, and the
    sheet and its check take the same step. Found building 38l-4.

- **38n-2. The film's colour at its real thickness** (S, GPU; Medium, the owner's eyes; judging skipped 2026-11-29, 54h-2, so the PR that builds it chooses). A
  pocket moving at a millimetre a second in the default oil lays a film of tens of microns,
  far past interference (the table ends at 1.26 µm), so a real pocket between glasses shows
  no thin-film colour. The plate still maps the film's log thickness onto the old 0.35–1
  colour range: the order follows the flow, the scale is a look. Either Iridescence names
  that scale as a dial past nature, or the film goes through the Airy table at its real
  thickness and bubbles go clear.
- **38n-3. The rock tilts the air too** (S; Low). Bubbles climb by the hold's tilt only
  (`plateSin(tilt, 0)`); the solver also takes the rock's swing (`plateSin(hold, swing)`).

- **38o. The soap film's named shortcuts become items** — *numbered 2026-10-30 as 32f–32j; 32f
  (the frame's border) and 32g (black spots) shipped, 32h–32j open.* (M each; Medium: the lace).
  §32's notes (lines 51–59) name five shortcuts with no open ids: in-plane gravity on a flat
  plate, ζ 1.5 compressing minutes into 30 s (`src/lib/soapFilm.ts:74`,
  `src/gpu/soapFilm.ts:34`), uniform evaporation, rupture as a 0.5 s relaxation to 8 nm, and
  no surfactant transport. The two that set the lace are evaporation (real thinning is
  Plateau-border suction and marginal regeneration at the frame) and rupture (a hole
  nucleates where the film is thinnest, then opens at Culick's speed, which *is* right for
  a free film). Number them in §32 when its next thread opens.

- ~~**38p. Light summed where it is light**~~ (shipped 2026-11-27 with **18k-linear** and
  **16c-linear**, `npm run linearlight`; the leftovers are **38p-1** and **38p-2** below).
  (M, re-baseline; Medium on two projectors, beams
  and the lumia). Names the sites for **18k-linear** and **16c-linear**: the canvas is
  `bgra8unorm`, not `-srgb` (`src/gpu/stage.ts:43`), so the six-band sums
  (`plate.ts:150-153`), the two projectors' add (`:3298`), screen-over (`:2141-2143`), the beams
  (`wgsl/output.ts:287`) and the camera's bloom (`wgsl/camera.ts:128-130`) add encoded values.
  Beer–Lambert's powers commute with the encode, so the dye's depth is right either way;
  the bias is only in sums (a guess of 20–40% too bright in the mids).
  38v (2026-11-21): two sites where it shows: `plate.ts:2755` adds the linear studio light to
  the encoded `edgeLit`, and the drop's total-reflection switch (`ferroDrop.ts:363-374`):
  29a-6.
  Shipped 2026-11-27: `wgsl/plateLight.ts` (lightOf, displayOf, mixLight exact at both ends,
  addLight, and the six bands of Spectral Mix summed on light). Lamp Ground's fades
  (onGround, groundOf, chemOnGround, the closeup's liquidPart), the mixer's faders
  (mixLevelled), the LED ring and lumia as beams (screenOver) and the lumia in the lamp, the camera's depth of
  field and bloom (its knee 0.55 of display values, 0.268 of light) take them. A mixer level
  is a dimmer: its share of the light is the level to the 2.2 (`levelShare`), so half a
  fader looks half and a fader at next to nothing lays next to nothing (`npm run mixer`). The two projectors' add had
  shipped with 51a (#1012, `wallAdd`). `npm run linearlight` 6/6 (halfway 0.730 where
  display values read 0.5; two half lights 0.685 where they read white); `npm run lamp`
  line 6 asks for half of each light. Saved looks are at Lamp Ground 0 or 1 and every row
  at level 1, so the fades move none of them; what moved is the PR's table.
  - **38p-1. The projector pass's beams add as light** (S–M; Low: only the stage's beam
    mode). `wgsl/output.ts` lays each surface and beam by the GPU's blend
    (`gpu/output.ts`, one / one-minus-src-alpha) into the encoded canvas, so two beams on one
    wall add display values. The fix is an `-srgb` view of the canvas texture for that pass
    (configure `viewFormats`), the shader decoding what it samples with the piecewise curve,
    so a lone surface round-trips to the bit. Check: two half-white beams overlapping read
    0.685 of display, one beam unchanged.
  - **38p-2. What is still summed in display values on purpose** (S each; Low). Highlights
    drawn at a size in display values: the ferro glint and the domes' rays (the `pc +=`
    lines in `plate.ts`'s phase branch), the photo style's speculars, the thin film's sheen
    (`plateThinFilm.ts`, 0.08), a bead's glow (`glowC`), the bubbles' six-sample rim
    average, the film projector's row (`plateFilm.ts`), and the closeup ferro drop's
    reflection (Fresnel's F scaling display values, and the studio light added to `edgeLit`,
    38v's site): taken to light it moved the drop's brightest 60 pixels off the key's side
    (`npm run ferrodrop`, -0.07, -0.93 radii), so it goes with 29a-6's switch and that
    look's pictures. Each is a highlight whose strength
    was set by eye on display values, so moving it re-tunes every look that has it: do each
    with that look's pictures. The second plate's blends on the black ground (screen,
    lighter, multiply, exclusion) and a mixer row's Blend picker (Screen, Add, Multiply,
    Key) stay display-value operations: they are a named operation, not two lights
    (taken to light, `npm run mixer` could no longer tell Screen from Add on its plate), and on the lamp ground the second plate is
    already a filter (a product).

- **38q. The camera's lens, not a grade** (S–M; Medium on the camera looks). Sharpens
  **31a**, **31e**. ACES on an 8-bit scene (`52-2` #1109 puts `Light > 0` in half-float
  linear light), smoothstep vignette and opacity-driven CoC (`31f-1` #1427 adds linear-light
  `cos⁴θ × pupil` vignetting, real-height CoC and `DISC48` DoF for physical lens types
  `lensMode >= 0.5`). Remaining pieces:
  - **38q-1c, check owed. `lenstypes` check for `38q-1b` glare shape and the two `38q-1` skeptic
    holes.** Extend `scripts/lenstypes.mjs` (Claude Code check ownership) to hold: (1) a single
    bright pixel's halo follows the ISO 9358 power law (`GLARE_POWER = 2.25`, `GLARE_CORE_R =
    0.006`) out toward the corner with no gaps between taps (`min/max` around circles); (2) a
    white square on black via a relief or dye (not a slide, since the lab's film key passes
    nothing under `0.18`) distinguishing linear-light summation from display-value summation; and
    (3) directional / four-side symmetry so a one-sided kernel fails.
    - 2026-12-25, #2212: not built here; the glare-shape lines for `lenstypes` are still owed.
    - 2026-12-25, #2326: the item's white square laid with dye or relief is a slide of grey and white squares read   against each other, with the film key's floor kept under both, which tells the two sums apart as well.
  - **38q-2. Closeup depth of field as a disc kernel per layer on linear light** — **Shipped** 2026-12-25, #2212 (`docs/plan/log/2026-12/25-38q-2-closeup-lens-depth.md`). (M, with
    **47d**): `wgsl/plate/layer0.ts` still computes `dof` as a `0.30` screen-radius mask and
    `wgsl/plate/detail.ts` (`decodeFluidDof`), `view.ts` (`decodeFluidParts`),
    `plateInterface.ts` (`decodeFluidBodies`) and `layer1.ts` still run a 5-tap cross on
    pre-decode dye density. Replace with per-layer depth `z`, a Focus dial `z_f` through the
    2 mm gap, and a linear-light disc kernel of radius `A·|z − z_f|/z_f` (requires updating
    `scripts/stillcloseup.mjs` lines 4/4b/4c, which currently assert the `0.30` mask on
    `'classic'`, or gating behind non-classic / Focus).
    *Audit (2026-12-12 on `origin/main` `16caa876`, no source or check code changed — blocked on owner decisions, cross-domain exports, real-GPU judging, and Claude Code check ownership):*
    (1) *Check ownership:* no Claude Code brief or red check for `38q-2` / `47d` exists on `main`, and `scripts/stillcloseup.mjs` lines 4, 4b, and 4c (lines 146–153, 224–226) explicitly assert the `0.30` screen-radius `dof` mask on `'classic'` (`macroDepth: 0` vs `1` equal within `0.02%` inside `FOCUS_R = 0.25` and differing `> 1%` outside `SOFT_R = 0.42`).
    (2) *Cross-domain exports:* `src/gpu/wgsl/plateFields.ts` (`PLATE_FIELDS`) and `src/lib/lens.ts` (`PlateLensUniforms` / `lensToPlateUniforms`, lines 865–910) only forward `projFocus`, `pupilScale`, `lensStop`, and `cameraOn` (`0` when `settings.camera <= 0.001`) to `src/gpu/plateUniforms.ts:528-541`. Wiring non-classic `lensMode` (when `camera: 0`), `focus` (`z_f`), or `cocScale` / aperture `A` into `wgsl/plate/*` changes cross-domain exports across `src/lib/lens.ts`, `src/gpu/wgsl/plateFields.ts`, `src/gpu/plateUniforms.ts`, and (if a new dial is added) `src/types.ts` + desks/phone/MIDI.
    (3) *Owner decisions & real-GPU eyes:* requires choosing (a) which dial drives `z_f` (`settings.focus` `0..4 mm` in `WebGPUCamera`, `settings.projectorFocus` `0..2 mm` used by `wgsl/glint.ts:243` for `47d-1`, or a new `macroFocus` dial on desks/phone/MIDI) and whether blur uses `A·|z − z_f|/z_f` or `31f-3`/`47d`'s `thinLensCocRadiusPx`; (b) whether `'classic'` and the three closeup looks (`macro-bead`, `cell-bloom`, `lace-run`, all at `lensType: 0`, `camera: 0`, `macroDepth: 0.5–0.6`) change visually (needing real-GPU eyes) or remain gated behind non-classic `lensType`; and (c) per-layer depth `z` and linear-light architecture in `wgsl/plate/*` (where `decodeFluidDof` / `decodeFluidParts` / `decodeFluidBodies` / `backFluid` decode pre-ground dye before `onGround`, `macroDetail`, `thinFilmOver`, and `bubblesDrops.ts`, while expanding `decodeFluidBodies` across a multi-tap disc risks SwiftShader's WGSL compile budget noted in `plateInterface.ts:310-325` and `WebGPUCamera` in `wgsl/camera.ts` already applies `DISC48` in linear light post-plate via `aux.z` when `camera > 0` and `lensMode >= 0.5`).
    (`npm run stillcloseup` queued behind a deploy shard on `owner-mac` under `maclock` for 40 min and was stopped per run rules without drawing.)
    - 2026-12-25, #2212: left to the owner (needs `38q-2-closeup-lens-owner.md`): whether the closeup looks   (`macro-bead`, `cell-bloom`, `lace-run`) should pick a camera lens, and so take this depth of field, and   whether Classic's ring should go the same way. Until then no look changes.
  - **38q-2b** (M, open): depth of field through a layer's own thickness. `closeLens` holds one disc per
    layer, at the layer's middle; a deep pool (Pool Depth, Layer Depth) has liquid nearer and further than
    that. The real thing integrates the disc over the column the eye looks down, weighted by where the dye
    is (the height field the derive pass already has).
  - **38q-2c** (M, open): a wide disc without the clamp. `CLOSE_LENS_MAX_CELLS` 2.5 and 24 taps hold f/1.4 at
    6x and a Back Depth of 0.05; a deeper back plate or a wider stop asks a disc of tens of cells. Blur a
    prefiltered pyramid of the layer (the glare pyramid of 52-2c is the model) and keep the taps for the
    disc's edge, so the cost stops growing with the radius.
  - **38q-2d** (M, open): shade each tap, then average. `layer1.ts` (contrast of the cover, `macroDetail`, the
    grade, the photograph's `lit1`) and `layer0.ts` run on the averaged colour and cover, and the layers
    are laid over each other in display values. Measured on the dark ground: the blurred back layer is
    +1.9, +2.8, +3.4 (R, G, B) of 255 brighter than the same taps averaged as light. The files were in
    another open PR's hands (#2180), so the mean was left before the shading.
  - **38q-2e** (S, open): the layer's own detail stays sharp on a layer out of focus: the relief, `sharp0` and
    `sharp1`, `macroDetail`, the film over the top (`thinFilmOver`), beads and bubbles are drawn after
    the decode at the pixel itself. They belong inside the same disc.
  - **38q-2f** (S, open): Focus only travels the 2 mm between the plates, so it cannot be pulled to a back
    plate set deeper by Back Depth. Let its far end be the back plate's own depth.
  - **38q-2g** (S, open): the specks' thin lens (47d) reads `lensStop`, the closeup's reads the camera lens's
    stop and `lensFNumber`. One stop for one lens: with a camera lens picked, the specks should take it.
  - **38q-2h** (S, open): with the camera pass on and a camera lens picked, the plate's old ring (`dof` in
    `layer0.ts`) still draws under the camera's own depth of field. Zero it there too once the camera's
    blur is checked to cover both layers.
  - **38q-2i** (S, open): the lab loses its device for `backPlate: true` without `layerCount: 2` (on main
    too). The lab should set the count or refuse the camera with a message.
  - **38q-2j** (S, open): `npm run leandisplay` loses the device in a cloud session after its first line, on
    main's own code as on this (`--looks macro-bead,cell-bloom`, with and without `PW_WEBGPU=1`,
    2026-12-25), so a cloud session cannot run it before a push. Find what the lean display's lab asks
    that the others do not.
  - **38q-2k** (S, open): in the closeup a thin dye on the dark ground reads past the screen's white (733 of
    the patch's pixels at 254 or over with a density under 0.5), and a dye colour over 1 on the lamp reads
    white. The check lays patches that stay under it; the plate's exposure there wants a look.
  - **38q-2l** (S, open): the check places the disc's width, not its shape. A Gaussian, a thin ring, a square
    and a four-tap cross of the same spread each pass 5d to 5f (review, 2026-12-25), because the dye field
    is smooth at the disc's scale. Draw one bright dot on the back plate and read the disc's flat face and
    its edge from the picture.
  - **38q-2m** (S, open): the check fills the plate's uniforms itself, so it does not ask whether the app's
    frame hands the plate its camera lens (`src/engine/frame/draw.ts`, the plate context's `cameraLens`,
    `cameraOn`, `projectorLensDials`). A line in the app's own harness: pick a camera lens in the closeup
    and read `closeLens` off the plate.

- **38q-1d** (S, open): the glare folds back at the frame's edge. The pyramid's blur holds the edge's
  pixel for every tap past it, so light that should leave the picture is laid down again near the border:
  the veil reads 1.4 to 2.0 times the law past 0.5 of the height from a lamp in the middle. Let the taps
  past the edge read nothing, or draw the camera's picture a little larger than the frame, and widen the
  check's range from 0.4 to the corner.

- ~~**38r. The rest gap**~~ (shipped: part 1 at 6 mm, #613; part 2, 2 mm, #641, with 38r-6,
  38r-7, 38r-8 and 38r-9). `DISH_GAP_METRES` (`src/lib/turntable.ts`) is the gap's one number,
  2 mm in the middle at rest, and every reader of h₀ follows it; the owner chose the real 2 mm
  pace everywhere and judged the films 2026-10-31 ("That looks fine"). Story in
  `docs/plan-shipped.md` §38r. Its leftovers:
  - **38r-1. Does a sandwich slosh?** (S to decide, M to build). `lib/slosh.ts` solves a
    6 mm layer with a free surface (`SLOSH_REST_DEPTH`): between two glasses there is none,
    and at 2 mm its floating lens (`SLOSH_LENS`, 3.4 mm) would be deeper than the water
    under it. Either the tilt's slosh is the open dish's, or on the sandwich it is the thin
    gap's creeping flow. The owner's call.
    38v (2026-11-21): where it goes: `addSlosh` (`forces.ts:584-599`) runs after `thinProject`
    (`fluid.ts:940-950`), so its push is not divergence-free in hu and dye piles at the oil's
    rims, though the face carry still conserves it. If the slosh stays on the sandwich, hand
    it to the thin solve as a driving speed. Check: in `npm run thingap`, |∇·(hu)| at the
    no-slosh level and the rims' dye gaining under 1% in 10 s. (M; Low; from RS-7.)
  - **38r-2c** (S, open): the app's Drops mode still draws its drops from the 1024 × 512 picture
    (`rasterDrops`, `beadArgs.wide`), so `beadEdge()` is a texel there and a ball drop under the real
    gap still reads its dome over 2.5 texels. droplens's lens lines read the list (the rings' path);
    its `drops` pair line is the only one on the picture. Draw the drops from a list too, or read
    the picture's gradient analytically.
  - **38r-3. A Gap dial** (S). At 2 mm water's drag time is a third of a second, not three:
    a push fades nine times sooner. If a look wants the old glide, the honest dial is the
    gap itself, not a stand-in for inertia.
    (2026-10-31: the owner chose Liquid amount and Cover weight over a bare Gap dial, so the
    gap is a result of the plate's volume: taken over by 38r-5.)
  - **38r-4. Frame Sway on the default oil** (S). On a 2 mm film the cover's shear drag is
    three times the 6 mm one's, and #605 measured full Plate Rock leaving the glass inside
    half its room on the default oil (0.489% against 0.487% a frame): Frame Sway 0.5 and 1
    would slide the picture the same.
  - **38r-5. The liquid's amount sets the gap** (M-L; Medium on every look's pace). The
    owner, 2026-10-31: "Do we ever really figure out how much liquid is on the plate?", then
    "make sure the liquid amounts also adjust physics appropriately". Takes over 38r-3 with two
    physical dials, **Liquid** (mL) and **Cover Weight** (g). *Part 1 shipped* (this PR, story
    in `docs/plan-shipped.md` §38r-5): `lib/cover.ts` keeps the ledger (under the glass, the
    rim's bead, run off) and works out the glass: h = V/A while the liquid fills the cover; the
    meniscus pinned at its edge holds 2σ sinθ/h (θ 60°); past that Stefan's settle, solved
    exactly, into a bead of 2πR·(π/4)·l_c² (3.6 mL) and off the dish; a lift past the glass's
    weight draws the bead back. The solver steps it, packs `S.cover`, lays the dome about it,
    and turns a moving cover into flow at the rim; pours add to it; the main readers of the rest
    gap follow it; the dials are on the sheet, the desks, MIDI and the phone's remote. Open:
    - **38r-16d. The air edge's curvature where no height column holds** (S; found landing
      G2). `edgeCurvature.ts` reads κ from three 7-cell columns, the dominant axis's then the
      other's; where neither trio crosses the edge (a finger narrower than a column, the film
      behind the front, an edge near 45°) `wetPrep` falls back to the Sobel divergence of the
      blurred normal, the stencil that read a circle 12% high and seeded the grid's square.
      Replace that fallback with Popinet's (2009) parabola fitted to the cut cells' PLIC
      centroids, and count how many front cells fell back before and after (`airedge`).
    - **38r-16e. Park–Homsy's π/4 on the in-plane curvature** (S; found landing G2). The front's
      Laplace jump is −2σcosθ/h + σκ; Park and Homsy (1984) showed a moving meniscus in a
      Hele-Shaw cell scales the in-plane term by π/4 (and adds the film's Ca^{2/3} to the
      across-gap one). Both are left out: n_max, the bars and the solve agree on σκ as is. Add
      π/4 to the solve and to n_max's formula in the same PR, so the check moves with the
      physics, not its bar.
    - **38r-21. Water's glass is inertial, not Stefan's** (S-M; found in 38r-16's check review).
      Water's settle (halfway in 6 ms) and a pull at hand −0.12 run the radial flow at Reynolds
      numbers of thousands to 1.5e4; the flow's added mass ρπr⁴/(8h), about 2 kg against the
      glass's 1.5 N, would put the half-settle at 40 ms or more. `lib/cover.ts` is viscous only
      (Stefan, as `npm run gap` 14, 20 and 21 hold it); give the cover the unsteady squeeze
      (ρ r² ḧ/h terms) and re-aim the water rows from it. The thick carrier is inside the theory.
    - **38r-17. The rest gap's other readers** (S-M). *Part 1 (the seven readers: `FILM_TOP`,
      `GAP_LC`, `bubbles.gapMetres`, `sheet.h0`, `kickPress`/`dentRadius`, `handEdge`, and
      `opening.ts`'s `dragSeconds`) shipped; story in `docs/plan-shipped.md` §38r-17.* `forces.ts`'s
      `nominal` stays the 2 mm on purpose: it is the old plate's absolute depth drag, so a thinner
      cover already slows it.
      Still open (the 38v half — check first: Claude): the milk's scatter is laid through sd =
      sc·6·gap, 6 mm (`plate.ts:195-208`), and its transmission through about 1 mm
      (`milkTransmission`, `plate.ts:634-641`), where `DISH_GAP_METRES` is 0.002; and the
      glint's `GAP_METRES` (`src/lib/glint.ts:95`). Through the real gap Kubelka–Munk gives R
      = Sd/(1 + Sd), 0.80 at sc 2. Pass `coverMetres` to each. Check: R + T + A = 1 within 2%.
      The owner's judging of the milk: judging skipped 2026-11-29, 54h-2. (S; Medium; from RS-30, RS-28.)
    - **38r-18. The gap field's ceiling is a cap a floating glass does not have** (S). Past
      4 mm (`DISH_GAP_RANGE[1]`, a weightless glass on more than 125 mL) the ledger overflows
      over the rim (`lib/cover.ts` coverSettleTop), because raising the ceiling moves the spun
      dish's swirl tail (`fields.ts` swirlTail). Raise it with that re-measured.
      - 2026-12-22, #1872: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2006: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2097: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2272: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
    - **38r-19. A press spills, and the bead is a capillary ring** (S to decide). A light press
      (20 Pa) on the default plate pushes 6 mL out, past the 3.6 mL bead, and it does not come
      back: the physics of a flat glass on a flat plate. A watch-glass pair's bowl keeps the
      squeezed liquid up its sides and gravity returns it; if the owner's glasses are a bowl,
      the bead is the bowl's annulus (ρ g Δz back-pressure), not l_c.
    - **38r-20. The glass settles at the Thickness dial's pace, not the liquid's under it**
      (S-M). `coverStep` is told `thinGapViscosity(gapThickness)`, so a dish of poured
      glycerine (about 1000 mm²/s, against 22 at Thickness 0.45) lets the glass down in
      1.4 s where Stefan's τ ∝ μ says about a minute. Give the cover the plate's
      h³-weighted mean of the species' ν (what the thin solve's mobility already reads).
      Found by `npm run flush` (38r-5), whose glycerine settles at the dial's pace. Two
      consequences for that check when this lands: its SETTLE is computed from the dial's ν
      and must take the glycerine's, or its glycerine lines go red; and the glycerine flush
      went from a quarter of the dish to a fifth because water fingered to 0.8 of the
      radius through the too-fast settle (mean front about 0.52), so re-run the quarter
      then and go back to it if the fingers stay inside.
  - **38r-13. The open rim makes a source the solve then has to remove** (M; found in #655's
    38r-12). A divergence-free flow dying under an even drag needs no pressure, yet on the check's
    plate three quarters of b's square sits in the last 2% of the radius inside the rim (0.49 to
    0.5). The likely cause, not yet measured apart: `hsDivergence` takes the cell-centred flux of the
    cells past the rim, which `hsGradient` corrected by the compact face term (an approximate
    projection), so each step the rim hands the next one a divergence its own flow did not make. Make the rim's faces in the divergence the projection's own faces (the
    Rhie–Chow face flux the carries already take, `THIN_FACE`), so a dying flow reads b ≈ 0 there.
    Re-read `rimhold`, `oillift` and `encode`'s residual (its bar is a ratio to b, which then falls).

- **38r-11d** (S, open): `npm run sheet`'s 8b has a floor and no ceiling. It asks that an earlier
  dent settles by at least seven tenths of the spring's share while another is pressed, and
  nothing stops it settling faster than the share (the six rows read 74% to 97% of it today). A
  hold that sums nothing does fail it (`water 25 cells 1.29% against 2.00%`), so the floor is not
  blind; give it the ceiling too (no more than the share, with a tolerance set from the pressed
  dent's rim at that distance), and write the share per liquid as a number, since it is read on a
  run whose own press went through the same hold and so moves with it (2.20% built, 1.97% on the
  Gaussian hold, for water at 25 cells).
  - 2026-12-25, #2272: (2026-12-25, no code changed): blocked on the check-authoring lane — `38r-11d` asks only to edit `npm run sheet`'s 8b assertion (`scripts/sheet.mjs:583-628`: add a ceiling with a tolerance set from the pressed dent's rim at that distance, and replace the live `r.free` reference with per-liquid constants), with no `src/` change; Antigravity never writes or changes checks (`docs/handoff.md`, `AGENTS.md`, same wall as `38r-11c` in #1896 before Claude Code shipped it in #2116). Confirmed `38r-11d` is still open on `origin/main` (`cf39f42e3`; identical `src/lib/sheet.ts`, `src/lib/sheetHold.ts`, and `scripts/sheet.mjs` on this branch): `SHEET_NODE=1 npm run sheet` prints `16/16 ok`, with 8b reading `water 25 cells 1.63% against 2.20%, the default oil 25 cells 4.76% against 5.13%, glycerine 25 cells 6.31% against 6.59%, water across the plate 2.14% against 2.57%, the default oil across the plate 4.94% against 5.19%, glycerine across the plate 6.54% against 6.76%` (74%–97% of `r.free`, floor `0.7 * r.free` only). Cleared by a Claude Code PR adding the ceiling bar, its rim-based tolerance, the per-liquid constants, and the mutant control in `scripts/sheet.mjs`.

- **38r-11e** (S, open): a hold that lapses once a press is 0.16 s old leaves all 16 lines of
  `npm run sheet` green (planted in `src/lib/sheetHold.ts`: `16/16 ok`), because every press in
  the check is held for a kick's 0.15 s (`KICK_HOLD`), the only hold the app asks of the sheet
  today (`src/sim/stepping.ts`). When a longer hold reaches the sheet (a finger resting on the
  plate, not a kick), add a row that holds past a kick's length and reads the dent against the
  same steps with no spring.

- **38r-16f** (S, open): interior air cells directly inside the rim still overfill on steps 2–20 (`maxAirW=1.4825` at hand −0.15, `1.5697` at hand −0.10, e.g. `(9,54)` and `(184,132)`) even with `outFaces=0` on every rim face. Surface tension `σκ` at a 1–2 cell concave indentation drives liquid from interior liquid cells into those air cells treated as infinite `p=0` voids for the full 16 ms step (measured `east=8.88` into `(183,132)`), and `wetAdvect`'s `liquidReach` extrapolates that velocity across air–air faces into the dead-end pocket against the blocked rim before `wetRelax` clears it.
- **38t. Updraft is noise between two glasses** (S; Low-Medium). `snoise(p·0.05 − t)·air·4dt`
  plus a uniform −8dt (`thinGap.ts:348-353`, `forces.ts:224-228`). A draught has no free
  surface to shear between two glasses; a fan acts on an open dish's surface or by cooling
  the glass (38f). Either an open-dish surface shear or a cooling, not a noise.
  *Read again 2026-11-27 (#614):* the air's Blasius stress τ(x) ∝ x^-½ laid whole into the
  open-rim solve is the through-flow 18a-16 removed (Air 0.35 left 0% of the dye). Only its
  closed part may drive the liquid: most of the stress is met by the dish's own pressure
  and an edge curl is left. That is a design to work out on the lab, with `draught`.

Also found, left with their owners: the ferrofluid's dye is moved by two exchanges that
tell it where the black went (`phaseDisplace`, `wgsl/fluid/phase.ts:330-370`) rather than
riding the carrier's velocity; once **29c-9**'s two-fluid solve exists, that velocity
carries it and `phaseDisplace` goes (write it into 29c-9's thread). The closeup drop's pull
is at full share (`ferroDrop.ts:45`) while the layer under it has none (`standing.ts:80`),
and the drop has no μ0Mn²/2 jump at its surface, so it cannot peak in a normal field: for
the closeup's thread after the macro view, with **29a-1..3** and **9t-2**. The straw's
Saffman–Taylor lobes were drawn at a gap 63× thinner than the real one; 15g-12 since counts
Paterson's fingers at the real gap, so a straw fingers only where two or more fit (refreshed
2026-11-21 by 38v; the lobes' area is 15g-19).
The lace film's equation is right but its numbers are in grid units (`wgsl/film.ts:65-72`),
for 20b's thread. The Photograph style's paper is painted (`plate.ts:2750-2767,
3259-3264`; Kubelka–Munk twice through the dye plus a Fresnel reflection is the real
thing). The particles fade by sin(π·age) on a timer (`wgsl/particles.ts:202, 232`), a
rendering device for dye below the grid and not a fluid claim. The lamp's colour hold is
applied after the additive glints and lines, which a lamp's colour cannot reach (for
**35e-3**).

## 38u. A third pass: what is still drawn, scripted or pushed by sound (asked 2026-11-13)

The owner, 2026-11-13: "look through the visualization code to make sure things are actually
based on real physics." Four readers took the plate shader (two halves), the solver's kernels
and the CPU side with the sound's paths; the ferrofluid, the soap film and the closeup's fine
dye were left to their threads. Ranked by how many looks show each, most first. An item that
an older item already holds is named there and only ranked here; `none` means it is new. What
the readers found physical is added to the list at the foot of this file.

Shipped with this pass (the closeup, `npm run stillcloseup`):

- **38u-19. Every dye bends light as tartrazine does, at one wavelength** (S; Low, found doing
  38u-10). `DYE_DN_PER_ABSORBANCE` is tartrazine's dn/dc (0.41 mL/g, arXiv 2503.05105) over its
  peak absorptivity, applied to every dye's summed absorbance; and the index is one number, not
  one per channel. A dye's dn/dc follows its own absorption band (Kramers–Kronig): red light
  is bent more beside a blue-absorbing dye's band than blue light is, a coloured fringe on a
  defocused edge. Measured dn/dc for the palette's dyes (food dyes, ink) and an index per
  channel carried through the derive pass (it writes one path today). Check: `derive` asks two
  dyes of equal absorbance to step the path by their own ratio. none.
- **38u-21. Glossiness has nothing to scale on a real dye** (S; Medium, found landing 38u-10,
  2026-11-27). Glossiness multiplies the slope the optics read (`plateTransmit.ts`
  reliefGain), and what a slope does to transmitted light goes as the index step across it.
  At the dye's measured index that step is about 1500 to 3400 times under the old stand-in,
  so on a dye-only look Glossiness at 1 darkens 0.00% of the plate (`npm run nolight` line 2, which
  now asks its "darker" half at Dye Index Boost 3210, the level wash's old stand-in). The
  dial is honest and nearly inert at the default. The real relief is the liquid's surface, not its dye: feed reliefGain the
  height field's slope (31s-1) once 31s-2 traces light through it (meanwhile the dial's help
  says that on dye alone it shows only with Dye Index Boost up, shipped with 38u-10). Check: `nolight` line 2 at Boost 1 on a plate
  whose surface slopes darkens over 0.20%.
- ~~**38u-11. Glass Smear slides the cover glass along a noise path, always**~~ — **Shipped
  2026-11-15** (the story is in `docs/plan-shipped.md`). Default 0; the 22 looks that slid
  carry the slide as an LFO 1 cord whose top is their old speed; `npm run glassstill`. The
  direction is still a noise path (**38u-17**).
- Ranked here, held elsewhere: the black ground paints dye as light (**18b-2**, 23 of 35
  looks); the line between two dyes is a colour difference fed to the pupil (**18e-2**,
  **18e-1**); the gooey contrast curve decides where every edge falls (**18b-4**, the lit
  ground only: the dark ground needs it too).

On in many looks:

- **38u-15. The drain fades the dye** (S; Low). `wgsl/fluid/dye.ts:318-328`: the inward speed
  grows with distance, the swirl is constant, the dye is scaled to 0.62 over 50 frames. A sink
  flows at Q/2πrh and conserves angular momentum (both ∝ 1/r), and the dye leaves by the
  hole. none.
- Ranked here, held elsewhere: Centre Gravity's fixed pull (**18a-4**, 25 looks); Vibration's
  standing wave (**18a-2**, 23 looks, and it moves the dye by 1e-4, a pass for nothing: see
  46); `gapMemory` (**18a-5**); the dye's "evaporation" and the budget (**18g-4**, **18c-2**);
  Updraft (**38t**); the Auto camera's breath (**27a-8-1**); the standing lamp's heat units
  (**27f-9g**: the standing lamp's floor is laid, not worked from the bulb; the projector's
  light is in watts on the sandwich since 38f-3).

Behind a dial at 0, or in one look:

- **38u-9. The drawn textures that are left** (M, one PR; Low-Medium). Each is noise or a hash
  on a clock, drawn over the liquid: ~~Macro Lacing and Lacing's thread on `U.time`~~ (**shipped**:
  read in the grain's carried coordinates, `stillcloseup` `lace-run` 0.000%; still drawn noise),
  ~~Paint Cells~~ (**shipped 2026-11-28**: clumping carried on `grainTex`, `stillcloseup` `Paint
  Cells at 1` 2.056% → 0.000%) and ~~the plate's Cells~~ (**shipped 2026-11-28**: carried on
  `grain0` at 0.000% still; **20c-1** holds the closeup's), ~~Satellite Droplets~~ (**shipped
  2026-11-28**: `microDropsFlow` carried on `grain0` at 0.000% still), Thin
  Film at Film Physics 0 (**38m**, **38n-2**), Colour Body (a chroma grade), ~~the glitter's
  rebirth timer (`SPECK_LIFE`)~~ (**shipped 2026-11-28**: retired for viscous Shields floor-shear
  resuspension `FLAKE_SHIELDS` / `floorLiftRate`, `glint` 29/29), ~~the straw's satellites born
  at a rate and a random angle~~ (**shipped in 15g-12**, `straw` 11/11), the
  round dish's shade and Lamp Warmth's vignette (**38a-2**), Gray–Scott's drift (**26d-6a**).
  Each either becomes its phenomenon (viscous fingers and dewetting for the lacing,
  Bénard–Marangoni cells from the heat field, droplets from the beads) or goes, as Edge
  Detail did. Lacing Run's subject is its lacing, so that one waits for §20's film to draw it.
  38v (2026-11-21): the Lumia's light is fbm through a sin³ (`plate.ts:1985-1995`): §11.7. The
  thin film and the bead cores brighten the backlit plate: 38v-7.

## What is already physical, and should be left alone

The Hele-Shaw solve (implicit 12ν/h² drag, h-weighted mobility on harmonic faces, the open
rim at p = 0, the Brinkman hand, Grunberg–Nissan species viscosity, the two-layer film
drag); the oil's lift from Δρgh²/12ν; the slump (Huppert's gravity current in flux form)
and the two-layer shallow-water slosh; the oil as flux-form Cahn–Hilliard with a curvature
force and conservative Marangoni transport; `lampBoil.ts`. The magnet's field (Derby–Olbert,
checked against Biot–Savart), the Kelvin force at the ferrofluid's Darcy mobility, the
standing film's thin-film Rosensweig model. The bubbles' drainage time (Stefan–Reynolds),
the lace film's thin-film and disjoining equation, the soap film's Darcy flow and its Airy
colour. Beer–Lambert through the dye, Planck and CIE for the lamp's colour, the derive
pass's optical path with real indices, and the projector's drop and bubble bands from the
pupil's acceptance with no highlight. A later pass should not touch these to "tune" a look.

Added by the third pass (38u), read and found physical: the spin's drag in the rotating frame
with its centrifugal term; the Stefan suction in the gap's spring; heat carried as h·T with a
Beer–Lambert source and Kell's density; Blow as τh/2μ; the Oregonator and Keller–Rubinow's
rings; `D_MOLECULAR`, `KAPPA_WATER`, `WATER_NU`, `OIL_NU` and Grunberg–Nissan's mixing; the
bubbles' Taylor–Saffman speed and Bretherton film; Plate Rock and the motor; the milk's
Kubelka–Munk and extinction; `defocusShadow`, `pouredDn` and the indices; `lampField` and
`pupilPass`; the closeup's bubble wall (Snell, Fresnel, total internal reflection); the
glitter's Stokes, Jeffery and Poiseuille; the pH, BZ and Liesegang colours as Beer–Lambert.

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

38v-1 shipped (docs/plan-shipped.md 38v-1): the frame loop's own music hands are cords on
every look (lib/musicCords.ts), on the hands' list (lib/areaCords.ts `AREA_TARGETS`, now
with Press and a whole-plate aim). What the build found still reaching the plate outside
a cord, or still a shortcut, each for its own PR:

- **38x-1. The kick's bubbles ride Sound Drive outside a cord** (S; Medium). The music's
  air (`musicBubblesRef` in LiquidVisualizer.tsx, "Audio Impact 0 drops no bubbles") still
  reads the kick and Sound Drive itself and lets a bubble go. Make it a hand (Blow, or an
  Air act on `AREA_TARGETS`) on a kick cord riding Sound Drive, laid on every look as the
  bloom is. Check: with the cord pulled, a loud band releases none; `kickbubbles` stays
  green with it in.
- **38x-2. The plate spin's Driven by reads the sound outside a cord** (S; Medium).
  `audioMappings.rotation` (Plate Spin's "Driven by", LiquidVisualizer.tsx
  `mappedFeature`) turns the motor on a sound reading with no patch to show. Make it a cord
  on the motor's speed, the select rewiring it as What the sound moves now does.
- **38x-3. One press a plate** (S; Low). `pressBass` holds one palm per plate, so of
  several Press cords the deepest wins (`AreaHands.pressAt`). A look with two bass areas
  cannot press both; give the solver a short list of presses.
  - 2026-12-24, #2100: palms on one spot now add; a look with presses in two places still has one hand.
  - 2026-12-24, #2272: palms on one spot now add; a look with presses in two places still has one hand.
- **38x-4. A hand that moves between areas** (S–M; Medium). The block's bass hands took a
  look's bass areas in turn, a new one each kick (`areaForBand`); a cord is aimed at one
  area, so Bass Drop's and Chemical Clock's three bass places each get a third of the
  bloom on every kick. A cord aimed at a band's areas in turn (an `areas` list it steps on
  each opening) would put the whole slug in one place a kick, as before.
- **38w-19f** (S, open): with Stefan's law on the old plate (#1802), a press held on springy glass
  (lift's gapSpring 0.02) settles to a gap that is not round: "and is round there" 0.029 at 0.6 R
  against a 0.01 bar (main 0.000), five fingers at the spokes 0.19, "a tap, one frame" at the
  spokes 0.40 against more than 0.4 (main 0.51), and the fast glass and spring-alone lines. The
  same at 30 and 90 frames, so it is a steady shape, not a drain still running. Look at the press
  amount's angular variation, which the floor clamp used to flatten. `npm run lift` on #1802 over
  main.
  - 2026-12-24, #2134: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid   is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by   the floor. To land it needs (1) the far-plate motion above traced and gone, with   `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;   (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim   can meet (a check's inputs and bars move only on that answer); (3) its roundness read on   #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two   may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR   #2074's log entry wrote it.
  - 2026-12-24, #2097: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
  - 2026-12-24, #2272: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid   is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by   the floor. To land it needs (1) the far-plate motion above traced and gone, with   `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;   (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim   can meet (a check's inputs and bars move only on that answer); (3) its roundness read on   #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two   may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR   #2074's log entry wrote it.
  - 2026-12-24, #2272: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
  - 2026-12-25, #2272: by the law above a held press on springy glass settles at h0 − a/c on every   cell the spring can hold off the floor, each cell on its own, so the steady gap is the   laid amount's own shape divided by c. At lift's spring 0.02, c is 0.748 a step, and a   cell lands only where its press is over c·h0 (0.022 a step on a 0.03 gap). So under   #1802 the spokes the press amount carries stay in the steady gap wherever the press is   under that, which is the item's "steady shape, not a drain": worked out here, not run in   `npm run lift`. It points at the amount a *held* press lays at the spokes, not at the law.

- **38w-19g** (S, open): with Stefan's law on the old plate (#1802) and the press disc rim eased (38w-19f), `npm run lift`'s three remaining dye-ring lines stay red on #1802: `and on the fast glass too` (`0.059 at 0.9 of the press, 14 fingers, 0.01 at the spokes`, held `0.069 at 1 of the press, 28 fingers, 0.11 at the spokes`; `0.0006` vs `0.0073` held), `which the gap's spring alone does not do` (fast `0.0028` vs `0.0006`), and `a tap, one frame` (`0.39` at the spokes against `> 0.4`, main `0.51`). Investigate how the shallower Stefan-drained press depth alters the lift's dye ring on `FAST_GLASS` and the 1-frame kick.
  - 2026-12-25, #2272: (2026-12-25, no code changed): blocked on unmerged `#1802` (`38w-19e`, owner decision in `docs/plan/needs/38w-19e-heldpress-lift-checks.md`), reverted `#2074` (`38w-19f`, `#2134`, owner decision on `scripts/lift.mjs:125,142` and far-plate trace), and Claude-owned check fixes in `scripts/lift.mjs` (not reproduced on `origin/main` `74db11097`, which reads `31/33 checks passed` on `npm run lift`; with `#1802` `gap.ts` alone it reads `29/33`, and with `#1802` + `#2074` `28/33`). Traced all three reds on Metal GPU: (1) `scripts/lift.mjs:524,542,544,644` calls `lab.flush(over.dt); await lab.step(1, over);` with default `flushed = false`, running `squeezeUpdate` twice per step (unlike `src/sim/fluidSimulation.ts:2498`, which passes `applied`), so on `main` `FAST_GLASS` the second spring step (`0.00421→0.00441`) creates held-phase inward suction filling `q=0.9` to `m=0.244` (`m=0.000` with `flushed = true`), whereas under `#1802` (`g0.9=0.01315`, `g0=0.00940`) that suction is ~4.5× weaker (`m=0.005`); (2) `dyePress` (`src/gpu/wgsl/fluid/dye.ts`, paired with `mixCarry` in `src/gpu/wgsl/fluid/oil.ts` and `pressDye` in `src/lib/pressRing.ts`) lays a binary `r = R` cliff (`0.0008→0.764`, pure-Node `q=1`: `c=0.3410` for nearest and bilinear alike), generating 28–38 lattice fingers even on `main` (`now` held `q=1`: `c=0.1505`, `35` fingers), and under `#1802` on `FAST_GLASS` the shallower drain pulls that cliff to `q=0.9` (`m=0.530`, `c=0.0613`, `14` fingers, `s=-0.001`), so `most(rim)` picks it over the real spokes at `q=0.95` (`s=-0.841`, `c=0.0198`) and `q=1.0` (`s=-0.779`, `c=0.0168`) while `springFast` reads the same cliff (`q=0.9`: `c=0.0279`, `6` fingers); (3) on `kick` (no `pressCarry`), `flushed = false` cuts `band` 268× (`1.28e-7` vs `3.43e-5` with `flushed = true`, where `main` reads `s=0.31` and `#1802` `s=0.24`), and inside that residual `#1802`'s shallower tap (`g0.9=0.02786` vs `0.02760`, `g0=0.02466` vs `0.02281`) drops spoke mode `m=9` (`1.2e-8→7.3e-9`) as non-spoke `m=10` rises (`1.5e-8→2.0e-8`; `P` peaks at `9, 29, 39`), moving `atSpokes` `0.51→0.39`. Cleared by landing the `#1802`/`38w-19f` owner decisions, fixing `flushed = true` and `most(rim)`/bars in `scripts/lift.mjs`, and (if softening the `r = R` cliff) updating `dyePress`, `mixCarry`, and `pressDye` together to preserve `PLAN 15d` oil-dye parity.

- **38w-3f** (L, open): the shear layer under a pour film. The fingers of 38w-3b are measured not to come from the film's thickness (this entry's table), so what is left is Roché's: the surface runs outward over a return flow, and vortex pairs form at the edge of the corona where the surface flow stops. That needs the film's surface velocity and the bulk beneath it as two coupled layers (a surface layer and a return layer exchanging momentum through the depth), not one depth average. Start on the CPU at the check's plate as this entry did, with the check's own two measures, before any shader; build nothing on the GPU until a model reads 0.1 there with the control under it. Its contract in `scripts/pourstreaks.mjs` (line 2 is owed until `solver.pourFilmThickness` exists) names the wrong field for this and is renamed in the PR that builds it, with the bar unchanged. It takes the place of the return-current item the film's own PR found ("the surface flux carries the background dye outward with no return flow below it"), which was filed under an id a second item was also given and went to the archive as shipped when #1937 shipped that second item (`docs/plan/archive/38-realism-audit-2.md`); the return current was never built.
  - 2026-12-25, #2272: answered on the CPU as asked. The flow under the film, with depth, a return flow and inertia, reads 0.005 on the check's plate at the plate's viscosity (bar 0.1), and irons out a seeded ripple. Do not build a second layer on the GPU for fingers. What remains is the owner's call in 38w-3g and, if wanted, the resolved run of 38w-3h.

- **38w-3g** (owner's call, open): what line 2 of `pourstreaks` should ask. The plate carries its liquid as a thin gap with a viscosity floor of 0.05 Pa·s (`src/gpu/fluid/layer.ts`), fifty times water's, at 1 mm: a regime in which a pour's film physically spreads round (this entry and 38w-3b). The fingers of milk on water belong to a deep, thin, fast liquid. Three ways on, none taken here: (a) keep line 2 owed until the plate has an inertial regime of its own (a pool several mm deep at water's viscosity, with the surface layer resolved; nothing of the kind is planned); (b) the owner decides the pour on this plate is right to spread round and line 2 is retired by the owner's word; (c) 38w-3h below first. Needs file `docs/plan/needs/38w-3g-streaks-owner.md`.

- **38w-3h** (L, open, behind the show): resolve the boundary layer once, offline. A CPU run of an axisymmetric-plus-perturbation or a small 3D sector of water, cells of 0.05 mm through the top millimetre, to see whether vortex pairs appear at the edge of the transparent zone at all and at what Re they stop. Only if they do is there something for a shader to carry (as a closure: where and how strongly the surface flow rolls up). Not a plate-time model.

- **38w-3i** (S, open, with whatever answers 38w-3g): a false positive of the streak measure. A single notch (one dry spot closing off centre) reads 0.06 to 0.08 in modes 6 and 7, two thirds of the bar. Line 2 is safe today because its bar is 0.1 and the pour does not dry the plate, but a later change that does should open the picture before trusting the number. A count of how many of the five rings agree on the top mode, or the spread of the contrast around the ring, would tell a notch from fingers; not added here (the check is not to be moved while its line is owed).

- **38w-33-pace** (S, open, Claude): `npm run splitcarry`'s "thin: and cheaper" line is red in the cloud, on main
  and here alike (1.10 on main, 1.11 here, bar 0.95, each run alone on the machine): the one-pass carry of the two
  shares is no cheaper than four passes on the software adapter today, where it was 0.78 to 0.89 when written.
  The other 21 lines pass. **Pass mark:** the line green with its bar as it is, or a reading on a real GPU that says
  which way is cheaper there.