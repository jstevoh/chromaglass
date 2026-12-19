# 28g-7: check line owed: song shows hold section cues while unsure
Need: check
Item: 28g-7
Waits: a check line in scripts/songs.mjs verifying that section actions wait when SongClock.sure is false, fire once if sure returns in the same section, and drop if unsure past the section's end
Added: 2026-12-18

`src/lib/songShows.ts` (`SongClock.sure`, `dueActions`) and `src/hooks/useSongShows.ts` (`Args.sure`) hold section actions (`when.at === 'section'`) while `sure === false`, firing once when `sure` returns in the same section and dropping the cue if the section passed; `time`, `before-end`, `start`, and `kick` actions are unchanged.

Wanted in `scripts/songs.mjs`:
1. A show with "at the second chorus" (`{ at: 'section', section: 'chorus', nth: 2 }`) and a place that is unsure across that chorus's start fires nothing until sure, then fires once.
2. One that stays unsure past the section's end never fires.
3. Time-only actions (`time`, `before-end`) still fire while unsure.
