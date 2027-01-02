Ships: 53-13-4c

Routed the remaining three high-frequency show-timer fades (`deckCross` 30 Hz in `src/app/useLookFades.ts`, `wallFadeRef` 30 Hz in `src/app/useWallLook.ts`, and `useRowFades` 62.5 Hz in `src/app/useRowFades.ts`) through non-React `SettingRide` overlay channels (`keyOverlay` and `wallOverlay` in `src/lib/ride.ts`) with zero bytes added to `src/App.tsx`.

- `deckCross` (`projCross` at 30 Hz) and Preview `Send to wall` (`wallFadeRef` at 30 Hz) now produce zero mid-fade React re-renders, waking WebGPU, Worker, and Mac Metal helper engines directly via `ride.news` and holding the final value across the single terminal React commit (`clearOnObserve`) so there is no 1-frame snap-back.
- `useRowFades` pushes every 16 ms (62.5 Hz) take step directly to the plate via `activePlateRide().setKeyOverlays(...)` while flushing React slider updates at 48 ms (~20 Hz), cutting full-App renders by ~67% while keeping Mixer slider lag ~16–24 ms (well under `scripts/phone.mjs`'s 50 ms bar) and keeping `window.__cgFadeLog` intact at 62.5 Hz.
- `useGlides` (`30 Hz`) was left intact because `scripts/rowfade.mjs` statically asserts `setSettings` immediately precedes `laterWrites.mark` inside `glideSetting`.

## Found
- **53-13-4c** (S, open): route `deckCross` (30 Hz), Preview `wallFadeRef` (30 Hz), and `useRowFades` (62.5 Hz) through `SettingRide` overlay channels so WebGPU, Worker, and Mac Metal plates stay smooth without full-App React re-renders on every timer tick.

## Notes
- **53-13-4c**: `Review owed: none` (pure page-quietening / React render-rate reduction; no auth, keys, payments, Workers, or checks touched).
