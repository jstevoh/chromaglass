# 25i-3: more than five dyes for Poster, 1969 (audit, no code changed)

Ships: none

**25i-3 audit (2026-12-22, no code changed)**: blocked on an owner decision (judging whether Poster's bass shape is starved for colour and choosing which colour, if any, replaces the borrowed ultramarine/purple bottles); the plan item's GPU cost premise ("each dye a channel in the dye's step") is also stale on `origin/main` (`d12d72993`).

## Found
(none)

## Notes
- **25i-3**: Checked on `origin/main` (`d12d72993`) and PR history (#453 opened it, #600 shipped 25i leaving 25i-3 open, #783/#788 only touched adjacent lines; no open PR touches `25i-3`).
  - The solver does not allocate a channel per dye: `this.dye` is a single `vec4f` `PingPong` texture (`src/gpu/fluid/core.ts:671`, `rgba32float` or `rgba16float`) holding RGB Beer–Lambert absorbance and total density, and `areaDyeOf` (`src/engine/palette.ts:96-102`) reads the full `presetContractRef.current` rather than truncating to `WORKING_DYES = 5` (`src/presetPlate.ts:46`).
  - 19 of the 45 looks in `PRESET_CONTRACTS` already carry 6 or 7 dyes (including `velvet-underground`, `jellyfish-bloom`, `bass-drop` at 6 and `milk-marble` at 7).
  - `PRESET_CONTRACTS['poster-1969']` (`src/presetPlate.ts:76`) is `[1, 21, 17, 18, 10]` (0: Sunshine Orange, 1: Coral, 2: Amber, 3: Ultramarine, 4: Purple); index `1` (Coral) is currently unused by `PRESET_AREAS['poster-1969']` (`src/lib/plateAreas.ts:165-169`), where area 0 (`bass`, `milk`) uses `dyes: [0, 3, 4]`, area 1 (`mid`, `ink`) uses `dyes: [3, 4]`, and area 2 (`treble`, `milk`) uses `dyes: [2]`.
  - Whether Poster's bass shape is starved for colour, whether to keep `dyes: [0, 3, 4]` (orange/ultramarine/purple, matching `src/presets.ts:1058` and `docs/judging.md:2201`), reuse Coral (index `1`) without a 6th dye, or pick an unspecified 6th palette colour, is an owner art/product decision (`docs/plan/needs/25i-3-poster-sixth-dye.md`).
