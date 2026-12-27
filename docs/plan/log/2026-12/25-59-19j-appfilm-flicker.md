# 59-19j: appfilm reads a run of frames and fails a film that alternates

Ships: 59-19j

`npm run appfilm` (`scripts/appfilm.mjs`) only read one frame at 70% of each film, so a film
alternating between two pictures or a ring of pictures passed its gate. It now decodes runs of
fourteen consecutive frames at 25%, 50% and 75% of the film (5, 10 and 15 s on a 20 s take,
scaled inside 320x180 with even aspect-preserving dimensions and `rgb24` so colour-only
flicker shows too), compares the mean per-pixel max-channel change to the next frame against
the least change to any frame two to ten on over the whole wall and in every 20x20 block
(`apartOf`, `comesBack`, `cameBack`), and fails the film with the same bars as
`scripts/videoloop.mjs` (`wall.next >= wall.back * 1.25 + 0.5 || block.next >= block.back * 1.25 + 1.5`).

On synthetic H.264/AAC MP4 clips through `scratch/appfilm-flicker-test.mjs` (`origin/main`
`2022db17b` against this branch): `origin/main` passed all 13 (`0/13 failed`); this branch
failed all 9 alternating/flash clips (`alt2`, `alt2_color`, `alt2_block`, `alt8`, `alt10`,
`flash1`, `late_alt`, `portrait_alt2`, `short_alt2`) and passed all 4 non-flickering clips
(`smooth`, `still`, `cut`, `pulse150`), and classified the three flickering Screen Maze
readings and three fixed readings from `docs/plan/log/2026-12/24-59-19h-loop-flicker.md`
accurately. The CLI entrypoint is guarded with `isMain` so the helpers can be imported on any
platform without invoking the native app.

The check that was owed is `npm run appfilmtest` (`scripts/appfilmtest.mjs`, shard `sound2`, eight
seconds). It holds the sums to frames made in memory (two to ten pictures in turn, a small patch and
one colour channel alone come back; drift, rest, grain and one cut do not) and the whole judge to
H.264 films with a song in them, each flickering round one second alone and clear of the 70% frame,
which must fail there and nowhere else. Twelve broken copies of the judge were tried against it (no
verdict passed on, one window, the seek ignored, no blocks, no wall, a reach of 8, red alone read, a
looser bar, runs of 6, always bad, the command never opening, every film black): eleven were red at
once. Reading red alone passed, because the check's red and blue pair changes in its red too; the
line is now one channel at a time, and that copy is red as well.

## Found
none

## Notes
- **59-19j**: the gate has not yet judged a real take. The next `npm run appfilm` on the MacBook Pro
  does that by itself; a look that strobes on purpose would fail it, and none has been filmed yet.
