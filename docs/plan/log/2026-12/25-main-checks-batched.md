# Main's checks are a run of their own, one per batch of merges, and every nightly part ends

Ships: 19ak-83, 19ak-40b, 19ak-70e

In the week to 2026-12-24 main's deploy workflow ran 399 times and no run was green as a whole: 293
cancelled, 104 failed. The nightly sweep was never green in seven nights. Publishing itself was fine:
the page that says whether main is good was the part that said nothing.

**Why the deploys read cancelled.** The checks were a job of the deploy, one suite at a time. GitHub
keeps one run waiting in such a group and cancels the one that waited before it. A suite takes the
best part of an hour and merges come every 8 to 30 minutes, so nearly every deploy had its checks
thrown out of the queue.

**What it is now.** `deploy.yml` builds and publishes, and its colour means that. The checks are
`mainchecks.yml`. A merge asks `scripts/mainchecksdue.mjs`, which starts a suite when none is running
or waiting, main has moved by more than documents, and five merges have gathered or 30 minutes have
passed since the last one started. A suite asks again as it ends. None waits in a queue, so none is
cancelled, and nothing sleeps on a runner. `reach.mjs` still decides what a suite measures, from the
last suite that answered. The tools that read main (`culprit`, `standingreds`, `fingerprints`,
`flakes`, `mainhold`) read these runs. Replayed on a made day of merges in the self-test: every
suite runs to its end and every merge outside documents is in some suite's diff. When a batch
reaches more than a quarter of the lab and browser checks they still wait for the nightly sweep, as
a wide merge's did, and so do those of the narrow merges that shared its batch: later, not lost.

**Why the sweep could not finish.** Of its parts, two were cut at their bound: lab23 every time,
lab18 on five runs of seven.

- *lab23, the soap film.* Not a slow check: a fault in the app. A film that has drained and is drawn
  again kept the pressure solved for the old film as the first guess for the new, thick one. The
  thick film's push came out hundreds of times too fast, and the solver cut its step to suit: 5,922
  sub-steps for one frame's step, 36 s on the software renderer, over and over. The same step from a
  cold start needs 15 at most. Every step now starts the pressure from nothing, and the sub-steps are
  capped at 256 (no real film came near it) with the speed held to what the cap can carry.
  `npm run soapplate`: past 34 minutes and cut before; 33 of 33 after, in about eight minutes on four
  software cores, with new lines on the sub-steps each redraw asks for and one that pushes the film a
  thousandfold too hard. On a Mac the Soap Film look could stall the same way when a film drained and
  was redrawn.
- *lab18, the breaking Faraday dishes.* Six dishes, 126 simulated seconds, in one part: 32:42 and
  34:09 on the two nights it finished, cut at the job's 35 minutes on the others. Now `--part=break2`
  (lab18, 80 of those seconds, so about 22 minutes) and `--part=break12` (lab50, 41, about 11). Every
  line is kept. The one that compared the two drives' streaming (12× faster than 2×) needs both
  dishes, so each half is held against a fixed speed between them instead: 500 µm/s, under it at 2×
  (90 measured) and over it at 12× (2786), the same to the digit on both nights.
  `soapplate` left lab23, which its new lines filled. Both were first put in parts other checks shared,
  and three times in one day a merge filled those past the 18 minutes a shared part may hold. So each
  has a part of its own, lab50 (break12, 11.5) and lab51 (soapplate, 8). A fourth such
  merge left lab49 at 20.9 minutes on main itself, so `halves` (9) moves to a lab52 and lab49 is 11.9.

**The deploy job has a limit.** One of main's deploys hung for 46 minutes on its checkout (2026-12-25)
and held every merge behind it. `Build and deploy` and `Promote to Stable` now stop at 15 minutes;
58 runs took 57 to 90 seconds.

A part that is red still ends the sweep red: finishing means every part answers, not that reds hide.

## Found
- **19ak-83** (M, done here): main's deploy runs read cancelled because their checks queue; give the
  checks a run of their own per batch of merges, left to finish.
- **19ak-40b** (S, done here): faraday's breaking dishes take the whole of a CI job and are cut on most nights;
  they are two parts now.
- **19ak-83b** (S, open): `scripts/deploygate.sh` still works out whether a merge's checks may be
  skipped, and nothing asks it that any more. Retire that half once a week of batched runs is read.
- **19ak-83c** (S, open): the last merges of a burst, fewer than five and inside 30 minutes of a
  suite's start, wait for the next merge or the nightly sweep. If a week's record shows a red found
  only at night because of it, ask again on a schedule.

## Notes
- **19ak-70d**: the node parts now run once per batch, not once per merge, so most of the hours it
  counts are already saved; re-measure before building it.
- **19ak-57**: a-3's lone parts at the bound: faraday's `break` is two parts and `soapplate` (which
  shared lab23) was a hang, fixed. See log 2026-12/25-main-checks-batched.md.
