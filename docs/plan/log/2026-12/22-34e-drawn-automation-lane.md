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

- **34e-3** (S, open): a lane's points are normalised x over the song's
  `durationSec`, and `shiftSongMap` (a lead in) lengthens the song while the
  lanes ride along unchanged, so a lane drawn before the lead is set plays
  early by lead / duration of the song. Shift the lanes' x with the map, or
  store them in seconds.
- **34e-4** (S, fixed here, found by the owed check): a show kit's lanes were
  written to IndexedDB raw (`importShowKit` -> `putSongMap`) and
  `parseAutomationLanes` was never called, so a lane whose `points` was not an
  array sampled to NaN and wrote it into Dimmer. `musicDb.getSongMap` now hands
  every map through `withParsedLanes`.
- **34e-5** (S, fixed here, found by the owed check): a slow drag (moves a
  pixel apart, under the 0.002 merge gap) collapsed into its last point: each
  merge moved the survivor forward into the next move's eraser. A 0 to 1 ramp
  drawn over 0.2..0.4 kept 3 points and played 0.875 at 0.3 where 0.5 was
  drawn; now 73 points, 0.507 at 0.3. Merges keep the cluster's first x and a
  redraw adds both ends of its stroke.

## Notes
- **34e**: the owed node checks are in `npm run score` (10 lane checks:
  clamp, normalise, sampling, steps, a drag both ways, a slow drag, parse,
  `withParsedLanes` with a raw-lane control, `shiftSongMap`). Still owed in
  `docs/plan/needs/34e-automation-lanes-check.md`: the desk and phone render of
  `AutomationLanes` and the remote score map's lane round trip.
- **34e**: check owed in `docs/plan/needs/34e-automation-lanes-check.md` (Claude
  writes permanent checks). Measured via `scratch/check-34e.mjs`, plus `score`,
  `songs`, `learn`, `panel`, `desk`, `panelkinds`, `phone`, `lint`, `sizes`.
