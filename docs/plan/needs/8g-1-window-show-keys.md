# 8g-1: R, Space and Esc from a panel's own window are still unchecked
Need: check
Item: 8g-1
Waits: a check line for the show keys whose effect is the show itself, pressed in a popped panel's window
Added: 2026-12-18

`scripts/layoutDock.mjs` now holds that ⌘1, ⌘2, ⌘3 (by the tab switch), ⌘P, ?, B and Tab pressed in a panel's own window reach the desk, and that the set name field there keeps b, space, r and 1. Three keys of the 8g-1 list are not asked:
1. **R** (record) from the window: the take starts and stops as it does from the desk. Needs the recorder, so likely the Mac's `npm run take` lane rather than the cloud browser.
2. **Space** (Go) from the window: the next cue is sent. `scripts/setlist.mjs` drives Go from the desk; a line there could press Space in a popped Cues window.
3. **Esc** in a popped Mixer's window closes its own `mixer-sheet` (DeskPanels.tsx) and does not reach the desk.
