# 34e: a drawn automation lane per setting

Ships: 34e

Adds drawn automation lanes bound to any `LEARNABLE_SETTINGS` entry (the same
setting registry and travel as MIDI learn, §5), saved on `SongMap.automationLanes`
in IndexedDB and played back with the song by `useSongScore`.

- `src/lib/automationLanes.ts`: pure model, normalisation, validation,
  piecewise-linear sampling (with step snapping), freehand segment redraw,
  toggle/clear/remove helpers, and SVG polyline formatting.
- `src/components/AutomationLanes.tsx`: shared desk and phone UI under
  `SongScore`. Desk draws curves directly across the song's `0..1` timeline,
  picks a setting from `LEARNABLE_SETTINGS`, and clears/removes/switches lanes.
  Phone (`touch`) renders read-only curve previews with current values and 44 px
  on/off switches (`song-lane` remote message).
- `src/app/useSongScore.ts`: runs a `SONG_SHOW_TICK_MS` playback loop only when
  at least one lane is switched on and holds points, applying changed keys past
  `AUTOMATION_EPSILON`. Songs with no lanes pay no timer and no default look
  changes.
- `src/hooks/useMusicIntelligence.ts`: adds `saveAutomationLanes` to persist
  changes onto the active `SongMap` via `putSongMap`.

## Found
- **34e-2** (S, open): let a lane's setting picker also bind via live MIDI touch
  (`midi.learning` from `useControllers`) so a performer can tap a hardware
  fader to bind a new automation lane, instead of only choosing from the
  `LEARNABLE_SETTINGS` list.

## Notes
- **34e**: check owed in `docs/plan/needs/34e-automation-lanes-check.md` (Claude
  writes permanent checks). Measured via `scratch/check-34e.mjs`, plus `score`,
  `songs`, `learn`, `panel`, `desk`, `panelkinds`, `phone`, `lint`, `sizes`.
