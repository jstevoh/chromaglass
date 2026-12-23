# 14ad-3: Find my cameras button lists camera names before switching one on

Ships: 14ad-3

Browsers withhold camera labels until permission has been granted, leaving both pickers (Settings → Feed → Motion camera and Settings → Feed → Video / Webcam, on both desk and phone) showing only "Default camera" until a camera is turned on.

- Added `CAMERAS_CHANGED_EVENT` and `revealCameraNames()` in `src/lib/cameras.ts`. It asks `getUserMedia({ video: true, audio: false })` once, reads `enumerateDevices()` for `videoinput` entries before closing (so WebKit keeps labels), stops every track in `finally` so the camera closes immediately, and dispatches `CAMERAS_CHANGED_EVENT` on `window`.
- `src/hooks/useCameras.ts` listens for `CAMERAS_CHANGED_EVENT`, taking the returned named device list directly when labelled or falling back to `refresh()`, updating both pickers and `mediaNow`'s published camera list together without touching `App.tsx`, `SettingsPanel.tsx`, or `RoomFilmSections.tsx`.
- `src/components/CameraPicker.tsx` renders a "Find my cameras" button (`data-testid="${testId}-find"`, 32px min height on desk and phone) whenever `camerasUnnamed(cameras)` is true, disables it while asking (`Asking…`), and shows `cameraError(err)` inline (`data-testid="${testId}-find-error"`) if permission is refused or no camera opens. The existing note keeps `data-testid="${testId}-note"` and the phrase `names its cameras`.

## Notes
- **14ad-3**: `scripts/cameras.mjs` was not edited (check owed: press `scene-device-find` or `film-device-find` before permission, verify `window.__liveTracks()` stays empty, both `scene-device` and `film-device` list `Laptop Camera` and `USB Capture`, and verify the button on phone). The baseline and post-change `npm run cameras` browser runs waited over 15 minutes in `maclock` behind deploy shards (`needs-2026-12-22-air-take`) and were stopped per run rules; CI and a follow-up run once the Mac queue clears can run `npm run cameras`.
