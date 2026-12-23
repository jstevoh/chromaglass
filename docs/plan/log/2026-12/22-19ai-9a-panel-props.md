# 19ai-9a: group SettingsPanel film, tempo, scene and wall props

Ships: none

Partial progress on **19ai-9a** ("the panel's seventy-two props"). `SettingsPanelProps` dropped
from 75 to 51 props (−24 props, −32%) by passing four domain bags whole from `App()` through
`SettingsPanel` and `SectionCtx` to their sections:

- `film` (`FilmPanelProps`, `useFilm().filmPanel`): 11 props → 1 (`filmSource`, `filmName`, `video`,
  `onFilmFile`, `onFilmCamera`, `filmCameraId`, `onFilmCameraDevice`, `filmCamera`, `filmCameraLost`,
  `onFilmWindow`, `onFilmClear`). `cameras` stays top-level because both Room and Film read it.
- `tempo` (`TempoPanelProps`, existing `useTempo().tempoPanel`): 6 props → 1 (`tempo`, `onTap`,
  `onTempoClear`, `onTempoBpm`, `onLink`, `onLinkTransport`). `readTempo` and `spinBpm` stay
  top-level because `scripts/panel.mjs` pins them by name; `midiClocked` and `timecode` stay
  top-level because they come from `useControllers` and `useTimecode`.
- `scene` (`ScenePanelProps`, `useSceneSource().scenePanel`): 6 props → 1 (`sceneOn`, `onSceneToggle`,
  `sceneState`, `sceneDeviceId`, `onSceneDevice`, `scenePreviewRef`).
- `wall` (`WallPanelProps`, `useOutput().wallPanel`): 5 props → 1 (`output`, `onOutput`,
  `onOutputReset`, `wallTest`, `onWallTest`).

All edits stay inside the Desks domain (`src/App.tsx`, `src/app/`, `src/components/SettingsPanel.tsx`,
`src/components/settings/`).

## Notes
- **19ai-9a**: 51 props remain on `SettingsPanelProps` (including `readTempo` and `spinBpm` pinned by
  `scripts/panel.mjs`, plus `audio*`, `mark*`, `projector*`, and shared shell/section props). Grouping
  `audio`, `mark`, and `projector` once 19ai-8b gives each domain a hook result, or moving `readTempo`/
  `spinBpm` checks if desired, can finish the remainder.
