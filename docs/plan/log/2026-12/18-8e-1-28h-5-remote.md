# 8e-1 and 28h-5: the remote gets the wall test pattern and the song's score

Ships: 8e-1, 28h-5

Added the `wall-test` action across the remote protocol (`src/lib/remoteProtocol.ts`), MIDI
(`src/lib/midi.ts`, `src/hooks/useMidi.ts`, `src/app/useControllers.ts`), `App.tsx`, `useRemote`,
`projectorNow.ts`, and `RemoteControl.tsx` (`data-testid="remote-wall-test"`, toggling the
projector's alignment grid so someone standing at the wall can walk the corners with the pattern
up). Also added `RemoteScore`, `RemoteScoreMap`, `scorePosition`, and the `song-score` message
to `remoteProtocol.ts`, published compact score state from `useSongScore` through `songShowNow.ts`
and `remoteSnapshot.ts`, handled nudges, cue pinning, and cue removal in `useRemote.ts`, and
rendered `SongScore` (`touch`) in `RemoteSongs.tsx`. Keyed `SongScore.tsx`'s picked-section reset
on `p.map?.isrc` and `p.map?.durationSec` so JSON state deltas from pinning a cue on the remote do
not clear the user's selected section.

## Notes
- **8e-1**: Added `wall-test` to `docs/osc.md` so `npm run rig` stays consistent with `RemoteAction`.
- **28h-5**: `RemoteScoreMap` omits `chroma`, `pitchCurve`, and `lyricLines` and resamples
  `energyCurve` to 160 points, and `scorePosition` rides as its own top-level `RemoteState` field
  so 2 Hz playhead ticks send one number rather than re-sending the map.
