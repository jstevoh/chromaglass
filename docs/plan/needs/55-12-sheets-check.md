# 55-12: add checks for phone sheet half-height stop and desk Settings side drawer
Need: check
Item: 55-12
Waits: check line owed for phone sheet half-height stop / handle toggle (`scripts/phone.mjs`) and desk Settings side drawer with no dim or blur (`scripts/layout.mjs`)
Added: 2026-12-18

`55-12` adds a `50dvh` half-height stop and handle toggle to `PhoneSheet` (opening slider sheets at `half`) and switches desk `SettingsPanel` (`!phone`) to a docked right-side drawer (`docked`, no `bg-black/50` dim or `backdrop-blur` over the plate). Existing `npm run phone` and `npm run layout` pass, but neither script asserts the new behavior directly yet:
1. `scripts/phone.mjs`: assert slider sheets (`dye`, `looks`, `sound`, `play`, `mix`) open at `data-stop="half"` (~50% viewport height) while `more` opens at `tall`, and tapping/swiping `phone-sheet-handle` expands to `tall` and collapses back to `half`.
2. `scripts/layout.mjs`: assert `[data-testid="settings-panel-scrim"]` has no dim (`rgba(0, 0, 0, 0)`), no `backdropFilter` (`none`), `pointerEvents: none`, and `[data-testid="settings-panel"]` docks at the right edge leaving the majority of `[data-testid="desk-preview"]` uncovered.
