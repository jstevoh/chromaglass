# Archive: 43. Visuals for a musician's release (asked 2026-11-07)

The closed items of [`docs/plan/43-release-visuals.md`](../43-release-visuals.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Items

- **43d-6. The playing plate takes the picture's colours.** **Shipped 2026-11-21**
  (`npm run pictureplate`): a palette chosen by hand recolours the plate in eight seconds,
  and a look laid under a lock is laid in its dyes. Story in `docs/plan-shipped.md` §43d-6.
- ~~**43d-5. Judge it on the Mac.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). A Mac film of a look before and after a cover's palette
  (`docs/judging.md`), whether four dyes read as the cover's on both a lamp look and a
  dark one.
- **43d-1. The loaded video's colours.** — **Shipped** 2026-12-22, #1975 (`docs/plan/log/2026-12/22-43d-1-video-colours.md`). *(S, after 14ag, PR #850.)* The Video panel's
  loaded video and the film that drives the plate get a "Use its colours" beside Play and
  Pour, calling `paletteFromFile` with the file already loaded, so a person does not pick
  it twice. *Measure:* `picturepalette`'s video line, through the panel.
  - 2026-12-22, #1975: check owed: extend `scripts/picturepalette.mjs` to click `[data-testid="video-colours"]` on the Video panel (and `[data-testid="phone-video-colours"]` on the phone Dye sheet) with a loaded video and confirm it locks `From picture` with both halves' colours and hides when a live camera is active.
- **43d-3. The assistant's picture palette.** — **Shipped** 2026-12-22, #1984 (`docs/plan/log/2026-12/22-43d-3-assistant-picture-palette.md`). *(S.)* `hand` takes "From picture" by name
  (deskNow's palette lookup knows only the named 21) and a picture or video by path or
  address, through the same call (44k). *Measure:* `npm run assistant`.
  - 2026-12-22, #1984: external `http://`/`https://` addresses are intentionally refused on both `server/assistantDesk.js` and `src/app/deskNow.ts` to keep `app/mediaNow.ts`'s rule that assistant media reaches the page only through `/assistant-media/<32 hex>` (no arbitrary browser fetches / SSRF). Check lines owed in `scripts/assistant-desk.mjs` for `"From picture"` lookup (loaded and unloaded), `palette_path` in Play (refused) and Full (admitted image/video, refused SVG/outside/library/external URL).
