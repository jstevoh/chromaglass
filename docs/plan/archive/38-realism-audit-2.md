# Archive: 38. Realism audit: what still imitates, after §18 (continued)

The closed items of [`docs/plan/38-realism-audit-2.md`](../38-realism-audit-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 38v. A fourth pass (2026-11-21)

- ~~**38v-4. The spin and the cover read one viscosity and one gap for every layer**~~ — **Shipped** (S;
  Medium; `FluidSimulation.prototype.spinDrag` and `layerSpinDrag`, `npm run turntable`; shared
  `coverDrag` left). `fluidSimulation.ts:3346-3347` takes the spin's ν from `carrierViscosity`
  (1e-6 or 2e-5 m²/s) while the thin gap solves with `thicknessViscosity(0.45)` = 22.4 cSt;
  `LiquidVisualizer.tsx:4815` hands Layer 0's `coverUnits` to every layer, and so do
  `LiquidVisualizer.tsx:4723`, `bubbles.ts:264` and `fluidSimulation.ts:2957`. Nine
  'thin' looks run on that mismatch. The spin's lag time is τ = h²/(12ν), so a ν 22 times
  off is a lag 22 times off. Read ν and the gap per layer from the one place the thin solve
  reads them. Check: for each layer, the spin's ν equals `thicknessViscosity` and the
  cover's gap equals that layer's; `npm run spin` stays green. (38v, from RS-50.)
- ~~**38v-1.**~~ Sound Drive's built-in hands became cords on every look (shipped 2026-11-21,
  `docs/plan-shipped.md` 38v-1). What it left outside a cord is **38x-1** to **38x-7**
  (`38-realism-audit.md`).

## 38w. Classic Light Show as a real dish (2026-11-21)

- ~~**38w-1. Classic laid as oil cells in a coloured water on the lamp**~~ shipped
  (`npm run classicdish`; the story in `docs/plan-shipped.md`).
- ~~**38w-10. Evolve at full speed never moves a dial faster than the slow-change rule**~~
  shipped (S; Medium). Classic's new settings drew particleMix 0.69 to 0.50 over a 5.4 s glide,
  5.3 % of its travel a second (`npm run slowevolve`, red on 917). A move's step is now capped
  to what its glide may cover (DIAL_RATE_MAX, 4 %/s at the smoothstep's peak): 3.99 %/s after.
- ~~**38w-8. Classic's dye laid at the solver's grid, not the CPU's**~~ shipped: the dye and the wash are laid whole at N (FluidInputs.layDye, layShare; `src/sim/solverLay.ts`), classicdish at 384² checks nothing goes through the CPU (M; Medium). The owner asked
  for more detail (2026-11-21), and the lay now packs about forty cells of median radius 0.026
  (`src/lib/oilLay.ts`, CLASSIC_MEDIAN). The oil is laid at the solver's grid (`addMix`), but the
  dye in it and the water's wash are laid on the CPU's 192 grid and carried up (applyDeltas'
  oilAdd), so a cell's colour edge is a 192 cell soft while its oil rim is sharp at 768, and no
  cell can be smaller than 0.018 (3.5 CPU cells) without its colour smearing into the water.
  Lay both at the solver's grid (an oil-share pour like `pourInk` that keeps each cell's own
  colour, not bodyLand's share by the oil, which put each drop's colour in the water: 28k-5),
  then lower CLASSIC_MIN toward the oil's own floor in grid cells. Check: classicdish at 384²
  with cells down to 0.01, every colour still carried.
- ~~**38w-9. Classic's floors in the solver's grid cells**~~ shipped: CLASSIC_FLOOR_CELLS, scaled by the grid the lay sees (S; Low). CLASSIC_GAP (0.02),
  CLASSIC_DROP_MIN (0.014) and the drop's wall are plate units measured at 192², about four
  cells of the Cahn–Hilliard interface there; at the app's 768 they are sixteen. A film four of
  the solver's own cells wide holds as well (the interface is a fixed number of cells), so the
  lanes between cells could close to what the references show. Scale them by the grid the lay
  sees, as Foam Cells' FOAM_FILM does, once classicdish can run at 384².
- ~~**38w-15. Classic's rims one pixel, not the solver's band (Crisp Edges)**~~ shipped
  (S; High): the owner's "complexity and clarity" (2026-11-21). The Cahn–Hilliard interface is a
  tanh about a cell wide, so the oil/water rim drew as a band of mixed colour 7 px wide on a
  1024 wall (median 10–90 rise). The plate now reads each pixel in that band at the pure phase
  on its own side, from the tanh's own distance (`plateInterface.ts`, a new setting Crisp
  Edges, 1 in Classic): 8 px → 1 px median (the one antialiased pixel), `npm run classicdish`'s rim line. A render-side
  reconstruction of the solver's level set, not a change to the solver: 38w-18 is the solver's
  own sharp interface.
- ~~**38w-20. Warm cells still read soft in the app with Crisp Edges on**~~ (fixed 2026-11-22 by 38w-23: the soft warm rims were Edge Relief's dye-slope halo; with Classic's Edge Relief at 0 every cell's rim is the crisp pixel cyan already had, probed on Metal at seed 1) (M; High). Filmed in
  the app on Metal (seed 1, 512² grid, 1280x800 canvas, after 12 s): the cyan cells' rims are
  one crisp pixel, but the red and orange cells' rims are a soft three or four pixels, and
  turning Crisp Edges off leaves them unchanged. Edge Relief adds a broad dark band just inside
  them (it reads the solver's band at `rim0`, unmoved), but Edge Relief at 0 still leaves the
  rim soft, so the relief is not the cause. Not measured yet, two guesses: those cells' oil band
  is wider than 3.5 cells, which `crispInterface`'s `real` gate leaves alone on purpose as real
  diffusion; or their dye has leaked out into the water (about 7% of it in the lab), so the
  colour's edge is not the oil's. First read the band half-width (`eps / h.x`) and the dye
  outside the oil at those rims in the app, then fix the cause in the solver (why warm cells
  spread wider than cyan) and not in the plate. Once the rim is sharp, draw the meniscus as a
  narrow line at the crisp rim (the chain rule through the warp), not as the band-wide halo.
- ~~**38w-21. The look's lay reaches the GPU solver at its first attach**~~ (shipped 2026-11-22,
  `OwedLay` in `src/sim/solverLay.ts`). A look applied before the GPU solver attached laid its
  dish on the CPU's 192² mirror only and the GPU started from the default plate; the lay is now
  owed and taken once by `attachGpu`. `npm run classicdish`'s first line (the dye laid at the
  solver's grid, none on the CPU's).
