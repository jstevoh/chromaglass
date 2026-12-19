# 55-8: remote tabs and tools match the phone, and Randomise stands apart

Ships: 55-8

Aligned the phone remote (`?remote`) with the phone layout's names and tools, and moved `Randomise` off Draw's thumb row into the `Controls` tab (`Motion` section) so `Blackout` stands apart and widest on the thumb row.

- Added `src/components/remoteTools.ts` defining the active remote tools in the phone layout's order and names (`Drop`, `Spray`, `Splat`, `Pour`, `Streak`, `Blow`, `Press`, `Finger`, `Magnet`, `Spin`, keeping `Rings` gated on `VORTEX_ON_HOLD`) with `ToolGlyph` mapping.
- Extended `src/lib/remoteProtocol.ts` (`RemoteMessage`, `ParsedRemoteGesture`, `parseRemoteGesture`) and `src/app/useRemote.ts` for the five missing pad gesture types (`spray`, `splatter`, `pour`, `streak`, `magnet`), matching `src/engine/gesture.ts`'s existing handlers.
- Updated `src/components/DrawScreen.tsx` to render all 10 phone tools (`64×48` tiles on phone so all 10 tools + the layer tile fit on `390×844` without overlapping header/footer, and `72px` tall tiles on tablet), removed `draw-lucky` (`Randomise`) from Draw's footer, and widened `draw-blackout` (`flex-[2]` against `Freeze` `flex-1` on phone; `min-w-[176px]` on tablet).
- Updated `src/components/RemoteChrome.tsx` and `src/components/RemoteControl.tsx` so Controls' section tabs and headings match the phone (`Looks · Sound · Motion · Mix · More`), Controls' pad renders all 10 phone tools with `ToolGlyph`, `Full` → `Keep full`, `Rec` → `Record`, `Macro Closeup` → `Macro Zoom`, and `Randomise` (`remote-lucky`) lives inside Controls' `Motion` section.

Measured:
- `npm run remotemix`: `22/22 checks passed` (same as `origin/main`).
- `npm run readable`: `all passed` (`123 views`, `desk 40, phone 26, remote 2 views`, `0` elements under 12 px or 60% opacity).
- `npm run controller`: `25/25 checks passed`; `APPLINK_PORT=4291 npm run applink`: `65/65 checks passed`.
- `npm run sanitize`: `14/14 checks passed`; `npm run panel`: `275/275 checks passed`.
- `npm run phone`: `410/413 passed` (3 unrelated `PhoneStage` WebGPU pointer/clean-screen checks; `origin/main` ran `412/413 passed` with `thumb on the dock` failing).
- `npm run draw` on Antigravity's branch: failed only on the lines 55-8 moved on purpose (the 4-tool pins and `draw-lucky` on Draw's thumb row).

Re-carried 2026-12-19:

Antigravity's PR #1693 was owed a check (`docs/plan/needs/55-8-draw-check.md`, now deleted: this answers it). Re-carried with main brought in (one conflict, `src/lib/README.md`'s line on the pad gestures, kept on main's text with 55-8's five gestures added) and `scripts/draw.mjs` moved to the new layout, every bar at least as strict as before:
- The tiles are read against the phone layout's own list (`PhoneStage.tsx` `ALL_TOOLS`, less Rings on hold) rather than a second copy in the check: 11 tiles at 64 × 48 (were 5 at 64 × 64), named and ordered `Drop Spray Splat Pour Streak Blow Press Finger Magnet Spin`.
- Each of the nine tiles past Drop sends its own pad message and only that one (was Blow, Press, Finger).
- Randomise is off Draw and inside Controls' Motion, and still sends `lucky`; Controls' sections read as the phone dock's sheets (`Looks Sound Motion Mix More`).
- Blackout is the widest on the thumb row: phone 218 to Freeze's 130 at 390 wide (bar 1.5×; flex 2:1 shares the room left after padding, so not 2×), iPad 176 to 90 and 81.
- `npm run draw`: `87/87 checks passed` (Antigravity's branch: red on the moved pins).

## Notes
- **55-8**: the remote's tool list (`remoteTools.ts`), the desks' (`desk/tools.ts`) and the phone's (`PhoneStage.tsx`) are still three lists; `npm run draw` now fails if the remote drifts from the phone, but nothing holds the desks to either.
