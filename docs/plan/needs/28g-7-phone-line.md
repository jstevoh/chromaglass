# 28g-7: RemoteSongs.tsx line for section cues waiting on a sure place
Need: check
Item: 28g-7
Waits: PR #1755 (which holds src/components/RemoteSongs.tsx) to land before adding the plain line to RemoteSongs.tsx
Added: 2026-12-18

`SongsPanel.tsx` (which also serves the phone layout's Songs sheet) now renders `"Section cues wait until the song's place is sure."` under Follow songs (`data-testid="songs-sure-note"`).
The remote phone's own Songs view (`src/components/RemoteSongs.tsx`) was left untouched because PR #1755 is editing it. Once it lands, add the same plain line under Follow songs in `RemoteSongs.tsx`.
