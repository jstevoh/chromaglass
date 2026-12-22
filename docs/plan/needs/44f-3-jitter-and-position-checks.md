# 44f-3: add jitter and positionNow check lines in songs and score
Need: check
Item: 44f-3
Waits: the `Pass:` check lines named by 44f-3 (a `songs` line where a position jittering across a section edge fires its action once, and a `score` line covering edge readers using `positionNow`)
Added: 2026-12-22

Check owed:
- In `scripts/songs.mjs`: drive `dueActions` with a position that jitters back and forth across a section edge (for an `any` section action and for two neighbouring sections of the same kind) and assert each section fires once. Also cover `useSongShows` starting a followed show with `a.positionNow?.() ?? a.positionSec`.
- In `scripts/score.mjs`: assert the edge-firing readers use `positionNow` (audit result in `docs/plan/log/2026-12/22-44f-3-other-readers-the.md`: `useSongShows`, `useSongSequences.ts:83,117,143`, `useShowSequencer.ts:137`, and `useMusicIntelligence.ts:519` already read the live clock; `useSetActions.ts:29` and `useLookFades.ts:44` only name a parameter `positionSec`).
