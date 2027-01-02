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
    - 2026-12-22, #2332: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
    - 2026-12-22, #2467: GPU checks owed once the Mac lock clears: `npm run wgsl`, `npm run maze`, `npm run fingers`, `npm run domes`, and re-running the dome/magnet/flat measurement script (`dome(curve=-0.6, coil=0.7)` should show wider stripes/pool in the thin `0.96mm` centre than in the `2.20mm` outer ring, whereas `flat(curve=0, coil=1.0)` should match baseline). Also note: `m2f` still uses global `spikeAmt` (`0.16` vs `HAND_SCREEN = 0.04`) rather than a per-cell screening field; check owed for verifying local period varies across a dome and across a hand magnet over a coil on `main`.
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
    - 2026-12-17, #2332: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
    - 2026-12-17, #2467: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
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
  - 2026-12-22, #2332: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-25, #2332: the shared Laplace walls are in (`facet`, `arc`, `raft` pass `npm run bubbleraft`); stretched ellipses (`packedShape`), necks past `SPLIT_D`, and the Plateau border's width stay open (`docs/plan/needs/38g-2-jammed-raft-check.md`). The Mac's Metal plate has its own bubble drawing and still needs the same wall cut. `src/gpu/wgsl/plateSurface.ts` still reads only discs and rims for Physical light's thickness pass.
  - 2026-12-25, #2332: what the walls cost a real GPU's compiler now is not read (`docs/plan/needs/38g-2s-walls-cost-mac.md`).
  - 2026-12-25, #2338: the real rafts pack until the bodies share flat walls. The shared walls are in; what keeps ours from reading as a raft is mostly that there are too few pockets to press (38h-16al).
  - 2026-12-25, #2332: the check for its walls is written and red (`facet`, `arc`, `raft`). `setBubbles` need not   change for them: centre and radius are already on the GPU. Stretch, necks and the border's width   still want a check, and those do need a wider `setBubbles`.
  - 2026-12-22, #2467: Verified open on `origin/main` (`61b617d60`) and not yet shipped in any PR (only PR #603 references it, from the original `38g` split).   - Tracked in `docs/plan/needs/38g-2-jammed-raft-check.md`.   - Open PR `#1870` (`claude/project-thread-u3h0hh`, `38h-16b`) currently modifies `src/gpu/wgsl/bubbleShape.ts`, `src/gpu/wgsl/plate/bubblesDrops.ts`, `src/lib/bubbles.ts`, `scripts/bubblelook.mjs`, `scripts/bubblephysics.mjs`, and `scripts/bubbleround.mjs`.
  - 2026-12-25, #2467: the shared Laplace walls are in (`facet`, `arc`, `raft` pass `npm run bubbleraft`); stretched ellipses (`packedShape`), necks past `SPLIT_D`, and the Plateau border's width stay open (`docs/plan/needs/38g-2-jammed-raft-check.md`). The Mac's Metal plate has its own bubble drawing and still needs the same wall cut. `src/gpu/wgsl/plateSurface.ts` still reads only discs and rims for Physical light's thickness pass.
  - 2026-12-25, #2467: what the walls cost a real GPU's compiler now is not read (`docs/plan/needs/38g-2s-walls-cost-mac.md`).
  - 2026-12-25, #2467: the real rafts pack until the bodies share flat walls. The shared walls are in; what keeps ours from reading as a raft is mostly that there are too few pockets to press (38h-16al).
  - 2026-12-25, #2467: the check for its walls is written and red (`facet`, `arc`, `raft`). `setBubbles` need not   change for them: centre and radius are already on the GPU. Stretch, necks and the border's width   still want a check, and those do need a wider `setBubbles`.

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
    - 2026-12-22, #2332: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
    - 2026-12-25, #2348: `npm run bubbleair`'s line for a bubble shrinking in the oil was red on main for passing   (0.983 to 0.996 of the pool, bar 0.98 to 1.02) while listed as owed; this change does not move it.   It is held now. The same bubble in water still reads 0.940 to 0.980 and stays owed.
    - 2026-12-25, #2367: the same sweep went red because the oil's refill line passed (0.983 to 0.996) while   owed. #2348 has since held the oil's line and left the water's owed (0.940 to 0.980 there), so   nothing is left to do for the red itself.
    - 2026-12-26, #2382: The liquid's share of it, the hole a gone bubble leaves, is this entry. Its other   parts stay open as they were.
    - 2026-12-22, #2467: the projector's read of the liquid under a ball narrower than the gap shipped   (above). Still open: the camera's inside-rim read (`airColumn` puts liquid back its own   way), the back plate's relief and the video in the lamp's bend. The comment in   `src/gpu/wgsl/shared.ts` near line 143 still says the gap is 6 mm; it is 2 mm.
    - 2026-12-25, #2467: `npm run bubbleair`'s line for a bubble shrinking in the oil was red on main for passing   (0.983 to 0.996 of the pool, bar 0.98 to 1.02) while listed as owed; this change does not move it.   It is held now. The same bubble in water still reads 0.940 to 0.980 and stays owed.
    - 2026-12-25, #2467: the same sweep went red because the oil's refill line passed (0.983 to 0.996) while   owed. #2348 has since held the oil's line and left the water's owed (0.940 to 0.980 there), so   nothing is left to do for the red itself.
    - 2026-12-26, #2467: The liquid's share of it, the hole a gone bubble leaves, is this entry. Its other   parts stay open as they were.
  - **38h-16bl** (L, open): carry the film. The solver leaves Bretherton's share of the dye under a moving bubble, thicker the faster it goes, and takes it back as the liquid closes behind. Then the dial scales a real thickness and the dye is counted once.
    - 2026-12-26, #2467: still open. 38h-16cd gives the film its color from the rim; carrying it would give it the texture the bubble slid over.
    - 2026-12-27, #2550: the film's color now follows the whole rim; carrying the film would still give it the texture the bubble slid over, and would retire `filmRing.ts`.
  - **38h-16bm** (S, open): on the dye-as-light ground (Lamp Ground 0) the film takes light from the window but adds none of its own, though the dye there shines.
    - 2026-12-25, #2467: the liquid round a bubble now reads its dye at Lamp Ground 0, so Bubble Tint's film   should filter by the real dye there (read from the code, not measured); it still adds no light of its own, so the item stays open.
  - **38h-16bv** (S, open): on a kick, Lava Pop shows small bare white dots, one to five at once by eye, that fill with the liquid's color within about one to six frames, so the beat reads as a flicker of white. Seen in the films from before 33q-6 and after. A throwaway count of new near-white spots over 5 s gave 37 and 51 after it (30 and 39 of them gone within six frames) against 12 and 9 before; Oil & Water gave none and Clock Glass 9. That is one take each and the count can take a spot that jumps for a new one, so the rise is a lead and not a finding. They are not the look's own air: 33q-6 lays one bubble a kick at the most. Cause not tested. Two to try first: a new drop is drawn before its dye is in it, or its landing presses the film so thin that it holds no dye for a moment, as the kick's glass does in 59-57m. Lay one drop on a still plate and read its middle frame by frame.
    - 2026-12-26, #2467: not this fault. Those dots come for one frame after a kick; these smears are there in a lab   dish with no kick at all.
    - 2026-12-26, #2467: small pure-white spots still come and go inside the drops with the fix in: about six   at 19.02 s, some of them rings and one jagged. They were read on single stills, so how long each   lasts is not known. If they are white for only the first frame or so after a kick, they are this   item's dots, and the fix did not remove them. If they last longer they are something else (an air   bubble's bright middle is a guess) and need an item of their own. Step through the frames round   19.02 s of the after take to tell; no new filming is needed.
    - 2026-12-26, #2467: the dots are still there with the slower press, and on a build with the clock glass fix   (59-57m) too: 66 dots on 28 kicks before that fix, 66 on 27 after. Each is about 25 pixels across at   1920x1080, white for exactly one frame, the first after the kick, on dye that was red the frame   before, and fades through pink. Not yet read on a build with 59-57s, which moves a kick's clear dose   into its own drops, so that is the reading to take first. The cause is untested.
  - **38h-16bx** (M, open): a large real drop holds its dye unevenly, darker to one side, where ours is one even color. Why is not known. Three things would do it and they tell apart: a dish that is not level (the patch sits on the same side in every drop and stays there), a flow turning inside the drop (it moves round as the drop is carried), and dye still mixing in (it fades with the drop's age). Follow the patch in several real drops over ten seconds or more first, then carry whichever it is in the solver. It must not make the drops stand out more than they do: read `beadstand` before and after.
  - **38h-16by** (S, open, cause not found): in stills from a running show, the light spots inside a near-black oil body on Clock Glass, and two on Oil & Water, are shaded much more strongly than the real drops measured: the light falls from .80 in the middle to .28 at the edge, where those are flat. The same with Bubble Glow and Bubble Tint off. The lab does not make them. Over a near-black body air bubbles come out as flat white discs, Oil Beads do not show, and small light drops of three sizes come out flat with a hard edge (254 out to eight tenths of the radius for the largest). A phase wall drawn too wide and dye laid with a soft edge do not account for it either. Next: stop the running app on such a spot, on a real GPU, and read the plate's own fields there (dye, oil share, air, thickness) to see what the spot is before changing how it is drawn.
  - **38h-16ba** (S, open): **a stretched bubble is still a disc to its neighbours and to the Physical
    light.** Finding touching pairs and shared walls (`src/lib/bubbles.ts`), and `airThickness` in
    `src/gpu/wgsl/plateSurface.ts`, use the round radius.
    - 2026-12-27, #2531: check written, `npm run bubblecrowd -- --owed=shape,deep`; its build takes out `shape`. Three   places touch as circles: the merges and the crowding in `src/lib/bubbleStep.ts`, and the raft's contacts in   `src/lib/bubbleDrift.ts`; the check reads the first two. The Physical light's half (`airThickness`) has no check.
  - **38h-16bb** (S, open): **a merge leaves only an ellipse.** Two joining bubbles also carry a
    waist (the n = 4 mode), which rounds about ten times faster by the same law and is left out.
    - 2026-12-27, #2549: no check. The list the shader reads can say an ellipse and nothing with a waist, so a joining   bubble's shape needs a new number in it, and a design first.
  - **38h-16bw** (S, open): Oil Beads sets two things at once. It lays more drops, and it also draws every drop more strongly (`bubblesDrops.ts`, `k` rises with `U.beads` up to 0.5), so a drop at 0.08 is drawn at a sixth of its real strength. An amount should not make oil more or less see-through. Let the dial lay the drops and draw each at its own thickness, then set the looks' amounts again under `beadstand`'s bars.
    - 2026-12-27, #2531: no check. Measured: the light lost in a drop's middle follows the Bubbles dial, from 0.64 of the   screen's value with no drop to 0.46 at 0.08, 0.24 at 0.2, 0.07 at 0.35 and 0 from 0.5. A drop as solid as a real   one at the 0.08 the looks ship would stand out more, which is the owner's call, so it waits for a look at   how strong the drops should be.
  - **38h-16br** (S, open): Bubble Glow does nothing in the closeup. The real thing there is the camera's own depth of field on a bubble's rim, so it belongs with the camera lens's focus (38q-2), not with the projector's dial.
  - **38h-16bs** (S, open): Bubble Glow's own light pass, about 0.5 ms, is left out of the app's GPU total, so the reading is short by that much whenever the dial is up.
    - 2026-12-27, #2549: check written, `npm run glowtimed -- --owed=timed`.
  - **38h-16bt** (S, open): Regular 2x fell to 40 to 60 frames a second in some rounds of every setting filmed, both dials at 0 included. Not these dials; the cause is not known.
  - **38h-16bu** (S, open): a bright pink crescent stands beside the big bubble in the closeup in every take, both dials at 0 included. Not explained.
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
      - 2026-12-27, #2531: no check. The fix brightens the edges of dye, which is a look to choose and not a law that is broken.
    - **38h-18f. The back plate seen through the window** (M, Medium). The window is the ground
      the look draws on; with a second plate behind (Back Depth) it should show that plate.
  - **38h-18h** (S, open): the camera's bubble is laid over the plate at the Bubbles dial's strength
    (`camMix`, about 0.51 at the looks' usual 0.2), so half of what the solver drew under it, the
    thinned dye's soft edge, still shows through the clear window. A real bubble is there or it is
    not; the dial should change how many or how large, not how solid.
    - 2026-12-27, #2531: check written, `npm run bubblecamera -- --owed=solid,line`; its build takes out `solid`.
  - **38h-18i** (S, open): the dark line is about 0.2 mm, under a pixel once the closeup is zoomed
    out (18 cells at zoom 1.6: no dip at all). It should keep its share of the darkness when it is
    thinner than a pixel, by averaging the wall over the pixel, or a bubble's edge comes and goes
    as the zoom moves.
    - 2026-12-27, #2531: the same command; its build takes out `line`. Averaging the wall over eight points of the   pixel turned it green; the line has to come from the wall's own shape and not from a fixed darkening.
  - **38h-18j** (S, open): the wall's lens never shows on a resting plate of 384 cells or fewer. A line
    through the meniscus lands up to a tenth of a cell short of the edge of the grid's hole round the
    bubble, and the liquid is read at whichever is further, so the picture is the same with the lens
    taken out; on 512 cells and up it starts to act near the rim (worked out, not photographed). It
    wants the hole gone (38h-16b's rest) or a finer read, and then a check that fails without it.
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
  - 2026-12-25, #2350: a born bubble that shrank to nothing inside a step put a NaN through the whole gas field in the first build; `growBubbles` passes it by and the check holds it.
  - 2026-12-25, #2467: a born bubble that shrank to nothing inside a step put a NaN through the whole gas field in the first build; `growBubbles` passes it by and the check holds it.
    - 2026-12-27, #2546: A check that draws oil beads and asks about something other than the default states its own Oil Beads, as it states Bubble   Glow and Bubble Tint: the next change of the default would move it otherwise.
- **38h-16d** (M, open): a ball's own volume in the bookkeeping. `syncGap`, `inject` and the
  dissolve's Laplace pressure still treat every pocket as a pancake (V = πr²b, 2σ/b); a ball's
  are 4/3πr³ and 2σ/r.
  - 2026-12-25, #2332: (a ball's own volume in `syncGap`, `inject` and the dissolve's Laplace pressure) is   not in this PR. Conserving volume, not area, changes what four lines of `npm run bubblephysics`   expect (two merged radii, the tear's ratio, the melt clock), and an existing check's expectation   changes only on the owner's answer: `docs/plan/needs/38h-16d-volume-checks-owner.md`.
  - 2026-12-25, #2467: (a ball's own volume in `syncGap`, `inject` and the dissolve's Laplace pressure) is   not in this PR. Conserving volume, not area, changes what four lines of `npm run bubblephysics`   expect (two merged radii, the tear's ratio, the melt clock), and an existing check's expectation   changes only on the owner's answer: `docs/plan/needs/38h-16d-volume-checks-owner.md`.
  - 2026-12-27, #2531: the owner said yes on 2026-12-27: joined bubbles keep their air, not their area. So   `bubblephysics` may expect 2.752 cells for two radius-2 pockets (was √8), 4.163 for a merged pair (was   √18), 1.0084 of the area kept in a tear (was 1), and the melt clock of a ball's own law. Its tolerances stay. The build   names those lines under `Check changes:`. Best built before 38h-20c, or with it: both need the same   air-to-radius law.

- **38h-16dc** (S, open): a trapped ray gathers the dye's light all along its way, `GUIDE_GAPS` gaps of it. It is
  given the dye at one point, where the last free line lands (a shortcut, said in `ballSeen`'s comment). The
  real thing is that sum, as the ring's light already does it for its own part.
  On the films this is what is left to see: flat, hard-sided wedges across a rim where the dye changes color
  quickly beside the bubble. The point in each bubble's middle (38h-16cw) may have a share in it; not told apart yet.

- **38h-16dh**: the last 2.65 levels are all on the bubble's rim, one pixel wide. The likely cause, not proven: the rim's
  eight samples across a pixel are averaged in display values rather than in light (`cp` in `plate/bubblesDrops.ts`), which
  is also a slightly wrong edge with one projector. Averaging in light would move every bubble's edge, so it wants its own
  before and after.

- **38h-16dl** (S, open): the last line of `npm run bubbletint` (the film astride two dyes is the mean of both) leaves out the two wedges of nearly clear liquid between its pours, so it stands 0.001 under its bar with a film that is right to 0.008. Hold the level to the ring's own integral, as the line above it holds the lean. That changes what the check asks, so it waits for the owner's word.

- **38h-16h** (S, open): the ring deposit (`fluidSimulation.ts`) skips pockets under 0.7 cells,
  which are now most of the music's.
  - 2026-12-25, #2332: is overtaken by 38h-16f and is not shipped: close it into 15g-8c. It asked that the   CPU's ring deposit (`depositBubbleRims`, Thin Gap off only) stop skipping pockets under 0.7   cells, written when `airExclude` deleted the dye under a pocket. Since 38h-16f (2026-12-24) the   solver hands that dye to the liquid beside the pocket itself. Measured here in the lab with Thin   Gap off and no CPU deposit at all (128², a dyed pool, 40 steps): the plate's dye total moves   +0.030% under a still 6.4-cell bubble, +0.341% under one drifting a fifth of the plate, −0.004%   under sixteen half-cell pockets and −0.058% with those drifting. So a ring for the small pockets   would add their dye a second time. It was built, measured and taken back out before the push.   The same reading says the deposit main already makes above 0.7 cells is now a second helping   too (a 6.4-cell bubble put down whole on a pool of depth 1 would add about π·6.4² ≈ 129 units,   worked not measured): that is 15g-8c's "then the CPU's half goes", whose owed lines are in   `npm run bubbleair` (`oldplate`). 15g-8c is no longer waiting on the old carries' accounting   for the dye total; what is left of it is removing the deposit and the hole's fill line.
  - 2026-12-25, #2467: is overtaken by 38h-16f and is not shipped: close it into 15g-8c. It asked that the   CPU's ring deposit (`depositBubbleRims`, Thin Gap off only) stop skipping pockets under 0.7   cells, written when `airExclude` deleted the dye under a pocket. Since 38h-16f (2026-12-24) the   solver hands that dye to the liquid beside the pocket itself. Measured here in the lab with Thin   Gap off and no CPU deposit at all (128², a dyed pool, 40 steps): the plate's dye total moves   +0.030% under a still 6.4-cell bubble, +0.341% under one drifting a fifth of the plate, −0.004%   under sixteen half-cell pockets and −0.058% with those drifting. So a ring for the small pockets   would add their dye a second time. It was built, measured and taken back out before the push.   The same reading says the deposit main already makes above 0.7 cells is now a second helping   too (a 6.4-cell bubble put down whole on a pool of depth 1 would add about π·6.4² ≈ 129 units,   worked not measured): that is 15g-8c's "then the CPU's half goes", whose owed lines are in   `npm run bubbleair` (`oldplate`). 15g-8c is no longer waiting on the old carries' accounting   for the dye total; what is left of it is removing the deposit and the hole's fill line.

- **38h-16i** (S, open): the dark ring's width is the meniscus's, about 0.65 of the half-gap
  past the lens's cut, whatever the pocket's size: about 1 mm in the curved dish's 3 mm middle.
  The thin layers of real shows (well under 1 mm) give rings a third as wide. The gap follows
  `liquidMl` and `coverWeight`; whether the looks should hold less liquid is the owner's call.
  - 2026-12-23, #2028: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-23, #2097: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-24, #2115: not started; it still waits on the owner's verdict on the grey rings films.
  - 2026-12-23, #2332: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-24, #2332: not started; it still waits on the owner's verdict on the grey rings films.
  - 2026-12-25, #2347: half the dial greys the ring without a thinner layer; the thinner layer still makes it narrower.
  - 2026-12-25, #2338: on this film the dark band is 34% of the radius at about 9% of the brightness round it. On a real dome of bubble the rim is 18% of the radius at about 65%. This supports the thinner layer, with the caution above about what the real bodies are; the owner's call stands.
  - 2026-12-25, #2349: in close up the dark band and the bright spot are already near a real dome's, with the dye showing through and the glint off center. The black ring and flat white disc are a fault of normal zoom, where a bubble is small on the screen, so a change to the optics should be judged there first and should not cost the close up.
  - 2026-12-23, #2467: not built here; it waits on the owner seeing this change's films   (`docs/plan/needs/38h-16j-grey-rings-film.md`).
  - 2026-12-24, #2467: not started; it still waits on the owner's verdict on the grey rings films.
  - 2026-12-25, #2467: half the dial greys the ring without a thinner layer; the thinner layer still makes it narrower.
  - 2026-12-25, #2467: on this film the dark band is 34% of the radius at about 9% of the brightness round it. On a real dome of bubble the rim is 18% of the radius at about 65%. This supports the thinner layer, with the caution above about what the real bodies are; the owner's call stands.
  - 2026-12-25, #2467: in close up the dark band and the bright spot are already near a real dome's, with the dye showing through and the glint off center. The black ring and flat white disc are a fault of normal zoom, where a bubble is small on the screen, so a change to the optics should be judged there first and should not cost the close up.
  - 2026-12-26, #2467: a thinner layer thins the dark ring, which Tint leaves alone. Still the owner's call.

- **38h-16n-2** (S, open): the plate's veil reads no channel darker than `1e-4` of the screen (the floor in
  `layer0.ts` at `dyeVeil`), a depth of 20.3. A grey dye never noticed. A pigment's green scatter follows
  its red, so a dye with 44 of red and 9.2 of green gets 0.77 of a level of veil where the law without the floor
  says 1.80. That is one level of 255, in dye that is nearly black. Line `22` states the floor, so lifting
  it moves that line too. Check: `npm run bubbleoptics`, line 22.

- **38h-16p-2** (S, open): under the dark-field stop the light a neighbour's wall sends in is scaled by the
  ring's share of the bulb's light (3.44 times) while its arc keeps the bright field's width: right
  in sum round the ring, too narrow and too bright where it lands. Small; wants the ring's own cone
  in `wallGuideLight`.

- **38h-16p-3** (S, open): a ball under about 0.6 of half the gap in radius sends nothing, because `air0.r`
  (its share of the column) is under the 0.4 the march asks for, so a growing ball's light starts at
  a step, at 0.6 of a full wall's. A stretched or fingered neighbour is
  met as a circle.

- **38h-16t** (M, open, the owner's call): the projector's veiling glare and the room's bounce.
  A projected show's contrast is a few hundred to one, which lifts every black on the screen to
  roughly 17 to 27 of 255: the likely main reason real footage never shows a pure black ring.
  It changes every look's blacks, so it is the owner's choice whether and how much.
  - 2026-12-25, #2347: the projector's glare would lift the ring too, by less and everywhere; the dial does not stand in for it.
  - 2026-12-25, #2338: part of that 65% is the room and the projector's own glare lifting the black in a filmed show, which our film does not have.
  - 2026-12-25, #2467: the projector's glare would lift the ring too, by less and everywhere; the dial does not stand in for it.
  - 2026-12-25, #2467: part of that 65% is the room and the projector's own glare lifting the black in a filmed show, which our film does not have.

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
  - 2026-12-25, #2348: still open, untouched: with Oil Bodies on the fields already crossed faces.
  - 2026-12-25, #2467: still open, untouched: with Oil Bodies on the fields already crossed faces.
  - 2026-12-27, #2549: the same command; its build takes out `bodies`. One change held both in the trial.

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
  - 2026-12-25, #2332: the dye's put-down now reads +0.055% for a bubble 0.05 across (it read +0.043%   before 38h-16ae gave the pocket its own volume). Same cause as 38h-16ag, seen on one step.
  - 2026-12-25, #2348: closed by this. A bubble put down whole added 0.055% to the dye and adds 0.000% now.
  - 2026-12-25, #2467: the dye's put-down now reads +0.055% for a bubble 0.05 across (it read +0.043%   before 38h-16ae gave the pocket its own volume). Same cause as 38h-16ag, seen on one step.
  - 2026-12-25, #2467: closed by this. A bubble put down whole added 0.055% to the dye and adds 0.000% now.
  - 2026-12-27, #2549: closed already by `25-bubble-flux-carry.md`.

- **38h-16ac** (S, Claude, open): with no air at all the old plate's dye total falls 0.003% over
  sixty steps on this plate (the probe with the push off). Not the air's; the plain carry's
  clamp or the edge of the plate. Small, and worth a line in a conservation check.
  - 2026-12-25, #2332: `npm run bubblecarry` now holds the line it asked for: with no bubble sixty steps   keep each family to 0.02% (the dye reads -0.003%, the others 0.000%).
  - 2026-12-25, #2467: `npm run bubblecarry` now holds the line it asked for: with no bubble sixty steps   keep each family to 0.02% (the dye reads -0.003%, the others 0.000%).

- **38h-16ad** (S, Claude, open): from the skeptic's pass on the check. The `oldplate` total
  lines would also read green if the air's push on the old plate's flow were lost, since the
  carry then falls back to the plain kernel and reads 0.000% and -0.003%; the `press` lines that
  read the flow round a bubble run the thin gap. Give the old plate's drifting run a flow line
  (the liquid goes round the bubble, a number chosen before it is read). And no `oldplate` line
  reads where the dye is, only its total: a thin wake could be offset by the level elsewhere
  (`runIn` already returns the lowest and highest cell).
  - 2026-12-25, #2348: still open. `bubblecarry`'s drifting bubble moves every channel cell by cell, which a   lost push would not do, but no line reads the flow going round it on the old plate.
  - 2026-12-25, #2467: still open. `bubblecarry`'s drifting bubble moves every channel cell by cell, which a   lost push would not do, but no line reads the flow going round it on the old plate.
  - 2026-12-27, #2549: held by the same check.

- **38h-16ad-2** (S, open, low): on the old plate (Thin Gap off) the liquid runs round a drifting bubble some ten times
  more slowly than an ideal flow would, with the right shape; the rest is moved by the plate's level. The cause is not
  found (the clamp on the air's rate, `AIR_RATE_MOST`, was not ruled out). No shipped look opens with that plate.

- **38h-20b** (M, open): **what holds bubbles together under a cover glass.** Bubble Raft
  uses the pull between bubbles floating on an open surface; under a cover there is no surface
  to dimple and that pull is zero. There the liquid's own corners between touching bubbles
  (Plateau borders) sit at a lower pressure and hold the group, and only once they touch.
  Write that as the covered dish's law, and let the open pull apply when the plate has no lid.

- **38h-20c** (S, open): **a bubble that drifts to another gap keeps its radius.** Its volume
  is what should stay: carried from the 1 mm rim to the 3 mm middle a flat bubble should shrink
  to about 1/√3 of its width. `BubbleField`'s other laws (drag, dissolving, merging) also read
  the one rest gap where they should read the gap under the bubble.
  - 2026-12-27, #2531: check written, `npm run bubblegap -- --owed=volume,climb`. A bubble's `r` stays its state: the   checks lay a bubble by setting it, so a build that keeps the air instead has to read `r` back.

- **38h-16aq** (S, Claude, open): the levelling moves the dye alone. What the flow leaves of a poured liquid or a
  reagent under air (the part the clamp cuts off) stays there: counted in the total, drawn as nothing
  while the bubble stands, back in the open when it goes. Either level them with the same two numbers
  a cell, or close it with 38h-16ap. `npm run bubblecarry` reads totals and does not see it.
  - 2026-12-27, #2549: check written, `npm run bubbleoldplate -- --owed=under,bodies`; its build takes out `under`.

- **38h-16ar** (S, Claude, open): `npm run bubblelevel`'s wake line has 0.006 to spare (0.906 against
  0.90) and had 0.012 before. The thin place is the cell the bubble has just left. Read it at 384
  cells, where the bubble covers more of them, before anyone changes the drift.
  - 2026-12-26, #2474: (the lamp has two sizes, 25-bubble-glow.md): the shadow takes the plate's own lamp, nine tenths of an aperture   of 0.25. The landed light still blurs by 0.02. With a bare projector lens (0.11) a small ball would be 0.19 to 0.28,   still lighter and softer than it was, so the size of the real lamp sets how faint these get.
  - 2026-12-27, #2549: (the wake line of `bubblelevel`): measured, no check change, and it closes. The item said the wake sat   at 0.906 against a bar of 0.9. On main now it is 0.932 to 1.025 of the pool at 256 cells and 0.941 to 1.011 at   384, so there is room under the bar and more of it on the finer grid.

- **38h-16as** (M, open): the bubble's landed light in full. The wall's true normal and both its bends, the three colors' own indices (a real rim has a colored edge), the lamp's disc blurred both ways, and light off a neighbor's wall in a packed raft.

- **38h-16at** (S, open): the halo is tinted by the dye it lands on. A ray that crossed the layer at a slant took its color along the way, which matters where two dyes meet at a bubble's edge.

- **38h-16au** (S, open): only bubbles get the wider lens past the dial's middle; oil drops keep the real aperture, so a drop beside a glowing bubble keeps its black edge.
  - 2026-12-27, #2531: check written, `npm run dropglow -- --owed=wide`. The drop's reach times the dial's aperture   over the real one was enough.

- **38h-16al** (M, open): the plate's crowd is too thin and stops too small. Real dishes hold bodies over 10 to 38% of their area with the largest at 10 to 28% of the diameter; Classic's cover is about 4% and its largest under 6%. Real sizes spread by joining and by what the hand pours, so the spread should come from pockets that live long enough to join and from larger pours of oil, not from a wider random draw at birth. *Measure:* cover, p90 and largest, on a film or a lab frame, against the table above.
  - 2026-12-25, #2347: a rim that is a shade and not a black band, second on that list, is what half the dial draws.
  - 2026-12-25, #2349: stands for air. Counting our oil drops as well, the largest body is about 15% of the dish and the cover very roughly 9%, estimated by hand from one frame, against 10 to 38% in the real dishes.
  - 2026-12-25, #2467: a rim that is a shade and not a black band, second on that list, is what half the dial draws.
  - 2026-12-25, #2467: stands for air. Counting our oil drops as well, the largest body is about 15% of the dish and the cover very roughly 9%, estimated by hand from one frame, against 10 to 38% in the real dishes.
  - 2026-12-26, #2467: read again with reelreader after 33q-6, from stills: 7 to 68 bodies a picture against 83 to 1600 in the real clips, 0 to 5% covered against a middle of 15%, widest 3.9 to 8.7% against 13.5%. The largest gap of all. The crowd should come from oil and dye in the liquid's colors, not from more air: the owner asked for fewer and quieter air bubbles.
  - 2026-12-26, #2467: movement is read now as well. The crowd stays the largest gap; speed is not one.
  - 2026-12-26, #2467: the real clips' round bodies hold several times the contrast ours do on Oil & Water, by being many and colored. More drops is that item's work, and it must not bring back a dark rim.
  - 2026-12-26, #2449: a palm that roams walks round the whole plate, so its middle is   in the picture for about a third of the time.
  - 2026-12-26, #2449: tried and dropped: the film between drops four times stiffer   with a smoother dome force. It held 19 of 19 drops in a small dish and lost   on the full one (5 to 6 left of 175 after three minutes on the default dish),   because the drops there are bigger and are pushed for longer.
  - 2026-12-26, #2449: a count of bodies with the kick on cannot tell the two dishes   apart (86 and 87 after a minute): the kick breaks crumbs off the slab.
  - 2026-12-26, #2449: `classichand`'s control, the old disc kick, stands on the   default bowl with a still dish of its own: its fault was measured there, and   on Lava Pop's new dish the same discs pump the oil out and not in.
  - 2026-12-26, #2449: `kindlooks` reads Pop Mandala against Lava Pop as Pop Mandala   copied it (`BEFORE_CROWD`), since only Lava Pop's own dish was changed.
  - 2026-12-26, #2512: its crowd is kept, on a flatter dish than it picked (0.05 for 0.2). The mids' stir it deepened is   back where it was.
  - 2026-12-26, #2496: Lava Pop's own motion was read at 1 (0.66 %/s after a minute),   not at 0.6. The crowd held at 0.38 without the snare's palm and at 1 with it,   so it is expected to hold between them; `npm run crowdapp` on the Mac says.
  - 2026-12-27, #2542: the movement Lava Pop had at a stir of 1 (0.66 %/s after a minute) is not to be had from the stir. PR 2512   looks for it in a glass roll. The drops at 0.38 with the snare's palm have not been counted in the app   (docs/plan/needs/38h-16al-crowd-at-the-rules-stir.md).

- **38h-16am** (M, open): a body holds no other body. In the 1969 dish small discs ride inside big ones, slide to the wall and outlive the big one's joining with a neighbor: one liquid carried inside a drop of another. None of ours sits inside another. Pockets push each other apart when they overlap (`bubbleStep.ts`), which is right for air against air, so this belongs to the oil: a drop of the dish's water carried inside an oil body, not a pocket drawn within a pocket.
  - 2026-12-25, #2349: mostly answered. Our oil drops already hold air bubbles, and at least one holds another drop. What is left is how seldom it happens, which follows from the thin crowd (38h-16al); a candidate to close into it.
  - 2026-12-25, #2467: mostly answered. Our oil drops already hold air bubbles, and at least one holds another drop. What is left is how seldom it happens, which follows from the thin crowd (38h-16al); a candidate to close into it.
  - 2026-12-26, #2467: by eye many of the real clips' big drops carry smaller bright ones inside. It should follow from the crowd (38h-16al).

- **38h-16an** (S, open): the inside of a bubble looks still. In the soap bubble's clip swirls keep turning while the edge holds, with as much fine detail inside as round it, and two large domes show the same with less. On a soap bubble that is the film itself flowing, driven by differences in its surface tension; a pocket between glasses has only the thin wetting film left on each glass. Read first how much that film's dye moves under one of our large pockets now, before building anything.

- **38h-16ao** (S, check): nothing measures a look's body sizes and cover, so a change that thins the crowd goes unseen. The measuring script is a scratch tool; a lab check would read the pocket list and the oil field directly.
  - 2026-12-26, #2467: `npx reelreader bubbles` now measures sizes and cover from a film or a still, so what is left here is a check of our own that a change cannot pass by unseen.

- **38h-16av** (S, open): two of our oil drops take about 2 s to pull round after their neck opens, where real ones in the 1969 dish take about a third of a second. One joining, read by eye at six frames a second. Time it in the lab against the drops' size, the surface tension and the thickness of the liquid before changing anything: a drop squeezed between glasses is slowed by both walls, and the real dish's gap is not known.

- **38h-16aw** (S, open): in Classic's close up, torn grey-white patches stand beside the clear bubbles and compete with them. What draws them was not looked into; the clean bubbles in the same frames say it is not the bubble's own optics.
  - 2026-12-26, #2468: (pale hard patches in the dye itself) is not touched by this. It is in the dye the solver   hands over, bubbles or none. On film about 10% of bubbles have such a patch touching, against 4% of the   same circles with no bubble, and they stand out more with the smears gone.
  - 2026-12-26, #2467: the same films, before and after this change alike, show pale hard-edged patches with   no bubble near them: a cream body about five cells by four with grey and yellow streaks, beige   squares two cells wide, a pink square inside an orange drop. They are in the dye itself and not in   the bubble's optics, so this change does not touch them. They look like this item's torn patches;   that is not proven. First tests: the same run with Fizz at 0, and a readback of each liquid's share   and dye at one patch.
  - 2026-12-26, #2467: the torn pale patches show at zoom 1 in Classic too, not only in the close up, and are part of what still draws the eye.
  - 2026-12-26, #2512: on Lava Pop the straight press is what the pale patches grew under. Both takes open at a mean   brightness of 77 of 255; after a minute the old press stands at 127, its drops pale in the middle, and the   rolled glass (first cut) at 89, near the colours the look opens with. Why the press thins the dye was not looked into, and   every other look with a whole-glass press still has it.

- **38h-21a** (S, open): *Fizz's gas is fed evenly over the dish.* A real tablet or a pour charges one place and the flow spreads it.
  Feed it from a drop the hand lays (a tablet tool) or with the pour.
  - 2026-12-27, #2549: no check. Gas fed from a drop the hand lays, or with the pour, needs a tool that does not exist yet,   with its phone version: a design first.

- **38h-21c** (M, open): *The gas field is 32 cells across*, about 6 mm each, so the empty skin round one bubble is a formula and
  not resolved. Two bubbles nearer than a cell share gas they would really compete for.

- **38h-21d** (S, open): *The feed goes flat as bubbles cover the plate, by the dial.* That is the show's rule (the liquid must show
  between them), as is the cap of 24 to 110 fizz bubbles; a real dish froths over.

- **38h-21e** (S, open): *How oil's hold on carbon dioxide falls with warmth is an estimate* (1300 K in the van 't Hoff law; water's 2400 K is
  published). Find a measured value for a mineral oil.

- **38h-22b** At Bubble Raft 1 (about 32 times nature) up to two pairs of 128 still overlap
  for a moment by as much as 0.12 cells. Two hundred passes do little better, so this is the
  step's length, not the number of passes.
  - 2026-12-27, #2531: the same command; its build takes out `deep`. 80 contact passes in place of 40 gave no   overlap in any of three crowds (0.7% of a radius at the deepest). What that costs a frame has to be   measured, and `npm run eargc` stays green.

- **38h-22c** An undo or a restored snapshot brings back `airCover`, but whether it brings back
  the last step's air texture is not checked. If it does not, the same shove follows an undo.
  - 2026-12-27, #2549: check written, `npm run bubbleundo -- --owed=stands`. What holds it is laying the kept plate's own bubbles into   the air as the undo is made, not marking whatever crowd comes next as one that stood.

- **38h-22d** The film's log should hold the solver's grid, so that a move of it can be read
  from a film rather than inferred.
  - 2026-12-27, #2549: no check. The app already says its grid (`status.grid`, and `scripts/appfilm.mjs` logs it); the film that   missed it came from a scratch script on the laptop, so the next one filmed there writes the grid down with its times.

- **38h-16cg-2** (S, open): in the close-up a ferrofluid drop reflects the plate round it as the front dish alone (`plateSeen` in `src/gpu/wgsl/ferroDrop.ts`, which draws its ground from the bare lamp), so over a dyed back dish on one lamp the reflection lacks the back's dye. Read in the code, not yet measured, and likely faint: a reflection off a black drop. `backFilt` is there to use.

- **38h-16cn** (S, open): a bubble blown quickly into a plate (0.3 cells of radius a step) leaves the liquid
  round it up to a third short of its dye, out to three cells past the air, and nothing took it: in the
  `bubblespoke` scene the water beside the pocket holds 0.53 to 0.77 where the pool holds 0.80, in cells
  with no air. It draws a faint pale arc, on the old shader too. The solver should push that dye out
  ahead of the rim, not thin it.
  - 2026-12-27, #2549: check written, `npm run bubbleoilside -- --owed=beside`. The item's own diagnosis is wrong: it is   not how fast the bubble is blown. Oil Bodies (`bodyPartition` in `src/gpu/wgsl/fluid/oil.ts`) counts the   cells under the air as full of liquid that has no dye, and levels the water's dye into them. Handing the dye   back as the oil crosses a face (`oilDyeCarry.ts`) did not help.

- **38h-16cn-2** (S, open): round a drop of oil with no bubble near it, the dye already stands between 0.88 and
  1.18 of the pool. It is even with Oil Tension at 0 or Oil Bodies at 0; the cause is not found.

- **38h-16co** (S, open): the fill reads up to 49 texels of air and 25 of each field, in the cells by a
  bubble only. On the Mac, four rounds with the builds in turn, 128 bubbles: the pack pass 0.019 to 0.049 ms,
  the plate pass 4.68 and 4.63 ms, 60 frames a second. In a crowd of 90 wide bubbles the pack is 0.068 ms and
  the plate 10.0 and 11.1 ms, within one build's own swing (9.0 to 12.7), so the twelve film reads may cost up
  to 1 ms there. That crowd runs at 17 frames a second on main too, most of it the solver. A phone's GPU has
  not been read.

- **38h-16cp** (S, open): at 2x zoom small dark blocky marks remain where a bubble sits by a drop's grey
  wall, on film with 38h-16ck in. Older than it, and larger before it.

- **38h-16cx** (S, open): a stretched or fingered bubble, or one overlapping another, can draw hard bright
  streaks and slices from its middle. On main and with 38h-16ck alike, in the lab's frozen dish, and more the more it is stretched; by that,
  the rim's shape as the bubble's own optics reads it, not the liquid beside it (cause not traced).
  - 2026-12-27, #2530: The straight glints with sharp bends in big stretched bubbles are still there; they are the outline's shape,   not this.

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
  - 2026-12-26, #2468: is easy now: the rim's colour (`holeB`) reads three texels out to clear a hole that is no   longer there, so it can read at the rim.

- **38h-16ci** (M, open): replace the fourth-power throw for small balls with each ball's own focus, traced from its curved faces, its size and its depth in the liquid, so the ring it throws comes from the lens and not from a fit.

- **38h-16ch** (S, open): `reelreader bubbles` cannot show a change to one kind of drop on a plate that has other round things on it: on Classic the beads' rings went and the dark-rimmed count stayed at 22 to 23, held up by the pools and the air. It wants the count split by size, or by whether the middle matches the liquid around it, which is what an empty circle is. The work belongs in reelreader's own repository.

- **38h-21f** (S, open): how much one scratch's rate differs from the next (33 times from the fastest to the slowest) is a chosen
  figure. Bubbling rates from single sites in a glass of soda are published and could replace it.

- **38h-16cq** (S, open): with the kick at rest, a pool lying on the curved dish
  grew teeth a few cells wide along its edge within a minute when the film
  between drops was made stiffer; ties to 53-21i.

- **38h-16cr** (S, open): Clock Glass and Oil & Water keep few of their drops
  (11 became 3). Both have Film Hold at 0 and a deep dish.

- **38h-16cs** (S, open): `FILM_DRAIN_FACTOR`'s derivation in
  `src/lib/bubbles.ts` has a slip in its arithmetic. `filmwait` pins the value,
  so the number and its story have to be put right together.

- **38h-16ct** (S, open): a pour on a beat is one size whatever is already in
  the dish, and nothing drains it, so any look that pours on the kick fills with
  oil: +44% in two minutes on Lava Pop with the bloom spread over the plate, and one
  small drop a kick grew the widest body to 29% of the dish. A
  real operator mops or tips the dish. *Measure:* the oil's volume over ten
  minutes of the band.

- **38h-16az** (M, open): **the cover glass over a pop is a stiff floating body, not a skin.** The pile
  lifts the glass only just over itself, as a free surface would. The clock glass on a real dish
  would lift and tilt whole, so the heave would be lower and wider. Needs the glass as a body
  with a weight.

- **38h-16cv** (S, open, cause not found): three marks in both builds of this film, so not from the
  two dials: broken marks on Classic's red dye, a fine grid in Oil & Water's pale patches, and a large
  black hole at the right of Oil & Water.
  - 2026-12-27, #2530: The dotted grid is traced, and it is not the bubbles'. Oil laid at an even 0.6 share turns into a one-cell   checkerboard in about 5 steps with no bubble on the plate: `faceFlux` (`wgsl/fluid/oil.ts`) takes the   interface's direction from the face's own difference at unit length, so any small difference between two   cells of mixed oil is sharpened at full strength (`mixPour.ts` already notes it). On a real GPU the oil   swaps between 0.80 and 0.95 from cell to cell in a pale patch, and the dye by 4 to 6% with it. Likely fix, not tried: directions   from cell-centered gradients averaged to the faces, in which a checkerboard has none. It touches every oil look, so it is   its own piece, after 38h-16aw.

- **38h-16cy** (M, open, cause not found): Classic breaks into black and white noise within seconds
  on the 1024 grid, over most of the plate, in films rendered frame by frame (seed 7, 1920x1080,
  Bubbles up). It does so on fbcbcc4, before the shade, as well as after it. The 768 grid is calm.
  Not tried live. The noise is one to a few cells wide, which points at a solver step past its bound
  on that grid and not at the picture; that is a guess. First see whether the app picks 1024 by
  itself on the show machine, because a show would then break this way.

- **38h-16cz** (S, open): the shade's texture is copied once a frame. Draw it where it is read and
  the copy, the one part of its cost that is not known to be small, goes.

- **38h-16cw** (S, open): a ball's own light still takes a share of the throw (fourth power of its radius in half gaps,
  `lib/bubbleGlow.ts`), so the light stays bunched in the middle: 1.03 to 1.70 of the liquid's over the inner third, where
  0.19 to 0.63 is traced, and 0.08 to 0.10 too much over the whole ball. That is a small white dot in each. Tried with the
  shortcut out (one line, `focus` in `wgsl/bubbleCaustic.ts`): 0.25 to 0.77 in the middle, 0.63, 0.53, 0.49, 0.48, 0.61 whole.
  It turns `bubblethrough` red, whose bars (a 0.4 and a 0.6 mm ball keep half their light in the middle; 0.43 and 0.20
  then) were set with it in, so it is the owner's call.
  - 2026-12-26, #2511: Filmed with the shortcut out: the point in the middle goes, but the bubble's edge   breaks into gray and lilac wedges, plain in an enlarged still and hardly seen at normal size, and   the bubbles stand out no less (8.9 against 8.1). So it waits on the wedges being found and mended;   only then do `bubblethrough`'s bars for balls of 0.4 and 0.6 mm go to the owner.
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

- **38x-8** (S, open): `npm run musicstir` is red on main without this change (24 passed, 3 failed at `a2070d25`). A bisect names `#2449`, which gave Lava Pop (`classic`) a stir cord at 0.6 where the check derives 0.38 from its own dial and Sound Drive: either the check learns that look's own stir, with the owner's word, or the look takes the derived one. No pull request runs it.

- **38x-9** (S, open): when a kick's slug and another drum's air open on the same step, the air rises at the kick's slug and not where its own cord is, and only the strongest air of a step is let go. Nothing shipped has two air cords yet; 57-25 (bubbles on the hats) will, and fixes it.
  - 2026-12-26, #2518: still open, and not needed here: it is about two Air cords in one step (the air rises at the kick's slug, and   only the strongest is let go). A stone is not an Air cord, so nothing shipped has two yet.

- **38w-39** (M, idea): the last third to the slowest real show. The hand is at its full dial, and in the flow model
  a deeper kick is what goes further (3.2 %/s), so the next thing to try is how far a clock glass may close and
  still keep the drops apart, not another hand.
