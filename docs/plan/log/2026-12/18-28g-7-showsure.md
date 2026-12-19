# 28g-7: a song show's section actions wait for a sure place

Ships: 28g-7

Held section cues while the song follower is unsure of the place, and noted the rule on the Songs panel:

- `src/lib/songShows.ts`: added `sure?: boolean` to `SongClock` and gated `dueActions` `case 'section':` on `clock.sure !== false`. While `clock.sure === false`, section actions (`when.at === 'section'`, including `beatsAhead`) neither fire nor mark `fired`, so a cue due while unsure is held and fires once if `sure` returns while that section is still current, or is dropped if the section has passed. `start`, `time`, `before-end`, `kick`, and `last-beat` actions are unchanged.
- `src/hooks/useSongShows.ts`: added optional `sure?: boolean` to `Args` and forwarded it on `SongClock` for non-manual runs (`run.manual` stays un-gated).
- `src/components/SongsPanel.tsx`: added `"Section cues wait until the song's place is sure."` (`data-testid="songs-sure-note"`) under the Follow songs toggle (also rendered on the phone layout's Songs sheet via `SongsPanel`).
- Measured with a scratch Node test (`scratch/test-28g-7-showsure.mjs`): `8/8 showsure scratch checks passed` (second chorus held across 88..98 s and fired once at 98 s; held across 88..115 s and dropped; time-only at 95 s and before-end at 172 s fired normally while unsure; control fired at 90 s).

## Found
- **28g-7a** (S, open): add the `scripts/songs.mjs` check line for `28g-7` (`docs/plan/needs/28g-7-showsure.md`), wire `sure` from `musicIntel.state.follow` in `src/app/useSongScore.ts` (`docs/plan/needs/28g-7-wiring.md`), and add the same line to `src/components/RemoteSongs.tsx` (`docs/plan/needs/28g-7-phone-line.md`) after PR #1755 lands.

## Notes
- **28g-7**: `src/app/useSongScore.ts` and `src/components/RemoteSongs.tsx` were left untouched because PR #1755 holds them; the phone layout's own Songs sheet (`PhoneStage.tsx`) already renders `SongsPanel` and shows the line.
