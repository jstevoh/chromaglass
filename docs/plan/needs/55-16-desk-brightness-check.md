# 55-16: add deskBrightness chrome-dimming check line
Need: check
Item: 55-16
Waits: browser check lines owed: deskBrightness dims the desk and phone chrome (25% to 100%, default 100% with filter none) via the Command Palette and Settings without dimming #liquid-canvas. panel.mjs and phone.mjs are past 100 KB and cannot grow, so the lines go in a module beside phone.mjs (like phoneLookControls.mjs) with a one-line call, paid for by a move out of phone.mjs
Added: 2026-12-18

Check line owed: add automated assertions that:
1. Default `deskBrightness` (`1` / `100%`) leaves desk root (`[data-testid$="-desk"]`) and phone roots (`[data-testid="phone-stage"]`, `[data-testid="play-screen"]`) with computed `filter: none`.
2. Palette command `desk-brightness` (`⌘K` → `desk brightness`) and `Settings → Play → Master` (`Desk brightness` slider) update `deskBrightness` between `0.25` (`25%`) and `1` (`100%`), applying `filter: brightness(...)` on the desk/phone/settings chrome while leaving `#liquid-canvas` computed `filter: none`.
3. Done 2026-12-19 in `npm run desk` (the re-carry of #1734): a Go and a look fade keep a dimmed desk dim, it is a rig key, not sound-mappable, and MIDI-learnable 25% to 100%. A mutation (deskBrightness out of RIG_KEYS) turns three of the five lines red.
