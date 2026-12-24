# 52-8: the racked trace's cost and look on the MacBook Pro
Need: mac
Mac: mbp
Item: 52-8
Run: npm run caustics
Waits: 52-8b (the finer mesh on the top tier) and the owner's eyes on a racked head
Added: 2026-12-21

With a head racked off the liquid the trace now runs where it used to stop (Focus 0.5). Take
`npm run caustics` on the real GPU (line 11's two percentages), then a before/after film of a
look with Projector Focus 0.5 and the head knob at +0.3 and -0.3, on one page for the owner:
are the caustics where a real lamp would throw them, and is the frame time still inside the
governor's reserve on the top tier?

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `npm run caustics` 11 of 11 ok. Line 11: racked Up at Focus 0.5 traced 4.17% off the fallback, Down 4.91% (10.44% off Up). The before/after film for the owner is still owed.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen (not screen-paced): caustics 11 of 11 ok, exit 0. The owner's eyes are still owed.
