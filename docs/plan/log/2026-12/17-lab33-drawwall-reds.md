# 19ak-64 e: lab33 is the smear timeout; drawwall --app lost its contrast to #1619

Ships: none (findings; the drawwall fix waits on the owner in docs/plan/needs/19ak-64e-drawwall-classic-contrast.md)

The 6:44 AM 12-17 deploy (run 50079397664, edde3b3) had lab33 red and drawwall --app red on the Air.

lab33 holds one check since 19ak-57, the carry's smear on LeVeque's swirl and Zalesak's disc (53-4), and
it stopped at its 24-minute timeout. `npm run culprit -- --check` names no merge: red on 7 deploys running
from 732a960, and on 12 of the 14 before its last green, so it flips at its bound. Splitting it so each
pattern finishes inside its time is another thread's (PR #1651); nothing here touches it.

drawwall --app's landing check failed on its peak only: cell 21 (the right one), 122 against a bar of 147
(3 × drift 49); its control read 78. Culprit on the Air's runs alone: first red 0ea5b0a, last green
c13a98e, so #1619. Its ownDye gives a water drop on a dyed-apart look the water's dye, and Classic, the
look the check draws on, is dyed apart: the drop's peak fell from 210–287 to 81–160 on both Macs at that
commit, while the Air's idle drift (25–59) still sets a bar near 135–150. A correct physics change cut the
check's contrast; how to restore it is a change of input or bar, so it waits on the owner.

## Found
- **19ak-64 e** drawwall --app's landing check draws a water drop on Classic, which since #1619 lands in
  the water's own colour; it passes or fails on the Air's idle drift. Options in needs/19ak-64e.

## Notes
- **19ak-64** lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
- **19ak-64** open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
