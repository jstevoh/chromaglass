# 14r-8b: the warning on Record takes, after the Dec 30 show
Need: owner
Item: 14r-8b
Waits: the Dec 30 rehearsal show; the recorder (`src/hooks/useRecorder.ts`) is not changed before it
Added: 2026-12-17

The check half of 14r-8b is answered (log `docs/plan/log/2026-12/17-14r-8b-showwarning-check.md`):
`npm run showwarning` now renders the projector window in both its modes and both Warn
buttons with the switch off. What is left of 14r-8 is the Record take: the card burned into
the take's own frames when a take starts, as the stream's stage already does
(`src/lib/liveStream.ts`). The owner set that it waits until after the Dec 30 show, so the
recorder that show runs on is the one rehearsed. When it lands, add its line to
`npm run showwarning` and delete this file.
