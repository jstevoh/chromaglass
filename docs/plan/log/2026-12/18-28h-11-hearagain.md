# 28h-11: "Hear it again" forgets a song's map and fingerprint

Ships: 28h-11

Added "Hear it again" to the Songs panel (`src/components/SongsPanel.tsx`, used by both the
desk and the phone's Songs list) and to the remote controller's Songs screen
(`src/components/RemoteSongs.tsx`, wired through `song-hear-again` in
`src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `src/app/songShowNow.ts`).

Pressing it calls `forgetSongMemory` in `src/lib/musicDb.ts` (and `forgetSongMap` in
`src/hooks/useMusicIntelligence.ts` via `src/app/useSongScore.ts`), which matches the song
by both its `isrc` (including `LOCAL-…` pseudo-ISRCs from manual tags) and normalised
title + artist across `songMaps`, `fingerprints`, and `tracks`, deletes the song's records
from the `songMaps` and `fingerprints` IndexedDB stores in one readwrite transaction, clears
any active `songMap` / `heardMap` in memory if that song is playing, and leaves other songs'
maps, fingerprints, and track evolution state untouched so the next play records and maps the
song afresh.

## Found
- **28h-11b** (S, open): re-anchor a pre-28h-9 map from its fingerprint the next time the song is matched locally (the match's offset against the API's says the lead), split out from 28h-11 while automatic song identification is retired (`archive/song-id/`).

## Notes
- **28h-11**: check line owed for `SongsPanel` and `RemoteSongs` `"Hear it again"` clearing a song's stored map and fingerprint while leaving other songs untouched (`docs/plan/needs/28h-11-hearagain-check.md`).
