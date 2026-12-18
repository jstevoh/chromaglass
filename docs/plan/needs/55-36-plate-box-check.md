# 55-36: check line for equal plate and Save boxes across tabs
Need: check
Item: 55-36
Waits: check line owed: scripts/layout.mjs asserting desk-preview and save-look have identical bounding boxes across Perform, Sequence and Setup at 1440x900 and 1280x800
Added: 2026-12-18

Add a check line in `scripts/layout.mjs` measuring `[data-testid="desk-preview"]` and `[data-testid="save-look"]` bounding boxes across `perform`, `sequence`, and `setup` tabs at `1440x900` and `1280x800` and asserting they match to the pixel on all three tabs.
