# 28h-4: sequence stages on the lane and advancing on a named section

Ships: 28h-4

Added `advanceSection` (`StageSectionTarget`) to `ShowStage` so a `section` stage can advance on a named section (for example, "the second chorus") rather than only on any section change (`shouldAdvanceSectionStage` in `src/lib/sequencer.ts`, preserved in `parseSequenceFile` and editable in `SequencerPanel.tsx`). Added `stageWindowsOnSong` and `stageAtSongOffset` so a sequence started for a song (`startAt(..., true)` via `src/app/useSongSequences.ts`) lays its stages against the song map's sections and follows the song's live clock (`positionNow`, including nudges and the follower's place) in `src/hooks/useShowSequencer.ts`. Added `scoreStages` in `src/lib/songScore.ts` and rendered the sequence's stages and stage names against the sections in `src/components/SongScore.tsx` (used by both the desk's Score panel and the phone's `PhoneStage.tsx`). Verified in `scratch/verify-28h-4.mjs` (5/5 passed) that the 2nd-chorus stage advances at 90 s and stays at 12 s / 40 s / 62 s, that nudging 87 s -> 90 s advances to stage 1, and that a show started by hand from the Songs sheet still keeps its own clock and reads no sections.

## Notes
- **28h-4**: check lines owed in `scripts/score.mjs` / `scripts/songs.mjs` (`docs/plan/needs/28h-4-stagelane-check.md`). `RemoteSongs.tsx` (`RemoteScore` over the show server) does not receive sequence stages yet (`remoteProtocol.ts` left untouched outside territory).
