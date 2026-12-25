# 59-46: the random-look check averages many shows, and src/lib's README is back under its size

Ships: none

What was wrong. Two of main's node checks went red when 59-46 landed with main's other work of the
day: `npm run panel` ("two hundred random looks reach nearly every house liquid", 51 of 57, needs
51.3) and `npm run sizes` (`src/lib/README.md` 102,493 bytes, over its 102,400).

What was found. The random-look line played one fixed stream of 200 picks. Looks that share a liquid
split its one share of the draw, so any 200 picks leave a few of them unseen, and which few is the
seed's luck. Over 2,000 seeds the picker missed that bar on 19% of them before Gel Pool (mean 52.0
of 56, 92.8%) and on 26% with it (52.6 of 57, 92.2%): the look moved the mean by half a point and
the fixed seed by two looks.

What changed. The owner chose, on 2026-12-25, to average many shows against the same 90% bar. The
line now plays 200 shows of 200 picks: 52.3 of 57, 91.8%. A mean would hide one look that hardly
ever comes up, so each look must also turn up in at least 60 of the shows (the rarest, Neon Coral
Reef, turns up in 133; a look offered one time in a hundred, in about 11). Tried against broken
pickers: one with Comet taken out reads 90.9% and is caught only by that second half; a skewed draw
reads 89.7% and is caught by the first.

The README lost the word "PLAN" before the item ids in three of its long paragraphs: 102,213 bytes.

## Found

- **19ak-83** (S, open): `src/lib/README.md` sits within 200 bytes of its limit with ten open pull requests adding to it, so
  the next few merges will turn `npm run sizes` red on main again. Its long paragraphs (Rendering is
  25 KB, Fluid physics two of 17 KB) want moving to a file each beside it, as a pure move.
- **59-46e** (S, open): random picking favours no look it has not shown lately: the four looks on Neon Coral Reef's liquid
  are each missing from about three shows in ten.
