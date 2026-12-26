# 59-45: appfilm judges light and spread across five frames

Ships: 59-45

`npm run appfilm` (`scripts/appfilm.mjs`) called a film black or flat from one frame at 70% of it,
so a dark look that works (Fractal Dream dipped to brightest 38 there, below the bar of 40) failed
the whole take. `judge()` now samples five frames across the film (10%, 30%, 50%, 70% and 90%,
clamped before the last frame and deduplicated for very short clips). Both bars stay unchanged: a
frame clears the check when its brightest pixel reaches 40 and its spread reaches 3 on the same
frame, and the film passes when more than half of the sampled frames clear both (`lit >= 3` of 5).
`judge()` still returns `mean` and `spread` (averaged over the decoded frames) and now also
returns `light` with the per-frame readings, `lit` and `needed`, and reports each frame's
brightest/spread when failing.

`scripts/appfilmtest.mjs` gains ten lines covering the new check on H.264/AAC films: a drifting
film lit at all five points, a dip below 40 at 70% alone passing, a flat stretch at 70% alone
passing, two dips (3/5 lit) passing, black failing, a varied film below 40 everywhere failing the
bar of 40, a flat bright film failing, one lit frame in black failing, going black before halfway
(2/5 lit) failing, and dim varied frames mixed with bright flat frames failing because no single
frame clears both bars.

## Found
none

## Notes
none
