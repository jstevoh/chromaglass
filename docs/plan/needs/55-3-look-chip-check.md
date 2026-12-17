# 55-3: move phone.mjs Looks-controls assertions into the fold and add 390x844 first-chip check
Need: check
Item: 55-3
Waits: `scripts/phone.mjs:799,825` move behind `phone-look-controls-toggle` and a 390×844 check line for the first look chip inside the first screen of `phone-sheet-looks`
Added: 2026-12-17

`55-3` folds Lamp Ground, Moiré, Two Projectors, Projector Focus, Lens Type, Dye Index Boost, Heat, Ben-Day Dots and Reaction under `Look controls` (`data-testid="phone-look-controls-toggle"`, collapsed by default). Update `scripts/phone.mjs:799,825` to tap `phone-look-controls-toggle` before checking `phone-ben-day` and `phone-projector-focus`, and add a check line verifying at 390×844 that the first `[data-testid^="phone-look-"]` chip's bounding box sits inside `phone-sheet-looks` and the 390×844 viewport without scrolling.
