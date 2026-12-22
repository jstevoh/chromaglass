# 25h-1: warm spot opens no hole yet (blocked on 18f-2 and missing check, no code changed)

Ships: none

**25h-1 audit (2026-12-22, no code changed)**: blocked on `18f-2` (free-surface thermal Marangoni stress `−∇T` has not landed on `origin/main` and has no red check yet) and on a missing check (what `25h-1` asks to add once `18f-2` lands is a new `scripts/areacords.mjs` check line comparing a heat cord opening the well's surface on a level plate against heat off, which is Claude Code's lane); Claude Code landing `18f-2` with its red check and adding the `scripts/areacords.mjs` heat-hole check would clear it.

## Found
(none)

## Notes
- **25h-1**: Checked `origin/main` (`435a1f349`) and PR history (`#454` shipped `25h` leaving `25h-1` open; `#1201` carried by `#1258` landed `18f-1`, `18f-3`/`18e-3`, `18f-4`, and `48y`; `#1895` added `25h-3`/`25h-5` lines in `scripts/areacords.mjs`). No open PR touches `25h-1` or `18f-2`.
  - What `origin/main` already has for heat (`47c7b77b5`): per-channel Beer–Lambert decode (`18f-1`), thermo-optic `dn/dT` plume shimmer (`18e-3`/`18f-3`), liquid-specific Vogel/Arrhenius temperature–viscosity laws (`18f-4`), and `OIL_THERMAL_DSIGMA` (`48y`, `src/gpu/wgsl/fluid/capillary.ts:907-925`) tangential drift on oil drop rims toward the hot side.
  - What is still missing is `18f-2` (`docs/plan/18-physics-2.md:178`): free-surface thermal Marangoni stress pulling liquid away from a warm spot on a level plate (`PLAN.md:394,501,942`, `docs/plan/48-ideas-visuals.md:98,106`, `docs/plan/53-speed-then-visuals-2.md:56,99,130`).
  - Open PR `#1880` (`38c-1: real Marangoni front speed (Couette-Poiseuille wave)`) is also actively rewriting `marangoniFlux` in `src/gpu/wgsl/fluid/oil.ts`, `src/gpu/fluid/soap.ts`, and `src/gpu/fluid/alcohol.ts`.
  - Existing `scripts/areacords.mjs:706,745-747` checks only that `areaHeat` warms Velvet's soap well at least `5×` outside and keeps at least half the laid heat, not that a warm spot opens a hole against heat off.
  - Wait recorded in `docs/plan/needs/25h-1-heat-hole-check.md` (`Need: check`).
