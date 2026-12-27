# A backup or a move that loses songs says which, and what to do
Ships: 54n-2h, 54n-2i

Back Up Everything asked the song memory for its songs and took a refusal for an empty answer: the file was
saved with no songs in it, and the phone and the desk both said only that it was saved. The first start of the
native Mac app copied the old app's show across and wrote any song it could not keep in the console, where
nobody looks.

| check, with nothing owed | before | after |
|---|---|---|
| `npm run backupsongs` | 2 of 7 red (phone, desk) | 10 of 10 pass |
| `npm run handovertold` | 2 of 7 red (told, prints) | 8 of 8 pass |

- **A backup.** `readSongMemory` in `src/lib/musicDb.ts` reads each of the four stores by itself and says which
  would not be read. The phone's Backup says it in red and the desk in a box: what is missing, by name where the
  fingerprints still give the names (six at most), that the rest of the show is in the file, and to back up
  again before relying on it. The other callers of the song memory are as they were.
- **Trying again works.** `openDb` kept a refused open, or a connection that had died, for as long as the page
  lived, so a second try could only fail. It asks again now: 0 songs, then 5.
- **A database that never answers** left the backup making no file and saying nothing, for good. After ten
  seconds it is unread like any other, and the file is made without it.
- **A backup that could not be made** is said on the desk too, where it was silent.
- **The move.** The new app's first start names the songs that did not come across in a box, and says how to
  bring them in: make room, then restore the old app's file, whose path the check reads out of the Swift source.
  The native app gets this at its next release.
- **`handovertold` on a busy machine.** Two copies at once were each 3 red of 7, on the controls: it read the
  screen for ten seconds from the page's load, and the desk took nine to draw. The ten seconds begin once the
  desk is up: two at once pass all 8. Three at once, fifteen pages on four cores, can still be red.

## Found

- **54n-2k** (S, bug, open): the old app writes its show for the hand-over at each step of the download, over
  the file before it. If the song memory cannot be read at one of those writes, a kit with no songs replaces a
  good one, and neither app says so: `exportShowKit` now returns `missed`, but the hand-over writer does not
  look at it. Measured on the new app's side: a kit with no
  songs gave 14 looks, 0 songs and no box. The write is read in `src/lib/handoverKit.ts`. A write short of songs should keep the kit before.

## Notes

- **54n-2j**: still open. `takeHandoverKit` now takes a `say`, which is the way to put a kit refused whole on
  the screen; today that is still only in the console.
