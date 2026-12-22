Need: check
Item: 34e
Waits: 34e permanent verification for automationLanes and desk/phone rendering
Added: 2026-12-22

Cover `src/lib/automationLanes.ts` and `src/components/AutomationLanes.tsx`:
- `clampLanePoint` and `normalizeLanePoints` hold `x` in `[0, 1]`, `v` in each `LEARNABLE_SETTINGS` entry's `[min, max]` (snapped to `step`), collapse points closer than `AUTOMATION_MIN_GAP_X`, and cap at `MAX_AUTOMATION_POINTS`.
- `parseAutomationLanes` drops unknown settings and duplicate ids, caps at `MAX_AUTOMATION_LANES`.
- `sampleLane` and `sampleLanesAt` interpolate piecewise-linearly, hold flat outside the first/last point, snap stepped settings, and return `null`/omit when disabled or empty.
- `drawLaneSegment` replaces points strictly inside `[minX, maxX]` cleanly for both left-to-right and right-to-left drags.
- `AutomationLanes` renders the setting picker and drawing canvas (`cursor-crosshair`, clear/remove) on the desk (`touch` false) and read-only previews with on/off switches only on the phone (`touch` true).
- `SongMap.automationLanes` round-trips through `RemoteScoreMap`, `putSongMap`, and `shiftSongMap` without changing maps that have no lanes.
