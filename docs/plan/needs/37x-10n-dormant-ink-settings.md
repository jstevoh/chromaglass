# 37x-10n: owner call on removing or restoring the dormant ink title settings
Need: owner
Item: 37x-10n
Run: none
Waits: the owner deciding whether the poured-ink song titles are permanently retired (remove `inkTitleColor`, `inkTitleSize`, `inkTitleY`, `inkTitleSweep`) or coming back through `src/app/songTitle.ts` with their controls
Added: 2026-12-22

`docs/plan/37-marketing.md` (`37x-10n`) and PR #827 (`37x-10m`) both gate removing
`inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` on the owner confirming
the poured ink is not coming back, and leave open bringing the ink back through
`src/app/songTitle.ts`'s sink with its controls.

On `origin/main` (`ef82e313d`), no decision is recorded. If the owner chooses removal,
Claude Code should also update `scripts/inktitle.mjs` (`KEYS` and the `setting` line),
`scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`), and
`server/assistant-room-keys.json` alongside removing the four keys from `src/`.
`inkTitle` itself stays as the Song titles toggle.
