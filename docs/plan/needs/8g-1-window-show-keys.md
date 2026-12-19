# 8g-1: R (record) from a panel's own window is still unchecked
Need: check
Item: 8g-1
Waits: a check line, in the Mac's take lane, that R pressed in a popped panel's window starts and stops the take
Added: 2026-12-18 (Space and Esc settled 2026-12-19)

`scripts/layoutDock.mjs` holds that ⌘1, ⌘2, ⌘3, ⌘P, ?, B, Tab and Space (Go) pressed in a panel's own window reach the desk, that the set name field there keeps b, space, r and 1, and that Esc in a popped Mixer's window closes that Mixer and never reaches the desk. One key of the 8g-1 list is not asked:

**R** (record) from the window: the take starts and stops as it does from the desk. It needs the recorder, so it belongs to the Mac's `npm run take` lane, not the cloud browser.
