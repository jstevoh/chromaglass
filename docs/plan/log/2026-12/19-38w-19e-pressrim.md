# 38w-19e: old-plate press rim drains under Stefan's law

Ships: 38w-19e

What was wrong: in `squeezeUpdate` (`src/gpu/wgsl/fluid/gap.ts`), Stefan's squeeze-film
closing (`dh/dt = -(dg/dt) * (h/h0)^3`, integrated as `1/h^2` growing by `2*(-dg)/h0^3`)
was gated behind `A.a.y > 0.5` (Thin Gap only). On the old plate (`A.a.y < 0.5`), a negative
`dg` fell back to `max(GAP_FLOOR, gap + dg)`, subtracting a fixed step regardless of gap
thickness. The interior cells hit the `0.004` floor in eight steps, while the two bilinearly
upsampled rim cells (`dg = -0.0000547` per step) remained above the floor and kept closing at
`-0.098` a second at 240 held steps and `-0.093` at 360 (`0.95` of it) across flat, `0.2`
dome, and `0.6` dome alike.

What changed: removed the `A.a.y > 0.5` guard on `dg < 0.0` in `squeezeUpdate` so every
plate drains by Stefan's law, and took `h0 = max(S.cover, GAP_FLOOR)` instead of `rest` so
the palm's load does not weaken where a dome widens `rest` (`0.6` dome at `[56, 64]` has
`rest = 0.03817`, which stalled at `0.0064` against the linear spring when using `rest`, vs
`0.0050 < 0.006` using `S.cover`). Took `rim` out of `--owed=` in `scripts/checks.json`.

Measured (`npm run heldpress`, Metal GPU):
- `main` (`79727e21b`, `--owed=rim`): `18/19`, `rim` owed at `-0.098` -> `-0.093` (`0.95`)
  on `0.2` dome, `0.6` dome, and flat at `0.4` (`flat at 0.4` `fromPress` also read `0.51`
  against `< 0.5`).
- Branch (`npm run heldpress`): `rim` passes on all three plates (`0.2` dome `-0.591` ->
  `-0.272`, `0.46`; `0.6` dome `-0.583` -> `-0.259`, `0.45`; flat at `0.4` `-0.646` ->
  `-0.297`, `0.46`; press center gaps `0.0046`..`0.0050 < 0.006`), and the Thin Gap `0.6`
  dome control passes (`-1.301` -> `-0.658`, `0.51`).

## Found
(none)

## Notes
- **38w-19e**: switching the old plate from constant `gap + dg` (8 steps to floor) to
  Stefan's law (`dh/dt ∝ h^3`, > 240..600 steps for the rim and radius-1 bubbles to drain)
  exposes the same drain-time pin on `scripts/heldpress.mjs` (`SETTLE = 240`) that
  `38w-19d` already recorded on the Thin Gap (`far speed` / `fromPress` / `trapped bubbles`,
  `13/20` at `SETTLE = 240`), and on `scripts/lift.mjs` (`frames = 30`, where three stacked
  old-plate discs no longer flatten to `0.004` in 30 frames, `30/33`). Filed in
  `docs/plan/needs/38w-19e-heldpress-lift-checks.md` (`Need: check`) for Claude Code to move
  those settle/hold timings alongside `38w-19d`.
