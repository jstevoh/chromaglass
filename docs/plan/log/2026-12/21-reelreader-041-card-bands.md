# 47x-16: take reelreader 0.4.1, the card calibrated on thirteen real shows

Ships: 47x-16

The owner asked for the wider bands now (12-21). reelreader 0.4.1 (its PR 96) calibrates the
report card on thirteen real liquid shows and builds each band from the 10th to the 90th
percentile of the other shows instead of their extremes. This repository pins it, so
`(f2) REAL_SHOW_CARDS leave-one-out` passes without a quarantine: lowest leave-one-out grade 6.4
(each row needs 6 on 5 canons), grey Intensity 5.2 to 2.7, slow vs fast Restraint 9 vs 7.5.
watchcardtest 14/14 on 0.4.1. The (f2) quarantine is gone.

0.4.1's rows turn `npm run watchmode` (a)'s third line red, as 47x-16f said: seven of the
thirteen real shows sit under the light cue's near-black floor of 0.1 (0.004 to 0.098), because
a projection that fills the frame has no dark ground. That line is held until 2026-12-27 under
47x-16 while the new light read is built (the owner's pick, 12-21). Its other lines (the cues on
the measured liquid films, every general film failing two cues or more) still block.

## Notes
- **47x-16**: the owner's pick on needs/47x-16-card-bands-owner.md was "extend now, fix before
  12-27", then "widen the ranges now"; that needs file is answered and removed. What is left is
  47x-16f: a light read that passes the dim projections and still fails Big Buck Bunny (near
  black 0.02/0.07, colourfulness 59/51, which overlaps analog-visuals-hour's 54). No floor on the
  five cue numbers does both, so the general films need a new measure too.
- **47x-16**: `npm run watchmode` now closes with "N/M checks passed", the count a quarantine
  needs to tell a held line from a run that stopped early (checks.mjs --validate refused the
  hold without it).