- ~~**38w-22. Classic's oil poured, not packed**~~ (shipped 2026-11-22, `classicDiscs` in
  `src/lib/oilLay.ts`). The owner, round four: "too symmetric". The drops now fall along
  fourteen random-walk pours with log-normal sizes, a tenth sprayed anywhere, drops in a pour
  joining where they touch, each drop aimed up to twelve times at open water before it counts
  as lost (more pours did not add bodies: crossing paths lost them), and one to three water
  drops held in the big cells. Checked by the spread of the oil's cover over 6 by 4 boxes (at
  least 18% of its mean; 24.9% and 24.2%, packed 5–9%) and 133 and 134 bodies apart (at least 120).
- ~~**38w-23. Edge Relief off in Classic: no dark lattice round the cells**~~ (shipped
  2026-11-22). Probed on Metal (seed 1, 1280x800): Edge Relief 0.6 drew a wide dark halo, squared
  to the grid, round every warm cell, because `refractionOptics` (wgsl/plate.ts) darkens by the
  slope of the dye (shortcut notes 1 and 6) and the warm cells carry the heaviest dye; cyan, at
  the water's density, got none. That halo was both the lattice the owner called too symmetric
  and 38w-20's soft red rims. At 0 the cells are round and crisp. classicdish's meniscus line
  became a no-halo line: the water 2-8 px outside a rim keeps at least 95% of its light against
  Edge Relief 0, and the old 0.6 must fail it. **Shortcut named:** Classic now draws no meniscus
  at all; 38w-25 brings back the oil's own.
- ~~**38w-24. Classic moves: the hand rocks the dish harder**~~ (shipped 2026-11-22). The owner,
  round four: "it needs movement". Filmed at 1280x800, 25 s with the built-in band: at Plate Rock
  0.55 the frame changed by 0.95 grey levels a half-second and 13 from first frame to last; at
  0.8 by 3.25 and 21. The rock is the real one (lib/plateRock.ts: the gap tips, the oil slides
  at Darcy's speed in it), only stronger.
- ~~**38w-30. Classic Light Show is named Lava Pop**~~ (S; shipped 2026-11-23, the owner: the
  old name promised a 1960s show the plate does not look like yet, so a new fun one). Only the
  name shown changes: the preset, the Guide, the song show's example and the docs. The id stays
  `classic`, so saved shows, set lists, song shows and `?look=classic` links still open it; the
  code and the checks still call it Classic in comments. `npm run draw` reads the new name off
  the phone's Draw sheet.
- ~~**38w-31. Every oil has its own thickness**~~ (S; High, Lava Lamp's wax stopped cycling after
  #946). Shipped: #946 made the oil drag in the Hele-Shaw gap (a drop rides the flow at
  2/(1+λ), λ = ρν_oil/ν_water) but baked the oil in as 50 mm²/s mineral oil for every look, so
  Lava Lamp's wax, molten paraffin at about 9 mm²/s at 60 °C (Anton Paar; Prowax 610 3.5–4.5 at
  100 °C), dragged as if five times thicker: 77% of the cold wax stayed up for 3 s and the lamp
  stalled at 0.55 of the height (`npm run lavacycle` 4/7, `npm run lavawax` failing the colour).
  The new Oil Thickness setting (Thickness's scale, default 0.566 = 50 mm²/s, every look as it
  was) reaches hsPrep through the Sim struct's slot 55, the lift and the spin; Lava Lamp sets
  0.32. Measured: lavacycle 7/7 (peaks 0.63 at 18 s, down to 0.15 by 40 s, round again to
  0.62), lavawax 3/3 (25% of the cold wax stays up).
