# 43d-3: the assistant's picture palette

Ships: 43d-3

`hand` now takes `"From picture"` by name (Play mode, case-insensitive, refused when no picture palette has been read yet) and a picture or video file by path via `palette_path` (Full mode, admitted through `assistantMedia.js`'s `admitMediaFile` under `/assistant-media/<32 hex>` with the same media-folder, non-SVG, symlink and Photos/Photo Booth library guards as `film`, `pour_file` and `mark`). `paletteOfFile` and `paletteFromFile` gain an optional `kind?: 'image' | 'video'` (and optional toast `label` on `paletteFromFile`) so extensionless `/assistant-media/` addresses decode videos through `<video>` instead of `<img>`. `isAssistantMediaUrl` is exported from `src/app/mediaNow.ts` and reused by `src/app/deskNow.ts`.

Verified with `npm run lint` (`exit 0`), `npm run sizes` (`ok   2474 text files: ...`), `node scratch/verify-43d-3.mjs` (`ok 43d-3 scratch verification: 21/21 assertions passed`), and `npm run assistant -- --no-mutants` (`241` PASS, `All passed.`). In the full `npm run assistant` mutant run, all 11 `DESK_MUTANTS` passed in the first run (`desk-play`, `desk-tab`, `desk-answer`, `desk-hand`, `desk-hand-range`, `desk-move`, `desk-tabs`, `desk-undo`, `desk-panel`, `desk-pin`, `phone-desk`), while unrelated mutants hit 10 s `initialize` timeouts under load on this Mac (CI runs the full mutant suite cleanly).

## Notes
- **43d-3**: external `http://`/`https://` addresses are intentionally refused on both `server/assistantDesk.js` and `src/app/deskNow.ts` to keep `app/mediaNow.ts`'s rule that assistant media reaches the page only through `/assistant-media/<32 hex>` (no arbitrary browser fetches / SSRF). Check lines owed in `scripts/assistant-desk.mjs` for `"From picture"` lookup (loaded and unloaded), `palette_path` in Play (refused) and Full (admitted image/video, refused SVG/outside/library/external URL).
