# 44c-3: the settings' travel and help for the assistant

Ships: 44c-3

Added a build-time Vite plugin (`assistantSettings()` in `vite.config.ts`) that bundles `PIN_RANGE` (`src/lib/deskPins.ts`), `LEARNABLE_SETTINGS` / `curveOf` (`src/lib/midi.ts`) and `helpFor` (`src/lib/controlHelp.ts`) and writes `mcp/assistant-settings.json` (skipped when unchanged). `mcp/chromaglass-mcp.js` loads that table and returns each requested setting's `label`, `min`, `max`, optional `step` and `curve`, `section`, optional `learnable` and `help` line under `info` in `get_settings`, keeping `look` and `room` unchanged.

## Notes
- **44c-3**: landed by a Claude carry. The table is made by one function, `assistantSettingsText` in `scripts/assistantSettingsTable.mjs`, which the Vite plugin and the new check `npm run assistantsettings` both call: the committed file must equal the table the app makes now (67,778 bytes, 323 of 323 settings, 228 learnable, all with help), and a moved range or a reworded help line must change it (the control). `npm run build` leaves the file as it is; `npm run assistant` passes with `info` in the answer. The line that reads `info` through the MCP link is owed: `docs/plan/needs/44c-3-get-settings-info-check.md`.

## Found
- **44c-3**: the new check caught Antigravity's committed table already stale on its first run: macroZoom's max (16, now 2) and help from the zoom carry (PR 1979), and plateCurve's help from the clock-glass dish (PR 1872). Every change to a range in `PIN_RANGE` or a help line must now commit the rebuilt `mcp/assistant-settings.json` (`npm run build`), or `npm run assistantsettings` goes red.
