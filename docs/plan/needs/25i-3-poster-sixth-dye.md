# 25i-3: owner decision on whether Poster's bass shape needs its own dye(s)
Need: owner
Item: 25i-3
Run: none
Waits: owner judgement of Poster, 1969 (`docs/judging.md` §96) deciding whether area 0 (bass) should stay `[0, 3, 4]` (orange, ultramarine, purple), reuse the unused Coral slot (`1`), or add a named 6th palette index to `PRESET_CONTRACTS['poster-1969']`
Added: 2026-12-22

`docs/plan/25-areas.md:115-119` (`25i-3`) explicitly says "Built only if an area is starved for colour" and does not name a 6th dye colour.

On `origin/main` (`d12d72993`), there is no technical 5-dye limit in the shader or in `areaDyeOf`: `this.dye` stores RGB absorbance + total density in one `vec4f` texture (`src/gpu/fluid/core.ts:671`), `areaDyeOf` reads the full `presetContractRef.current` (`src/engine/palette.ts:96-102`), and 19 of 45 looks already carry 6–7 dyes in `PRESET_CONTRACTS`. `PRESET_CONTRACTS['poster-1969']` is `[1, 21, 17, 18, 10]` (orange, coral, amber, ultramarine, purple); index `1` (coral) is unused by `PRESET_AREAS['poster-1969']` (`src/lib/plateAreas.ts:165-169`).
