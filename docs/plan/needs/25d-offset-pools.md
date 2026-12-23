# 25d: owner decision on offset back-plate pools for shared-look two-plate area looks
Need: owner
Item: 25d
Run: none
Waits: owner decision on which shared-look two-plate area looks should seed offset pools on plate 1, what offset/overlap and fill they use, and whether `areasOf(1)` shifts with them (followed by a check written by Claude Code)
Added: 2026-12-22

`docs/plan/25-areas.md:47-53` (`25d`) has no check or number to hit on `origin/main` (`d3205c20d`), and two premises in its text are stale:

1. **Part already shipped:** An own-look back plate (`backDyesRef.current`) already takes that look's areas whole (`src/engine/palette.ts:87`, `src/engine/lay.ts:126-135`, `src/engine/frame/stepHandover.ts:177,187`, `src/engine/frame/stepEvolve.ts:143`, `src/engine/frame/stepMusic.ts:126-152`, `#1824`).
2. **Stale references:** `laySecondPlate` retired in `28i-1` (`#408`, `docs/plan-shipped.md:7108`), and `velvet-underground` is now `layerCount: 1` (`src/presets.ts:732`).
3. **Current shared-look two-plate area looks:** Only `bass-drop` (`src/presets.ts:375-395`, `blendMode: 'lighter'`, `dyeBudget: 0.38`, three soap wells) and `jellyfish-bloom` (`src/presets.ts:616-617`, `blendMode: 'screen'`, in `OWN_SEED_AREAS` at `src/lib/plateAreas.ts:240`) ship `layerCount: 2` with `PRESET_AREAS`. `LAYS_BACK` (`src/presetPlate.ts:377`) holds only `'foam-light'`.
4. **Open design decision + missing check:** `25d` says plate 1 "could lay its own pools offset from the front's, so the two plates' areas overlap in part, as two projectors' do." Before writing a check or code, decide: (a) keep plate 1 unseeded for shared-look area looks, or enable offset back pools on `bass-drop` / all non-`OWN_SEED_AREAS` area looks when `layerCount >= 2`; (b) the offset/angle and fill (noting `bass-drop`'s `lighter` blend and `dyeBudget: 0.38` for dark space between wells); and (c) whether `areasOf(1)` (automation drops and music cords on plate 1) stays on the front's areas or uses the offset coordinates.
