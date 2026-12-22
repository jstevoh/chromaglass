# 37x-11a: song films (offline render) open on the melted logo

Ships: 37x-11a

When `logoMelt` is on, a song film render (`src/app/useSongRendering.ts`, `fullRender` only — not seamless Canvas loops) now pours the cached intro wordmark right after `plate.begin()` resets the plate's clocks and lays the look, before frame 0 steps. The wordmark loader moved to a shared cached helper `loadLogoMeltArt()` in `src/app/useLogoMelt.ts`, cleared on load error so a later film can retry. Waiting on `loadLogoMeltArt()` happens inside the wrapped `begin()` (after `openRenderSink()`, preserving Chrome's save-picker user activation, and before frame 0, keeping renders deterministic for a given seed and independent of cache warmth).

`resetStamps()` in `src/engine/clocks.ts` (wired from `src/engine/mount.ts`) now also resets `inkTitleRef.current = newInkTitleRun()`, so neither a live show's nor an earlier/truncated render's ink title, logo melt, or reveal leaks across a render boundary. The desk (`src/components/settings/StageSections.tsx`) and phone (`src/components/phone/PhoneInkTitle.tsx`) switch copy now notes song films alongside live streams and recordings.

## Notes
- **37x-11a**: `npm run logomelt` waited >15 min in `maclock` (`#3 of 4`, deploy shards on `owner-mac`) and was stopped per the 15-minute queue limit; `node scripts/render-app.mjs` and `npm run phone` draw on the Mac too and were not queued after that. Static wiring assertions from `scripts/logomelt.mjs` were verified in node alongside `npm run build`, `npm run lint`, `npm run sizes`, `npm run rowfade`, `npm run panelkinds`, `npm run desk`, `npm run enginestate`, `npm run musiccords`, and `npm run backplate`.
- **37x-11a**: Check owed: `render-app` (or a companion check) rendering a song film twice with `logoMelt: true` and against `logoMelt: false` (opening frames differ starting at frame 0; same seed matches hash for hash), plus a truncated `logoMelt: true` render leaving no wash on a following `logoMelt: false` render.