- ~~**38w-32. The oil's colour rides the oil with air on the plate and on the old plate**~~ (S–M;
  Medium, after 38w-29). The split carry runs only on a thin gap with no air: the air's
  carries (bodyAdvectSubAir, airLiquid) are built for the one MC limiter, and the old
  plate's single carry (bodyAdvect, runPressed) still carries the oil's share with MC. Give
  bodyAdvectSharp an Air variant and the pressed path the same split, and run oilride with
  a bubble down and with Thin Gap off. Fusing bodyWater into the dye's first substep and
  bodyJoin into its last would also save the two passes.
  *Shipped 2026-11-27:* bodyAdvectSharpSubAir (airLiquid on the oil's carry) and the old
  plate's split (bodyWater, bodyAdvectSharp through runPressed, bodyJoin); each path waits
  for its kernels (splitReady) and carries the old way until they are built. `npm run
  oilride -- --plate=air` (a bubble drifting through the oil under the same hand): the
  oil's share 99.35% → 100.03% kept, inside the oil 98.1% → 98.8%, the split run on every
  step with a bubble down and the bubble on oil in 22 of 24 reads; `--plate=old`: 98.79% →
  100.11%, inside 97.8% → 99.0%. The thin plate unchanged (100.01%, 99.3%). The fusion is
  38w-33. Found on the way: on a thin gap the hand carries about a quarter of the dye over
  the open rim in these five seconds (31,222 → 23,889, the same with air and before the
  split), the water's colour laid to the corners; the old plate's walls keep all of it.
- ~~**38w-33. The split carry's two passes fused into the carry**~~ (S; Low, after 38w-32).
  bodyWater and bodyJoin are two pointwise passes a step round the dye's carry (one or two
  loads a cell each). Fold the split into the dye's first substep (read dye less the oil's
  share there) and the join into its last, in the plain, pair and Air kernels alike, and
  the old plate's single bodyAdvect; `npm run oilride` on all three plates and `npm run
  thick`'s timing say it is the same carry and cheaper.
  *Shipped 2026-11-27 (`npm run splitcarry`, wgsl/fluid/split.ts):* both shares through
  each face once, in one pass. The first substep splits (the dye less the oil's share at
  each cell it reads) and writes the water's share to a texture of its own; the rest carry
  that; every substep writes the joined dye beside it, so the last one carryPlan runs
  leaves the join there and no pass is needed after. The glass's drift and the air's shed,
  which are nonlinear in the field (a limited flux; a floor), run per share in one pass
  each (driftShiftSplit, airShedSplit, `perShare`). Measured at 128² on SwiftShader, the
  last step carried both ways from the same plate: the same fields to the bit on the old
  plate and without the drift, 3e-7 of the largest cell with it (rounding), and a step's
  share carry 76.1 ms against 92.1 apart (0.83). *Failed:* splitting in every substep
  (the water's share read as the dye less the oil's at every neighbour, two loads each):
  the same fields but 104–110 ms against 86–90, slower than the four passes; and airShed
  run once on the joined dye: 0.27% of the largest cell apart under a bubble, its floor is
  per share. The species no longer rides the dye's carry with Oil Bodies on (the one pass
  has no third field): it takes its own stage, as many face passes as before; 38w-34.
- ~~**38w-35. The glass kick pumped the oil to the rim**~~ (S; High, found by 38w-28's probe).
  *Shipped 2026-11-28.* A kick that pressed the glass across the dish (Bass Drop's, Frame Sway)
  stamped three discs, each cell closed by Stefan's film on its own, and KickRelease opened them
  linearly: the gap went down through one sequence of shapes and up another, and a Stokes flow
  driven round a loop of shapes moves the liquid by the loop's area (the scallop theorem read the
  other way). Lava Pop under it at full: the oil in the middle third 61.5 → 38.5% in five
  seconds, the gap at rest between kicks. Now one rigid shape, depth eased down over KICK_HOLD
  and up over KICK_RELEASE along one cosine, laid through the sheet's channel with the spring
  tracked (lib/glassPress.ts, sim/kickLay.ts): 65.6 → 63.9%, the gap 0.03000 after every kick.
  On the old plate the discs and KickRelease still press (no film there).
- ~~**38w-29**~~ **Shipped (#1014).** **The oil's colour rides the oil's own flux** (M; High, the owner's round five: "the
  colors seem to get washed out"). A shortcut named in PR #946: the dye and the oil's dye are
  carried on their own (minmod) and the Cahn–Hilliard step moves the oil fraction `c` but not
  what is dissolved in it, so a sharper edge leaves the oil's colour behind the oil, and
  `bodyPartition` hands that stray colour to the water. Measured on Classic under a hand: the
  oil's dye falls 10,070 to 9,250 in 41 s (8% washes to the water); putting superbee on the
  colour made it four times worse (9,200 to 5,300). In the real dish a dye dissolved in oil
  moves with the oil, so the fix is to carry the oil's dye as its concentration times the
  oil's own flux, in the carry and in the Cahn–Hilliard flux alike, so no colour is stranded.
  *Shipped 2026-11-27 (`npm run oilride`):* on a thin gap the dye is carried as its two
  liquids' shares, the water's (dye less the oil's) with MC and the corner as before, the
  oil's with the oil's own superbee and no corner (bodyWater, bodyAdvectSharp, bodyJoin).
  Classic's liquid at 192² under Beat Squeeze kicks and Plate Rock, 300 steps: the oil's
  share 5193.2 → 5164.9 before (0.54% to the water), 5193.1 → 5193.4 after. *Failed:* the
  oil's colour riding Cahn–Hilliard's flux as well (each mixUpdate substep's face flux
  M(μa − μb) times the colour's concentration in the oil, conservative): 5132.5, twice the
  loss (and bodyPartition's own note records the same direction in its drift). CH in a
  diffuse band is the profile restoring itself, not oil going anywhere, so the colour is
  left to bodyPartition there.

## 38v. A fourth pass (2026-11-21)

- ~~**38v-2. Comet's pull flickers with the beat, and is absent on the open plate**~~ (**shipped**; check owed). `thinGap.ts:hsBody` now scales `comet` by `(S.cover / REST_GAP)^2` while `fluid.ts:rockOn` keeps `cometX/Y` active across beats (`18a-25`); `npm run rimstir` 8/8. `Check owed:` Darcy speed check at 0 vs tilted with beat. (Note: open-plate `forces.ts` leaves `S.rock` contract untouched for `musicstir`/`plateboil`.)

- ~~**38v-3. The kick pours soap and seeds the reaction**~~ (**shipped**; check owed). Removed direct `soapAtRef` beat/idle `addMix({soap: 1})` and `seedChemistry` bass/random rolls (`LiquidVisualizer.tsx`); added `SceneMapping.liquid`, `MUSIC_ROLES` `'dose'`, and `areaPour` cords for `turing-print` (`liquid: 'reagent'`) and `soap-film` (`liquid: 'soap'`). `Check owed:` 60 s soap and chemistry totals in silence vs music with no cords.

- ~~**38v-5. The chorus turns the look's dials outside the cords**~~ (**shipped**; check owed). Removed `section` (`chorus`/`intro`/`outro`/`bridge`) and `energyAt` dial overrides in `src/hooks/useMusicIntelligence.ts` (`overrides: null`). `Check owed:` automated test verifying a mapped chorus at Impact 0 changes no dial.

- ~~**38v-8. The room stir, the video flow and the splat step per frame**~~ (**shipped**; `npm run halfstep` 9/9 with `RoomStir` `30/60 = 0.9979`, `npm run videoflow` 24/24; check owed). `roomStir.ts`, `videoFlow.ts`, `fluidSimulation.ts`, `inputs.ts`, `fields.ts`, and `wgsl/splat.ts` (`SplatArgs.scale`) now scale by `max(0, dt) * 60`. `Check owed:` 5 s video-flow displacement check at 30 vs 60 fps. Note: open PR #1186 (`53-2`, `53-3`) does not settle `38v-8`.

## 38w. Classic Light Show as a real dish (2026-11-21)

- ~~**38w-5. The song's chorus stirs a dish that does not stir**~~ (**shipped**; check owed). `useMusicIntelligence.ts` no longer injects chorus turbulence/impact overrides, so mapped songs do not stir Classic or Lava Lamp outside cords. `Check owed:` mapped-chorus `classicdish` verification.
- ~~**38w-6. The snare's swirl is vorticity confinement**~~ (**shipped**; check owed). Classic's snare cord now drives a gated, roaming `areaStir` finger flick (`presets.ts`) instead of `vorticityConfinement`; `npm run classicdish` keeps 133/133 and 135/134 cells apart. `Check owed:` snare-run cell survival check.
- ~~**38w-13. The solver's seed survives a regrid and a lost device**~~ (S; Medium) **shipped**. Classic's
  dye lives only in the solver's texture: a regrid (Quality) or a device loss rebuilds the
  solver from the CPU's fields, which never held it, so the dish comes back empty. `SolverSeeds`
  keeps the laid arrays per captured seed (`WeakMap`) and for unsynced plain lays, resampling
  to the new grid by area (`resampleRgba`) and replaying oil splats after device loss (`check owed: a regrid keeps Classic's dye`).
- ~~**38w-14. One seed texture for every capture**~~ (S; Low) **shipped**. SolverSeeds keeps a single seed, so a
  second Classic captured later (a set list arming it twice with different seeds) overwrites the
  first. `SolverSeeds` keeps each captured seed's laid arrays in its `WeakMap` and uploads the
  requested seed before `layShare`.
