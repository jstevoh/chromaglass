# Checks the desk PRs left owed (55-11, 55-37, 55-38) and a footer readout that over-committed

Ships: none

**Checks moved.** `scripts/saves.mjs` opens the folded saved-looks list before it looks for a saved look (55-38 folds it by default) and holds that it starts folded. `scripts/readable.mjs` walks the hover reveal on a saved look's `+` now that the cue × is shown only in Edit at full opacity (55-11). `scripts/qa.mjs` asserts the footer line (`midi-footer-activity`) instead of the removed floating overlay (55-37), and switches Edit on before it clicks a ×. `scripts/layout.mjs` gains three blocks: the controller footer line on six desk/size pairs (absent before a message, names dimmer 42%, inside the footer, footer box does not move, Output heading not uppercase), the Edit-only × (hidden, shown at full opacity, hidden again) and the folded saved list (folded by default, a click opens it, open and folded both persist across a reload).

**Size.** Those three layout blocks live in `scripts/layoutOwed.mjs` (a pure move out of `layout.mjs`, which was past the 100 KB file limit once main merged).

**A real bug, fixed.** `renders.mjs` "The sound's renders" was red (laptop fader 31 commits/s against a limit of about 15). Measured: with the footer readout switched off it was 11 commits/s, so the cause was `MidiFooterReadout` (55-37), which committed about 20 times a second through a fader sweep. It now keeps one boolean of React state (up or not) and paints the label and swatch into its own nodes; after the change the laptop fader reads 11 commits/s and the phone 10, 42 of 42.

## Found
- **55-11**: the fade-ring, double-click and Back line is still unchecked.
- **8g-1/2/3**: not touched; `docs/plan/needs/8g-panelwindows-checks.md` stays.
- **55-45**: the factory-map buttons (`settings-midi-factory-*`) need Web MIDI, so their sentence case is only checkable on the Mac.
- **55-37**: `scripts/qa.mjs` cannot run in a cloud session (no WebGPU), so its edited lines were only syntax-checked here and wait for the Mac run.

## Notes
- **55-37**: the check it was owed is now written (layout and qa).
- **55-38**: the check it was owed is now written (saves, layout).
- **55-11**: the check it was owed is now written (readable, layout, qa); fade-ring line still open.
