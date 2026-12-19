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
- `npm run draw`: passes wall placement, 44 px dyes, touch rings, Blow/Press/Finger/Drop, dye carry, and Amount scaling; fails only on the lines moved intentionally by 55-8 (`scripts/draw.mjs:160-163, 243, 325-330` pinning 4 tools and `draw-lucky` on Draw's thumb row; logged in `docs/plan/needs/55-8-draw-check.md`).