- ~~**38w-16. The dye inside Classic's cells lays as soft rounded squares**~~ **shipped** (already shipped via `#923` / `38w-8` `layDiscs` at the solver grid and `#926` / `38w-21` `OwedLay` + `38w-23` `edgeRelief = 0`; S–M; Medium). With the
  rims crisp, the colour inside the bigger cells still shows a soft square-cornered patch where
  the lay put it (`classicCell` in `src/lib/oilLay.ts`). A drop of dyed oil is one colour to
  its rim. Lay each cell's oil dye to fill its disc, and measure the dye's spread inside each
  cell (its coefficient of variation) in classicdish.
  *Already shipped (measured at 768² on `origin/main` `e6cfe0f4`):* `layDiscs` (`src/lib/oilLay.ts`)
  and `discCell` (`classicCell`) already lay `CLASSIC_BODY_DYE * oil` flat across each disc at the
  solver's grid (`buildClassicSolverLay`, `OwedLay`), and `edgeRelief` is `0` (`#926`). Straight
  after the lay at 768² (seed 1, 227 discs of radius ≥ 8 solver cells): `oilDye` and `dye` inner-90%
  CV median `0.000000` (max `0.000000`), `oil` (`mix.r`) CV median `0.000000`, `OwedLay` (230 discs)
  CV median `0.000000`, outer ring (80–100% radius) / centre median `0.9646` on `oilDye` (`0.9823`
  on `dye`), and rendered luma CV median `0.008646` (114 visible discs). Check owed: classicdish
  in-cell dye CV.
- ~~**38w-17. A darker mottled network in Classic's water**~~ **shipped** (`npm run classicdish`; S; Medium). Measured on seed 1 (1024 px, ≥4 cells from any rim): `main` spread `p95 − p5` was `20.76` levels with `15.87%` of water pixels >6 levels below median; relief shading off gave the same `20.76` / `15.87%` (`edgeRelief` is already 0); clearing the wash's dye read `1.21` / `0.00%`. `classicWash` in `src/lib/oilLay.ts` laid four Gaussian pours (`0.55–2× CLASSIC_WASH`), darkening the water in blotches; laying flat `CLASSIC_WASH` as `classicCell` and `splodascope` do drops seed 1 spread to `9.87` levels (seed 2: `4.79`) and `0.0%` >6 levels below median in `npm run classicdish`.
- ~~**38w-17b. Pale `filmSqueeze` pocket halos in Classic's water**~~ **shipped** (`npm run classicdish`; S; Low, found with 38w-17). Even with flat `CLASSIC_WASH`, 300 solver steps raised `p95` from `47.8` to `56.4` on seed 1 (`51.3` on seed 2) at open pockets ~6 cells across (`FILM_REACH = 6`): isolating `mixMu` vs `mixFilm` showed `mixFilm`'s `floor(q)` raycast, hard `h <= 6` cutoff and water-tail push churned edge eddies (`p95 = 58.8` even without `mixMu`'s `filmSqueeze`), while `filmReach`'s `0.135 -> 0` jump at `d = 6` added a step in `μ` (`53.8` without its taper). Normalising `filmReach` to vanish continuously at `FILM_REACH`, bilinearly sampling `oilAt` in `mixFilm`, tapering `mixFilm` over `[FILM_REACH - 2, FILM_REACH]` and gating it to the interface (`smoothstep(0.10, 0.35, c)`) drops 300-step `waterWeb` `p95` to `48.9` (spread `2.36`) on seed 1 and `48.5` (spread `2.00`) on seed 2 with `0.0%` `< med - 6` (clear-wash control `1.21`, `0` dark px), pocket `mix.r` `p95` `0.0107` (seed 1) / `0.0083` (seed 2) `<= OIL_PURE` (`0.0121`) at `>= 4` cells from rims, total oil drift `0.00%`, and `npm run filmhold` `6/6` (`35 -> 33` bodies).
- ~~**38w-37. The oil still drifts outward under the rigid glass**~~ (S; High — **shipped 2026-12-09**, landed from Antigravity's #1349 with the owner's two bar moves: `classichand` check 6's control bar 10 → check 4's 2.5 points, `substeps` maxN 15 → 20). *Cause:* `mix.r` is oil volume fraction (`0..1`) rather than amount per plate area, yet `mixAdvectSub` (and `driftShift` mode `'mix'`) carried it by area (`c_new = c - ∇·(u c) Δt`) while `hsDivergence` enforces `∇·(h u) = -∂h/∂t`. On every downstroke of Beat Squeeze (`div(u) > 0`), body interiors diluted (`1.0 → ~0.83`), smearing edges into Cahn–Hilliard / Film Hold dissipation (`65.8 → 62.5 %` at 20 s on `8e04983a`). *Fix:* `mixAdvectSub` now carries `mix.r` as volume (`(c·h_t0 - ∇·(h_f u_eff c) Δt) / h_t1`, CFL-clamped in `h(t)` units) via pre-step gap snapshot `mixGap`, and `driftShift` (`mixVol`, mode 3) shifts `.r` by `sq` volume (`65.9 → 65.0 %` over 20 s, `|Δ| 0.35 < 1` over the last 10 s, total oil `+0.025%`). See PR comment for `classichand` check 6 (`discs` `65.0 → 60.5 %`) and `substeps` (`largest 17`).
- ~~**38w-28. Classic's water moves at the 1969 speed**~~ **shipped** (already shipped via `#1044`, `#1058`, and `38w-37` `#1372`; M; High, after 38w-27). The round-five
  motion read (`npm run watch`): flow median 0.7 %/s against Liquid Loops' 6.9, turnover 10.7 s
  against 1.8, curl ±0.01 against ±0.13, and 80% of the motion is the whole picture sliding
  (17% in the reference). Liquids only interact where the water shears; ours barely does, so
  cells never stretch or meet. The period hand drives it: a pressed second glass (radial
  squeeze-out) and a deep rock. Give Classic that hand once 38w-27 keeps the edges.
  *Shipped 2026-11-28 (`#1044`, `#1058`; `npm run classichand`, the owner chose the whole glass):* Lava Pop's
  kick presses the whole clock glass (Press the Whole Glass, `src/lib/glassPress.ts`) at Beat Squeeze
  1, and Plate Rock is a real hand's 0.3 (it was 0.8, 4.5x past real, sliding every cell
  together). In the lab at 256², 6 s at 120 bpm, read as `npm run watch` reads a film: own
  motion 0.42 → 0.79 %/s, turnover 7.78 → 4.22 s, the whole picture's slide 0.77 → 0.22 of what
  moves; the oil in the middle third 65.6 → 63.9%, colourfulness 137 → 134. Its oil-drift
  follow-up (`38w-37`) shipped in `#1372` (`npm run classichand`: all 7 ok on `origin/main`
  `32ffed5a` — own motion `0.81 %/s`, turnover `4.40 s`, whole-picture slide `0.18`, middle-third
  oil `65.9 → 65.8 %` over 6 s and `65.7 → 65.5 %` over the last 10 s of 20 s, colourfulness
  `149.9 → 146.3`; `npm run frameuploads` `14/14 checks passed`). The rest of the way to the
  real shows (`1.96–8.02 %/s`, `1.51–2.43 s`, finding what the 1969 hand did besides pressing,
  modelling that, and raising `scripts/classichand.mjs` bars) is `38w-36` below (covered by
  `38w` in V3; `38w-38` also stays open under its own id). *Failed:*
  a quicker press (down in 0.05 s): 0.97 %/s and 3.5 s but twice the oil's drift outward (−3.6 points
  in 5 s); less rock (0.15) changed nothing (0.95, 3.56 s); thinner water and the rhythm sheet at
  full (the handoff's).
- ~~**38w-19a. Found along the way (50c-7c): `heldpress`'s control is red in a cloud
  session, on main.**~~ **shipped (this PR)**: Mac Metal already passed `12/12`
  (`vortex alone 1.000 to 1.000`), while SwiftShader (`google swiftshader`) reproduced
  `0.0161` at `0.9` of the palm (`vortex alone 0.0150` after 1 step, `0.0161` after 6,
  and `0.9674` with `nu: 0`). Cause: `storeRound_rgba16float` in
  `src/gpu/wgsl/fluid/pressure.ts` called `quantizeToF16(v)` without handling the
  subnormal range (`|v| < 6.103515625e-5 = 2^-14`), where SwiftShader flushes
  subnormals to `0` and `r + sign(e) * ulp` turned every subnormal velocity (`1e-5` at
  `0.9` of the palm) into `2^-24` (`5.96e-8`) on every viscosity `jacobi` pass. Added
  a subnormal branch `round(v * 16777216.0) * (1.0 / 16777216.0)` for
  `|v| < 6.103515625e-5`; SwiftShader now reads `0.999944` to `0.999992` (`0.999992`
  at `0.9`) and Mac Metal stays `12/12` (`1.000 to 1.000`).
- ~~**38w-26. `readField` and `fluids[0].n` report the CPU mirror, not the GPU grid**~~ **shipped** 2026-12-11 (S; Medium). `chromaglassDebug()` now reports `cpuN` (`192`, alongside `gridSize` for existing checks) and `gpuN` (`fluids[0]?.gpu?.N ?? null`, e.g. `512` on Metal; `FluidSimulation` holds `.size = 192`, not `.n`); `FluidReads.readField(which, grid = 'logical')` keeps `'logical'` (`L²`) as the default for existing callers and adds `'gpu'` (`N²`, reading `rgba32float` and `rgba16float` textures via `readTextureRgba` and zeroing inactive 1×1 blank textures); and `src/lib/checkHooks.ts` documents which grid each hook reads. Its check (2026-12-12) is two `npm run framereads` lines: `readField(which, 'gpu')` reads the solver's N² (128² against the mirror's 192² in the lab) for the dye and the half-float flow, agreeing with the mirror's means (signed and not) to 1% and 2% and with the dye where the mirror puts it, within half a cell; a field not on the plate reads zeros at N² and, once laid, the GPU's field at the mirror's mean; red with the `'gpu'` argument ignored and with the half decode's mantissa off by 2x. `gpuN` is read by no check yet: it is `fluids[0].gpu.N`, which checks already read.
  In the app on Metal the solver runs at 512² or 768², but `chromaglassDebug().fluids[0].n`
  and `readField` answer 192², the CPU mirror's. A check or probe reading them thinks the plate
  is coarser than it is (this thread lost an hour to it). Report the GPU grid, or name the field
  `cpuN`, and say in `src/lib/checkHooks.ts` which grid each hook reads.
