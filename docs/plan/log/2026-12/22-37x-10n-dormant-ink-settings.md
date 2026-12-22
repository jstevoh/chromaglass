# 37x-10n: Take the dormant ink settings out (audit, no code changed)

Ships: none

**37x-10n audit (2026-12-22, no code changed)**: blocked on the owner's decision explicitly named in the item ("once the owner is sure the ink is not coming back, or bring the ink back through `app/songTitle.ts`'s sink with its controls"). Neither the plan, `docs/plan-shipped.md`, `docs/plan/log/`, `docs/plan/needs/`, nor PR #827 (`37x-10m`) records that decision. In addition, removing the four keys (`inkTitleColor`, `inkTitleSize`, `inkTitleY`, `inkTitleSweep`) also requires updating `scripts/inktitle.mjs`, `scripts/panel.mjs`, `scripts/sanitize.mjs` and `server/assistant-room-keys.json` (check and `server/` changes left to Claude Code). The owner deciding to remove or restore the ink clears `37x-10n`.

## Found
(none)

## Notes
- **37x-10n**: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.
  - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).
  - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
