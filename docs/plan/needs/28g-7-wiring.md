# 28g-7: wire musicIntel.state.follow.sure into useSongShows in useSongScore.ts
Need: check
Item: 28g-7
Waits: PR #1755 (which holds src/app/useSongScore.ts) to land before wiring sure into useSongShows
Added: 2026-12-18

`useSongShows` (`src/hooks/useSongShows.ts`) now accepts optional `sure?: boolean` and forwards it to `SongClock` (`src/lib/songShows.ts`) on non-manual runs. `src/app/useSongScore.ts` was left untouched per territory rules while PR #1755 is open. Once PR #1755 lands, pass `sure: musicIntel.state.follow ? musicIntel.state.follow.sure : !canFollow(musicIntel.state.songMap)` into `useSongShows(...)` in `src/app/useSongScore.ts`.