- ~~**38w-19b. Found along the way (38w-19a): `nearestHalf` in `src/gpu/wgsl/fluid/dye.ts`
  has the same subnormal `quantizeToF16` assumption.** `nearestHalf` (`heatPack`) calls
  `quantizeToF16(t)` and `max(abs(r), 6.1e-5)` without a `|t| < 6.103515625e-5` branch,
  so SwiftShader flushing subnormals to `0` turns any subnormal temperature into
  `±2^-24` (`5.96e-8`). Give it the same `round(t * 16777216.0) * (1.0 / 16777216.0)`
  subnormal path as `storeRound_rgba16float`. (S)~~ **shipped** (this PR):
  Added `|t| > 6e4` pass-through and `|t| < 6.103515625e-5` subnormal rounding
  `round(t * 16777216.0) * (1.0 / 16777216.0)` (plus exact `6.103515625e-5` normal floor)
  to `nearestHalf` in `src/gpu/wgsl/fluid/dye.ts`. On SwiftShader (`lab.step` 2), uniform
  subnormal temperatures (`±2.0e-5`, `1.0e-5`, `5.0e-5` K) moved from `0.0000e+0`
  (`0/16384` nonzero) to `2.0131e-5` / `-2.0131e-5` / `9.9465e-6` / `4.9837e-5` (`ratio`
  `0.9947`–`1.0066`), matching Metal (`0.9898`–`1.0043`). Check owed (`Left:`): unit/lab check
  for `heatPack`/`nearestHalf` subnormal preservation on SwiftShader.
- ~~**38w-12. Splodascope and Clock Glass laid at the solver's grid too**~~ **Shipped (#1378, 2026-12-09; its check `npm run solverlay`, 2026-12-13, PLAN 50r):** both looks go through `buildCrowdSolverLay`; `solverlay` 8/8 on main: each lays its dye whole at 768² (layDye took it, the CPU's 192² none), its oil's colour edge a 10-90 rise of 1 solver cell (Splodascope, 52 rims) and 2 (Clock Glass, anti-aliased, 20 rims) against 4.0 and 8.0 with the solver's lay refused, and laid before the solver it is laid on it at attach. (M; Medium). Both still
  lay their dye on the CPU's 192 and carry it up, so their colour edges are a 192 cell soft
  under an oil rim sharp at 768. Lay them through `SolverSeeds` as Classic is.
