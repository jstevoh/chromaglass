# 15g-8g: move bubblephysics old-plate bubble-squeeze control
Need: check
Item: 15g-8g
Run: npm run bubblephysics
Waits: Claude Code to update `scripts/bubblephysics.mjs:683-685` (and its comment on lines 660-662) once the old plate's standing press is removed by 15g-8g
Added: 2026-12-27

`scripts/bubblephysics.mjs:683-685` checks:
`a pocket on a thin gap presses no glass under it; the old plate (the control) still squeezes each one`
with `thin.pressed === 0 && old.pressed >= old.pockets * 10 && old.pockets === 2`.
Its comment says the old plate keeps the squeeze until its own air lands (15g-8c). Since 15g-8c
landed and 15g-8g removes the old plate's standing press from `src/sim/speciesPoll.ts`,
`old.pressed` is now `0` (`thin gap: 0 presses over 10 steps of 2 pockets; old plate: 0 over 10 steps of 2`),
so the check needs to be updated to assert no press on either plate (while keeping `f.bubbles.length === 2`
so it still verifies pockets were stepped).
