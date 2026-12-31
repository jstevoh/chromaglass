# 53-13-4b: route Go fade ticks through ridePlate without React re-renders

Ships: 53-13-4b

Intermediate ticks of `useLookFades`'s `fadeSettingsTo` previously called `setSettings` and `setFading(t)` at 30 Hz (~31 full `App` re-renders/s for the entire fade), which caused ~90% missed frames on the page and ~50% even in the worker (`docs/plan/53-speed-then-visuals-3.md`).

Now `SettingRide` (`src/lib/ride.ts`) carries an optional non-React `fadeOverlay` without growing `App.tsx`:
- `useWallLook` sets `ride.readsFadeOverlay = true`, subscribes `onClearLookFade` (`src/lib/lookFadeRing.ts`) so song-render cancellations clear the overlay automatically, and composes `ride.fadeOverlay` over `laid.desk`, `laid.wall`, and `laid.cast` (preserving `musicIntel.overrides`, `blackoutGainRef`, `stageLayers` floor, and Preview/Draft wall isolation while leaving the checked `ride.lay` / `ride.ahead` lines untouched).
- `useLookFades`'s `fadeSettingsTo` calls `setFading(1)` once on fade start, writes each 33 ms interpolated step to `ride.setFadeOverlay(next)` (which also notifies `ride.news` listeners immediately for the off-thread worker / Mac helper), and skips per-tick `setSettings`/`setFading` React re-renders.
- If `layerCount` flips at the midpoint, a single `setSettings` commit updates `stageLayers`; on fade end (`t >= 1`), `seconds <= 0`, unmount, or cancellation, `ride.setFadeOverlay(null)` clears the overlay and `setSettings` + `setFading(0)` commit the final look once.
- When `ride.readsFadeOverlay` is `false` (e.g. `scripts/luckyfades.mjs` unit harness without `useWallLook`), `useLookFades` falls back to its existing `setSettings` path unchanged.

## Notes
- **53-13-4b**: Re-run `npm run offthread` (Go fade arm) on a Mac to measure live missed-frame drop after eliminating the ~31/s React re-renders.
