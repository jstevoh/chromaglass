# 59-48: the owner's eyes on Drifting Light at a faster pace
Need: owner
Item: 59-48
Run: none
Waits: the owner's pick of a Lumia Speed for Drifting Light (1 as it is, 2, 3 or 5, or 3 with the song's level on it), each on a film
Added: 2026-12-25

Drifting Light was rated "with changes" in round five ("It doesn't change much"; "a little more dynamic and
have a little more drift"), so its pace changes only on a film the owner has seen. The dial is in (Lumia Speed,
rest 1, no look sets it). The films are made in the Mac app on the MacBook Pro with `npm run appfilm`, the
round's quiet song and seed for each, the pace laid over the look by the job's `set`. The session that built
the dial makes them and shows them; no Mac batch is asked, which is why this file has no `Run:` line. On a
pick, `DRIFTING_LIGHT` in `src/presetsKinds.ts` gets the pace and a line of `npm run kindlooks` holds it.
