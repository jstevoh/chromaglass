# 38w-19e: update heldpress SETTLE and lift press hold for Stefan drain on old plate
Need: check
Item: 38w-19e
Waits: Claude Code to adjust `SETTLE` in `scripts/heldpress.mjs` (alongside `38w-19d`) and the 30-frame hold in `scripts/lift.mjs` so neither pins the old 8-step `gap + dg` drain time
Added: 2026-12-19

With `squeezeUpdate` (`src/gpu/wgsl/fluid/gap.ts`) draining by Stefan's law (`dh/dt ∝ h³`) on all plates, `npm run heldpress`'s `rim` line passes (`0.46`, `0.45`, `0.46 < 0.6`) and its Thin Gap control passes (`0.51`), and `gap`, `thingap`, `stefan`, `presslift`, `pressclock`, `sheet`, and `squeeze` all pass (`all ok`). Two checks still pin the old instantaneous 8-step `gap + dg` drain time:

1. `scripts/heldpress.mjs:70` (`SETTLE = 240, WATCH = 120`): at 240..360 steps, a Stefan-draining rim and radius-1 trapped bubbles are still draining (`-0.59` -> `-0.27 / s`), matching what `38w-19d` already saw on the Thin Gap (`13/20` lines pass; the 7 `far speed` / `fromPress` / `trapped bubbles` lines fail while still draining).
2. `scripts/lift.mjs:528` (`frames = 30`): 30 frames of `0.004` under Stefan's law reaches `0.0063` at the centre and `~0.010` at `0.6 R` rather than flattening all three overlapping discs onto `0.004` (`30/33` pass; `held, is round`, `fast glass`, and `spring alone` fail).
