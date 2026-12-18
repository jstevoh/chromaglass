# 55-11: move qa.mjs cue-remove behind set-edit, update readable.mjs hover MUST, and add 55-11 checks
Need: check
Item: 55-11
Waits: check move owed (`scripts/qa.mjs:2012` and `scripts/readable.mjs:494-497`) and check line owed for `set-edit`, fade ring progress, and Back undo
Added: 2026-12-17

`55-11` removes the hover-revealed `×` (`cue-remove-*`) from rest state and reveals it only when `set-edit` (`aria-pressed`) is active, and fills the destination `LookChip` ring (`data-fade-progress`) over the fade so a double-click mis-send is visible and `Back` undoes it.
1. `scripts/qa.mjs:2012`: click `set-edit` before clicking `cue-remove-*`.
2. `scripts/readable.mjs:494-497`: `a control revealed on hover` is no longer drawn at rest once `cue-remove-*` requires edit mode and `perform-saved-list` (`perform-saved-add-*`) is folded by default by `55-38`.
3. Add a check line verifying `cue-remove-*` is absent until `set-edit` is toggled, `data-fade-progress` advances `[0, 1)` on double-click fade, and `Back` clears the ring and restores the prior live item.
