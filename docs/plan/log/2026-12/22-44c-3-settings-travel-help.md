# 44c-3: the settings' travel and help for the assistant

Ships: 44c-3

Added a build-time Vite plugin (`assistantSettings()` in `vite.config.ts`) that bundles `PIN_RANGE` (`src/lib/deskPins.ts`), `LEARNABLE_SETTINGS` / `curveOf` (`src/lib/midi.ts`) and `helpFor` (`src/lib/controlHelp.ts`) and writes `mcp/assistant-settings.json` (skipped when unchanged). `mcp/chromaglass-mcp.js` loads that table and returns each requested setting's `label`, `min`, `max`, optional `step` and `curve`, `section`, optional `learnable` and `help` line under `info` in `get_settings`, keeping `look` and `room` unchanged.

## Notes
- **44c-3**: Check owed in `scripts/assistant.mjs`: assert `mcp/assistant-settings.json`'s keys and entries match `PIN_RANGE`, `LEARNABLE_SETTINGS` / `curveOf` and `helpFor`, and that `get_settings` includes `info` with travel and help for requested keys.
