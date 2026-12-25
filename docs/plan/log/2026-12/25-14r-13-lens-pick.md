# 14r-13: a lens change that seemed to blank the projector

Ships: 14r-13a

On 2026-12-24, a little after one in the afternoon with the projector on the MacBook Pro, the
owner wrote that changing the lens "did something weird": it seemed to blank the projector,
which then took a while to come back. Nobody had reproduced it, and that hour also held a
projector resolution trial (each one blanks the projector for seconds) and another job drawing
on the wall, so the lens was one suspect among three. The projector is switched off until the
owner plugs it in again, so this PR is what the code and the cloud can say.

What a lens change does, read and then timed. The native shell does not know the lens: it is a
setting the one shared engine reads. On the app's page in the cloud, with the show prepared,
every Lens Type (1 to 9, the camera off and on) was picked in turn: no pipeline was built on a
frame, the canvas kept its size, and the gap between frames stayed at 17 to 64 ms. So a lens
change on a prepared show costs nothing that could blank a wall.

Two faults were then measured in the lab, both in the projector lens's plain branch
(`src/gpu/plate.ts`), both about the display that draws the picture the lens pass reads:

- Picked while the show is still preparing, with the lens's own pass built and that display
  not, the plate compiled the display on the frame: 6822 to 7513 ms on the cloud's software
  WebGPU, the picture frozen for all of it. The prepare builds that display before the lens's
  pass, so this needs an earlier build to have failed or the order to change; it is a hole, not
  a path shown to be taken.
- With that display's build failed (the cache remembers a failed pipeline and answers null),
  the lens pass ran over a picture nothing had drawn: mean 0.00, 0.0% of the frame lit, under
  any projector lens, while Classic drew 251.94. This is a real black picture that a lens
  change, and only a lens change, turns on and off.

The plate now chooses that display at the head of the draw (`projSceneFor`), before the
uniforms say the picture is unfinished: while the show prepares it takes the display only if it
is built, and a failed one is null. Without it the plate draws Classic, finished and lit, and
the lens comes in on the first frame both pipelines are there. Once the show is prepared a
missing display still builds on the frame, as before, since nothing else would build it.

`npm run lenspick` (new, the lab, about a minute, in `scripts/checks.json`): 6 of 9 lines before
the guard (the display built on the frame in 6822 ms; the black frame), 9 of 9 after (nothing
built on the frame, 468 ms, Classic's 251.94 drawn; refused, 100.0% lit; the lens's own picture
unchanged at 232.16, 17.98 levels from Classic). `npm run lenstypes` 14 of 14.

Whether either fault was what the owner saw is not shown. The Metal plate's helper draws with
the same engine, so the black path exists there too, but nothing read so far says a pipeline
failed on the MacBook Pro that afternoon.

## Found

- **14r-13** (M, open): the owner's report itself, a lens change that seemed to blank the
  projector for a while (2026-12-24, about 1:08 PM Pacific). Not reproduced. Ruled out in the
  cloud: a lens change on a prepared show (no build, no resize, no stall). Guarded: 14r-13a.
  Still to tell apart on the MacBook Pro: the lens, a projector resolution trial near that
  time, and another job's launch drawing on the wall. Closes with 14r-13b and 14r-13c.
- **14r-13a** (S, shipped here): a projector lens draws Classic until its own pass and the
  display it reads from are both built; a failed display no longer gives a black picture.
  `npm run lenspick`.
- **14r-13b** (S, open, the MacBook Pro with a projector): every Lens Type changed on the real
  wall, the first within seconds of launch (`docs/plan/needs/14r-13b-lens-wall-mbp.md`).
- **14r-13c** (S, open): read the MacBook Pro's logs for 1:00 to 1:15 PM Pacific on 2026-12-24
  (the app's own log, the projector trials' logs, the display's sleep and mode changes) and name
  which event the owner saw. A read-only search was started from this PR's thread.
- **14r-13d** (S, open): the glint and focus passes never compile their scene display on the
  frame while the lean display is in its `behind` mode (`sceneDisplayFor`), and the app keeps
  that mode, so after a prepare that timed out (30 s) with those displays unbuilt nothing ever
  builds them and the two passes stay off for the session. Read in the code, not measured. The
  projector lens deliberately does not copy that rule, for this reason.
- **14r-13e** (S, open): a failed pipeline is remembered until `resetFailures()`, and the plate
  falls back without saying so. A lens (or glint, or focus) that stays off because its pipeline
  failed should say it once in the black box, so a report from a show names it.

## Notes

- **19aa-14c**: on the app's page the cloud's software WebGPU loses the device about every nine
  seconds, and the recovered stage then builds about 38 pipelines on the frame. Read beside a
  lens change this looked like the lens's doing twice (at lens 3 and lens 8) before the timing
  showed it was the loss. A timing of anything on the app's page in the cloud has to drop the
  frames around a loss.
