# A restore counts its lost songs, a slow plate's report has its picture, colour lands on a moving dish
Ships: 54n-2e, 55-20g, 50d-5e-1e

**54n-2e.** A backup of five songs, restored on a machine whose storage took three, said "5 songs
remembered" on the phone and nothing on the desk. Each write to the song memory swallowed its own
failure, and one that failed at the commit (a full disk) had already answered yes. A write now
answers when its transaction is done, the restore counts what was refused, and both desk and phone
say "3 of 5 songs remembered" and that two could not be saved, and wait to be read before the page
starts again. A song that lost only its fingerprint or its growth is said too. `npm run
restoresongs`: 3 of 7 lines before, 8 of 8 now; `npm run showkit` has the counting on its own.

**55-20g.** A report waited two seconds for its picture, and a worker plate's ask gave up after two
of its own inside that. Both are 20 s now, one number (`FRAME_PATIENCE_MS`), for the picture alone:
the GPU part keeps its two. A frame at 3 s and at 9 s is in the report, on the page and in the
worker; a plate that never answers still gives a report at 20.0 s, and one known to be gone at 0.1 s.
"Include a screenshot" decides as before, and nothing else in the report changed. `npm run
slowreport`: 8 of 10 before, 10 of 10 now.

**50d-5e-1e.** With the kick on Dish Spread the colour landed 112 cells from the finger, and 16 with
it on Macro Zoom over spread dishes: the shader had the corded settings, the hand the set ones. The
macro camera's step writes the dishes as drawn into the shot, and the page, the wall, the Mac app's
finger lane and a worker's page all read them there. 0.00 cells in all four now. `npm run cordhand`:
3 of 7 before, 8 of 8 now.

## Found
- The Mac helper tells its page of the camera only when a hand would land elsewhere, and worked that
  out with the dishes left together, so the page would never have heard of a dish that moved. It
  counts them now (`scripts/dawnplate-shot.ts`), and `cordhand` has a line for it.
- The first start of the native app copies the old app's show over by the same restore
  (`src/lib/handoverKit.ts`). A song lost there is said only in the console.

## Notes
- **55-20g**: how long the read-back takes on a real slow plate is still unread; a plate slower than
  about 6 s a frame with two ahead of it would still go without.
