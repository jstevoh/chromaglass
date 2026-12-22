# 25h-1: heat-cord surface opening check (after 18f-2 lands)
Need: check
Item: 25h-1
Run: `npm run areacords`
Waits: Claude Code to land `18f-2` (free-surface thermal Marangoni stress `−∇T` with a red check on `main`; coordinate with open PR `#1880` rewriting `marangoniFlux`) and add the `scripts/areacords.mjs` check line comparing a heat cord opening the soap well's surface on a level plate against the same cord with heat off
Added: 2026-12-22

1. **Missing physics dependency (`18f-2`, Claude Code lane):** `25h-1` (`docs/plan/25-areas.md:76-82`) depends on `18f-2` (`docs/plan/18-physics-2.md:178`), which is still open on `origin/main` (`435a1f349`) with no red check. Only oil-rim thermocapillary drift toward hot (`48y`, `OIL_THERMAL_DSIGMA` in `src/gpu/wgsl/fluid/capillary.ts:907-925`) has landed; free-surface thermal Marangoni pulling liquid away from a warm spot on a level plate has not. Open PR `#1880` (`38c-1`) is also currently rewriting `marangoniFlux` (`src/gpu/wgsl/fluid/oil.ts`, `src/gpu/fluid/soap.ts`, `src/gpu/fluid/alcohol.ts`).
2. **Missing check (`scripts/areacords.mjs`, Claude Code lane):** `25h-1` asks that when `18f-2` lands, `npm run areacords` add a heat cord that opens the well's surface on a level plate against the same cord with heat off. Currently `scripts/areacords.mjs:706,745-747` checks only that `areaHeat` warms the well `≥ 5×` outside and keeps `≥ 50%` of laid heat. Antigravity does not write or edit checks (`AGENTS.md`, `docs/handoff.md`).
