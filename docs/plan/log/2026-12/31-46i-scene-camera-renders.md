# 46i: move useSceneCamera 120 ms telemetry off React App state

Ships: 46i

Completes `46i` by moving `useSceneCamera`'s 120 ms `{ ms, energy, raw, people }` readout (`src/hooks/useSceneCamera.ts`) out of `App`-level React `useState` into a small external telemetry store (`SceneTelemetryStore`) passed through `useSceneSource` (`src/app/useSceneSource.ts`) and `ScenePanelProps` (`src/components/settings/props.ts`) to a dedicated `SceneMeter` leaf component in `src/components/settings/RoomFilmSections.tsx` via `useSyncExternalStore`.

When the motion camera is active and the Room settings panel is closed, the 120 ms tick allocates no snapshot objects and triggers zero `App`, `useDeskHandlers`, or `SettingsPanel` re-renders (previously 8.3 full-shell renders/sec). When the Room settings panel is open, only `SceneMeter` re-renders.

## Found
- **46i-1** (S, open): add a fake-camera phase to `scripts/renders.mjs` (`npm run renders`) holding `App` renders to zero while the motion camera runs with Settings closed.

## Notes
- **46i**: `useFilmSense` and `ControllerSurface` landed earlier in `50g`; this finishes the remaining `useSceneCamera` item. Verified with `npm run deskmemo`, `npm run panelkinds`, `npm run panel`, `npm run sizes`, `npm run planlog`, and `npm run build`.
