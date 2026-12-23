# 28g-7: wire musicIntel.state.follow.sure into useSongShows in useSongScore.ts
Need: check
Item: 28g-7
Waits: a build (Antigravity): PR #1755 landed 2026-12-19, so nothing blocks it
Added: 2026-12-18

`useSongShows` (`src/hooks/useSongShows.ts`) now accepts optional `sure?: boolean` and forwards it to `SongClock` (`src/lib/songShows.ts`) on non-manual runs. `src/app/useSongScore.ts` was left untouched per territory rules while PR #1755 is open. Once PR #1755 lands, pass `sure: musicIntel.state.follow ? musicIntel.state.follow.sure : !canFollow(musicIntel.state.songMap)` into `useSongShows(...)` in `src/app/useSongScore.ts`.

**The check is written (2026-12-23).** `npm run songs` runs it as `--owed=sure-wiring`: red until built. The build is to pass `sure: musicIntel.state.follow ? musicIntel.state.follow.sure : !canFollow(musicIntel.state.songMap)` into `useSongShows(...)` in `src/app/useSongScore.ts` (import `canFollow` from `src/lib/followedPlace.ts`); its PR takes `sure-wiring` out of `--owed` in `scripts/checks.json`, and `npm run songs` then runs green plain.