- ~~**38w-7. Small cells come out as rounded squares**~~ (S–M; Med; **shipped 2026-12-14**, `npm run cellround`). Filmed 2026-11-21 at gpu=mid:
  the smallest orange cells in Classic read as rounded squares, not discs. A real oil drop
  squashed between two glasses is round, because surface tension minimises its rim. Two
  suspects: the Cahn–Hilliard Laplacian's five-point stencil, which is anisotropic at a few
  cells across and favours the grid's axes, and the lay packing cells on a grid. Measure
  roundness (perimeter² / 4π·area, or the spread of rim radius by angle) for each cell after
  classicdish's run at 192² and 384²; if it worsens with smaller cells and lifts at 384², use
  the isotropic nine-point Laplacian in the oil's chemical potential.
  *Measured 2026-11-27 (lab, Classic's liquid, 192², 30 drops of radius 3–7 cells left 300
  steps):* the Laplacian is not it. At rest every drop is round on the five-point stencil
  (four-fold harmonic of the rim radius 0.002 at radius 3–4, a square is about 0.07), and the
  nine-point read the same (0.003). So the squares come from the lay or the flow: look at
  `classicCell`'s floors (38w-16, the same squares in the dye) first.
  *Shipped 2026-12-14 (`npm run cellround`, lab38):* the square was the capillary step's curvature,
  not the lay, the Laplacian or the drawing. Read with a sharper ruler (the rim along 128 rays to
  a fiftieth of a cell; the 11-27 read was fourfold only, on radii 3–4), still drops of 4.5–8 cells
  went square by a fourfold part of 0.0049 of their radius, every one the same way round (corners
  on the diagonals); with Oil Tension 0 they kept 0.0004, with Film Hold off or Cahn–Hilliard's
  nine-point Laplacian nearly the same as main (0.0042). Classic's dish at 256² drew its cells'
  rims 0.15–0.34 px off a circle (a circle drawn at that size: 0.01–0.02), and the oil field's half
  contour reads the same, so Crisp Edges draws what the solver holds (its rim read in log-odds
  changed nothing). The normals were the oil's gradient by central differences along each axis
  alone, whose error differs along an axis and a diagonal; the curvature differenced from them
  read 0° and 45° apart, and the pull answered with a small fourfold flow round every still drop
  (CSF's spurious currents) until the outline was a rounded square. Now each difference is
  averaged across it 1 : 4 : 1 (`grad` in `src/gpu/wgsl/fluid/capillary.ts`), an error the same
  every way: fourfold 0.0049 → 0.0014 with no common sign, stray from round 0.025 → 0.012 cells;
  Classic's dish at 256², the drawn rims' fourfold part 0.24 → 0.09 px (cells 5–7 across).
  Failed first: κ written out from 3×3 isotropic second derivatives rounded the cells (0.0011)
  but read a cell off an edge's middle badly, where threads and films take their pull: `npm run
  pinch` grew threads 33–39% under the law and broke them into 3–5 beads, not 21–28, and Film
  Hold moved a lone drop (0.023, bar 0.01).
- **38w-3. A fresh pour's radial streaks** — **Shipped** 2026-12-19, #1749 (`docs/plan/log/2026-12/19-pour-marangoni-film.md`). (M; Low–Medium). After a pour the references show
  dye streaming out from the drop in rays, the Marangoni spread of a new drop on the water.
  Classic's automation pours, but a drop lands as a disc. Model the spreading drop's surface
  tension gradient (18c's drop impact is where it lands); measure the angular structure round
  a fresh drop in the lab. **Tried 2026-12-09 (#1380, branch `antigravity/feed-38w-3-pour-streaks`,
  CHANGES 12-10):** a pour film carrying the surface-tension step (`pourFilmSplat`, `pourFilmRelax`,
  `pourMarangoniForce`, `pourFilmCarry` in `src/gpu/wgsl/fluid/wet.ts`). Its own lab numbers: the
  ring's angular power in modes 6–30 rose 4.8x, from 3.5e-8 to 1.7e-7, the mean dye change
  0.0009 → 0.0012: no film shows a streak anyone sees. Held for cost and physics: after the first
  dyed pour the film stays live until the plate is cleared (it decays in 0.85 s, the passes run on)
  and costs 3 × (12 relax + velocity + 2 carries) = 45 full-grid passes a step, about 2,700 a
  second at sixty steps; its strengths are tuned factors (0.045 of the gap as the Marangoni depth
  and again on kM, β 110, 0.25, 0.16, 0.08) rather than the phenomenon's; and the dye is carried a
  second time each step outside the solver's advection. Next try: the stress as a surface force
  in the thin-gap solve itself (Hele-Shaw with a Marangoni boundary term, no second carry), the
  film let go when its gradient falls under a floor, a 30 s film at 512² where the rays are
  visible, and the owed check of the angular power with a no-pour control.
  - 2026-12-19, #1749: drop impacts (18c) already seed real angular structure through the crown's satellites, each one a pour with `what`, so a dropped milk drop lays several films at random angles; a held stream lays one.
  - 2026-12-19, #1749: failed, kept out: a seeded angular ripple on the splat's radius (0.15 at modes 9, 13, 19, 27) measured 0.035 on line 2 (bar 0.1): the source is about 4.5 cells wide, so the ripple is sub-cell, and the film's spreading smooths it. It imitated the look without the physics, so it was taken out rather than tuned.
  - 2026-12-19, #1749: `scripts/checks.json` is held by #1651; the registration of `pourstreaks` waits in docs/plan/needs/38w-3-pourstreaks-register.md. Antigravity's 12-09 attempt (#1380, `antigravity/feed-38w-3-pour-streaks`) was read first.

- **38w-19. A held Press on a domed gap never comes to rest** — **Shipped** 2026-12-19, #1754 (`docs/plan/log/2026-12/19-held-press-dome.md`). (M; Medium). 38w-1 gave Classic a
  plateCurve of 0.2 and main's deploy found `npm run heldpress` red: with the Press held on the
  thin gap, the far plate's speed stayed at 4.5e-4 against the check's 3e-4, and the bubbles'
  at 7.4e-5, not a twentieth of the closing. The same glass flat (plateCurve 0) reads 4.3e-5
  and 1.2e-5; platePressure 0.25 with the dome still fails, so it is the dome. The rest gap is
  `cover - GAP_REST·plateCurve·(r²-0.5)·2` (gap.ts), and a held press clamps it at rest under
  Stefan's law, so the gap's slope along the radius stays and drives a flow the Press never
  stops: a lubrication pressure gradient with nothing to balance it. Clock glasses are curved,
  so the dome is the real geometry; a held press on one should squeeze the film to its
  equilibrium and stop. Classic is flat until this is fixed (the fix after #917), and Comet
  River (0.6), and the looks at 0.45 and 0.2, carry it. Find which term keeps the far plate
  moving (the squeeze's source against the gap's own gradient) and run heldpress on a 0.6
  dome as its check. Flat, the press's weight shows the same leak: at 38w-1's platePressure
  of 0.4 the far plate is still (4.3e-5) but 0.51 of what is left points out from the press,
  against the check's half (0.44 at 0.25). A held press on the floor has no squeeze, so it
  should push nothing; Classic is back at 0.25 until both are found, and the fix runs
  heldpress at 0.4 flat as well.
  *Found 2026-12-11 (review of #1459, CHANGES):* on Classic's glass at a 0.6 dome and
  platePressure 0.25 (main + 38w-19a, SwiftShader) the far plate reads 8.41e-4, and in the held
  window the squeeze source `12μ ḣ/h³` is non-zero on exactly two cells of the 256² squeeze grid,
  both on the press's rim (gaps 0.018 and 0.020, half the rest), each closing at a constant
  −0.047 a second after 240 held steps, while the film under the press sits on the floor at rate
  0. A film under Stefan's law slows as it thins, so those two cells are the fault. Opening the
  squeeze solve's wall (p = 0 at the edge instead of Neumann) changed nothing (8.38e-4).
  #1459's fix, mobility weighted by `h/rest·cover`, was turned down: it makes every domed look's
  film flow as if flat, though `−(h²/12μ)∇p` with the real gap, and the vorticity
  `∇(h²)×∇p` it has on a dome, is the real Hele-Shaw flow. The fix stops those two cells closing
  and keeps `h²`. #1459 closed 2026-12-12 with no push after CHANGES (rule (c));
  its branch `antigravity/feed-38w-19-held-press-domed` holds the turned-down mobility fix.
  - 2026-12-19, #1754: the 2026-12-11 review asked for a fix that "keeps h²" because `∇(h²)×∇p` is the   real Hele-Shaw vorticity. It is, in a film whose flow is set by friction against the walls,   which the Thin Gap models and the old plate does not; there the h² flow, added every step,   is what piled up. The plan's text said "the thin gap" for the plate heldpress runs; it is the   old plate.
- **38w-3d** — **Shipped** 2026-12-20, #1835 (`docs/plan/log/2026-12/20-38w-3d-pourover.md`). (new): the plate's carrier is assumed to be water (σ 72.8) wherever the film spreads; a pour onto oil or onto an earlier film reads the same S0.
  - 2026-12-20, #1835: what is real is Harkins' spreading coefficient against the cell's local film tension `σ_local = σ_water − Π(Γ)` (Harkins & Feldman 1922). What remains a named shortcut is `oilSpreadSplat` not yet reading the carrier's wetness (`wet`) when computing `Π_local` (it assumes the poured cell is wet, unlike `piAt`), `plateSigma` defaulting to `0.030` separately, and the existing oil-film model setting aside the drop–bulk interfacial tension for soluble films.
  - 2026-12-20, #1835: `pourFilm` keeps `this.filmPeak = this.filmLeft() + cov` as a conservative upper bound for releasing the field after desorption, even when a pour lands on an already covered cell and lays less (or zero) coverage.
  - 2026-12-20, #1835: on a cell already saturated with the same liquid (e.g. a second pour of milk onto milk), `f32` rounding in `cur.g / cur.r` could leave `S` at `+1e-9` rather than `0.0` (which adds negligible `Γ·S₀`, though full `addCov` would halve the stored mean `S₀` if it ever happens). Not touched here because the brief specifies `S > 0`.
  - 2026-12-20, #1831: check `npm run pourover -- --owed=film,partial`. Pass: all four lines with no --owed.   Feed brief written 12-20.

- **38w-19c** — **Shipped** 2026-12-20, #1841 (`docs/plan/log/2026-12/20-38w-19c-squeeze.md`). (S, open): the old plate's squeeze sweeps (`SQUEEZE_SWEEPS` red-black passes and the
  push, fluid.ts's squeeze stage) now change the liquid only until the first projection, since
  their push is a gradient that projection removes. Drop them on the old plate to save the
  dispatches, after measuring that heldpress and presslift do not move.
  - 2026-12-20, #1841: `SQUEEZE_SWEEPS` stays exported in `src/gpu/fluid/constants.ts` solely for   `scripts/stepcuts.mjs:77`'s baseline control (`rb === 2 * src.SQUEEZE_SWEEPS && vb === 1`).
  - 2026-12-20, #1831: same check, line squeeze. Pass: 0 squeezeRedBlack, 0 squeezeVelBuf, squeezeUpdate ≥ 1;   heldpress and presslift do not move. Feed brief written 12-20.
- **38w-3e** — **Shipped** 2026-12-21, #1937 (`docs/plan/log/2026-12/21-38w-3e-ownspread.md`). (new): the surface flux carries the background dye outward with no return flow below it; the bulk return current is not modelled.
  - 2026-12-21, #1937: (from `docs/plan/log/2026-12/20-ag-owed-landing.md:16`, distinct from the bulk return-current `38w-3e` in `docs/plan/38-realism-audit-2.md`): GPU checks (`npm run wgsl`, `npm run pourover`, `npm run pourstreaks -- --owed=streaks`, `npm run physics`) could not run in this session because `maclock` waited over 22 min (behind `needs-2026-12-22-air`, then deploy run `50986255026` on `owner-mac`, whose `open` and `plate` shards were still running with `fifth` queued). Non-GPU checks ran cleanly: `npm run lint` (`exit 0`), `npm run sizes` (`all passed`), `npm run build` (`✓ built in 24.44s`), `npm run planlog`.
  - 2026-12-21, #1937: before/after GPU readings are owed on this PR once `owner-mac` clears (expected: `pourstreaks` held milk reach back to `×6.26`, `pourover` `4/4`, `physics` `20/20`, `wgsl` green).
- **38w-19c-spress** — **Shipped** 2026-12-24, #2109 (`docs/plan/log/2026-12/24-38w-19c-spress-spress.md`). (S, open): `this.spress` (`src/gpu/fluid/core.ts`, cleared in `core.ts`
  and `src/gpu/fluid/wet.ts`) is now only allocated and cleared; nothing reads or writes it
  after `squeezeRedBlack` and `squeezeVelBuf` were removed. Drop it in a small cleanup PR.
  - 2026-12-24, #2109: removes `N * N * 4` bytes of dead GPU buffer allocation per solver instance and one `clearBuffer` command on `clear()` and `clearSlice(0)`. The historical comment in `scripts/finite.mjs:8` mentioning `spress` was left untouched (scripts are not edited in this cleanup).
- **38w-19d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-thin-dome-drain-capbound.md`). (S, open): on the Thin Gap, a press held on a 0.6 dome is still draining its film
  when heldpress's hold ends: far speed 2.03e-3, 8.30e-4, 4.74e-4, 2.91e-4, 1.98e-4, 1.46e-4 per
  sixty steps (falling, about 0.7 each), 118 cells still closing, and the far flow radial (0.97
  of it about the middle), so heldpress's "stopped closing" line would fail there (lab,
  pressure 0.4). With no press the same plate is still. Work out the drain time Reynolds'
  equation gives for that gap and dome, check the Thin Gap matches it, then add the 0.6 Thin Gap
  line to heldpress with a hold long enough for that drain.
