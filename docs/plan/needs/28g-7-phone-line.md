# 28g-7: RemoteSongs.tsx line for section cues waiting on a sure place
Need: check
Item: 28g-7
Waits: a build (Antigravity): PR #1755 landed 2026-12-19, so nothing blocks it
Added: 2026-12-18

`SongsPanel.tsx` (which also serves the phone layout's Songs sheet) now renders `"Section cues wait until the song's place is sure."` under Follow songs (`data-testid="songs-sure-note"`).
The remote phone's own Songs view (`src/components/RemoteSongs.tsx`) was left untouched because PR #1755 is editing it. Once it lands, add the same plain line under Follow songs in `RemoteSongs.tsx`.

**The check is written (2026-12-23).** `npm run songs` runs it as `--owed=sure-phone`: red until built. The build is to add the plain line under Follow songs in `src/components/RemoteSongs.tsx`, a `songs-sure-note` paragraph with the sentence, between the `remote-song-follow` switch and the empty-list line; its PR takes `sure-phone` out of `--owed` in `scripts/checks.json`, and `npm run songs` then runs green plain.
