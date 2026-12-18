# 8g-1, 8g-2, 8g-3: permanent layout check lines for panel windows
Need: check
Item: 8g-1, 8g-2, 8g-3
Waits: permanent check lines in scripts/layout.mjs for forwarded keys, reload Reopen button, and Bring-it-back dock / PanelGuard close
Added: 2026-12-18

Check lines owed in `scripts/layout.mjs` (beyond the existing `8g` popup/knob/clean-screen block):
- **8g-1**: with a panel popped into its own window, `⌘1–3`, `⌘P`, `Tab`, `B`, `R`, `Space` work from that window, `Esc` closes its Mixer sheet, and text fields (`set-name-input`) keep `b`/`r`/` `/`1` while forwarding `⌘1–3`.
- **8g-2**: after reloading with two panels popped out, the header shows `"Reopen the windows"` and one click reopens both panel windows.
- **8g-3**: switching to a layout without the popped panel keeps it in its window without an away card and clicking `"Bring it back"` docks it in the deck; `PanelGuard` Close on a faulted popped panel closes its window; the desk going (phone layout) closes every panel window while clean screen keeps them.
