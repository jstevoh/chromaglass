# 55-4a: check line owed for desk first-visit hint and No sound chip
Need: check
Item: 55-4a
Waits: permanent check line in `scripts/layout.mjs` (or `scripts/qa.mjs`) for 55-4
Added: 2026-12-17

Add a check line asserting that on the desk's first visit `[data-testid="desk-plate-hint"]` renders three lines (`Drag on the plate to pour`, `Pick a look`, `Space sends it`) inside `desk-preview` with `pointer-events: none`, vanishes on the first stroke on `#liquid-canvas` / `#liquid-canvas-draft` and stays gone after reload, and that while audio source is Silent `dot-sound` displays `No sound · pick a source` in the unfolded header and opens Sound on click.
