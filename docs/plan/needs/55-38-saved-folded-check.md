# 55-38: move saves.mjs behind perform-saved-toggle and add 1440x833 cue visibility check
Need: check
Item: 55-38
Waits: check move owed (`scripts/saves.mjs:207-230`) and check line owed for folded saved looks default, remembered toggle, and >= 6 cues in view at 1440x833
Added: 2026-12-17

`55-38` folds `"Your saved looks"` by default where Cues sits in a side column (`left` or `right`) and remembers the choice in `localStorage` (`chromaglass-cues-saved-open`).
1. `scripts/saves.mjs:207-230`: click `perform-saved-toggle` before reading `perform-saved-${encore}` on the Sequence tab (where Cues sits in `left`).
2. Add a check line at `1440×833` on Perform with saved looks present verifying `perform-saved-toggle` has `aria-expanded="false"` by default, toggles and persists across reload, and leaves at least six cue items in view in `cue-chips`.
