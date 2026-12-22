# 25d: second plate offset pools for shared-look two-plate area looks (audit, no code changed)

Ships: none

**25d audit (2026-12-22, no code changed)**: blocked on an owner decision and a missing check (`docs/plan/needs/25d-offset-pools.md`). The item's text is partly shipped and partly stale on `origin/main` (`d3205c20d`): own-look back plates already take their look's areas whole via `areasOf(1)` / `backDyesRef` (including `25h-3`, `#1824`), while `laySecondPlate` retired in `28i-1` (`#408`) and `velvet-underground` is now `layerCount: 1`. The remaining idea — laying offset pools on plate 1 for shared-look two-plate area looks — names no offset, overlap target, fill, or check, and no check on `main` tests it. An owner choice on target looks, offset/fill, and whether `areasOf(1)` shifts too, followed by a check from Claude Code, clears `25d`.

## Found
(none)

## Notes
- **25d**: Checked against `origin/main` (`d3205c20d`) and PR history (`#1771` closed, `#1824` merged for `25h-3`; no open PR touches `25d`).
  - First half already shipped: `areasOf(1)` (`src/engine/palette.ts:87`), `layPlate` (`src/engine/lay.ts:126-135`), `stepHandover` (`src/engine/frame/stepHandover.ts:177,187`), `stepEvolve` (`src/engine/frame/stepEvolve.ts:143`), and `stepMusic` (`src/engine/frame/stepMusic.ts:126-152`) all route own-look back plates to that look's areas.
  - Stale premises: `laySecondPlate` retired in `28i-1` (`docs/plan-shipped.md:7108`, `scripts/wall.mjs:2170`); `velvet-underground` is `layerCount: 1` (`src/presets.ts:732`).
  - Current built-in `layerCount: 2` looks in `PRESET_AREAS` (`src/lib/plateAreas.ts:91-240`) are `bass-drop` (`src/presets.ts:375-395`, `blendMode: 'lighter'`, `dyeBudget: 0.38`, three soap wells) and `jellyfish-bloom` (`src/presets.ts:616-617`, `blendMode: 'screen'`, in `OWN_SEED_AREAS`). `LAYS_BACK` (`src/presetPlate.ts:377`) holds only `'foam-light'` (not an area look).
  - Tracked in `docs/plan/needs/25d-offset-pools.md`. `npm run planlog` (`ok  every log entry and need in this tree reads (247 entries, 83 needs)`) and `npm run sizes` (`ok   2460 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against d3205c20d`) ran; `npm run lint` and GPU checks were not run because no `node_modules/` exists in this worktree and no source or check code changed.
