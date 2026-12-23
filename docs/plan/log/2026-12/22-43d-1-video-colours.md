# 43d-1: the loaded video's colours

Ships: 43d-1

Added a **Use its colours** button (`data-testid="${prefix}video-colours"`) to the shared `VideoShelf` row (`src/components/VideoShelf.tsx`), which is rendered in the Video panel / Settings → Feed → Video, the desk's Dyes panel, and the phone's Dye sheet (44 px thumb height on phone). It is shown only when a local video file is loaded (`loaded?.file`) and not while a live camera or shared window occupies the row, and calls `usePaletteLock`'s `paletteFromFile` directly through a module door (`askPaletteFromFile` in `src/app/usePaletteLock.ts`) so `src/App.tsx` stays untouched and under its size ceiling.

Verified in node and Chromium:
- `npm run lint` → `exit 0`
- `npm run sizes` → `all passed` (`2488 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1031.5 KB in all), 6 ledgers; baseline read against b82ee2cf5`)
- `npm run panel` → `275/275 checks passed`
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run desk` → `59/59 checks passed`
- `npm run picturepalette` (on `origin/main` baseline; `lib/picturePalette.ts` unchanged) → `all ok` (`ok   10. a recorded video that does not say its length, orange then blue, gives both: read across the film, not its first frame (each within ΔE 5) — #143ce5 #f48212 #7972ff #000ca6; ΔE orange 0.5, blue 0.5; the file said its length was Infinity`)
- `node scratch/check-43d-1.mjs` (throwaway panel check, removed after run) → `8/8 checks passed` (`desk: clicking "Use its colours" locks From picture with both orange and blue (each within ΔE 5) — lock=21, #143ce5 #f48212 #7972ff #000ca6; ΔE orange 0.5, blue 0.5`, live camera hides it, phone button 44 px and locks `From picture` on `loop-16x9.webm`)
- `MYVIDEO_PORT=4291 npm run myvideo` → `19/19 checks passed`

## Found
- **43d-1a** (S, open): a video loaded by the assistant arrives as `/assistant-media/<token>` with no file extension (`src/app/mediaNow.ts`), and `paletteOfFile` detects videos by file extension when handed a string URL (`src/lib/picturePalette.ts`). Pass the media kind or inspect content-type so served videos can offer **Use its colours** too (and optionally sample the current frame of a live camera or shared window).

## Notes
- **43d-1**: check owed: extend `scripts/picturepalette.mjs` to click `[data-testid="video-colours"]` on the Video panel (and `[data-testid="phone-video-colours"]` on the phone Dye sheet) with a loaded video and confirm it locks `From picture` with both halves' colours and hides when a live camera is active.
