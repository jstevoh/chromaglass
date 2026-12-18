# 55-5: check line for newly docked panel box inside viewport
Need: check
Item: 55-5
Waits: check line owed: scripts/layout.mjs or scripts/deskreach.mjs reading a newly docked panel's box inside the viewport when docked from the panel browser on a full deck and flashing its title once
Added: 2026-12-18

Add a check line in `scripts/layout.mjs` or `scripts/deskreach.mjs` docking an unopened panel (e.g. Mixer or Live Show) from the panel browser on Perform at `1440x900`, checking that the new panel lands as the first visible panel inside the viewport (`inView`), and verifying the one-shot title flash (`cg-dock-flash`).
