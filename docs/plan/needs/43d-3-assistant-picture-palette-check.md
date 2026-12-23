# 43d-3: check "From picture" and palette_path in scripts/assistant-desk.mjs
Need: check
Item: 43d-3
Run: `npm run assistant`
Waits: automated regression coverage for `43d-3` in `scripts/assistant-desk.mjs` (plus owner/reviewer confirmation that external `http://`/`https://` addresses remain refused)
Added: 2026-12-22

The existing `scripts/assistant-desk.mjs` lines check named palettes and `off`/`null`, not `"From picture"` or `palette_path`. Add assertions (and `DESK_MUTANTS`) covering:

1. `hand({ palette: 'From picture' })` in Play mode: refused when no picture palette has been published (`publishPalette(null, false)`), accepted case-insensitively and locking to `PICTURE_LOCK` once loaded (`publishPalette(null, true)`), and included in the unknown-palette list only when loaded.
2. `hand({ palette_path: '<picture or video in ~/Pictures or ~/Movies>' })`: refused in Play mode (requires Full, nothing sent); in Full mode admitted via `assistantMedia.js`'s `admitMediaFile` and forwarded as `paletteUrl` (`/assistant-media/<32 hex>`), `paletteName`, and `paletteKind` (`'image'` or `'video'`).
3. Refusals: `palette` and `palette_path` together, `.svg`, outside media folders, symlink out of media folders, Photos/Photo Booth library, external `http://`/`https://` addresses (both `palettePath` and `paletteUrl`), and non-`/assistant-media/<32 hex>` URLs on the page.
4. `paletteOfFile(url, 'video')` selects `<video>` on an extensionless `/assistant-media/<32 hex>` URL.
5. `askDesk` does not mutate `tool`/`amount`/`layer` when `paletteFileDoor` returns an error.
