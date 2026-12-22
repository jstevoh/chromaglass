# 20c-1: already closed as opt-in by #418 (33g)

Ships: 20c-1

**20c-1** was already closed on `origin/main` by `#418` (`33g`, merged 2026-10-20T17:40:42Z), which made Paint Cells (`macroCells`) and Macro Lacing (`macroLacing`) opt-in defaults of `0`, and tightened further by `33g-3` (2026-10-29) and `38u-9` (2026-11-28). No code or check changes were made in this PR; this log entry records the duplicate so `npm run planfold` closes `20c-1` in `docs/plan/20-lace-and-holes.md`.

Verified on `origin/main` (`6db6457bb`):
- `docs/plan/33-bubbles-closeup.md:107` and `docs/plan-shipped.md:9942,12498` already state `20c-1 is closed by it`, and `#418`'s PR body states `Plan item: 33g (closes 20c-1 as opt-in)`. Only the bullet at `docs/plan/20-lace-and-holes.md:237` remained un-struck.
- Defaults and shipped looks no longer draw cells: `src/types.ts:1669,1671`, `src/lib/lucky.ts:328,330`, `src/gpu/plateUniformsParts.ts:470,472` default both `macroCells` and `macroLacing` to `0`; `src/presets.ts:1077,1145,1213,2064` (`macro-bead`, `cell-bloom`, `lace-run`, print look) all set `macroCells: 0` (only `lace-run` keeps `macroLacing: 1.0`, per `33g-3`).
- `cellField` (moved from `src/gpu/wgsl/plate.ts` to `src/gpu/wgsl/plate/detail.ts` by `50e-1`) is gated behind `if (U.macroCells > 0.005)`. Deleting the opt-in setting itself would remove a user-facing control and break the existing checks that exercise it (`macroview` line 1c control, `cellride`, `microscope`, `stillcloseup`, `nolight`).
- The physical replacement noted in `20c-1` ("retained pending physical Rayleigh–Bénard / Marangoni simulation") has no red check on `main` under `20c-1` (the only check `20c-1` names is `npm run cellride`, which verifies `cellClock` displacement stability) and is already tracked separately in open items `18f-2` (`docs/plan/18-physics-2.md:178`) and `25f` (`docs/plan/25-areas.md:55`).

## Notes
- **20c-1**: Leaving `macroCells` / `cellField` intact as opt-in (default `0`). Physical convection-cell and silicone phase-separation simulation remains open under `18f-2` and `25f`.
