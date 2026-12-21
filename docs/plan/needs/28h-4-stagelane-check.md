# 28h-4: check lines for sequence stages on the lane and named-section advance
Need: check
Item: 28h-4
Waits: a check in scripts/score.mjs or scripts/songs.mjs for 28h-4 (no check covers it yet)
Added: 2026-12-18

Check line owed:
- a sequence stage set to advance on a named section ("the second chorus") advances there in a played map (90 s) and not at the first section change (12 s) or first chorus (40 s);
- a sequence started for a song (`startAt(..., true)`) lays section stages against the song map's sections and follows the nudge;
- `scoreStages` / `SongScore` draws the sequence's stages and stage names against the sections on both desk and phone;
- a show started by hand from the Songs sheet keeps its own clock and reads no sections, so the nudge leaves it alone.
