# 28h-7: check line owed: a take carries the listen's nudge
Need: check
Item: 28h-7
Waits: Claude to add the check line in scripts/ verifying that a take and its replay carry SongPosition.nudge
Added: 2026-12-18

check line owed: a take carries the listen's nudge.
Verify on `src/lib/performanceTake.ts` (`songStartMs`, `finishTake`, `replayPosition`) that a +1.5 s nudge stores a song start 1.5 s earlier (`identifiedAtMs - (offsetSec + 1.5) * 1000`), shifts stored gesture times and `replayPosition` by +1.5 s, and leaves unnudged takes unchanged.
