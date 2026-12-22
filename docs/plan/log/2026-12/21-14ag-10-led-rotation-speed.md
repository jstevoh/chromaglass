# 14ag-10: LED Rotation Speed from the Video panel (audit, no code changed)

Ships: none

**14ag-10 audit (2026-12-21, no code changed)**: blocked on the owner's call named in the item ("once the owner has turned it in a show") and the unresolved choice between a "Spin" link and a pinned speed control; no `14ag-10` check exists on `main`. The owner turning it in a show, picking which control to add (and whether `ledSpeed` should also appear when `ledPlatform` is off), and adding a check clears `14ag-10`.

## Found
(none)

## Notes
- **14ag-10**: Checked against `origin/main` (`d473522cc`) and PR #994 (`14ag-9`); `14ag-10` has not shipped and no open PR touches it.
  - The item gates work on "once the owner has turned it in a show" and leaves open whether Video should get a "Spin" link or the ring's speed as a pin. Neither the plan, `docs/judging.md`, `docs/plan/log/`, `docs/plan/needs/`, nor GitHub issues/PRs record that call.
  - The item text says "the Lamp section's LED Rotation Speed" and a link to the Lamp section, but on `origin/main` `LED Rotation Speed` (`ledSpeed`) lives in **Plates & LED** (`id: 'layers'`, `src/components/settings/StageSections.tsx:434-441`), not **Lamp & Light** (`id: 'lamp'`, `src/components/settings/LookSections.tsx`), and is rendered only when `settings.ledPlatform` is true (`StageSections.tsx:404`) even though `videoRing` (`src/gpu/wgsl/plateLamp.ts:96,128`) rotates by `U.ledAngle` whenever `U.filmRing != 0`.
  - `ledSpeed` is already pinnable via `src/lib/deskPins.ts:384` (`FROM_PANEL`, `section: 'layers'`), and no `14ag-10` check exists on `main` (`scripts/myvideo.mjs` and `scripts/videolamp.mjs` cover `14ag-9`).
  - Tracked in `docs/plan/needs/14ag-10-led-rotation-speed.md`.
