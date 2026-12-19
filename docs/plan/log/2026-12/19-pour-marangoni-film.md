# 38w-3: a fresh pour lays its surfactant film, and the colour on top rides out on it

Ships: 38w-3

Part shipped: the film, its reach, its release and which bottles lay one. The radial streaks are 38w-3b, owed.

A bottle's surface tension went only into the bubbles' σ (`FluidInputs.speciesPoured`); nothing on the plate moved by it, so a milk stream's colour stayed where its own push left it, exactly as far out as a stream at the water's own tension. The real effect is the "milk and soap" demonstration: a drop whose surface is more surface-active than the cleaner sheet it lands on spreads its film outward (spreading coefficient S0 = σ_water − σ_drop), and the surface streams away from it, carrying what floats on top.

`FluidWet` (src/gpu/fluid/wet.ts) now lays that film into the RM-D surface-coverage field the oil already spreads through: `pour` with a `what` whose tension is below the water's (and which has no interfacial, ethanol, soap or magnetic machinery of its own: the ferrofluid's 29 mN/m is its carrier oil, which spreads as a lens, RM-D's physics) splats a coverage of `POUR_FILM_MONOLAYERS × take` monolayers at S0 = 0.0728 − tension·1e-3 N/m, and the existing surface-shear flux (mobility h/4μ) carries coverage and surface dye outward. The film desorbs into the bulk with a time constant `POUR_FILM_DESORB_SECONDS` (applied in `oilSpreadFlux` as a per-step `keep` on coverage only, the dye stays), and once it falls under `POUR_FILM_FLOOR` the pass stops (`oilSpreadLive` false). A radial Marangoni stress is curl-free, so a projected body force would have been removed by the pressure solve; carrying it as surface shear is the physics and is what the field already does.

`npm run pourstreaks` (new, lab, SwiftShader), main → branch:
- 0 blue: the three arms keep the same blue, ×1.000 (bar ≤ 1.1).
- 1 reach: milk's colour holds 90% of its blue within 3.4% → 20.8% of the plate against 3.3% for the same stream at 72.8 mN/m: ×1.00 → ×6.26 (bar ≥ 1.5); a glycerine-strength stream (63.4) lands between at 15.0%.
- 3 release: the field's coverage reads 0 on main → 193.6 just after the pour, ×0.368 in each of two 3 s spans (τ 3.00 s, e^−1), 0 after 30 s with the clock at 0.
- 4 none: milk lays 193.6; milk changed in one field each (soap, interfacial, ethanol, tension 76, magnetic) lays 0.00.
- 2 streaks: 0.000 → 0.003 for milk and 0.003 for the control (bar ≥ 0.1 and ≥ 0.07 over the control): owed (`--owed=streaks`) until 38w-3b.
- The pour sits off the grid's centre by an odd part of a cell, and the rings and reach are centred on it, so the grid's four-fold symmetry neither hides nor fakes the streak modes (a check-skeptic finding, with the field-read release line, the one-field-different rows and the dose arm).

## Found
- **38w-3b** (new): the radial fingers. A coverage front over a flat surface spreads round, because the flux is a diffusion in Γ that smooths every angular mode. The fingering grows from the film's thickness (Troian, Herbolzheimer & Safran, PRL 65, 333, 1990) and from vortex pairs in the bulk's shear layer outside a soluble surfactant's clear zone (Roché et al., PRL 112, 208302, 2014). Needs a film-thickness field coupled to the coverage (the solver's `pourFilmThickness`, which `pourstreaks` line 2 waits for), then line 2 must pass.
- **38w-3c** (new): the three film constants (12 monolayers a full take, 3 s desorption, floor 0.02) are set by order of magnitude, not measured; a real milk pour on a dish filmed against `npm run pourstreaks`' reach would set them.
- **38w-3d** (new): the plate's carrier is assumed to be water (σ 72.8) wherever the film spreads; a pour onto oil or onto an earlier film reads the same S0.
- **38w-3e** (new): the surface flux carries the background dye outward with no return flow below it; the bulk return current is not modelled.

## Notes
- **38w-34**: the pour's film carries the dye on top but not the dish's poured species; a species-aware surface would carry milk's own colour as milk.
- **38w-3**: drop impacts (18c) already seed real angular structure through the crown's satellites, each one a pour with `what`, so a dropped milk drop lays several films at random angles; a held stream lays one.
- **38w-3**: failed, kept out: a seeded angular ripple on the splat's radius (0.15 at modes 9, 13, 19, 27) measured 0.035 on line 2 (bar 0.1): the source is about 4.5 cells wide, so the ripple is sub-cell, and the film's spreading smooths it. It imitated the look without the physics, so it was taken out rather than tuned.
- **38w-3**: `scripts/checks.json` is held by #1651; the registration of `pourstreaks` waits in docs/plan/needs/38w-3-pourstreaks-register.md. Antigravity's 12-09 attempt (#1380, `antigravity/feed-38w-3-pour-streaks`) was read first.
