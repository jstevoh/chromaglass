# 38w-3: a fresh pour lays its surfactant film, and the colour on top rides out on it

Ships: 38w-3

Part shipped: the film, its reach, its release and which bottles lay one. The radial streaks are 38w-3b, owed.

A bottle's surface tension went only into the bubbles' σ (`FluidInputs.speciesPoured`); nothing on the plate moved by it, so a milk stream's colour stayed where its own push left it, exactly as far out as a stream at the water's own tension. The real effect is the "milk and soap" demonstration: a drop whose surface is more surface-active than the cleaner sheet it lands on spreads its film outward (spreading coefficient S0 = σ_water − σ_drop), and the surface streams away from it, carrying what floats on top.

`FluidWet` (src/gpu/fluid/wet.ts) now lays that film into the RM-D surface-coverage field the oil already spreads through: `pour` with a `what` whose tension is below the water's (and which has no interfacial, ethanol or soap machinery of its own) splats a coverage of `POUR_FILM_MONOLAYERS × take` monolayers at S0 = 0.0728 − tension·1e-3 N/m, and the existing surface-shear flux (mobility h/4μ) carries coverage and surface dye outward. The film desorbs into the bulk with a time constant `POUR_FILM_DESORB_SECONDS` (applied in `oilSpreadFlux` as a per-step `keep` on coverage only, the dye stays), and once it falls under `POUR_FILM_FLOOR` the pass stops (`oilSpreadLive` false). A radial Marangoni stress is curl-free, so a projected body force would have been removed by the pressure solve; carrying it as surface shear is the physics and is what the field already does.

`npm run pourstreaks` (new, lab, SwiftShader), main → branch:
- 1 reach: milk's colour holds 90% of its blue within 3.4% → 20.8% of the plate against 3.4% for the same stream at 72.8 mN/m: ×1.00 → ×6.19 (bar ≥ 1.5).
- 3 release: no getter → 15.99 s of film left just after the pour, 0.00 s 30 s later.
- 4 none: syrup (76 mN/m), Ink (no tension), alcohol (22, its ethanol owns the surface), soap (its soap field) all 0.00 s.
- 2 streaks: 0.000 → 0.000 for milk and control (bar ≥ 0.1 and ≥ 3× control): owed (`--owed=streaks`) until 38w-3b.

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
