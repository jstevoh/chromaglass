Need: check
Item: 34e
Waits: 34e permanent verification for automationLanes and desk/phone rendering
Added: 2026-12-22

The model is covered now: `npm run score` checks clamping, normalising (order,
a redraw wins, the gap, the cap), sampling (piecewise, held ends, stepped
settings, `sampleLanesAt`), a drag both ways and a slow drag, `parseAutomationLanes`,
`withParsedLanes` (every map `getSongMap` returns) and `shiftSongMap` keeping lanes.

Still owed:
- `AutomationLanes` renders the setting picker and drawing canvas (`cursor-crosshair`, clear/remove) on the desk (`touch` false) and read-only previews with on/off switches only on the phone (`touch` true); a `song-lane` press from the phone toggles the lane on the desk. A browser check (desk or phone harness).
- `SongMap.automationLanes` round-trips through `RemoteScoreMap` (built inline in `useSongScore`, so a node check cannot reach it until that map is built by an exported function) and `putSongMap`/`getSongMap` in IndexedDB.
