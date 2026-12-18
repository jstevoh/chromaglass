# 55-16: add deskBrightness chrome-dimming check line
Need: check
Item: 55-16
Waits: check line owed: scripts/panel.mjs and scripts/phone.mjs (or scripts/desk.mjs) lines asserting deskBrightness dims desk/phone chrome (25% to 100%, default 100% with filter none) via Command Palette and Settings without dimming #liquid-canvas
Added: 2026-12-18

Check line owed: add automated assertions that:
1. Default `deskBrightness` (`1` / `100%`) leaves desk root (`[data-testid$="-desk"]`) and phone roots (`[data-testid="phone-stage"]`, `[data-testid="play-screen"]`) with computed `filter: none`.
2. Palette command `desk-brightness` (`⌘K` → `desk brightness`) and `Settings → Play → Master` (`Desk brightness` slider) update `deskBrightness` between `0.25` (`25%`) and `1` (`100%`), applying `filter: brightness(...)` on the desk/phone/settings chrome while leaving `#liquid-canvas` computed `filter: none`.
3. `deskBrightness` is present in `LEARNABLE_SETTINGS` / `PATCH_MASTERS` (`src/lib/midi.ts`) and `RIG_KEYS` (`src/lib/lookFade.ts`).
