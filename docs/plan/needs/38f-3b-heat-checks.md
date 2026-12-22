# 38f-3b: update bodydecay bindings and extend heat checks for local gap and air
Need: check
Item: 38f-3b
Waits: Claude Code to update `scripts/bodydecay.mjs` direct dispatches for the new `sq`/`airTex` bindings and extend `scripts/heat.mjs` lines 8 and 10
Added: 2026-12-22

1. **`scripts/bodydecay.mjs:140-141` (check move owed):** `decay` and `decayBodies` now bind `sq` (`@binding(4)`, `s.squeeze.read`) and `airTex` (`@binding(5)`, `s.blank('rgba')` when no bubbles are live) after `dye` and `vel`, before `od`/`dstDye`/`dstVel`/`dstOd`. Direct dispatches in `scripts/bodydecay.mjs` pass only `[s.dye.read, s.vel.read]` / `[s.dye.read, s.vel.read, s.oilDye.read]` and will fail WebGPU bind-group validation until `s.squeeze.read` and `s.blank('rgba')` are inserted.
2. **`scripts/heat.mjs` line 10 (check owed):** Add cases where `squeeze.read` is pressed to half gap (e.g. 1 mm while `S.cover` stays 2 mm, so `C` is ~3/4 of mean), where the cover sits at a gap other than 2 mm, and where an air pocket fills the cell (`air.field.r` = 1 and 0.5, removing water's share of `C`).
3. **`scripts/heat.mjs` line 8 (check owed):** Test Beer-Lambert absorption at dye amount ~0.5 (not only 1.0, where a decode that divides by `outD.a` reads the same).
