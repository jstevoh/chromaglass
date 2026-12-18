# 55-26: replace Ri / Re chips with a 24 px pin button and Rides / Recipe menu

Ships: 55-26

Replaced the two 22 px `"Ri"` / `"Re"` chips in `PinChips` (`src/components/settings/controls.tsx`)
with a single 24 px (`h-6 w-6`) pin icon button (`data-testid="pin-menu-<settingKey>"`,
`aria-haspopup="menu"`, `aria-expanded`) that opens a portalled menu (`data-testid="pin-menu-list-<settingKey>"`,
`role="menu"`) with two `menuitemcheckbox` buttons (`"Rides"` as `pin-perform-<settingKey>` and
`"Recipe"` as `pin-design-<settingKey>`, `text-[13px]`, `min-h-[28px]`). The button lights in
`LIT` when pinned to Rides, Recipe, or both, and updates `title` / `aria-label` to say which
desk(s) it is pinned to. Closing works via re-clicking the button, outside `pointerdown`,
`Escape` (capture-phase `stopPropagation` so Settings stays open), scroll, or resize.

Measured after the edit:
- `npm run lint` → `exit 0`
- `npm run sizes` → `all passed` (`2095 text files: every other one at or under 100.0 KB`)
- `npm run panel` → `275/275 checks passed`
- `npm run states` → `every button drawn by a state says it, in the lit look` (`131 buttons drawn by a state found (floor 100), 131 say it`)
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run desk` → `48/48 checks passed`
- `npm run desklayout` → `72/72 checks passed`
- `npm run readable` was queued behind active Mac deploy `run 50282679655` on `owner-mac` (>20 min wait on `main`, stopped per `feed-COMMON.txt`).

## Notes
- **55-26**: `scripts/qa.mjs:1409-1439` (`pin-perform-buoyancy` clicked without opening `pin-menu-buoyancy`, and reading `aria-pressed`) and `scripts/switches.mjs:112,119` (`minControls.desk: 150`, `minFlipped.desk: 150` which relied on the ~180 inline `Ri`/`Re` `aria-pressed` chips) now need moving by Claude; recorded in `docs/plan/needs/55-26-pinchips-checks.md`.
