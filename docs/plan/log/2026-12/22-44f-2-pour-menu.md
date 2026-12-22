# 44f-2: Pour dye in the Songs panel menu

Ships: 44f-2

Added a pour entry to the Songs panel's action menu and replaced the read-only sentence option for `pour` rows with an inline colour swatch and amount editor (keeping any `x`/`y`/`wall` coordinates intact and displayed when present). Both the desk's Songs panel and the phone layout's Songs sheet (`More -> Songs`) render the same `SongsPanel.tsx` component, so both get the menu entry, swatch and amount editor.

Measured on `origin/main` (`b82ee2cf5`) before the edit:
- `npm run lint` -> `exit 0`
- `npm run sizes` -> `all passed`
- `npm run songs` -> `48/48 checks passed`
- `npm run panel` -> `275/275 checks passed`
- `npm run desk` -> `59/59 checks passed`
- `npm run panelkinds` -> `21/21 panel-kind checks passed`

Measured on this branch:
- `npm run lint` -> `exit 0`
- `npm run sizes` -> `all passed`
- `npm run songs` -> `48/48 checks passed`
- `npm run panel` -> `275/275 checks passed`
- `npm run desk` -> `59/59 checks passed`
- `npm run panelkinds` -> `21/21 panel-kind checks passed`
- `node node_modules/.cache/verify-44f-2.mjs` -> `11/11 checks passed`

## Found
- **44f-2a** (S, open): Add a pour quick-pin control to `SongScore.tsx` (used on the desk's Score panel and the phone's Sound sheet, where the score moved from `Motion`/`Play` in H2-03) if one-tap section-pinning of pours is also wanted alongside the Songs panel menu.

## Notes
- **44f-2**: `COMMON_ACTIONS` gained `'Pour dye on every drop'` at the end of the array so `BUILT_IN_SETS` indices remain unchanged. `SongsPanel.tsx` added `['pour', 'Pour dye']` to `WHAT_KINDS`, `defaultWhat('pour', ...)` (`#4da3ff`, `amount: 0.6`), and inline `songs-action-${index}-pour-color` (32x32 px `type="color"` swatch) and `songs-action-${index}-pour-amount` (`0.05..1`, step `0.05`) controls while preserving and displaying any `x`, `y`, `wall` fields.
- **44f-2**: `npm run phone` waited 15 minutes with no output (likely queued on the Mac film lock) and was stopped per the feed instructions; it should be run by CI / the next uncontested Mac run.
