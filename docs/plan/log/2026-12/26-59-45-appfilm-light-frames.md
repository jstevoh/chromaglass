# 59-45: appfilm judges light and spread across five frames

Ships: 59-45

`npm run appfilm` (`scripts/appfilm.mjs`) called a film black or flat from one frame at 70% of it,
so a dark look that works (Fractal Dream dipped to brightest 38 there, below the bar of 40) failed
the whole take. `judge()` now samples five frames across the film (10%, 30%, 50%, 70% and 90%,
clamped before the last frame and deduplicated for very short clips). Both bars keep their values:

- **Lit:** brightest at least 40 and spread at least 3 on the same frame. More than half of the
  frames must be lit (3 of 5), so a dim moment no longer fails a film that works elsewhere.
- **No picture:** spread under 3 (one colour from edge to edge, black or not), or a frame that
  cannot be read. One such frame fails the film, wherever it falls.

The review added the second line. With the count alone, a film that went black at 55% and stayed
black passed, and so did one black from 60% to 80%; the single frame at 70% had failed both. All
the new gate lets by that the old one stopped is a frame at 70% that is dim and still has a picture.

`judge()` still returns `mean` and `spread` (averaged over the decoded frames) and also returns
`light` with the per-frame readings, `lit`, `needed` and `bare`, and a failure names each frame's
brightest/spread. `scripts/appfilmtest.mjs` goes from 30 lines to 46: a dim dip at 70% and two dim
dips pass; black, dim throughout, flat, one lit frame, two lit frames, black from 55% on, flat at
70% alone, and black at any one of the five places all fail.

## Found
none

## Notes
- **59-45** no real Fractal Dream take has been judged by the new gate yet; the next `npm run appfilm` run does it.
