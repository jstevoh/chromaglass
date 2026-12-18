# 55-37, 55-45: check lines owed for footer MIDI readout, MIDI panel list, qa.mjs move, and sentence-case headings
Need: check
Item: 55-37
Waits: update `scripts/qa.mjs:1876-1895` for the footer readout and add permanent `scripts/layout.mjs` checks for 55-37 and 55-45
Added: 2026-12-17

- `check move owed`: `scripts/qa.mjs:1876-1895` currently pins the removed floating overlay (`midi-activity` count `=== 1` before any touch after running `what the controller is doing` in `⌘K`, and clicking `midi-activity-hide`). With 55-37, nothing shows until a message arrives, the last message sits in the footer (`[data-testid="midi-footer-activity"]`) beside `status-hearing`, and the list sits in `MidiPanel` (`[data-testid="midi-activity-list"]`). Update `qa.mjs` to trigger `chromaglassTouch('setting:dimmer', 0.42)`, verify `midi-footer-activity` appears in `footer` beside `status-hearing`, verify `midi-activity-list` appears in `midi-panel`, and verify toggling `what the controller is doing` hides `midi-footer-activity`.
- `check line owed`: add a check in `scripts/layout.mjs` verifying at 1440×900 and 1280×800 on `perform`, `sequence`, and `setup` that `[data-testid="midi-footer-activity"]` is absent before a message arrives, sits inside `footer` beside `status-hearing` with zero panels or other elements under its box after `chromaglassTouch('setting:dimmer', 0.42)`, and that Setup's `Output` heading (`OutputPanel.tsx`), `MidiSection` factory map buttons, and `Controller` headings (`MidiActivity.tsx`) render without `text-transform: uppercase`.
