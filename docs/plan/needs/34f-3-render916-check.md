# 34f-3: add portrait 720x1280 and free-tier portrait cap checks to render-app and tiers
Need: check
Item: 34f-3
Waits: check line owed: `scripts/render-app.mjs` (and/or `scripts/tiers.mjs`) rendering at 720x1280, verifying `RenderPanel` offers `Portrait 1080` (`1080x1920`) and `Portrait 720` (`720x1280`), and verifying free-tier (`tierGates=1`) clamps portrait requests to 720x1280 (not 1080x1920 or 1280x720) with the portrait-centred ChromaGlass mark
Added: 2026-12-18

`34f-3` adds `Portrait 720` (`720x1280`) beside `Portrait 1080` (`1080x1920`) in `src/components/RenderPanel.tsx` and updates `RenderPanel.tsx` and `src/hooks/useSongRender.ts` so the free site's 720p ceiling allows `720x1280` (clamping `1080x1920` to `720x1280` instead of landscape `1280x720`) with the portrait mark (`drawChromaGlassWatermark`). Add check lines in `scripts/render-app.mjs` and `scripts/tiers.mjs` asserting:
1. `RenderPanel` lists both `render-size-vertical` (`1080x1920`) and `render-size-vertical-720` (`720x1280`) beside the landscape sizes; on `?tierGates=1`, `render-size-vertical-720` is enabled while `render-size-vertical` (`1080x1920`) is locked (`data-cg-render-locked="vertical"`).
2. Rendering at `720x1280` through `useSongRender` produces a `720x1280` film; on `?tierGates=1`, requesting `1080x1920` produces `720x1280` with the portrait-centred ChromaGlass watermark.
