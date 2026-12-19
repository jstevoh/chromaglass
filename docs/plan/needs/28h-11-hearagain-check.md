# 28h-11: check line for "Hear it again" forgetting map and fingerprint
Need: check
Item: 28h-11
Waits: check line owed for "Hear it again" on SongsPanel and RemoteSongs clearing a song's stored map and fingerprint in IndexedDB while leaving other songs untouched
Added: 2026-12-18

1. Add a check (e.g. in `scripts/controller.mjs` and a browser SongsPanel harness) verifying that tapping "Hear it again" (`songs-hear-again`) deletes the song's `songMaps` and `fingerprints` records in IndexedDB while leaving other songs' maps and fingerprints untouched, and that tapping `remote-hear-again-<id>` in `RemoteSongs` sends `song-hear-again` and triggers the same clear on the display.
