# 28h-7: a recorded take and its replay carry the song's nudge

Ships: 28h-7

**What was wrong.** `songStartMs` and `replayPosition` in `src/lib/performanceTake.ts` read only
`identifiedAtMs - offsetSec * 1000` and ignored the performer's nudge held on `SongPosition.nudge`
in `src/hooks/useMusicIntelligence.ts`. A take recorded after nudging the song's place stored the
unnudged song time, and replaying a song take while nudged ignored the nudge. (A listen's own
replay via `replayListen` already read the nudged position from `FollowedPlace` / `SongPosition`.)

**What changed.** `songStartMs(track, nudgeSec = 0)` now subtracts `(offsetSec + nudge) * 1000`
from `identifiedAtMs` (default `0`, so unnudged takes store the exact same `startMs` as before), and
`replayPosition(..., nudgeSec = 0)` passes `nudgeSec` through to `songStartMs`. In
`src/hooks/useMusicIntelligence.ts`, `runningSong`, `stopPerformance` (when the same song is still
running at stop, so nudges made mid-take are kept too), `replayPerformance`, and the replay tick
pass the track's current `posClockRef.current.nudge`. Phone takes share the same hook through
`useRecording`, so no phone screen changes were needed.

**Measured.** Scratch node check on `src/lib/performanceTake.ts`: with a +1.5 s nudge, `songStartMs`
is 1.5 s earlier (`68500` vs `70000` ms) because the song is 1.5 s further along at `identifiedAtMs`,
gesture timestamps shift +1.5 s later into the song (`22.5, 26.5` s vs `21, 25` s), and
`replayPosition` shifts +1.5 s later (`26.5` vs `25` s); with no nudge, all numbers are unchanged
(4/4 ok). `npm run listen` (28/28), `npm run panel` (275/275), `npm run score` (19/19),
`npm run planlog`, `npm run lint`, and `npm run sizes` all pass.

## Found

## Notes
- **28h-7**: `docs/plan/needs/28h-7-takenudge.md` records the owed check line (`check line owed: a take carries the listen's nudge`) for Claude to add under `scripts/`.
