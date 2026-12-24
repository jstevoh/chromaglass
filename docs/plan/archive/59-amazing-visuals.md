# Archive: 59. Amazing visuals: an eval to climb (asked 2026-12-22)

The closed items of [`docs/plan/59-amazing-visuals.md`](../59-amazing-visuals.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**59-1**~~ done 2026-12-22: 40% against the bar, lost on movement every time. Round one, the baseline: eight of our best looks
  and films, two takes each, silent, against the first bar (real shows and macro paint films).
  Gives the first real bar win rate, the wow rate and what the bar wins on.
- **59-2** — **Shipped** 2026-12-22, #1981 (`docs/plan/log/2026-12/22-59-2-round-two.md`). (M, Claude) Round two, the first climb: Soap Film, the look nearest the bar, in four to
  eight versions aimed at movement, one of them wild.
  - 2026-12-22, #1985: Round two is judged: the version with Plate Rock and Slosh won every pair it was in.   Round three starts from it.
- ~~**59-5**~~ dropped 2026-12-22 by the owner, whose own eye is the judge: a round of strangers.

- **59-6** — **Shipped** 2026-12-22, #1985 (`docs/plan/log/2026-12/22-soap-film-rims.md`). (S, open): bubble rims that blink light and dark in Soap Film, named as distracting in
  three of the owner's notes on round two. Find the cause, and whether the live look does it too.

- **59-9** — **Shipped** 2026-12-22, #1990 (`docs/plan/log/2026-12/22-grooved-glass.md`). (L, open): liquid running through fine channels, as in macro paint films. The owner:
  "awesome. Can we build that?" First what it would take in the solver.
- **59-7** — **Shipped** 2026-12-23, #1996 (`docs/plan/log/2026-12/23-59-7-round-three.md`). (M, open): round three, from slosh: layers at different depths that move in their own
  ways, texture that shows, and waves that speed up and slow down, against the same wide shows.
  - 2026-12-23, #1996: on round two's 28 clips the winner had finer detail in 10 of 13 pairs against real shows   and in 7 of 10 between our versions with the live look left out (9 of 20 with it in). Our wide   versions read 0.27 to 0.41 on fineness, the real shows 0.38 to 0.63. Found after the picks, so   round three tested it with one grainier version, all else the same: level in all 4 pairs, no lead. `npm run jittermarks` (e) planted its gap at the take's first frame, which 0.9.0 no longer lists (reelreader R-196), so the line read 0 where it needs 1. It now plants the gap at 0.1 s, inside the first quarter second this repository leaves out (read 1, kept 0), and checks the first frame's own gap beside it.

- **59-19b** — **Shipped** 2026-12-23, #2029 (`docs/plan/log/2026-12/23-59-19b-analogue-video.md`). (M, open): analogue video, the other 42 films: scan lines, bands, smears, lost hold.

- **59-19g** — **Shipped** 2026-12-23, #2048 (`docs/plan/log/2026-12/23-59-19g-analogue-only.md`). (S, done): the seven video looks held to the owner's rule: physical objects, or cameras and machines as
  analogue as they can be.

- **59-24** — **Shipped** 2026-12-23, #2035 (`docs/plan/log/2026-12/23-59-24-appfilm.md`). (S, shipped here): `scripts/appfilm.mjs`, and docs/filming.md says when to use it.

- **59-24a** — **Shipped** 2026-12-23, #2035 (`docs/plan/log/2026-12/23-59-24-appfilm.md`). (S, shipped here): Song films and streams from the Mac app carry a sound header players can read.

- **59-20** — **Shipped** 2026-12-23, #2025 (`docs/plan/log/2026-12/23-59-20-gels-and-slit-scan.md`). (L, open): drawn shapes. Flat shapes in motion, each played by a part of the music; laser
  lines; a tunnel that speeds up with a build. 51 of the collected films.
  - 2026-12-23, #2035: the owner, 2026-12-23: no lasers; only physical objects and camera effects, as analogue   as possible. The laser part is dropped, and shapes and tunnels are built as physical things.

- **59-13** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-oil-kept-on-uneven-glass.md`). (S, shipped here): oil on the grooved glass loses volume wherever a pass hands it between
  a deep cell and a shallow one.

- **59-22** — **Shipped** 2026-12-23, #2019 (`docs/plan/log/2026-12/23-soap-film-two-glasses.md`). (S, shipped here): the version of Soap Film that won round three becomes the look.
