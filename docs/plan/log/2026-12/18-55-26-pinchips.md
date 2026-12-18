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
- **55-26** (landed by Claude, 2026-12-18): the checks moved here. `scripts/qa.mjs`'s pin walk opens `pin-menu-buoyancy`, clicks `pin-perform-buoyancy`, reads `aria-checked` and the button's "Rides" label, and closes with Escape; "comes off again" opens the menu first (Mac only, `node --check` here). `scripts/switches.mjs`'s `minFlipped.desk` 150 → 50: main read 763 desk controls and flipped 499 before, this branch reads 333 and flips 68 (the chips were most of both); `npm run switches` 264/264 on the branch at 50. `minControls.desk` stays 150 (333). Left for a Mac: `npm run readable` and the qa pin lines (`docs/plan/needs/55-26-pinchips-checks.md`).
- **55-26**: the switches walk no longer reaches the pin menu's two items, so their on against off contrast is not measured; qa.mjs only checks they work.
- **55-26**: qa.mjs sat at its size ceiling (123,640 bytes); the pin walk went in at 124,856 and `npm run sizes` failed. The walk moved to qaDesk.mjs (`pinToRides`, `unpinRides`) with the rides read the step made three times (`ridesShown`): qa.mjs now 123,301.
