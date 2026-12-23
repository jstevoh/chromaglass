# 28g-7a: the app passes the follower's "sure" to the song shows

Ships: 28g-7a

28g-7 (log 18-28g-7-showsure) taught `dueActions` to hold a song show's
section cues while `SongClock.sure === false`, and `useSongShows` to forward a `sure` it is
given. Nothing gave it one: `src/app/useSongScore.ts` never passed `sure`, so in the app every
section cue still fired on the guess clock when the follower had lost the place.

- `src/lib/followedPlace.ts`: new `showSure(follow, map)`. While the follower follows, its own
  `sure`. With no follow state: true for a map with no harmony (`canFollow` false: an old map,
  or none, keeps firing on the clock as it always did), false for a followable map whose first
  lock has not come yet (fired on the guess clock its cue lands in the wrong section).
- `src/app/useSongScore.ts`: `sure: showSure(musicIntel.state.follow, musicIntel.state.songMap)`
  into `useSongShows`.
- `src/components/RemoteSongs.tsx` (phone): the Songs panel's line, word for word, under Follow
  songs (`remote-songs-sure-note`).
- `scripts/songs.mjs` section 6: five lines through `showSure` (no-harmony map fires `[90]`;
  followable map unheard holds, time cue still `[92]`; lost 88..95 s fires at `[95]`; control
  null/undefined is sure; the wiring regex in useSongScore.ts).

Measured, `npm run songs`: 48 checks before, 53/53 after. Mutations: `follow?.sure ?? false`
turns two lines red (51/53), `?? true` turns the unheard-map line red (52/53, fired `[90]`).

## Found
- **8-tabs-b-2** (S, open): the phone harness is red on main. `npm run phone` stops at scripts/phone.mjs:994 (143 lines ok, then
  a TimeoutError): after More › Tabs draws Perform's bottles, the `phone-sheet-tabs` sheet stays
  over the bar and intercepts the tap on `phone-open-more`. The same on main without this diff
  (143 ok, same line), so it is not 28g-7a's; the Tabs sheet came with #1940 (8-tabs-b).
  `npm run controller`, which drives RemoteSongs, is 25/25 with this diff.

## Notes
- **28g-7**: both needs notes it left (`28g-7-wiring.md`, `28g-7-phone-line.md`) are resolved here
  and deleted; `28g-7-showsure.md` went with PR #1847.
- **28g-1** (songfollow's readers line): `src/app/useSongScore.ts` joins the files allowed to import
  `followedPlace`. It reads only `sure`, to hold cues on the map's own sections; the plate, sound
  learn and a look's patches still may not. Without it the line went red on this diff (stray
  useSongScore.ts); with it, `npm run songfollow` 41 ok, 0 failed.
- **28g-7a**: the songs wiring line is anchored and also reads useSongShows' SongClock spread: commenting out
  either link turns it red (52/53 each); before the anchors both stayed green.
