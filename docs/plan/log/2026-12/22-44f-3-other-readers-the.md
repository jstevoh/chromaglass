# 44f-3: audit late positionSec readers and stop section-edge refiring

Ships: 44f-3

Audited every reader of `state.positionSec` across `src/` and fixed the two bugs found:
`dueActions` (`src/lib/songShows.ts`) now fires a section action only for a section index
strictly greater than the last one that fired (`last === undefined || clock.section.index > last`),
matching the `beatsAhead` branch above it so stepping back across an edge (resync, nudge, or
jitter at 60 Hz) never refires an `any` action or neighbouring sections of the same kind; and
`useSongShows` (`src/hooks/useSongShows.ts`) now starts a followed song show at
`Math.max(0, a.positionNow?.() ?? a.positionSec)` instead of the up-to-500 ms stale `a.positionSec`.

Audit of the remaining `positionSec` / `state.positionSec` sites:
- `src/app/useSetActions.ts:29`, `src/app/useLookFades.ts:44`, `src/app/useSetListState.ts:60`:
  only the parameter name in the `sequencerRef` TypeScript type (`useLookFades.ts` passes literal `0`).
- `src/app/useSongSequences.ts:83,117,143`: already read `positionNow()`.
- `src/app/useSongSequences.ts:131`: song-end stop (`> dur + 2`), not a section edge.
- `src/app/useSongScore.ts:235`, `src/components/SongScore.tsx`, `src/components/TrackPanel.tsx`,
  `src/components/RemoteSongs.tsx`: 2 Hz display playhead, timestamps, and button disabled states
  (explicitly separated so playhead ticks delta as a single number); `nudgeToSection` in
  `src/hooks/useMusicIntelligence.ts:519` already reads the live clock.
- `src/hooks/useShowSequencer.ts:134-141`: already reads `positionNow()` for `sectionsAt(sections, pos)`;
  its `sectionLabel === null` early return is intentional for when `FollowedPlace` is unsure
  (`readSection` in `src/lib/followedPlace.ts:203-206`).
- `src/hooks/useMusicIntelligence.ts:357-395`: 500 ms tick for `trigger` (lyric themes) and
  `gestureFire` (replay gestures) over `(lastPos, pos]`, not section edges.

Before/after on a throwaway jitter script (`scratch/44f3-jitter.mjs`):
- `any-edge` `[39.98,40.01,39.99,40.02,39.99,40.03]`: 6 hits → 2 hits (`[39.98,40.01]`).
- `same-kind-edge` `[40.01,61.98,62.01,61.99,62.02,61.99,62.03]`: 6 hits → 2 hits (`[40.01,62.01]`).
- `any-from-zero` `[0.01,11.99,12.01,11.99,12.02]`: 4 hits → 2 hits (`[0.01,12.01]`).
- `intro-only` (`[0.01]`, 1 hit) and `forward-all` (`[1,15,45,65,90]`, 5 hits) unchanged.

No exports changed. All existing checks pass: `npm run songs` 48/48, `npm run score` 19/19,
`npm run hearahead` 10/10, `npm run lint` exit 0, `npm run sizes` ok.

## Notes

- **44f-3**: Check lines owed in `scripts/songs.mjs` and `scripts/score.mjs` are recorded in
  `docs/plan/needs/44f-3-jitter-and-position-checks.md`.
- **44f-3**: Pre-existing, left outside this PR: `src/app/useSongScore.ts:105-118` does not pass
  `sure` into `useSongShows`.
