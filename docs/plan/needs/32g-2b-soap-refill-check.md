# 32g-2b: update pinned-cell refill checks in soapfilm.mjs and soapgpu.mjs
Need: check
Item: 32g-2b
Waits: scripts/soapfilm.mjs and scripts/soapgpu.mjs lines pinning ruptured cells to fixed grid coordinates instead of tracking moving black film
Added: 2026-12-21

With `32g-2b`, black film no longer leaks liquid out of ruptured cells or creates new black film out of nothing, and a buoyant black spot rises with the film (conserving total liquid and black area while holding its DLVO equilibrium thickness near 7.8 nm). Three existing check lines still assert the old pinned-grid-cell / leaking-advection behaviour:

1. `scripts/soapfilm.mjs:330` (`C6 a ruptured cell stays black`): tracks `ruptured[i]` by fixed grid index `(i, j)` across the 120 s `evap: 5` drain. When a buoyant black cell swaps sideways or upward with a neighbour, the vacated grid cell holds thick film again, even though total black film is conserved and no cell refills by diffusion. Needs a Lagrangian/area-based check (or top-band check) rather than a fixed cell coordinate pin.
2. `scripts/soapgpu.mjs:372` (`C6 a ruptured cell stays black`) and `scripts/soapgpu.mjs:397` (`C6 a hole torn in the film is not refilled` and `and the black spreads from it as the reference's does`): same fixed-cell pin on the rising 10 nm hole, plus `bc > blackOf(h0)` which only passed previously because the one-sided advection bug drained cells above the hole to 0 nm and grew 45 cells to ~160 in 10 s with only 50 nm of evaporation.