- **38w-19e** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-press-rim-partial-palm.md`). (S, open): the two cells on the press's rim that the review of #1459 found still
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
  - 2026-12-19, #2467: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault   is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093   at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though   their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;   one rate on three plates is a rate the press writes at its rim. The builder finds that write   (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes   `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
  - 2026-12-21, #2467: #1802 green and ready since 12-19; `heldpress`'s rim lines need their settle and   watch frames moved (heldpress.mjs, lift.mjs). Waits on the owner's word on those inputs.
  - 2026-12-23, #2467: #1802 does not land yet. heldpress waits on the owner (hold length, the radial   line's form; `docs/plan/needs/38w-19e-heldpress-lift-checks.md`); lift waits on 38w-19f. Main   already reads two lift lines red without #1802 ("the rim breaks into fingers at the spokes"   0.008/0.63, "which the gap's spring alone does not do" 0.0061 against 0.0052).
  - 2026-12-23, #2467: the owner's same answer covers the held-press checks' method change in `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (lengthen the hold, radial share in magnitude form); it lands with PR 1802's carry once 38w-19f (held press not round on springy glass) is fixed.
  - 2026-12-24, #2467: its question to the owner (the hold's length and the radial line's form) is   unchanged. Those readings were all taken without the eased rim.
  - 2026-12-25, #2467: — #1802 (the press's rim) stays open: `lift` reads 29/33 on the merged tree. Its reds are the roundness and spoke lines, not a hold length or a bar that the physics would move.
  - 2026-12-25, #2467: `heldpress`'s Thin Gap control for its rim line ("0.51 against Stefan's 0.54")   is the same run, now also held to the law itself; when the old plate gets Stefan's law,   `heldpresslaw.mjs` gives its known answer too (the old plate's h0 is the cover).
- **38w-36. Lava Pop at the real shows' pace** — **Shipped** 2026-12-26, #2512 (`docs/plan/log/2026-12/26-lava-pop-rolls-the-glass.md`). (M; High, after 38w-28). The rigid glass and a
  real rock reach 0.79 %/s own and 4.2 s turnover against the real shows' 1.96–8.0 and 1.5–2.4
  (`npm run classichand`, whose bars are this PR's). A reciprocal press brings the liquid back,
  so its shear is the breathing and little stays; the 1969 hand also slid and turned the second
  glass, not only pressed it. Find what the period hand did besides (the films), model that,
  and raise the check's bars to the real shows'.
  - *Audit on `origin/main` (`76966d5b`, Mac GPU, 2026-12-11; no source or check code changed — awaits Claude Code brief/check, cross-domain export design, and owner decision / real-GPU eyes):*
    1. *Check ownership & no red check on `main`:* `npm run classichand` passes `all 7 ok` on `origin/main` (`76966d5b`, Mac Metal GPU: `own 0.85 %/s` vs `OWN_MIN = 0.7`, `turnover 4.29 s` vs `TURN_MAX = 5`, `whole 0.16` vs `WHOLE_MAX = 0.3`, `colourfulness 152.1 → 148.5`, 20 s drift `65.8 → 65.5 %`, `|Δ| 0.22 < 1`, total `+0.025%`). Raising `scripts/classichand.mjs` bars to `1.96–8.02 %/s` and `1.51–2.43 s` and writing the failing check on `main` belongs to Claude Code (`AGENTS.md`, `docs/handoff.md`).
    2. *Why preset tuning cannot reach it & cross-domain export changes required:* `classic` (`src/presets.ts`) already sets `beatSqueeze: 1`, `kickGlass: true`, `plateRock: 0.3` (`ROCK_REAL_TO = 0.45` in `src/lib/plateRock.ts` and `classichand` check 1), `plateCurve: 0` (pinned flat until `38w-19`), `turbulenceScale: 0`, `rotationSpeed: 0`, and `frameSway: 0` (`npm run framesway`). Faster vertical pressing alone was already tried in `#1044` (`0.05 s` downstroke reached `0.97 %/s`, `3.5 s`, and doubled oil drift); uniform horizontal sliding (`GpuStepParams.coverX`/`coverY` via `hsPrep` `A.b.zw` in `src/gpu/fluid/passes.ts` and `src/gpu/wgsl/thinGap.ts`, held at `0` on `classic` by `coverRoom(frameSway)`) or whole-dish spinning (`spinDish` in `src/gpu/wgsl/fluid/forces.ts`) produces affine motion (`wholeShare` in `scripts/watchphysics.mjs`), not non-affine `own` shear. The reference films (`jls-liquid-loops-1969` `own 7.39–8.02 %/s`, `turnover 1.51–1.56 s`, `wholeShare 0.16–0.17`, `curl p10..p90 -0.120..+0.121 /s`; `jls-fillmore-east-1968` `own 3.5 %/s`, `wholeShare 0.17`, showing a smaller top clock glass moving inside the larger dish) and `22l`/`42b` point to sliding/twisting a finite top glass (`R_top < R_bottom`, or off-center non-reciprocal press+slide/twist) so shear concentrates locally while `wholeShare` stays `0.14–0.17`. Passing top-glass radius, angular velocity, or non-uniform cover motion changes exports across `src/lib/`, `src/sim/`, `src/engine/`, `src/gpu/` (`GpuStepParams` in `src/gpu/solverTypes.ts`), and `src/types.ts`/desks/phone/MIDI if exposed as a control.
    3. *Owner decision & real-GPU eyes:* `scripts/framesway.mjs` (`FRAME_MOVING_LOOKS` in `src/lib/plateRock.ts`) forbids cover-glass frame motion on `classic` without owner opt-in, and choosing the 1969 hand mechanism (`42b`/`22l` smaller top glass vs asymmetric press-slide/twist) and judging Lava Pop's stretched oil cells (`38w-27`) and carry substeps (`53-1`, `53-14`) needs an owner decision and real-GPU inspection.
  - 2026-12-26, #2449: two thirds of what moves in Lava Pop with the band is the whole   picture sliding, and none of six hands tried changed that by more than a   twentieth. The drops themselves cross about 6% of the width a second whatever   is done to them, as they did before (5%).
